(() => {
  'use strict';
  const L = window.PrismLogic;
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const cap = name => name[0].toUpperCase() + name.slice(1);
  const svg = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
  const query = L.parseParams(location.search);
  let storage;
  try { storage = window.localStorage; } catch { /* Browsing restrictions */ }
  const store = L.createStorage(storage);
  const initial = query.demo || query.seed ? L.defaults : store.getSettings();
  let settings = L.normalizeSettings({...initial, ...query});
  let recent = store.getRecent();
  let vision = query.vision || 'normal';
  let theme = query.theme || (query.demo ? 'light' : store.getTheme());
  let palette, toastTimer;
  let format = 'css';
  const picks = {fg: ['primary', 500], bg: L.paper};
  const colorOf = id => Array.isArray(picks[id]) ? palette[picks[id][0]][picks[id][1]] : picks[id];
  const seen = color => L.simulateVision(color, vision);
  function textRatio(ratio) {
    const rounded = ratio.toFixed(2);
    // Avoid displaying a passing boundary for a just-failing pair.
    return [3, 4.5, 7].some(n => ratio < n && Number(rounded) === n)
      ? (Math.floor(ratio * 100) / 100).toFixed(2) : rounded;
  }
  const modal = $('modal'), body = $('modal-body');
  const grid = $('preview-grid');

  function notify(message) {
    clearTimeout(toastTimer);
    const toast = $('toast');
    (modal.open ? modal : document.body).append(toast);
    toast.textContent = message;
    toast.classList.add('shown');
    toastTimer = setTimeout(() => toast.classList.remove('shown'), 2400);
  }

  function openDialog(title, kind) {
    $('modal-title').textContent = title;
    modal.className = kind;
    body.replaceChildren();
    if (!modal.open) modal.showModal();
  }

  $('dismiss').onclick = () => modal.close();
  modal.addEventListener('click', event => {
    if (event.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) modal.close();
  });
  modal.onclose = () => {
    if (modal.open) return;
    if (body.contains(grid)) $('previews').append(grid);
    document.body.append($('toast'));
    body.replaceChildren();
  };

  async function copy(value, message) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const field = document.createElement('textarea');
      field.className = 'sr';
      field.value = value;
      const active = document.activeElement;
      (modal.open ? body : document.body).append(field);
      field.select();
      let done = false;
      try { done = document.execCommand('copy'); } catch { /* Manual copy below */ }
      field.remove();
      active?.focus({preventScroll: true});
      if (!done) {
        openDialog('Select and copy', 'manual');
        field.className = 'manual-copy';
        field.setAttribute('aria-label', 'Text to copy');
        body.append(field);
        field.select();
        notify('Clipboard blocked. Use your copy shortcut.');
        return;
      }
    }
    notify(message);
  }

  function download(value, type, name) {
    const url = URL.createObjectURL(new Blob([value], {type}));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    notify('Download started · ' + name);
  }

  function mark(group, key, value) {
    all(group + ' button').forEach(b => b.setAttribute('aria-pressed', b.dataset[key] === value));
  }

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  systemDark.addEventListener('change', applyTheme);
  function applyTheme() {
    document.documentElement.dataset.theme = theme === 'system' ? (systemDark.matches ? 'dark' : 'light') : theme;
    mark('.themes', 'themeChoice', theme);
  }
  all('[data-theme-choice]').forEach(b => b.onclick = () => {
    theme = b.dataset.themeChoice;
    applyTheme();
    if (!store.setTheme(theme)) notify('Theme changed for this session only');
  });

  function updateNav() {
    const section = location.hash || '#palette';
    all('nav a').forEach(link => {
      if (link.hash === section) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('hashchange', updateNav);

  function syncField(id, color) {
    const text = $(id);
    if (document.activeElement !== text) {
      text.value = color;
      text.removeAttribute('aria-invalid');
    }
    $(id + '-picker').value = color;
    $(id + '-well').style.background = color;
  }

  function connectHex(id, change) {
    const text = $(id);
    text.addEventListener('input', () => {
      const hex = L.normalizeHex(text.value);
      text.setAttribute('aria-invalid', !hex);
      if (hex) change(hex);
    });
    text.addEventListener('blur', () => {
      const hex = L.normalizeHex(text.value);
      if (!hex) notify('Use #RGB or #RRGGBB. Previous color restored.');
      text.value = hex || $(id + '-picker').value;
      text.removeAttribute('aria-invalid');
    });
    text.onkeydown = e => {
      if (e.key === 'Enter') text.blur();
    };
    $(id + '-picker').oninput = e => change(e.target.value);
  }

  function edit(next) {
    settings = L.normalizeSettings({...settings, ...next});
    store.setSettings(settings);
    render();
  }

  connectHex('seed', seed => edit({seed}));
  for (const [name, seed] of Object.entries(L.presets)) {
    const preset = document.createElement('button');
    preset.style.setProperty('--dot', seed);
    preset.title = name + ' · ' + seed;
    preset.setAttribute('aria-label', preset.title);
    preset.dataset.seed = seed;
    preset.dataset.testid = 'preset-' + name.toLowerCase();
    preset.onclick = () => edit({seed});
    $('presets').append(preset);
  }

  const ranges = ['hue', 'chroma', 'spread'];
  for (const key of ranges) {
    $(key).oninput = () => edit({[key]: Number($(key).value)});
  }
  $('reset').onclick = () => {
    edit({...L.defaults, seed: settings.seed});
    notify('Fine-tuning reset');
  };

  function renderControls() {
    syncField('seed', settings.seed);
    mark('#presets', 'seed', settings.seed);
    for (const key of ranges) {
      const value = settings[key];
      $(key).value = value;
      const units = key === 'hue' ? (value > 0 ? '+' : '') + value + '°' : value + '%';
      $(key + '-value').textContent = units;
      $(key).setAttribute('aria-valuetext', units);
    }
    const [h] = L.rgbToHsl(L.hexToRgb(palette.primary[500]));
    const color = s => L.rgbToHex(L.hslToRgb([h, s, 58]));
    $('chroma').style.setProperty('--rail', 'linear-gradient(90deg,' + color(3) + ',' + color(100) + ')');
  }

  function scaleRow(role, chooser = false) {
    const row = document.createElement('div');
    row.className = 'scale-row';
    row.dataset.testid = 'scale-' + role;
    const title = document.createElement('h3');
    title.textContent = cap(role);
    row.append(title);
    for (const step of L.steps) {
      const hex = palette[role][step];
      const bg = chooser ? hex : seen(hex);
      const {color, ratio} = L.accessibleTextOn(bg);
      const swatch = document.createElement('button');
      const pin = !chooser && role === 'primary' && step === 500;
      swatch.className = 'swatch' + (pin ? ' pivot' : '');
      swatch.style.backgroundColor = bg;
      swatch.style.color = color;
      swatch.dataset.testid = (chooser ? 'choose-' : 'swatch-') + role + '-' + step;
      const hint = 'Aa ' + textRatio(ratio) + ':1';
      swatch.setAttribute('aria-label', (chooser ? 'Select ' : 'Copy ') + role + ' ' + step + ', ' + hex + ', text contrast ' + hint);
      swatch.dataset.hint = hint;
      swatch.replaceChildren(demoNodes('<b>' + step + '</b><span>' + hex + '</span>' + (pin ? svg('check') : '')));
      if (chooser) {
        swatch.onclick = () => {
          picks[chooser] = [role, step];
          renderContrast();
          modal.close();
        };
      } else swatch.onclick = () => copy(hex, 'Copied ' + hex);
      row.append(swatch);
    }
    return row;
  }

  function renderScales() {
    mark('#vision', 'vision', vision);
    $('main-scales').replaceChildren(...L.roles.slice(0, 3).map(role => scaleRow(role)));
    $('semantic-scales').replaceChildren(...L.roles.slice(3).map(role => scaleRow(role)));
    $('semantic-dots').replaceChildren(demoNodes(L.roles.slice(3).map(role => '<i style="background:' + seen(palette[role][500]) + '"></i>').join('')));
    $('copy-hint').replaceChildren(demoNodes(svg('copy') + (vision === 'normal' ? 'Click a swatch to copy' : 'Copies original hex')));
  }

  $('semantic-toggle').onclick = e => {
    const section = $('semantic-scales');
    section.hidden = !section.hidden;
    e.currentTarget.setAttribute('aria-expanded', !section.hidden);
  };
  all('[data-vision]').forEach(b => b.onclick = () => {
    vision = b.dataset.vision;
    renderScales();
    renderPreviews();
  });

  for (const id of ['fg', 'bg']) {
    connectHex(id, hex => {
      picks[id] = hex;
      renderContrast();
    });
    $(id + '-open').onclick = () => {
      openDialog(id === 'fg' ? 'Choose foreground' : 'Choose background', 'chooser');
      body.append(...L.roles.map(role => scaleRow(role, id)));
    };
  }
  $('swap').onclick = () => {
    [picks.fg, picks.bg] = [picks.bg, picks.fg];
    renderContrast();
  };
  $('checker-reset').onclick = () => {
    picks.fg = ['primary', 500];
    picks.bg = L.paper;
    renderContrast();
    notify('Primary 500 on white');
  };
  $('sample-action').onclick = () => copy('color: ' + colorOf('fg') + ';\nbackground: ' + colorOf('bg') + ';', 'Color pair copied');

  function badge(grade) {
    const fail = grade === 'Fail';
    return '<span class="grade' + (fail ? ' fail' : '') + '">' + svg(fail ? 'close' : 'check') + grade + '</span>';
  }

  function renderContrast() {
    const fg = colorOf('fg'), bg = colorOf('bg');
    syncField('fg', fg);
    syncField('bg', bg);
    const ratio = L.contrastRatio(fg, bg);
    const grades = L.grades(ratio);
    $('ratio').replaceChildren(demoNodes(textRatio(ratio) + '<span>:1</span>'));
    $('grades').replaceChildren(demoNodes(['Normal', 'Large', 'UI'].map((label, i) =>
      '<div>' + badge(Object.values(grades)[i]) + '<small>' + label + '</small></div>').join('')));
    $('sample').style.color = fg;
    $('sample').style.backgroundColor = bg;
  }

  function renderMatrix() {
    const {rows, pairs} = L.contrastMatrix(palette.primary);
    const cell = c => '<td>' + textRatio(c.ratio) + badge(c.grade) + '</td>';
    $('matrix').replaceChildren(demoNodes('<div class="table-scroll" tabindex="0" role="region" aria-label="Primary scale against white and near-black"><table><thead><tr><th>Text step</th>' +
      rows.map(r => '<th><i style="background:' + palette.primary[r.step] + '"></i>' + r.step + '</th>').join('') +
      '</tr></thead><tbody><tr><th>On white</th>' + rows.map(r => cell(r.white)).join('') +
      '</tr><tr><th>On near-black</th>' + rows.map(r => cell(r.dark)).join('') + '</tr></tbody></table></div>' +
      '<div class="matrix-pairs">' + pairs.map(c =>
        '<div><b style="color:' + c.fg + ';background:' + c.bg + '">Aa</b><span>' + c.text + ' on ' + c.surface +
        '</span>' + textRatio(c.ratio) + badge(c.grade) + '</div>').join('') + '</div>'));
  }

  const revenue = [12200, 13800, 13400, 15900, 17600, 16600, 18700, 21300, 19600, 20200, 21880, 24680];
  function chart(mode) {
    const points = revenue.map((value, i) => [i * 16 + 3, 70 - (value - 11800) / 210]);
    let path = 'M' + points[0];
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i], [prevX, prevY] = points[i - 1];
      const slope = j => (points[Math.min(j + 1, 11)][1] - points[Math.max(j - 1, 0)][1]) / 5;
      path += 'C' + [prevX + 6, prevY + slope(i - 1), x - 6, y - slope(i), x, y];
    }
    const id = mode + '-fill';
    return '<svg class="chart" role="img" aria-label="Monthly revenue rose from $12,200 to $24,680" viewBox="0 0 182 82" preserveAspectRatio="none">' +
      '<defs><linearGradient id="' + id + '" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs>' +
      '<path d="M3 22H179M3 45H179M3 68H179" fill="none" stroke="currentColor" stroke-opacity=".16" stroke-dasharray="3 3"/>' +
      '<path d="' + path + 'V81H3Z" fill="url(#' + id + ')"/><path d="' + path + '" fill="none" stroke="currentColor" stroke-width="2.6" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>';
  }

  function makePreview(mode) {
    const card = $(mode + '-preview');
    card.replaceChildren(demoNodes('<div class="preview-head"><h3>' + svg(mode === 'dark' ? 'moon' : 'sun') + cap(mode) + ' preview</h3>' +
      '<span class="status success">Active</span></div><div class="stats"><div><span>Monthly revenue</span><strong>$24,680</strong>' +
      '<small>' + svg('trend') + '12.8%</small></div>' + chart(mode) + '</div>' +
      '<div class="report"><input aria-label="' + cap(mode) + ' preview report name" value="Revenue report" maxlength="48">' +
      '<div class="preview-actions"><button aria-expanded="false">Details</button><button>' + svg('download') + 'Export CSV</button></div>' +
      '<div class="detail" hidden><span class="status warning">3 pending</span><span class="status danger">1 overdue</span><span>12 months</span></div></div>'));
    const [details, save] = card.querySelectorAll('button');
    const detail = card.querySelector('.detail');
    details.onclick = () => {
      detail.hidden = !detail.hidden;
      details.setAttribute('aria-expanded', !detail.hidden);
      details.textContent = detail.hidden ? 'Details' : 'Hide details';
    };
    save.onclick = () => {
      const name = card.querySelector('input').value.trim().replace(/[^\w ]/g, '').trim() || 'Revenue report';
      download('Month,Revenue\n' + revenue.map((v, i) => (i + 1) + ',' + v).join('\n') + '\n', 'text/csv', name + '.csv');
    };
  }

  function renderPreviews() {
    for (const mode of ['light', 'dark']) {
      const dark = mode === 'dark', article = $(mode + '-preview');
      const colors = L.themeColors(palette, dark);
      const n = palette.neutral;
      colors.line = L.readable(n, dark ? 400 : 500, colors.card, 3);
      colors.trend = L.readable(palette.success, dark ? 300 : 700, colors.card);
      colors.chart = L.readable(palette.primary, dark ? 400 : 500, colors.card, 3);
      for (const role of ['success', 'warning', 'danger']) {
        const bg = palette[role][dark ? 800 : 100];
        colors[role] = bg;
        colors[role + '-text'] = L.readable(palette[role], dark ? 200 : 800, bg);
      }
      for (const [name, value] of Object.entries(colors)) article.style.setProperty('--p-' + name, seen(value));
    }
  }
  $('expand-btn').onclick = () => {
    openDialog('Interface previews', 'expanded');
    body.append(grid);
  };

  function renderExport() {
    mark('#format', 'format', format);
    $('code-panel').textContent = format === 'css' ? L.exportCSS(palette) : L.exportJSON(palette);
  }
  all('[data-format]').forEach(b => b.onclick = () => {
    format = b.dataset.format;
    renderExport();
    $('code-panel').scrollTop = 0;
  });
  $('copy-code').onclick = () => copy($('code-panel').textContent, format.toUpperCase() + ' copied');
  $('download-code').onclick = () => download($('code-panel').textContent,
    format === 'css' ? 'text/css' : 'application/json', 'palette.' + format);

  $('save').onclick = () => {
    recent = L.validateRecent([settings, ...recent]);
    const saved = store.setRecent(recent);
    store.setSettings(settings);
    notify(saved ? 'Palette saved · ' + settings.seed : 'Saved for this session only');
  };

  function showRecent() {
    openDialog('Recent palettes', 'recent');
    if (!recent.length) {
      body.replaceChildren(demoNodes('<p>Choose Save palette to keep up to eight palettes here, including their fine-tuning settings.</p>'));
    }
    recent.forEach((item, i) => {
      const row = document.createElement('div');
      row.className = 'recent-row';
      const swatches = L.generatePalette(item).primary;
      row.replaceChildren(demoNodes('<button class="reload" data-testid="apply-recent-' + i + '"><span class="mini-strip">' +
        [100, 300, 500, 700, 900].map(s => '<i style="background:' + swatches[s] + '"></i>').join('') +
        '</span><span>' + item.seed + '<small>Hue ' + item.hue + '° · Chroma ' + item.chroma +
        '% · Contrast ' + item.spread + '%</small></span></button><button class="quiet square" data-testid="delete-recent-' + i +
        '" aria-label="Delete ' + item.seed + '">' + svg('trash') + '</button>'));
      const [apply, remove] = row.children;
      apply.onclick = () => {
        edit(item);
        modal.close();
        notify('Palette applied');
      };
      remove.onclick = () => {
        recent.splice(i, 1);
        const saved = store.setRecent(recent);
        showRecent();
        $('dismiss').focus();
        if (!saved) notify('Removed for this session only');
      };
      body.append(row);
    });
  }
  $('history-btn').onclick = showRecent;

  function render() {
    palette = L.generatePalette(settings);
    renderControls();
    renderScales();
    renderContrast();
    renderPreviews();
    renderMatrix();
    renderExport();
  }
  applyTheme();
  updateNav();
  makePreview('light');
  makePreview('dark');
  render();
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
