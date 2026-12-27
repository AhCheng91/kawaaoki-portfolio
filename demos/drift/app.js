(() => {
  'use strict';
  const L = window.DriftLogic;
  const $ = id => document.getElementById(id);
  const all = query => document.querySelectorAll(query);
  const icon = id => '<svg aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  const params = new URLSearchParams(location.search);
  const demo = params.get('demo') === '1';
  const fixed = params.get('date');
  const today = () => L.validDay(fixed) ? fixed : L.localDay(new Date());
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  let store;
  if (!demo) {
    try { store = window.localStorage; } catch { /* Continue in memory. */ }
  }
  const db = L.storage(store);
  let data = demo ? L.fresh() : db.read();
  if (demo) {
    data.sessions = L.samples(today());
    data.mixer.mix = structuredClone(L.builtins[0].mix);
    $('storageNote').textContent = 'Demo preview · Changes stay in this tab';
  }
  if (['light', 'dark'].includes(params.get('theme'))) data.theme = params.get('theme');
  let noticeTimer;
  function notify(message) {
    $('notice').textContent = message;
    $('notice').hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 3600);
  }
  function save(...keys) {
    if (!demo && !db.save(data, keys.length ? keys : undefined)) {
      $('storageNote').textContent = 'In memory only · Export a backup before closing';
    }
  }
  if (!demo && !store) $('storageNote').textContent = 'In memory only · Storage unavailable';
  function showTheme() {
    document.documentElement.dataset.theme = data.theme === 'system' ? (scheme.matches ? 'dark' : 'light') : data.theme;
    all('[data-theme-choice]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeChoice === data.theme));
  }
  all('[data-theme-choice]').forEach(b => b.onclick = () => {
    data.theme = b.dataset.themeChoice;
    save('theme');
    showTheme();
  });
  scheme.addEventListener('change', showTheme);
  showTheme();
  function ask(title, message, accept) {
    const dialog = $('confirmDialog');
    $('confirmTitle').textContent = title;
    $('confirmText').textContent = message;
    dialog.returnValue = '';
    dialog.onclose = () => { if (dialog.returnValue === 'yes') accept(); };
    dialog.showModal();
  }
  all('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());

  // Audio nodes are allocated on demand inside trusted input handlers.
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let ctx, master, enabled = false, unavailable = !AudioEngine;
  const layers = new Map(), buffers = new Map();
  function level(param, value) {
    param.setTargetAtTime(value, ctx.currentTime, L.audioPlan.rampSeconds);
  }
  function audioFailure() {
    enabled = false;
    unavailable = true;
    syncAudio();
    audioState();
    notify('Audio is unavailable here. The timer and mixes still work.');
  }
  function activate(event, playMix) {
    if (!event.isTrusted || unavailable) return;
    try {
      if (!ctx) {
        ctx = new AudioEngine();
        master = ctx.createGain();
        master.gain.value = L.gain(data.mixer.master, 100);
        const limiter = ctx.createDynamicsCompressor();
        master.connect(limiter).connect(ctx.destination);
        ctx.onstatechange = audioState;
      }
      if (ctx.state !== 'running') ctx.resume().catch(audioFailure);
      if (playMix) enabled = true;
    } catch { audioFailure(); }
  }
  function buffer(color) {
    if (!buffers.has(color)) {
      const clip = ctx.createBuffer(2, ctx.sampleRate * L.audioPlan.loopSeconds, ctx.sampleRate);
      for (let i = 0; i < 2; i++) clip.copyToChannel(L.loopNoise(color, clip.length, 913 + i), i);
      buffers.set(color, clip);
    }
    return buffers.get(color);
  }
  function shape(node, points, at) {
    for (const [time, value] of points) node.gain.linearRampToValueAtTime(value, at + time);
  }
  function playTone(note, at, target) {
    const tone = ctx.createOscillator(), amp = ctx.createGain();
    tone.frequency.setValueAtTime(note.hz, at);
    if (note.endHz) tone.frequency.exponentialRampToValueAtTime(note.endHz, at + note.length);
    shape(amp, note.shape, at);
    tone.connect(amp).connect(target);
    tone.start(at);
    tone.stop(at + note.length);
  }
  function chime() {
    if (!ctx || ctx.state !== 'running') return;
    for (const note of L.chime) playTone(note, ctx.currentTime + note.at, master);
  }
  function texture(kind, output, origin, seed) {
    for (const note of L.schedule(kind, L.audioPlan.batchSeconds, seed)) {
      const at = origin + note.at;
      if (kind === 'droplet') {
        playTone(note, at, output);
        continue;
      }
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), amp = ctx.createGain();
      source.buffer = buffer(kind === 'thunder' ? 'brown' : 'white');
      source.loop = true;
      filter.type = kind === 'thunder' ? 'lowpass' : 'bandpass';
      filter.frequency.value = note.hz;
      shape(amp, note.shape, at);
      source.connect(filter).connect(amp).connect(output);
      source.start(at, note.at % source.buffer.duration);
      source.stop(at + note.length);
    }
  }
  function createLayer(id) {
    const output = ctx.createGain();
    output.gain.value = 0;
    output.connect(master);
    for (const [color, type, hz, resonance, volume, mod] of L.voices[id].beds) {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), amp = ctx.createGain();
      source.buffer = buffer(color);
      source.loop = true;
      filter.type = type;
      filter.frequency.value = hz;
      filter.Q.value = resonance;
      amp.gain.value = volume;
      if (mod) {
        const oscillator = ctx.createOscillator(), depth = ctx.createGain();
        oscillator.frequency.value = mod[1];
        depth.gain.value = mod[2];
        oscillator.connect(depth).connect(mod[0] === 'gain' ? amp.gain : filter.frequency);
        oscillator.start();
      }
      source.connect(filter).connect(amp).connect(output);
      source.start(0, layers.size);
    }
    layers.set(id, { output, next: 0, seed: L.audioPlan.seed });
  }
  function scheduleAudio() {
    if (!enabled) return;
    layers.forEach((layer, id) => {
      const kind = L.voices[id].event;
      if (!kind || !data.mixer.mix[id].on || layer.next > ctx.currentTime + L.audioPlan.leadSeconds) return;
      const at = Math.max(ctx.currentTime, layer.next);
      texture(kind, layer.output, at, layer.seed++);
      layer.next = at + L.audioPlan.batchSeconds;
    });
  }
  setInterval(scheduleAudio, 700);
  function syncAudio() {
    if (!master) return;
    level(master.gain, L.gain(data.mixer.master, 100));
    L.channels.forEach(([id]) => {
      const c = data.mixer.mix[id];
      if (enabled && c.on && !layers.has(id)) createLayer(id);
      if (layers.has(id)) level(layers.get(id).output.gain, L.gain(100, c.volume, enabled && c.on));
    });
    scheduleAudio();
  }
  const channelNodes = new Map();
  function slider(input, output, volume) {
    input.value = volume;
    input.style.setProperty('--fill', volume + '%');
    input.setAttribute('aria-valuetext', volume + ' percent');
    output.textContent = volume + '%';
  }
  function audioState() {
    const count = Object.values(data.mixer.mix).filter(c => c.on).length;
    const live = enabled && ctx?.state === 'running' && count > 0;
    $('audioState').textContent = unavailable ? 'Audio offline' : live ? count + ' active' : count ? count + ' ready' : 'Ready · 0 active';
    $('audioState').classList.toggle('playing', live);
    $('audioState').title = live ? 'Audio engine running' : unavailable ? 'Web Audio unavailable' : 'Audio engine ready';
    $('unlock').hidden = unavailable || live || !count;
    $('stop').disabled = !count;
  }
  function isSelected(preset) {
    return L.channels.every(([id]) => {
      const a = data.mixer.mix[id], b = preset.mix[id];
      return a.on === b.on && a.volume === b.volume;
    });
  }
  function showMixer() {
    channelNodes.forEach(({row, input, output, toggle}, id) => {
      const c = data.mixer.mix[id];
      row.classList.toggle('active', c.on);
      toggle.setAttribute('aria-checked', c.on);
      slider(input, output, c.volume);
    });
    slider($('master'), $('masterValue'), data.mixer.master);
    all('[data-preset]').forEach(b => {
      const preset = [...L.builtins, ...data.presets][b.dataset.preset];
      b.setAttribute('aria-pressed', isSelected(preset));
    });
    syncAudio();
    audioState();
  }
  function changeMix() {
    showMixer();
    save('mixer');
  }
  L.channels.forEach(([id, name, symbol]) => {
    const row = document.createElement('div');
    row.className = 'sound';
    row.replaceChildren(demoNodes('<label for="level-' + id + '">' + icon(symbol) + name + '</label>' +
      '<input type="range" id="level-' + id + '" min="0" max="100" data-testid="volume-' + id + '">' +
      '<output for="level-' + id + '"></output><button class="switch" role="switch" aria-label="' +
      name + '" data-testid="toggle-' + id + '"></button>'));
    const input = row.querySelector('input'), output = row.querySelector('output'), toggle = row.querySelector('button');
    toggle.onclick = event => {
      const c = data.mixer.mix[id];
      c.on = !c.on;
      if (c.on) activate(event, true);
      changeMix();
    };
    input.oninput = () => {
      data.mixer.mix[id].volume = Number(input.value);
      changeMix();
    };
    channelNodes.set(id, {row, input, output, toggle});
    $('channels').append(row);
  });
  $('master').oninput = () => {
    data.mixer.master = Number($('master').value);
    changeMix();
  };
  $('unlock').onclick = event => { activate(event, true); showMixer(); };
  $('stop').onclick = () => {
    enabled = false;
    Object.values(data.mixer.mix).forEach(c => { c.on = false; });
    changeMix();
  };
  function presetButton(preset, index) {
    const b = document.createElement('button');
    b.dataset.preset = index;
    b.dataset.testid = 'preset-' + index;
    if (index < 3) b.replaceChildren(demoNodes(icon(['rain','fire','waveform'][index])));
    b.append(preset.name);
    b.onclick = event => {
      data.mixer.mix = structuredClone(preset.mix);
      activate(event, true);
      changeMix();
    };
    return b;
  }
  L.builtins.forEach((p, i) => $('saveMix').before(presetButton(p, i)));
  function customButtons() {
    $('customMixes').replaceChildren();
    data.presets.forEach((preset, index) => {
      const group = document.createElement('span');
      group.className = 'saved';
      const remove = document.createElement('button');
      remove.replaceChildren(demoNodes(icon('close')));
      remove.dataset.testid = 'delete-preset-' + index;
      remove.setAttribute('aria-label', 'Delete ' + preset.name);
      remove.onclick = () => ask('Delete mix?', 'Remove “' + preset.name + '” from saved mixes?', () => {
        data.presets.splice(index, 1);
        save('presets');
        customButtons();
        showMixer();
      });
      group.append(presetButton(preset, 3 + index), remove);
      $('customMixes').append(group);
    });
    $('saveMix').disabled = data.presets.length >= 6;
    $('saveMix').title = data.presets.length >= 6 ? 'Remove a mix to save another' : 'Save the current channels and levels';
  }
  $('saveMix').onclick = () => {
    $('mixName').value = '';
    $('mixHint').textContent = data.presets.length + ' of 6 custom mixes saved.';
    $('presetDialog').showModal();
    $('mixName').focus();
  };
  $('presetForm').onsubmit = e => {
    e.preventDefault();
    const name = $('mixName').value.trim();
    if (!L.validName(name, data.presets)) {
      $('mixHint').textContent = 'Choose a unique name, up to 28 characters.';
      return;
    }
    data.presets.push({name, mix: structuredClone(data.mixer.mix)});
    save('presets');
    $('presetDialog').close();
    customButtons();
    showMixer();
  };

  let timer, summary, page = 0, lastDay = today();
  function renderTimer() {
    const t = timer.read();
    const running = t.status === 'running';
    const text = L.timeText(t.left);
    $('readout').textContent = text;
    $('readout').classList.toggle('wide', text.length > 5);
    $('ring').style.strokeDashoffset = 100 * (1 - t.left / (60000 * data.timer[t.phase]));
    $('next').textContent = 'Up next · ' + L.phases[L.nextPhase(t, data.timer)];
    const button = $('start');
    const label = running ? 'Pause' : t.status === 'paused' ? 'Resume' : t.phase === 'focus' ? 'Start focus' : 'Start break';
    if (label !== button.textContent.trim()) button.replaceChildren(demoNodes(icon(running ? 'pause' : 'play') + label));
    all('[data-phase]').forEach(b => b.setAttribute('aria-pressed', b.dataset.phase === t.phase));
    document.title = (running ? text + ' · ' + L.phases[t.phase] : 'Drift') + ' — Focus studio';
  }
  function setupTimer(phase, count = summary.completed) {
    timer = L.createTimer(data.timer, phase, count);
    renderTimer();
  }
  function control(action) {
    const {session, done, timer: current} = timer.dispatch(action);
    if (session) {
      data.sessions.push({date: today(), ...session});
      page = 0;
      save('sessions');
      renderStats();
    }
    if (done) {
      chime();
      notify(L.phases[session.phase] + ' complete. ' + L.phases[current.phase] + ' is ready.');
    }
    renderTimer();
  }
  all('[data-phase]').forEach(b => b.onclick = () => {
    const t = timer.read();
    if (t.phase === b.dataset.phase) return;
    const change = () => setupTimer(b.dataset.phase, timer.read().count);
    if (t.status !== 'idle') ask('Change phase?', 'This will reset the current timer without logging it.', change);
    else change();
  });
  $('start').onclick = event => {
    const t = timer.read();
    if (t.status !== 'running') activate(event, false);
    control(t.status === 'running' ? 'pause' : t.status === 'paused' ? 'resume' : 'start');
  };
  $('reset').onclick = () => control('reset');
  $('skip').onclick = () => control('skip');
  function tick() {
    if (lastDay !== today()) {
      lastDay = today();
      renderStats();
      if (timer.read().status === 'idle') setupTimer(timer.read().phase);
    }
    if (timer.read().status === 'running') control('tick');
  }
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', tick);

  function drawChart() {
    const chart = $('chart');
    const width = chart.clientWidth, step = width / 7;
    const barWidth = Math.min(32, step * .56);
    const max = Math.max(1, ...summary.week.map(d => d.minutes));
    const scale = n => Math.round(n * 76 / max);
    const avgY = 92 - scale(summary.average);
    chart.replaceChildren();
    function svg(parent, tag, attributes, text) {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.entries(attributes).forEach(([k,v]) => node.setAttribute(k, v));
      if (text !== undefined) node.textContent = text;
      parent.append(node);
      return node;
    }
    if (summary.average) svg(chart, 'line', {x1: 0, x2: width, y1: avgY, y2: avgY});
    summary.week.forEach((d,i) => {
      const g = svg(chart, 'g', {transform: 'translate(' + (i + .5) * step + ' 0)'});
      const height = Math.max(2, scale(d.minutes));
      svg(g, 'title', {}, d.day + ' · ' + d.minutes + ' min');
      svg(g, 'rect', {x: -barWidth / 2, width: barWidth, y: 92 - height, height, rx: Math.min(5, height / 2),
        class: i === 6 ? 'last' : 'bar-fill'});
      svg(g, 'text', {y: 85 - height, class: i === 6 ? 'today' : 'value'}, d.minutes);
      svg(g, 'text', {y: 111, class: i === 6 ? 'today' : ''}, d.label);
    });
    chart.setAttribute('aria-label', summary.week.map(d => d.label + ' ' + d.minutes + ' minutes').join(', '));
  }
  const perPage = 6;
  function historyRows() {
    const ordered = L.newest(data.sessions);
    const count = ordered.length;
    page = Math.min(page, Math.max(0, Math.ceil(count / perPage) - 1));
    const from = page * perPage;
    $('rows').replaceChildren();
    ordered.slice(from, from + perPage).forEach(item => {
      const row = $('rows').insertRow();
      row.insertCell().textContent = new Date(item.date + 'T00:00:00Z').toLocaleDateString('en-US',
        {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
      const phase = document.createElement('span');
      phase.className = item.phase;
      phase.textContent = L.phases[item.phase];
      row.insertCell().append(phase);
      row.insertCell().textContent = item.plannedMinutes + ' min';
      row.insertCell().textContent = item.actualMinutes + ' min';
      const remove = document.createElement('button');
      remove.className = 'icon';
      remove.dataset.testid = 'delete-session';
      remove.setAttribute('aria-label', 'Delete ' + L.phases[item.phase] + ' on ' + item.date);
      remove.replaceChildren(demoNodes(icon('trash')));
      remove.onclick = () => ask('Delete session?', 'This removes one session and updates your stats.', () => {
        data.sessions.splice(data.sessions.indexOf(item), 1);
        save('sessions');
        renderStats();
        if (timer.read().status === 'idle') setupTimer(timer.read().phase);
      });
      row.insertCell().append(remove);
    });
    $('empty').hidden = count > 0;
    $('clearLog').disabled = $('csv').disabled = !count;
    $('range').textContent = (from + 1) + '–' + Math.min(from + perPage, count) + ' of ' + count;
    $('pages').hidden = count <= perPage;
    $('previous').disabled = !page;
    $('forward').disabled = from + perPage >= count;
  }
  $('previous').onclick = () => { page--; historyRows(); };
  $('forward').onclick = () => { page++; historyRows(); };
  function renderStats() {
    summary = L.stats(data.sessions, today(), data.timer.goal);
    const {minutes, completed, average, total, current, best, percent, remaining} = summary;
    const goal = data.timer.goal;
    $('completed').textContent = completed + (completed === 1 ? ' session' : ' sessions') + ' today';
    $('minutes').textContent = minutes;
    $('goalText').textContent = goal;
    $('progress').max = goal;
    $('progress').value = minutes;
    $('percent').textContent = percent + '%';
    $('remaining').textContent = minutes >= goal ? 'Daily goal reached. Nicely done!' : remaining + ' min left to reach your goal';
    $('average').textContent = 'Avg ' + average + ' min';
    $('current').textContent = current + (current === 1 ? ' day' : ' days');
    $('best').textContent = best + (best === 1 ? ' day' : ' days');
    $('total').textContent = Math.floor(total / 60) + 'h ' + total % 60 + 'm';
    drawChart();
    historyRows();
  }
  new ResizeObserver(drawChart).observe($('chart'));

  const fields = $('timerPrefs').elements;
  function updateDurations() {
    all('[data-min]').forEach(b => b.setAttribute('aria-pressed', fields.focus.value === b.dataset.min));
  }
  function options(focus) {
    Object.entries(data.timer).forEach(([name, value]) => { fields[name].value = value; });
    updateDurations();
    $('fileError').textContent = '';
    $('options').showModal();
    if (focus) fields[focus].select();
  }
  $('tune').onclick = () => options('focus');
  $('preferences').onclick = $('manage').onclick = () => options();
  $('editGoal').onclick = () => options('goal');
  fields.focus.oninput = updateDurations;
  all('[data-min]').forEach(b => b.onclick = () => {
    fields.focus.value = b.dataset.min;
    updateDurations();
  });
  $('timerPrefs').onsubmit = e => {
    e.preventDefault();
    const t = timer.read();
    const updated = L.settings(Object.fromEntries(new FormData(e.target)));
    const reset = updated[t.phase] !== data.timer[t.phase];
    Object.assign(data.timer, updated);
    save('timer');
    if (reset) setupTimer(t.phase, t.count);
    else renderTimer();
    renderStats();
    $('options').close();
    notify('Settings saved');
  };
  function replaceData(next) {
    enabled = false;
    data = next;
    save();
    $('options').close();
    init('focus');
    notify('Studio updated');
  }
  function replaceLog(rows) {
    data.sessions = rows;
    page = 0;
    save('sessions');
    $('options').close();
    renderStats();
    if (timer.read().status === 'idle') setupTimer(timer.read().phase);
  }
  $('clearLog').onclick = () => ask('Clear session history?', 'All sessions and focus stats will be removed. Your settings will stay.', () => replaceLog([]));
  all('[data-load]').forEach(b => b.onclick = () =>
    ask('Load demo data?', 'This replaces your session history with 14 days of sample sessions.', () => {
      replaceLog(L.samples(today()));
      notify('Sample sessions loaded');
    }));
  $('wipe').onclick = () => ask('Clear all data?', 'Remove saved mixes, sessions and settings, and reset the timer?', () => replaceData(L.fresh()));
  function download(name, content, type) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([content], {type}));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  $('csv').onclick = () => download('drift-sessions.csv', L.csv(data.sessions), 'text/csv;charset=utf-8');
  $('export').onclick = () => download('drift-backup.json', L.backup(data), 'application/json');
  $('import').onclick = () => $('file').click();
  $('file').onchange = async event => {
    const input = event.target, file = input.files[0];
    if (!file) return;
    input.value = '';
    $('fileError').textContent = '';
    try {
      const parsed = L.parseBackup(await file.text());
      ask('Restore backup?', 'Replace all settings, mixes and sessions with this backup and reset the timer?', () => replaceData(parsed));
    } catch (err) {
      $('fileError').textContent = err instanceof DOMException ? 'This file could not be opened.' : err.message;
    }
  };
  function activeLink() {
    let current = '#studio';
    const edge = document.querySelector('header').offsetHeight + 40;
    if ($('insights').getBoundingClientRect().top < edge) current = '#insights';
    const bottom = scrollY > 0 && Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight;
    if (bottom && location.hash === '#insights') current = '#insights';
    if ($('history').getBoundingClientRect().top < edge || (bottom && location.hash === '#history')) current = '#history';
    all('nav a').forEach(a => {
      if (a.hash === current) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', activeLink, {passive: true});
  window.addEventListener('hashchange', activeLink);
  function init(phase) {
    page = 0;
    showTheme();
    customButtons();
    showMixer();
    renderStats();
    setupTimer(phase);
    activeLink();
  }
  init(params.get('phase') === 'break' ? 'short' : 'focus');
})();

// The demo templates use escaped text and a small set of HTML and SVG elements.
// Build only those elements. Text and attribute values never go through an HTML sink.
function demoNodes(markup) {
  const root = document.createDocumentFragment();
  const entities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", '#39':"'", '#x27':"'", nbsp:'\u00a0'};
  const decode = value => value.replace(/&(amp|lt|gt|quot|apos|#39|#x27|nbsp);/g, (_, key) => entities[key]);
  const html = new Set('a article b br button details div fieldset footer form h1 h2 h3 h4 h5 h6 hr i input label legend li option output p section select small span strong summary table tbody td textarea th thead time tr ul'.split(' '));
  const svg = new Set('svg circle defs ellipse g line linearGradient path pattern polygon polyline radialGradient rect stop text title use'.split(' '));
  const attrs = new Set(('id class title role type value name for min max step maxlength tabindex placeholder rows inputmode pattern colspan draggable rel target required selected checked disabled autofocus hidden readonly autocomplete spellcheck multiple open datetime alt list ' +
    'cx cy d fill fill-opacity fill-rule font-family font-size font-weight height lengthAdjust letter-spacing offset opacity patternUnits points preserveAspectRatio r rx ry stop-color stop-opacity stroke stroke-dasharray stroke-linecap stroke-linejoin stroke-opacity stroke-width text-anchor textLength transform vector-effect viewBox width x x1 x2 y y1 y2').split(' '));
  let node = root;
  for (const part of markup.matchAll(/<(\/?)(\w+)((?:"[^"]*"|'[^']*'|[^"'<>])*)>|[^<]+|</g)) {
    const [text, end, tag, fields] = part;
    if (!tag) {
      node.append(document.createTextNode(decode(text)));
      continue;
    }
    if (end) {
      if (node.localName === tag) node = node.parentNode;
      continue;
    }
    if (!html.has(tag) && !svg.has(tag)) continue;
    const el = svg.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    for (const [, key, raw] of fields.matchAll(/([\w-]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)) {
      const value = decode(raw ? (/^['"]/.test(raw) ? raw.slice(1,-1) : raw) : '');
      if (key === 'href') {
        if (/^#[\w-]+$/.test(value) || (tag === 'a' && /^(?:https?:\/\/|mailto:|tel:)/i.test(value))) el.setAttribute(key, value);
      } else if (key === 'style') {
        for (const rule of value.split(';')) {
          const [property, color] = rule.split(':');
          if (/^(?:color|background|width|--(?:mix|color|tone|habit))$/.test(property) && /^(?:var\(--[\w-]+\)|[#\w.%-]+)$/.test(color)) el.style.setProperty(property, color);
        }
      } else if (attrs.has(key) || /^(?:data|aria)-/.test(key)) {
        if ((key === 'fill' || key === 'stroke') && !/^(?:url\(#[\w-]+\)|var\(--[\w-]+\)|[#\w.%-]+|rgba?\([\d., %]+\))$/.test(value)) continue;
        el.setAttribute(key, value);
      }
    }
    node.append(el);
    if (!['input','br','hr'].includes(tag) && !fields.trimEnd().endsWith('/')) node = el;
  }
  return root;
}
