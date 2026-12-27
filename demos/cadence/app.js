(function () {
  'use strict';
  const L = window.CadenceLogic;
  const $ = id => document.getElementById(id);
  const icon = name => '<svg class="icon" aria-hidden="true"><use href="#' + name + '"/></svg>';
  const days = n => n + (n === 1 ? ' day' : ' days');
  const params = new URLSearchParams(location.search);
  const preview = params.get('demo') === '1';
  const fixed = L.parseDay(params.get('date')) ? params.get('date') : null;
  const dayAt = ms => fixed || L.localDay(new Date(ms));
  const systemTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const themeOverride = ['light', 'dark'].includes(params.get('theme')) ? params.get('theme') : null;
  let store;
  try { if (!preview) store = localStorage; } catch { /* Use the in-memory copy. */ }
  const db = L.storage(store);
  let today = dayAt(Date.now()), selected = today, range = 365;
  let data = preview ? L.sample(today, systemTheme) : db.load(L.sample(today, systemTheme));
  let theme = themeOverride || data.theme;
  let timer = L.makeTimer(data.settings);
  let editing = null, color = L.COLORS[0], metrics, popup, noticeHandle;
  let mapData, weekData;

  function save() {
    if (!preview) $('warning').hidden = db.save(data);
  }
  function notify(message, undo) {
    clearTimeout(noticeHandle);
    const toast = $('toast');
    toast.textContent = message;
    toast.hidden = false;
    if (undo) {
      const button = document.createElement('button');
      button.textContent = 'Undo';
      button.onclick = () => { toast.hidden = true; undo(); };
      toast.append(button);
    }
    noticeHandle = setTimeout(() => { toast.hidden = true; }, undo ? 12000 : 4200);
  }
  function applyTheme() {
    document.documentElement.dataset.theme = theme;
    $('themeButton').setAttribute('aria-pressed', theme === 'dark');
    $('themeButton').replaceChildren(demoNodes(icon(theme === 'dark' ? 'sun' : 'moon')));
  }
  $('themeButton').onclick = () => {
    theme = theme === 'light' ? 'dark' : 'light';
    data.theme = theme;
    applyTheme();
    save();
  };

  function closeMenu(returnFocus = false) {
    if (!popup) return;
    popup.menu.hidden = true;
    popup.button.setAttribute('aria-expanded', false);
    if (returnFocus) popup.button.focus({ preventScroll: true });
    popup = null;
  }
  function toggleMenu(button, menu) {
    const opening = menu.hidden;
    closeMenu();
    if (!opening) return;
    popup = { button, menu };
    menu.hidden = false;
    button.setAttribute('aria-expanded', true);
    menu.classList.remove('above');
    if (menu !== $('dataMenu') && menu.getBoundingClientRect().bottom > innerHeight) menu.classList.add('above');
  }
  $('dataButton').onclick = () => toggleMenu($('dataButton'), $('dataMenu'));
  document.addEventListener('click', event => {
    if (popup && !popup.button.contains(event.target)) closeMenu();
  });
  document.addEventListener('focusin', event => {
    if (popup && !popup.button.contains(event.target) && !popup.menu.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (popup) closeMenu(true);
    else if (editing && !document.querySelector('dialog[open]')) cancelEdit();
  });
  function confirmChange(title, message, label, action) {
    closeMenu(true);
    $('confirmTitle').textContent = title;
    $('confirmText').textContent = message;
    $('confirmAction').textContent = label;
    $('confirmAction').onclick = () => { $('confirmDialog').close(); action(); };
    $('confirmDialog').showModal();
  }
  $('cancelAction').onclick = () => $('confirmDialog').close();

  function heading() {
    const view = $('main').dataset.view;
    const isToday = selected === today;
    const relative = isToday ? 'Today' : selected === L.addDays(today, -1) ? 'Yesterday' : 'Check-ins';
    $('heading').textContent = view === 'overview' ? relative : view === 'focus' ? 'Focus' : 'Insights';
    $('dateText').textContent = L.dateLabel(selected, true);
    $('next').disabled = isToday;
    $('today').hidden = isToday;
  }
  function goTo(date) {
    if (date > today || !L.parseDay(date)) return;
    selected = date;
    heading();
    renderHabits();
  }
  $('previous').onclick = () => goTo(L.addDays(selected, -1));
  $('next').onclick = () => goTo(L.addDays(selected, 1));
  $('today').onclick = () => { goTo(today); $('previous').focus(); };
  document.querySelectorAll('[data-page]').forEach(button => {
    button.onclick = () => {
      document.querySelectorAll('[data-page]').forEach(item => item.removeAttribute('aria-current'));
      button.setAttribute('aria-current', 'page');
      $('main').dataset.view = button.dataset.page;
      heading();
      drawBars();
      drawMap(true);
    };
  });

  function mark(h) {
    return '<span class="habit-mark" style="--habit:var(--' + h.color + ')">' + icon(h.icon) + '</span>';
  }
  function renderHabits() {
    const stats = L.dayStats(data.habits, data.history, selected);
    $('doneText').textContent = stats.done + ' of ' + stats.total + ' done';
    $('progress').style.width = stats.percent + '%';
    $('bestText').textContent = days(metrics.best);
    const list = $('habitList');
    const form = $('habitForm');
    if (list.contains(form)) $('addDialog').append(form);
    list.replaceChildren();
    if (!stats.total) {
      list.replaceChildren(demoNodes('<div class="empty"><strong>Start with one small habit</strong>Add something you’d like to do each day.</div>'));
    }
    for (const h of metrics.rows) {
      if (editing === h.id) { list.append(form); continue; }
      const row = document.createElement('div');
      row.className = 'habit-row';
      row.dataset.testid = 'habit-row';
      const checked = !!data.history[selected]?.includes(h.id);
      row.replaceChildren(demoNodes(mark(h) +
        '<div class="habit-label"></div>' +
        '<span class="streak' + (h.current ? '' : ' inactive') + '" data-testid="current-streak">' +
          icon('fire') + days(h.current) + '</span>' +
        '<button class="checkin" data-testid="check-in"><span>' + icon('check') + '</span></button>' +
        '<button class="more" data-testid="habit-menu" aria-expanded="false">' + icon('dots') + '</button>' +
        '<div class="popover" hidden><button data-testid="edit-habit">' + icon('edit') + 'Edit habit</button>' +
        '<button class="danger" data-testid="delete-habit">' + icon('trash') + 'Delete habit</button></div>'));
      const label = row.querySelector('.habit-label');
      label.textContent = h.name;
      if (h.note) {
        const note = document.createElement('small');
        note.textContent = h.note;
        label.append(note);
      }
      const tip = 'Current streak: ' + days(h.current) + ' · Longest: ' + days(h.longest);
      row.querySelector('.streak').title = tip;
      row.querySelector('.streak').setAttribute('aria-label', tip);
      const [toggle, menuButton, edit, remove] = row.querySelectorAll('button');
      toggle.setAttribute('aria-label', h.name + ' on ' + L.dateLabel(selected));
      toggle.setAttribute('aria-pressed', checked);
      toggle.onclick = () => {
        data.history = L.changeCheck(data.history, selected, h.id, !checked, today);
        const index = data.habits.findIndex(item => item.id === h.id);
        refresh();
        list.children[index].querySelector('.checkin').focus({ preventScroll: true });
      };
      menuButton.setAttribute('aria-label', 'Options for ' + h.name);
      menuButton.onclick = () => toggleMenu(menuButton, row.querySelector('.popover'));
      edit.onclick = () => openEditor(h);
      remove.onclick = () => confirmChange('Delete habit?', '“' + h.name + '” and all its check-ins will be removed.', 'Delete habit', () => {
        data.habits = data.habits.filter(item => item.id !== h.id);
        for (const day of Object.keys(data.history)) data.history[day] = data.history[day].filter(id => id !== h.id);
        refresh();
        notify('Habit deleted.');
      });
      list.append(row);
    }
  }
  function renderPerformance() {
    const table = $('performance');
    table.replaceChildren(demoNodes('<div class="performance-row"><span>Habit</span><span>Current</span><span>Longest</span><span>7 days</span></div>'));
    for (const h of metrics.rows) {
      const row = document.createElement('div');
      const total = weekData.days.filter(d => data.history[d.date]?.includes(h.id)).length;
      row.className = 'performance-row';
      row.replaceChildren(demoNodes('<strong>' + mark(h) + '</strong><span>' + days(h.current) + '</span>' +
        '<span data-testid="longest-streak">' + days(h.longest) + '</span><span>' + Math.round(total / 7 * 100) + '%</span>'));
      row.querySelector('strong').append(h.name);
      table.append(row);
    }
    if (!metrics.rows.length) table.replaceChildren(demoNodes('<p class="empty">Add a habit in Overview to start tracking streaks.</p>'));
  }
  function selectColor(value) {
    color = value;
    for (const swatch of $('swatches').children) swatch.setAttribute('aria-pressed', swatch.dataset.color === color);
  }
  for (const value of L.COLORS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.color = value;
    button.dataset.testid = 'color-' + value;
    button.style.setProperty('--habit', 'var(--' + value + ')');
    button.setAttribute('aria-label', value);
    button.title = value;
    button.replaceChildren(demoNodes(icon('check')));
    button.onclick = () => selectColor(value);
    $('swatches').append(button);
  }
  function openEditor(h) {
    closeMenu();
    editing = h?.id || null;
    $('habitName').value = h?.name || '';
    $('habitNote').value = h?.note || '';
    $('habitError').textContent = '';
    $('saveHabit').textContent = h ? 'Save changes' : 'Add habit';
    selectColor(h?.color || L.COLORS[data.habits.length % L.COLORS.length]);
    renderHabits();
    if (!editing) $('addDialog').showModal();
    $('habitName').focus();
  }
  function cancelEdit() {
    const index = data.habits.findIndex(h => h.id === editing);
    editing = null;
    if ($('addDialog').open) $('addDialog').close();
    else {
      renderHabits();
      $('habitList').children[index]?.querySelector('.more').focus();
    }
  }
  $('addHabit').onclick = () => openEditor();
  $('cancelHabit').onclick = cancelEdit;
  $('habitForm').onsubmit = event => {
    event.preventDefault();
    const name = $('habitName').value.trim(), note = $('habitNote').value.trim();
    let message = '';
    if (!L.validName(name)) message = 'Enter a habit name of 1–60 characters.';
    else if (data.habits.some(h => h.id !== editing && h.name.toLowerCase() === name.toLowerCase())) {
      message = 'You already have a habit with that name.';
    }
    if (message) {
      $('habitError').textContent = message;
      $('habitName').focus();
      return;
    }
    const old = data.habits.find(h => h.id === editing);
    if (old) Object.assign(old, { name, note, color });
    else {
      let n = data.habits.length;
      while (data.habits.some(h => h.id === 'h' + n)) n++;
      data.habits.push({ id: 'h' + n, name, note, color, icon: 'target' });
      $('addDialog').close();
    }
    editing = null;
    refresh();
    if (old) $('habitList').children[data.habits.indexOf(old)].querySelector('.more').focus({ preventScroll: true });
    notify(old ? 'Changes saved.' : 'Habit added.');
  };

  function barSVG(stats, width, height) {
    const step = width / 7, baseline = height - 24, maxHeight = baseline - 23;
    const w = Math.min(38, step * .55);
    const rules = [0, .5, 1].map(n => {
      const y = baseline - maxHeight * n;
      return '<line x1="0" x2="' + width + '" y1="' + y + '" y2="' + y + '"/>';
    }).join('');
    const bars = stats.days.map((d, i) => {
      const x = step * (i + .5), h = maxHeight * d.percent / 100, y = baseline - h;
      const r = Math.min(6, h);
      const fill = i === 6 ? 'var(--bar-today)' : 'url(#barFill)';
      return `<g><title>${L.dateLabel(d.date)} — ${d.percent}%</title>
        <path d="M${x-w/2} ${baseline}V${y+r}q0 ${-r} ${r} ${-r}h${w-2*r}q${r} 0 ${r} ${r}V${baseline}Z" fill="${fill}"/>
        <text x="${x}" y="${y-8}" class="rate${i === 6 ? ' now' : ''}">${d.percent}%</text>
        <text x="${x}" y="${height-3}" class="${i === 6 ? 'now' : ''}">${d.label}</text></g>`;
    }).join('');
    return `<svg role="img" aria-label="Last seven days: ${stats.days.map(d => d.label + ' ' + d.percent + '%').join(', ')}" text-anchor="middle" viewBox="0 0 ${width} ${height}">
      <defs><linearGradient id="barFill" x2="0" y2="1"><stop stop-color="var(--bar-top)"/><stop offset="1" stop-color="var(--bar)"/></linearGradient></defs>
      ${rules}${bars}</svg>`;
  }
  function mapSVG(grid, width, height) {
    const top = 22, gutter = 37;
    const step = (width - gutter) / grid.columns, pitch = (height - top) / 7;
    const gap = Math.min(4, step * .2);
    const labels = grid.months.map(m =>
      `<text x="${Math.min(width - 26, gutter + m.col * step)}" y="12">${m.text}</text>`).join('');
    const weekdays = [0, 2, 4, 6].map(i =>
      `<text x="0" y="${top + (i+.5)*pitch + 3}">${L.DAYS[i].slice(0, 3)}</text>`).join('');
    const cells = grid.cells.map(c => {
      const fill = c.future ? 'none' : 'var(--level' + c.level + ')';
      const outline = c.future ? ' stroke="var(--control)" stroke-dasharray="3 2"' : '';
      return `<rect x="${gutter + c.col*step + .5}" y="${top + c.row*pitch + .5}" width="${step-gap}" height="${pitch-3}" rx="3" fill="${fill}"${outline}><title>${c.title}</title></rect>`;
    }).join('');
    return `<svg aria-hidden="true" class="weekday-axis" width="${gutter}" height="${height}">${weekdays}</svg>
      <svg role="img" aria-label="Habit completion from ${grid.first} through ${grid.last}" width="${width}" height="${height}">${labels}${cells}</svg>`;
  }
  function drawBars() {
    const el = $('bars');
    if (weekData && el.clientWidth) el.replaceChildren(demoNodes(barSVG(weekData, el.clientWidth, el.clientHeight)));
  }
  function drawMap(scroll = false) {
    const el = $('map');
    if (!mapData || !el.clientWidth) return;
    el.replaceChildren(demoNodes(mapSVG(mapData, el.clientWidth, el.clientHeight)));
    if (scroll) $('mapScroll').scrollLeft = el.clientWidth;
  }
  function updateMap(scroll) {
    mapData = L.heatmap(data.habits, data.history, today, range);
    $('mapScroll').parentElement.classList.toggle('short', range === 90);
    $('rangeStats').hidden = range !== 90;
    if (range === 90) {
      const total = mapData.cells.reduce((n, c) => n + c.done, 0);
      const perfect = mapData.cells.filter(c => c.level === 4).length;
      const average = data.habits.length ? Math.round(total * 100 / (90 * data.habits.length)) : 0;
      $('rangeStats').replaceChildren(demoNodes(`<div><strong>${average}%</strong>90-day average</div>
        <div><strong>${perfect}</strong>Perfect days</div><div><strong>${total}</strong>Check-ins</div>`));
    }
    $('annual').setAttribute('aria-pressed', range === 365);
    $('quarter').setAttribute('aria-pressed', range === 90);
    drawMap(scroll);
  }
  $('annual').onclick = () => { range = 365; updateMap(true); };
  $('quarter').onclick = () => { range = 90; updateMap(true); };
  new ResizeObserver(drawBars).observe($('bars'));
  new ResizeObserver(() => drawMap(true)).observe($('mapScroll'));

  function refresh(persist = true) {
    if (persist) save();
    heading();
    metrics = L.streaks(data.habits, data.history, today);
    weekData = L.weekly(data.habits, data.history, today);
    $('average').textContent = weekData.average + '% avg';
    renderHabits();
    renderPerformance();
    drawBars();
    updateMap(false);
  }

  function renderTimer(full = true) {
    const time = L.clockText(timer.left);
    if ($('countdown').textContent !== time) $('countdown').textContent = time;
    const percent = Math.max(0, 100 * (1 - timer.left / (timer[timer.mode] * 60000)));
    $('elapsed').firstElementChild.style.width = percent + '%';
    $('elapsed').setAttribute('aria-valuenow', Math.floor(percent));
    if (!full) return;
    const count = timer.sessions[today] || 0;
    $('sessionCount').textContent = count + (count === 1 ? ' session' : ' sessions') + ' today';
    $('timerTitle').textContent = timer.mode === 'focus' ? 'Focus timer' : 'Break timer';
    const running = timer.status === 'running';
    const action = running ? 'Pause' : timer.status === 'paused' ? 'Resume' : 'Start ' + timer.mode;
    $('start').replaceChildren(demoNodes(icon(running ? 'pause' : 'play') + action));
    $('modeButtons').replaceChildren(demoNodes(['focus', 'break'].map(mode =>
      `<button data-mode="${mode}" aria-pressed="${timer.mode === mode}">${mode === 'focus' ? 'Focus' : 'Break'} · ${timer[mode]} min</button>`
    ).join('')));
    $('focusTip').textContent = timer.mode === 'focus' ?
      'When focus ends, your session counts toward today’s total. Start your break when you’re ready.' :
      'Take a breather. The next focus interval will be ready when your break ends.';
  }
  function dispatch(event) {
    const now = Date.now(), day = dayAt(now);
    const changedDay = day !== today;
    if (changedDay) {
      if (selected === today) selected = day;
      today = day;
      refresh(false);
    }
    if (event === 'tick' && timer.status !== 'running' && !changedDay) return;
    const before = timer;
    timer = L.advance(timer, event, now, dayAt(timer.until ?? now));
    const finished = before.status === 'running' && now >= before.until;
    if (finished) {
      data.settings.sessions = timer.sessions;
      save();
      notify(before.mode === 'focus' ? 'Focus session complete. Time for a break!' : 'Break complete. Ready to focus?');
    }
    renderTimer(event !== 'tick' || finished || changedDay);
  }
  $('start').onclick = () => dispatch(timer.status === 'running' ? 'pause' : 'start');
  $('reset').onclick = () => dispatch('reset');
  $('modeButtons').onclick = event => {
    const mode = event.target.dataset.mode;
    if (!mode || mode === timer.mode) return;
    if (timer.status === 'idle') dispatch(mode);
    else confirmChange('Switch timer?', 'This will discard the current interval.', 'Switch', () => dispatch(mode));
  };
  const lengths = { focus: [15, 25, 50], break: [5, 10] };
  function presets(mode, container) {
    const input = document.createElement('input');
    input.type = 'number';
    input.min = 1;
    input.max = 120;
    input.value = timer[mode];
    input.setAttribute('aria-label', 'Custom ' + mode + ' minutes');
    input.dataset.testid = mode + '-minutes';
    input.name = mode;
    const update = () => {
      for (const option of container.querySelectorAll('button')) {
        option.setAttribute('aria-pressed', input.value === option.textContent);
      }
    };
    container.replaceChildren();
    for (const number of lengths[mode]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = number;
      button.dataset.testid = mode + '-' + number;
      button.onclick = () => { input.value = number; update(); };
      container.append(button);
    }
    input.oninput = update;
    container.append(input);
    update();
  }
  $('timerSettings').onclick = () => {
    presets('focus', $('focusPresets'));
    presets('break', $('breakPresets'));
    $('timeError').textContent = '';
    $('settingsDialog').showModal();
  };
  $('cancelSettings').onclick = () => $('settingsDialog').close();
  $('timeForm').onsubmit = event => {
    event.preventDefault();
    const values = new FormData(event.target);
    const focus = Number(values.get('focus')), rest = Number(values.get('break'));
    if (focus !== L.clampMinutes(focus) || rest !== L.clampMinutes(rest)) {
      $('timeError').textContent = 'Use whole numbers from 1 to 120 minutes.';
      return;
    }
    dispatch('tick');
    data.settings = { focus, break: rest, sessions: timer.sessions };
    timer = L.makeTimer(data.settings, timer.mode);
    save();
    renderTimer();
    $('settingsDialog').close();
  };
  setInterval(() => dispatch('tick'), 250);
  document.addEventListener('visibilitychange', () => dispatch('tick'));

  function download(content, type, extension) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([content], { type }));
    link.download = 'cadence-' + today + '.' + extension;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    closeMenu(true);
  }
  $('exportJson').onclick = () => download(L.backup({ ...data, theme }), 'application/json', 'json');
  $('exportCsv').onclick = () => download(L.toCSV(data), 'text/csv;charset=utf-8', 'csv');
  function chooseFile(kind) {
    closeMenu(true);
    const file = $('importFile');
    file.value = '';
    file.accept = '.' + kind;
    file.click();
  }
  $('importJson').onclick = () => chooseFile('json');
  $('importCsv').onclick = () => chooseFile('csv');
  function replaceData(next) {
    editing = null;
    data = next;
    theme = next.theme;
    selected = today;
    timer = L.makeTimer(data.settings);
    applyTheme();
    renderTimer();
    refresh();
  }
  $('importFile').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    const json = event.target.accept === '.json';
    try {
      const text = await file.text();
      if (json) {
        const next = L.restore(text);
        confirmChange('Restore backup?', 'Replace your habits, check-ins and settings with the ' + next.habits.length +
          ' habits and ' + Object.keys(next.history).length + ' days in this backup?', 'Restore', () => {
          replaceData(next);
          notify('Backup restored.');
        });
      } else {
        const result = L.mergeCSV(text, data, today);
        data.history = result.history;
        refresh();
        notify(result.merged + ' rows imported · ' + result.skipped + ' skipped.' +
          (result.skipped ? ' Check dates, habit names and values.' : ''));
      }
    } catch (error) { notify(error.message || 'Could not read the selected file.'); }
  };
  $('loadSample').onclick = () => {
    const previous = data;
    replaceData(L.sample(today, theme));
    notify('Sample data loaded.', () => replaceData(previous));
  };
  $('clearAll').onclick = () => confirmChange('Clear all data?', 'This removes your habits, history, settings and focus totals. Export a backup first if you want to keep them.', 'Clear all', () => {
    replaceData(L.empty(systemTheme));
    notify('Data cleared.');
  });
  applyTheme();
  refresh();
  renderTimer();
  drawMap(true);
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
