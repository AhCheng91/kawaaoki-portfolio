(() => {
  'use strict';

  const core = window.CronLoom;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const cron = $('cron'), natural = $('natural'), from = $('from'), count = $('count'), second = $('second');
  const presets = [...document.querySelectorAll('[data-cron]')];
  const sample = presets[3].dataset.cron;
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const dateFormat = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric', year:'numeric' });
  const shortDate = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric' });
  const number = n => String(n).padStart(2, '0');
  let toastTimer, preference, schedule;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function svg(tag, attributes) {
    const node = document.createElementNS($('strip').namespaceURI, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  // The two bands are drawn as individual threads so they scale with the panel.
  function drawThreads() {
    const strands = $('strands');
    for (let i = 0; i < 29; i++) {
      const t = i / 28;
      const d = 'M 235 ' + (142 - 50*t) +
        ' C 416 ' + (183 - 50*t) + ' 440 ' + (-67 + 148*t) + ' 550 ' + (58 + 31*t) +
        ' S 669 ' + (166 - 92*t) + ' 758 ' + (-28 + 68*t);
      strands.append(svg('path', { d, opacity: .47, 'stroke-width': .9 }));
    }
    for (let i = 0; i < 19; i++) {
      const t = i / 18;
      const d = 'M 330 ' + (148 - 20*t) + ' C 485 ' + (178 - 8*t) +
        ' 520 ' + (95 - 160*t) + ' 645 ' + (22 + 52*t) + ' S 745 ' + (125 - 70*t) + ' 790 8';
      strands.append(svg('path', { d, opacity: .35, 'stroke-width': .95 }));
    }
  }
  function setTheme() {
    const dark = preference ? preference === 'dark' : systemTheme.matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('theme').setAttribute('aria-pressed', String(dark));
    $('theme').title = 'Switch to ' + (dark ? 'light' : 'dark') + ' theme';
  }
  try { preference = localStorage.getItem('cronloom-theme'); } catch {}
  if (['light','dark'].includes(params.get('theme'))) preference = params.get('theme');
  setTheme();
  systemTheme.addEventListener('change', setTheme);
  $('theme').addEventListener('click', () => {
    preference = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('cronloom-theme', preference); } catch {}
    setTheme();
  });
  $('open-guide').addEventListener('click', () => $('guide').showModal());

  function drawFields(fields) {
    const values = element('tr', ''), meanings = element('tr', '');
    for (const field of fields) {
      values.append(element('td', field.source));
      meanings.append(element('td', field.meaning));
    }
    $('breakdown').replaceChildren(values, meanings);
  }
  function drawActivity(days) {
    const strip = $('strip'), ticks = $('ticks');
    strip.replaceChildren();
    ticks.replaceChildren();
    strip.setAttribute('aria-label', days.filter(day => day.active).length + ' active days out of 30 starting ' + days[0].date);
    days.forEach(({ active, date, weekday }, i) => {
      const rect = svg('rect', {
        x: (i * 100 / 30) + '%', y: 0, width: '2.82%', height: '100%', rx: '0.48%', ry: 4,
        class: active ? 'active' : 'idle'
      });
      const title = svg('title', {});
      title.textContent = weekday + ', ' + date + (active ? ' · Active' : ' · Idle');
      rect.append(title);
      strip.append(rect);
      if ([0,7,14,21,29].includes(i)) {
        const mark = element('span', shortDate.format(core.parseDate(date)));
        if (i === 29) mark.style.right = '0';
        else mark.style.left = (i ? (i + .5) / 30 * 100 : 0) + '%';
        ticks.append(mark);
      }
    });
  }
  function showRuns(runs) {
    const rows = runs.map(({ timestamp, weekday, relative }, i) => {
      const row = element('li', '');
      const date = element('time', dateFormat.format(core.parseDate(timestamp)), 'run-date');
      date.dateTime = timestamp;
      row.append(element('span', number(i + 1), 'number'), element('span', weekday, 'day'),
        date, element('span', timestamp.slice(11,16), 'run-time'), element('span', relative, 'relative'));
      return row;
    });
    $('runs').replaceChildren(...rows);
  }
  function render(syncText = false) {
    const result = core.validateCron(cron.value);
    schedule = result.valid ? result : null;
    $('comparison').replaceChildren();
    second.removeAttribute('aria-invalid');
    cron.classList.toggle('long', cron.value.length > 15);
    cron.setAttribute('aria-invalid', String(!result.valid));
    $('validity').classList.toggle('error', !result.valid);
    $('state-icon').setAttribute('href', result.valid ? '#i-check' : '#i-error');
    $('state-label').textContent = result.valid ? 'Valid' : 'Invalid';
    $('cron-error').textContent = result.error || '';
    $('copy').disabled = !result.valid;
    if (syncText) {
      natural.value = '';
      clearTranslation();
    }
    for (const preset of presets) {
      const active = preset.dataset.cron === result.cron;
      preset.setAttribute('aria-pressed', String(active));
      if (active && syncText) natural.value = preset.dataset.text;
    }
    const explanation = schedule ? core.explain(schedule) : 'Check your cron expression';
    $('explanation').textContent = explanation;
    $('explanation').parentElement.classList.toggle('dense', explanation.length > 28);
    $('details').hidden = !schedule;
    if (schedule) drawFields(schedule.fields);
    const validDate = Boolean(from.value && from.validity.valid);
    $('start-error').textContent = validDate ? '' : 'Choose a valid starting date and time.';
    $('compare').disabled = !schedule || !validDate;
    $('activity-block').hidden = !validDate;
    $('runs-heading').textContent = count.value === '1' ? 'Next run' : 'Next ' + count.value + ' runs';
    $('runs-status').textContent = '';
    $('runs').replaceChildren();
    if (!schedule || !validDate) {
      $('runs-status').textContent = !schedule ? 'Enter a valid expression to preview upcoming runs.' :
        'Choose a start time to preview upcoming runs.';
      return;
    }
    try {
      const zone = new Intl.DateTimeFormat('en-US', { timeZoneName:'short' })
        .formatToParts(core.parseDate(from.value)).find(part => part.type === 'timeZoneName').value;
      $('timezone').textContent = 'Local time (' + zone + ')';
      drawActivity(core.activity(schedule, from.value));
      showRuns(core.nextRuns(schedule, from.value, count.value));
    } catch (e) {
      $('runs-status').textContent = e.message;
      if (e.field === 'Start') {
        $('activity-block').hidden = true;
        $('start-error').textContent = e.message;
        $('compare').disabled = true;
      }
    }
  }
  function clearTranslation() {
    $('translation').textContent = '';
    natural.removeAttribute('aria-invalid');
  }
  natural.addEventListener('input', clearTranslation);
  $('translate-form').addEventListener('submit', event => {
    event.preventDefault();
    const result = core.translate(natural.value);
    if (!result.matched) {
      natural.setAttribute('aria-invalid', 'true');
      $('translation').textContent = result.error;
      return;
    }
    clearTranslation();
    cron.value = result.cron;
    render();
    notify('Translated ✓');
  });
  cron.addEventListener('input', () => render(true));
  from.addEventListener('input', () => render());
  count.addEventListener('change', () => render());
  for (const preset of presets) preset.addEventListener('click', () => {
    cron.value = preset.dataset.cron;
    render(true);
  });

  second.addEventListener('input', () => {
    second.removeAttribute('aria-invalid');
    $('comparison').replaceChildren();
  });
  $('compare-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!schedule) return;
    const area = $('comparison');
    area.replaceChildren();
    try {
      const { collisions, near } = core.conflicts(schedule, second.value, from.value);
      if (!collisions.length) area.append(element('p', 'No collisions in the next 30 days.', 'clear'));
      else {
        const list = element('ol', '');
        for (const time of collisions) list.append(element('li', time.slice(0,16).replace('T','  ')));
        area.append(element('p', 'Shared run times in the next 30 days (up to 10)', 'warning'), list);
      }
      if (near) area.append(element('p', 'Nearby runs are ' + near.minutes +
        (near.minutes === 1 ? ' minute' : ' minutes') + ' apart on ' + near.first.slice(0,10) + '.', 'info'));
    } catch (e) {
      second.setAttribute('aria-invalid', 'true');
      area.append(element('p', e.message, 'warning'));
    }
  });

  function notify(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 2100);
  }
  $('copy').addEventListener('click', async () => {
    const value = cron.value.trim();
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      cron.focus();
      cron.select();
      if (!document.execCommand('copy')) {
        notify('Select Copy in your browser menu');
        return;
      }
    }
    notify('Copied ✓');
  });

  function now() {
    const date = new Date();
    return [date.getFullYear(), number(date.getMonth()+1), number(date.getDate())].join('-') +
      'T' + number(date.getHours()) + ':' + number(date.getMinutes());
  }
  function initialize(query) {
    cron.value = query.get('cron') ?? sample;
    from.value = query.get('from') ?? now();
    count.value = query.get('count') ?? '10';
    if (!count.value) count.value = '10';
    second.value = '0 9 * * 1-5';
    render(true);
  }
  for (let i = 1; i <= 100; i++) count.add(new Option(String(i), String(i)));
  $('reset').addEventListener('click', () => {
    initialize(new URLSearchParams());
    notify('Schedule reset');
  });
  drawThreads();
  initialize(params);
})();
