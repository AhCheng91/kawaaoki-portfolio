(() => {
  'use strict';
  const core = window.RateCraft;
  const byId = id => document.getElementById(id);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const params = new URLSearchParams(location.search);
  const form = byId('setup-form');
  const algo = byId('algo');
  const pattern = byId('pattern');
  const seed = byId('seed');
  const rate = byId('rate');
  const burst = byId('burst');
  const limit = byId('limit');
  const period = byId('window');
  const duration = byId('duration');
  const offsets = byId('offsets');
  const tabs = all('[data-target]');
  const descriptions = {
    'permit-bucket': 'Permits refill at a steady rate, up to the burst capacity. Each request uses one.',
    'leaky-bucket': 'Requests enter a queue that drains at a fixed rate. A full queue rejects arrivals.',
    'fixed-window': 'Counts requests in fixed time windows. The count resets at each boundary.',
    'sliding-log': 'Counts accepted timestamps inside the trailing window for an exact limit.',
    'sliding-counter': 'Weights the previous window by its overlap with the current trailing window.'
  };
  const presets = {
    public: { algo: 'permit-bucket', rate: 10, burst: 20, pattern: 'bursty' },
    login: { algo: 'sliding-log', limit: 5, window: 60, pattern: 'bursty' },
    webhook: { algo: 'permit-bucket', rate: 30, burst: 60, pattern: 'spiky' },
    internal: { algo: 'leaky-bucket', rate: 2, burst: 4, pattern: 'ramp' }
  };
  const filenames = { nginx: 'nginx.conf', express: 'rate-limit.cjs', cloudflare: 'rules.json', js: 'limiter.mjs', curl: 'test-local.sh' };
  const notes = {
    nginx: 'Nginx uses leaky-bucket accounting. Burst counts excess requests. Place each directive in the indicated context.',
    express: 'CommonJS middleware with per-process state. Review proxy trust before using client IP addresses.',
    cloudflare: 'Dashboard-style rules for /api/. Check available periods, actions and mitigation timeouts on your plan.',
    js: 'Import create and tryRequest in an ES module. Keep one state per client and pass time in seconds.',
    curl: 'This shell loop targets a service on port 8080. Run it locally to inspect response headers.'
  };
  const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const svgIcon = name => '<svg class="ico" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const isBucket = id => id.endsWith('-bucket');
  let result, target = 'nginx', source, noticeTimer;
  let comparing = false;

  function theme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    byId('theme').setAttribute('aria-pressed', String(dark));
    byId('theme-icon').setAttribute('href', dark ? '#i-sun' : '#i-moon');
  }
  let saved;
  try { saved = localStorage.getItem('ratecraft.theme'); } catch {}
  theme((params.get('theme') || saved) === 'dark');
  byId('theme').addEventListener('click', () => {
    theme(document.documentElement.dataset.theme !== 'dark');
    try { localStorage.setItem('ratecraft.theme', document.documentElement.dataset.theme); } catch {}
  });
  function notify(message) {
    clearTimeout(noticeTimer);
    const notice = byId('notice');
    notice.hidden = false;
    notice.textContent = message;
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 2000);
  }

  function showControls() {
    const bucket = isBucket(algo.value);
    byId('algo-description').textContent = descriptions[algo.value];
    byId('bucket-fields').hidden = !bucket;
    byId('window-fields').hidden = bucket;
    rate.disabled = burst.disabled = !bucket;
    limit.disabled = period.disabled = bucket;
    const custom = pattern.value === 'custom';
    byId('offset-field').hidden = offsets.disabled = !custom;
    seed.disabled = byId('shuffle').disabled = custom || pattern.value === 'steady';
  }
  function fill(c) {
    algo.value = c.algo;
    pattern.value = c.pattern;
    rate.value = c.rate;
    burst.value = c.burst;
    limit.value = c.limit;
    period.value = c.windowSeconds;
    duration.value = c.durationSeconds;
    seed.value = c.seed;
    offsets.value = c.offsets ? c.offsets.join(', ') : offsets.defaultValue;
    showControls();
  }
  function settings() {
    return {
      algo: algo.value, pattern: pattern.value, duration: duration.value, seed: seed.value || '42',
      offsets: offsets.value,
      ...(isBucket(algo.value) ? { rate: rate.value, burst: burst.value }
        : { limit: limit.value, window: period.value })
    };
  }
  function highlightPreset() {
    const values = settings();
    for (const button of all('[data-preset]')) {
      const match = Object.entries(presets[button.dataset.preset]).every(([name, value]) => values[name] === String(value));
      button.setAttribute('aria-pressed', String(match));
    }
  }
  algo.addEventListener('change', () => {
    if (isBucket(algo.value) && rate.disabled && limit.value && period.value) {
      const equivalent = Number(limit.value) / Number(period.value);
      if (Number(rate.value) !== equivalent) {
        rate.value = equivalent;
        burst.value = limit.value;
      }
    } else if (!isBucket(algo.value) && limit.disabled && rate.value) {
      if (Number(rate.value) !== Number(limit.value) / Number(period.value)) {
        try {
          const c = core.normalize({ rate: rate.value });
          limit.value = c.limit;
          period.value = c.windowSeconds;
        } catch {}
      }
    }
    showControls();
    highlightPreset();
  });
  pattern.addEventListener('change', showControls);
  form.addEventListener('input', highlightPreset);
  byId('shuffle').addEventListener('click', () => {
    seed.value = Math.floor(Math.random() * 1000000);
  });
  for (const button of all('[data-preset]')) {
    button.addEventListener('click', () => {
      fill(core.normalize({ ...presets[button.dataset.preset], duration: duration.value && duration.validity.valid ? duration.value : 120, seed: seed.value && seed.validity.valid && !seed.disabled ? seed.value : 42 }));
      simulate();
    });
  }
  byId('reset').addEventListener('click', () => {
    fill(core.normalize());
    simulate();
    setCompare(false);
    selectTab('nginx');
    notify('Defaults restored');
  });

  // Smooth only the miniature trend previews. The main bars are exact counts.
  function curve(points) {
    return points.map(([x, y], i) => {
      if (!i) return 'M' + x + ' ' + y;
      const [px, py] = points[i - 1];
      const dx = (x - px) / 3;
      const before = points[i - 2] || points[i - 1];
      const after = points[i + 1] || points[i];
      const a = py + (y - before[1]) / 6;
      const b = y - (after[1] - py) / 6;
      return 'C' + (px + dx) + ' ' + a + ' ' + (x - dx) + ' ' + b + ' ' + x + ' ' + y;
    }).join(' ');
  }
  function spark(series, index, color) {
    const values = [];
    for (let i = 0; i < 60; i += 2) values.push((series[i] + series[i + 1]) / 2);
    const high = Math.max(...values);
    const path = curve(values.map((n, i) => [i * 150 / (values.length - 1), 27 - 23 * n / (high || 1)]));
    return '<svg class="spark" viewBox="0 0 150 32" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><linearGradient id="fade' + index + '" x2="0" y2="1"><stop stop-color="' + color +
      '" stop-opacity=".19"/><stop offset="1" stop-color="' + color + '" stop-opacity=".02"/></linearGradient></defs>' +
      '<path d="' + path + ' V34 H0Z" fill="url(#fade' + index + ')"/>' +
      '<path d="' + path + '" stroke="' + color + '" stroke-width="1.6" fill="none" vector-effect="non-scaling-stroke"/></svg>';
  }
  function timeValue(t) {
    return t >= 1 ? [fmt(t), 's'] : [fmt(Math.round(t * 1000)), 'ms'];
  }
  function renderStats(s) {
    const cards = [
      ['Allowed', 'check', '#0bb195', [fmt(s.allowed)], b => b.allowed, 'Accepted requests'],
      ['Blocked', 'ban', '#fa6865', [fmt(s.blocked)], b => b.blocked, 'Rejected requests'],
      ['Block rate', 'percent', '#f49a2d', [(s.blockRate * 100).toFixed(1), '%'], b => b.blocked / (b.allowed + b.blocked || 1), 'Share of requests blocked'],
      ['Peak / 10s', 'zap', '#4584ff', [fmt(s.peak10s)], b => b.rollingRate * Math.min(10, b.end), 'Most accepted in any 10 seconds'],
      ['Max retry', 'clock', '#8e61f4', timeValue(s.maxRetryAfter), b => b.maxRetryAfter, 'Longest retry-after delay'],
      ['P95 gap', 'gap', '#269fce', timeValue(s.p95InterArrival), b => b.p95InterArrival, '95th percentile inter-arrival time']
    ];
    byId('stats').innerHTML = cards.map(([label, icon, color, [value, unit], series, title], i) =>
      '<div class="stat' + (value.length > 5 ? ' dense' : '') + '" style="--accent:' + color + '" title="' + title + '"><h3>' + svgIcon(icon) +
      label + '</h3><div class="value">' + value + (unit ? '<small>' + unit + '</small>' : '') +
      '</div>' + spark(s.timeline.map(series), i, color) + '</div>').join('');
    byId('total').textContent = fmt(s.total);
    byId('concurrency').textContent = fmt(s.suggestedConcurrency);
    byId('summary').textContent = core.names[s.algo] + ', ' + s.config.pattern + '. ' + s.allowed +
      ' allowed, ' + s.blocked + ' blocked, ' + cards[2][3][0] + '% block rate.';
  }

  const chart = byId('timeline');
  const tooltip = byId('tooltip');
  let selected = -1;
  const short = n => n >= 1000 ? Number((n / 1000).toPrecision(3)) + 'k'
    : (n > 0 && n < 0.1 ? Number(n.toPrecision(2)) : fmt(n));
  function binText(i) {
    const bin = result.timeline[i];
    return fmt(bin.start) + '–' + fmt(bin.end) + ' s\nAllowed  ' + fmt(bin.allowed) + '\nBlocked  ' +
      fmt(bin.blocked) + '\nRolling  ' + fmt(bin.rollingRate) + ' req/s';
  }
  function clearBin() {
    tooltip.hidden = true;
    chart.querySelector('.active')?.classList.remove('active');
    selected = -1;
  }
  function focusBin(i) {
    if (i === selected) return;
    clearBin();
    selected = i;
    const rect = chart.querySelector('[data-bin="' + i + '"]');
    if (!rect) return;
    rect.classList.add('active');
    tooltip.textContent = binText(i);
    tooltip.hidden = false;
    const x = Number(rect.getAttribute('x'));
    tooltip.style.left = Math.max(0, x + (i < 30 ? 18 : -tooltip.offsetWidth - 8)) + 'px';
  }
  chart.addEventListener('pointermove', event => {
    const i = event.target.dataset.bin;
    if (i != null) focusBin(Number(i));
    else clearBin();
  });
  chart.addEventListener('pointerleave', clearBin);
  chart.addEventListener('blur', clearBin);
  chart.addEventListener('keydown', event => {
    if (event.key === 'Escape') return clearBin();
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    focusBin(event.key === 'Home' ? 0 : event.key === 'End' ? 59 :
      Math.max(0, Math.min(59, selected + (event.key === 'ArrowRight' ? 1 : -1))));
    byId('summary').textContent = binText(selected);
  });

  function drawChart() {
    if (!result || comparing) return;
    clearBin();
    const bins = result.timeline;
    const width = chart.clientWidth, height = chart.clientHeight;
    if (!width || !height) return;
    const compact = width < 540;
    const bigLabels = result.total >= 10000 || result.config.durationSeconds > 1000;
    const x0 = (compact ? 27 : 38) + (bigLabels ? 12 : 0), y0 = 14;
    const w = width - 2 * x0, h = height - y0 - 37;
    const cell = w / bins.length, bar = cell * (compact ? 0.77 : 0.72);
    const top = Math.max(...bins.map(b => b.allowed + b.blocked), 1);
    const ticks = 4;
    const scale = max => {
      const base = 10 ** Math.floor(Math.log10(max / ticks));
      return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n * base * ticks >= max) * base * ticks;
    };
    const maxCount = Math.max(ticks, scale(top));
    const maxRate = scale(Math.max(0.01, ...bins.map(b => b.rollingRate)));
    const labels = (x, y, value, align) => '<text class="' + (align === 'start' ? 'rate-axis' : '') + '" x="' + x + '" y="' + y + '" text-anchor="' + align + '">' + value + '</text>';
    let html = '<title>Requests per interval, left axis. Rolling accepted requests per second, right axis. Use left and right arrows to inspect.</title>';
    for (let i = 0; i <= ticks; i++) {
      const y = y0 + h * (1 - i / ticks);
      html += '<line x1="' + x0 + '" y1="' + y + '" x2="' + (x0 + w) + '" y2="' + y + '" class="grid"/>';
      html += labels(x0 - 9, y + 4, short(maxCount * i / ticks), 'end');
      html += labels(x0 + w + 9, y + 4, short(maxRate * i / ticks), 'start');
    }
    const segments = compact ? 4 : 8;
    for (let i = 0; i <= segments; i++)
      html += labels(x0 + i * w / segments, y0 + h + 23, fmt(result.config.durationSeconds * i / segments) + 's', 'middle');
    const points = [];
    let overlay = '';
    bins.forEach((bin, i) => {
      const x = x0 + (i + 0.5) * cell;
      const a = bin.allowed / maxCount * h, b = bin.blocked / maxCount * h;
      const left = x - bar / 2;
      const rect = (y, size, color, round) => {
        const r = round ? Math.min(2.4, size / 2, bar / 2) : 0;
        return '<path fill="var(--' + color + ')" d="M' + left + ' ' + (y + size) + ' V' + (y + r) +
          'q0 -' + r + ' ' + r + ' -' + r + 'h' + (bar - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (y + size) + 'Z"/>';
      };
      if (a) html += rect(y0 + h - a, a, 'allowed', !b);
      if (b) html += rect(y0 + h - a - b, b, 'blocked', true);
      points.push([x, y0 + h - bin.rollingRate / maxRate * h]);
      overlay += '<rect data-bin="' + i + '" x="' + (x - cell / 2) + '" y="' + y0 + '" width="' + cell + '" height="' + h +
        '"><title>' + binText(i) + '</title></rect>';
    });
    html += '<path d="' + curve(points) + '" stroke="var(--line)" stroke-linecap="round" stroke-width="2.5" fill="none"/>';
    chart.innerHTML = html + overlay;
  }
  new ResizeObserver(drawChart).observe(byId('chart'));

  function renderRanking() {
    byId('ranking').innerHTML = core.compare(result.config).map(row => {
      const percent = (row.allowedRate * 100).toFixed(1) + '%';
      return '<tr><td><span>' + row.rank + '</span>' + core.names[row.algo] + '</td><td>' + percent +
        '<i style="--width:' + percent + '"></i></td><td>' + fmt(row.blocked) + '</td><td>' + fmt(row.peak10s) +
        '</td><td><span class="verdict ' + row.verdict.toLowerCase() + '">' + row.verdict + '</span></td></tr>';
    }).join('');
  }
  function setCompare(on) {
    comparing = on;
    byId('chart-view').hidden = on;
    byId('compare-view').hidden = !on;
    const button = byId('compare');
    button.setAttribute('aria-pressed', String(on));
    button.innerHTML = on ? svgIcon('wave') + 'Timeline' : svgIcon('compare') + '<span>Compare<span class="wide"> algorithms</span></span>';
    button.title = on ? 'Show traffic timeline' : 'Compare all algorithms';
    if (on) renderRanking();
    else drawChart();
  }
  byId('compare').addEventListener('click', () => setCompare(!comparing));

  function highlight(line) {
    const row = document.createElement('span');
    row.className = 'row';
    const syntax = /(#[^\n]*|\/\/[^\n]*)|(\$[\w]+)|("[^"]*"|'[^']*')|(\b(?:limit_req\w*|location|function|const|let|return|if|else|export|new|for|do|done|curl)\b)|(\b\d+[\w/]*\b)/g;
    let cursor = 0;
    for (const match of line.matchAll(syntax)) {
      row.append(line.slice(cursor, match.index));
      const part = document.createElement('span');
      part.className = ['comment', 'variable', 'literal', 'directive', 'number'][match.slice(1).findIndex(Boolean)];
      part.textContent = match[0];
      row.append(part);
      cursor = match.index + match[0].length;
    }
    row.append(line.slice(cursor));
    return row;
  }
  function selectTab(name) {
    target = name;
    tabs.forEach(button => {
      const active = button.dataset.target === name;
      button.tabIndex = active ? 0 : -1;
      button.setAttribute('aria-selected', String(active));
    });
    const snippet = byId('snippet');
    snippet.setAttribute('aria-labelledby', 'tab-' + name);
    source = core.emit(name, result.config);
    byId('code').replaceChildren(...source.split('\n').map(highlight));
    byId('config-note').textContent = notes[name];
    snippet.scrollTop = snippet.scrollLeft = 0;
  }
  tabs.forEach((button, i) => {
    button.addEventListener('click', () => selectTab(button.dataset.target));
    button.addEventListener('keydown', event => {
      const index = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length,
        Home: 0, End: tabs.length - 1 }[event.key];
      if (typeof index !== 'number') return;
      event.preventDefault();
      tabs[index].focus();
      tabs[index].click();
    });
  });
  byId('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(source);
    } catch {
      const field = document.createElement('textarea');
      field.value = source;
      field.className = 'sr-only';
      document.body.append(field);
      field.select();
      const ok = document.execCommand('copy');
      field.remove();
      byId('copy').focus();
      if (!ok) {
        const range = document.createRange();
        range.selectNodeContents(byId('code'));
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        return notify('Code selected. Use your copy shortcut.');
      }
    }
    notify('Copied to clipboard');
  });
  byId('download').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([source + '\n'], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filenames[target];
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    notify('Downloaded ' + a.download);
  });

  byId('guide').addEventListener('click', () => {
    const c = result.config;
    const policy = ' --algo ' + c.algo + (isBucket(c.algo) ? ' --rate ' + c.rate + ' --burst ' + c.burst :
      ' --limit ' + c.limit + ' --window ' + c.windowSeconds);
    const args = policy + ' --pattern ' + c.pattern + ' --seconds ' + c.durationSeconds + ' --seed ' + c.seed +
      (c.offsets ? ' --offsets ' + c.offsets.join(',') : '');
    byId('cli-examples').textContent = ['node ratecraft.mjs simulate' + args, 'node ratecraft.mjs compare' + args,
      'node ratecraft.mjs emit --target ' + target + policy + ' --out ' + filenames[target]].join('\n\n');
    byId('cli-dialog').showModal();
  });
  byId('close-guide').addEventListener('click', () => byId('cli-dialog').close());

  function error(message) {
    byId('error').textContent = message;
    byId('error').hidden = !message;
  }
  function simulate() {
    try {
      result = core.simulate(settings());
    } catch (e) {
      error(e.message);
      return false;
    }
    error('');
    highlightPreset();
    renderStats(result);
    if (comparing) renderRanking();
    else drawChart();
    selectTab(target);
    return true;
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (simulate()) {
      notify('Simulation complete');
      if (matchMedia('(max-width: 660px)').matches) byId('stats').scrollIntoView({ block: 'start' });
    }
  });
  try {
    const input = Object.fromEntries(params);
    if (input.pattern === 'custom' && input.offsets == null) input.offsets = offsets.defaultValue;
    fill(core.normalize(input));
    if (!simulate()) throw new Error(byId('error').textContent);
  } catch (e) {
    fill(core.normalize());
    simulate();
    error('Loaded defaults. ' + e.message);
  }
})();
