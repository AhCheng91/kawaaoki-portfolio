'use strict';

// Embedded for direct local use, including browsers that block reading sibling data files.
const examples = [
  {
    "title": "API response",
    "format": "json",
    "key": "",
    "before": "{\n  \"user\": {\n    \"id\": 1042,\n    \"name\": \"Avery Lane\",\n    \"plan\": \"starter\",\n    \"seats\": \"5\",\n    \"trialEnds\": \"2026-03-01\",\n    \"email\": \"avery@example.com\",\n    \"active\": true\n  },\n  \"workspace\": {\n    \"id\": 208,\n    \"name\": \"Northwind Studio\",\n    \"region\": \"us-east\",\n    \"storageGB\": 25,\n    \"private\": true,\n    \"members\": 4\n  },\n  \"roles\": [\"editor\", \"reviewer\", \"owner\"],\n  \"preferences\": {\n    \"locale\": \"en-US\",\n    \"theme\": \"light\",\n    \"digest\": \"weekly\",\n    \"alerts\": true\n  },\n  \"updatedAt\": \"2026-02-14\"\n}\n",
    "after": "{\n  \"user\": {\n    \"id\": 1042,\n    \"name\": \"Avery Lane\",\n    \"plan\": \"pro\",\n    \"seats\": 5,\n    \"verified\": true,\n    \"email\": \"avery@example.com\",\n    \"active\": true\n  },\n  \"workspace\": {\n    \"id\": 208,\n    \"name\": \"Northwind Studio\",\n    \"region\": \"us-east\",\n    \"storageGB\": 100,\n    \"private\": true,\n    \"members\": 4,\n    \"billing\": \"annual\"\n  },\n  \"roles\": [\"owner\", \"editor\", \"reviewer\"],\n  \"preferences\": {\n    \"locale\": \"en-US\",\n    \"theme\": \"light\",\n    \"digest\": \"weekly\",\n    \"alerts\": true\n  },\n  \"updatedAt\": \"2026-02-21\"\n}\n"
  },
  {
    "title": "Configuration drift",
    "format": "yaml",
    "key": "path",
    "before": "service: catalog\nreplicas: 2\nregion: west\nresources:\n  cpu: 0.5\n  memory: 512Mi\nfeatures: [search, filters]\ncache:\n  enabled: true\n  ttl: 300\nroutes:\n  - path: /items\n    timeout: 10\n  - path: /tags\n    timeout: 5\n",
    "after": "service: catalog\nreplicas: 4\nregion: west\nresources:\n  memory: 1Gi\n  cpu: 0.8\nfeatures: [search, suggestions, filters]\ncache:\n  enabled: true\n  ttl: 120\nroutes:\n  - path: /items\n    timeout: 15\n  - path: /tags\n    timeout: 5\n"
  },
  {
    "title": "Product price list",
    "format": "csv",
    "key": "id",
    "before": "id,product,price,currency,stock\n101,\"Mug, sea glass\",14.95,USD,28\n102,Linen towel,12.00,USD,45\n103,Stoneware bowl,24.50,USD,16\n104,Serving tray,32.00,USD,10\n105,Cotton apron,36.00,USD,22\n106,Oak trivet,18.00,USD,40\n",
    "after": "id,product,price,currency,stock\n103,Stoneware bowl,24.50,USD,16\n101,\"Mug, sea glass\",15.95,USD,20\n102,Linen towel,12.00,USD,45\n104,Serving tray,29.00,USD,10\n106,Oak trivet,18.00,USD,40\n107,Tea canister,16.00,USD,35\n"
  },
  {
    "title": "Order with inserted item",
    "format": "json",
    "key": "",
    "before": "{\n  \"order\": 28941,\n  \"currency\": \"USD\",\n  \"items\": [\n    {\n      \"id\": 51,\n      \"product\": \"Oak stool\",\n      \"units\": 2,\n      \"price\": 42\n    },\n    {\n      \"id\": 53,\n      \"product\": \"Linen shade\",\n      \"units\": 1,\n      \"price\": 24\n    },\n    {\n      \"id\": 54,\n      \"product\": \"Glass carafe\",\n      \"units\": 1,\n      \"price\": 30\n    }\n  ],\n  \"total\": 138\n}",
    "after": "{\n  \"order\": 28941,\n  \"currency\": \"USD\",\n  \"items\": [\n    {\n      \"id\": 51,\n      \"product\": \"Oak stool\",\n      \"units\": 2,\n      \"price\": 42\n    },\n    {\n      \"id\": 52,\n      \"product\": \"Cotton throw\",\n      \"units\": 1,\n      \"price\": 60\n    },\n    {\n      \"id\": 53,\n      \"product\": \"Linen shade\",\n      \"units\": 1,\n      \"price\": 24\n    },\n    {\n      \"id\": 54,\n      \"product\": \"Glass carafe\",\n      \"units\": 1,\n      \"price\": 30\n    }\n  ],\n  \"total\": 198\n}"
  }
];

const core = window.DiffVault;
const get = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const svgNS = document.querySelector('svg').namespaceURI;
const make = (tag, css, value) => {
  const node = document.createElement(tag);
  if (css) node.className = css;
  if (value !== undefined) node.textContent = value;
  return node;
};
function icon(name, css = '') {
  const svg = document.createElementNS(svgNS, 'svg');
  const use = document.createElementNS(svgNS, 'use');
  use.setAttribute('href', '#' + name);
  svg.append(use);
  svg.setAttribute('class', 'icon ' + css);
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
let preference = params.get('theme');
if (!['dark', 'light'].includes(preference)) {
  try { preference = localStorage.getItem('diffvault-theme'); } catch { preference = null; }
}
function setTheme() {
  const dark = preference ? preference === 'dark' : systemTheme.matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  get('themeToggle').setAttribute('aria-pressed', String(dark));
  get('themeToggle').replaceChildren(icon(dark ? 'sun' : 'moon'));
}
get('themeToggle').onclick = () => {
  preference = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('diffvault-theme', preference); } catch { /* Local storage can be disabled. */ }
  setTheme();
};
systemTheme.addEventListener('change', setTheme);
setTheme();

const labels = {
  added: ['Added', 'plus'], removed: ['Removed', 'minus'], changed: ['Changed', 'change'],
  moved: ['Moved', 'move'], typeChanged: ['Type changed', 'type'], unchanged: ['Unchanged', 'check']
};
const editors = ['before', 'after'].map(side => ({
  side, pane: get(side + 'Pane'), input: get(side), name: get(side + 'Name'),
  format: get(side + 'Format'), file: get(side + 'File'), error: get(side + 'Error'),
  paint: get(side + 'Pane').querySelector('pre'), gutter: get(side + 'Pane').querySelector('.gutter')
}));
let result, metadata, timer, toastTimer, expanded;
const folded = new Set();
let groups = [];
const formatFor = e => e.format.value === 'auto' ? core.detectFormat(e.input.value, e.fileName) : e.format.value;
function message(el, value = '') {
  el.textContent = value;
  el.hidden = !value;
}
function notify(value) {
  get('notice').textContent = value;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { get('notice').textContent = ''; }, 2400);
}

// Locate JSON values in the original text without altering indentation or key order.
function markedLines(editor) {
  const marks = new Set();
  if (!result?.changes.length || formatFor(editor) !== 'json') return marks;
  const paths = new Set(result.changes.filter(c => editor.side in c)
    .map(c => editor.side === 'before' ? c.fromPath ?? c.path : c.path));
  const source = editor.input.value;
  const fragments = source.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g);
  let part = fragments.next().value, last = 0, line = 0;
  const advance = () => { part = fragments.next().value; };
  function visit(path) {
    if (!part) return;
    if (paths.has(path)) {
      line += source.slice(last, part.index).split('\n').length - 1;
      last = part.index;
      marks.add(line);
    }
    const open = part[0];
    advance();
    if (open !== '{' && open !== '[') return;
    let i = 0;
    while (part && part[0] !== '}' && part[0] !== ']') {
      let key = i++;
      if (open === '{') {
        key = JSON.parse(part[0]).replace(/~/g, '~0').replace(/\//g, '~1');
        advance();
        advance();
      }
      visit(path + '/' + key);
      if (part?.[0] === ',') advance();
    }
    advance();
  }
  visit('');
  return marks;
}

function syncScroll(e) {
  const y = -e.input.scrollTop + 'px';
  e.paint.style.transform = 'translate(' + -e.input.scrollLeft + 'px,' + y + ')';
  e.gutter.firstChild.style.transform = 'translateY(' + y + ')';
}
function paint(e) {
  const format = formatFor(e);
  const marks = markedLines(e);
  const block = document.createDocumentFragment(), lines = e.input.value.split('\n');
  e.gutter.replaceChildren(make('div', '', lines.map((_, i) => i + 1).join('\n')));
  lines.forEach((line, index) => {
    const row = make('span', 'line' + (marks.has(index) ? ' mark' : ''));
    if (format === 'json') {
      let pos = 0;
      for (const match of line.matchAll(/"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?|\b(?:true|false|null)\b/g)) {
        const [part] = match;
        row.append(line.slice(pos, match.index));
        pos = match.index + part.length;
        const css = part[0] === '"' ? (/^\s*:/.test(line.slice(pos)) ? 'prop' : 'str') : /^[-\d]/.test(part) ? 'num' : 'bool';
        row.append(make('span', css, part));
      }
      row.append(line.slice(pos));
    } else if (format === 'yaml' && line.includes(':')) {
      const i = line.indexOf(':');
      row.append(make('span', 'prop', line.slice(0, i)), line.slice(i));
    } else {
      row.textContent = line;
      if (format === 'csv' && index === 0) row.classList.add('prop');
    }
    block.append(row);
  });
  e.paint.replaceChildren(block);
  syncScroll(e);
}

function stats(summary) {
  const nodes = [];
  for (const key of ['added', 'removed', 'changed', 'moved', 'typeChanged', 'similarity']) {
    const card = make('div', 'stat ' + key);
    card.dataset.testid = 'stat-' + key;
    const value = summary ? summary[key] + (key === 'similarity' ? '%' : '') : '—';
    if (key === 'similarity') {
      const ring = document.createElementNS(svgNS, 'svg');
      ring.setAttribute('viewBox', '0 0 40 40');
      ring.setAttribute('class', 'ring');
      ring.setAttribute('aria-hidden', 'true');
      for (const fill of [false, true]) {
        const circle = document.createElementNS(svgNS, 'circle');
        for (const [name, n] of Object.entries({ cx: 20, cy: 20, r: 17, pathLength: 100 })) circle.setAttribute(name, n);
        if (fill) circle.setAttribute('stroke-dasharray', (summary?.similarity || 0) + ' 100');
        ring.append(circle);
      }
      card.append(ring);
    } else {
      const shape = make('div', 'stat-icon');
      shape.append(icon(labels[key][1]));
      card.append(shape);
    }
    const detail = make('div');
    detail.append(make('strong', '', value), make('small', '', labels[key]?.[0] || 'Similarity'));
    card.append(detail);
    nodes.push(card);
  }
  get('summary').replaceChildren(...nodes);
}

const actionFor = node => node.typeChanged ? 'typeChanged' : node.status;
function changeDetails(row, item) {
  const tag = actionFor(item);
  const [label, symbol] = labels[tag];
  const badge = make('span', 'badge ' + tag);
  badge.append(icon(symbol), label);
  if (item.typeChanged && item.status !== 'changed') badge.title = labels[item.status][0] + ' · ' + label;
  const value = side => {
    const neutral = !(side in item) || item.status === 'unchanged';
    const displayed = item.status === 'moved' ? 'Index ' + (side === 'before' ? item.from : item.to)
      : core.display(item[side], 180);
    const el = make('span', 'value ' + side + (neutral ? ' neutral' : ''), displayed);
    el.title = side + ' · ' + core.display(item[side], 2000);
    el.setAttribute('aria-label', side + ' ' + displayed);
    return el;
  };
  row.append(badge, value('before'), icon('arrow', 'transition'), value('after'));
}

function renderTree(emptyReason) {
  const tree = get('tree'), query = get('filter').value.trim().toLowerCase();
  const showAll = get('showUnchanged').checked;
  groups = [];
  let visible = 0;
  function matches(item) {
    return !query || [item.path, labels[actionFor(item)]?.[0], item.status, item.fromPath,
      JSON.stringify(item.before), JSON.stringify(item.after)].join(' ').toLowerCase().includes(query);
  }
  function entry(item, depth, isIndex) {
    const children = (item.children || []).map(c => entry(c, depth + 1, item.type === 'array')).filter(Boolean);
    const leaf = !item.children || !item.children.length && item.status === 'unchanged';
    const detail = item.move || (leaf && (item.status !== 'unchanged' || showAll) ? item : null);
    const showDetail = detail && matches(detail);
    if (!children.length && !showDetail) return null;
    const count = children.reduce((n, child) => n + child.count, showDetail ? 1 : 0);
    if (showDetail) visible++;
    const wrap = make('div', depth ? 'branch' : '');
    wrap.style.setProperty('--depth', depth - 1);
    const row = make('div', 'grid row' + (children.length ? '' : ' leaf'));
    row.dataset.path = item.path;
    row.style.setProperty('--depth', depth);
    const name = make('div', 'name');
    const field = item.path ? item.path.split('/').at(-1).replace(/~1/g, '/').replace(/~0/g, '~') : '/';
    const caption = isIndex ? '[' + field + ']' : field || '""';
    name.title = item.path || '/';
    row.append(name);
    wrap.append(row);
    if (children.length) {
      groups.push(item.path);
      const toggle = make('button', 'group-label');
      toggle.append(icon('down'), icon(item.type === 'array' ? 'array' : 'braces', 'kind'),
        make('span', '', caption), make('small', '', count));
      const body = make('div');
      body.append(...children.map(c => c.wrap));
      wrap.append(body);
      const update = () => {
        body.hidden = folded.has(item.path);
        toggle.setAttribute('aria-expanded', String(!body.hidden));
        updateFold();
      };
      toggle.onclick = () => {
        if (body.hidden) folded.delete(item.path);
        else folded.add(item.path);
        update();
      };
      update();
      name.append(toggle);
    } else name.textContent = caption;
    if (showDetail) changeDetails(row, detail);
    return { wrap, count };
  }
  const root = result?.tree;
  const rows = !root ? [] : root.children?.length ? root.children.map(c => entry(c, 0, root.type === 'array')).filter(Boolean)
    : [entry(root, 0, false)].filter(Boolean);
  if (rows.length) tree.replaceChildren(...rows.map(r => r.wrap));
  else {
    const empty = make('div', 'empty');
    if (!result) empty.append(emptyReason || 'Run diff to refresh the results.');
    else if (query) empty.append('No changes match this filter.');
    else empty.append(icon('check'), 'No differences found.');
    tree.replaceChildren(empty);
  }
  get('treeInfo').textContent = result ? (query ? visible + ' matching rows' : result.summary.unchanged + ' unchanged') : '';
  updateFold();
}
function updateFold() {
  const fold = get('foldAll');
  fold.disabled = !groups.length;
  const open = groups.some(path => !folded.has(path));
  fold.title = open ? 'Collapse all' : 'Expand all';
  fold.setAttribute('aria-label', fold.title);
  fold.replaceChildren(icon(open ? 'fold' : 'unfold'));
}
get('foldAll').onclick = () => {
  if (groups.some(path => !folded.has(path))) groups.forEach(path => folded.add(path));
  else folded.clear();
  renderTree();
};
get('filter').oninput = () => { folded.clear(); renderTree(); };
get('showUnchanged').onchange = () => renderTree();

function refresh(reason = '') {
  const n = result?.changes.length;
  get('count').textContent = result ? n + (n === 1 ? ' change' : ' changes') : 'Pending';
  for (const id of ['copyMarkdown', 'exportMarkdown', 'exportJson', 'filter', 'showUnchanged']) get(id).disabled = !result;
  stats(result?.summary);
  renderTree(reason);
}
function compare() {
  clearTimeout(timer);
  message(get('optionError'));
  result = null;
  const values = [];
  metadata = { generatedAt: new Date().toISOString() };
  for (const e of editors) {
    message(e.error);
    e.input.removeAttribute('aria-invalid');
    const format = formatFor(e);
    metadata[e.side] = e.fileName || e.side + '.' + format;
    metadata[e.side + 'Format'] = format;
    e.name.textContent = metadata[e.side];
    try {
      if (!e.input.value.trim()) throw new Error('Paste data or upload a file to compare.');
      values.push(core.parse(e.input.value, format));
    } catch (error) {
      message(e.error, error.message);
      e.input.setAttribute('aria-invalid', 'true');
    }
  }
  if (values.length === 2) {
    try {
      if (!get('tolerance').validity.valid) throw new Error('Enter a non-negative numeric tolerance.');
      result = core.diff(values[0], values[1], {
        keyField: get('keyField').value, tolerance: get('tolerance').value,
        ignoreCase: get('ignoreCase').checked, ignorePaths: get('ignorePaths').value
      });
    } catch (error) { message(get('optionError'), error.message); }
  }
  editors.forEach(paint);
  refresh('Resolve the input errors to compare.');
}
function queue(editor) {
  clearTimeout(timer);
  result = null;
  if (editor) {
    message(editor.error);
    paint(editor);
  }
  refresh();
  if (get('live').checked) timer = setTimeout(compare, 260);
  else editors.forEach(paint);
}
get('options').onsubmit = event => { event.preventDefault(); compare(); };
get('options').oninput = event => {
  if (event.target === get('live')) {
    clearTimeout(timer);
    if (get('live').checked) compare();
    else if (!result) refresh();
  } else queue();
};

function loadFile(e, file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    e.input.value = reader.result;
    e.input.scrollTop = e.input.scrollLeft = 0;
    e.fileName = file.name;
    e.name.textContent = file.name;
    e.format.value = 'auto';
    folded.clear();
    queue(e);
  };
  reader.onerror = () => message(e.error, 'Could not read ' + file.name + '.');
  reader.readAsText(file);
}
function resizeEditor(editor) {
  expanded = expanded ? null : editor;
  const active = !!expanded;
  editor.pane.classList.toggle('large', active);
  const button = editor.pane.querySelector('.size');
  button.replaceChildren(icon(active ? 'shrink' : 'expand'));
  button.title = (active ? 'Restore ' : 'Expand ') + editor.side + ' editor';
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-pressed', String(active));
  const rest = ['.top', '.options', '.results', '#swap', '.pane:not(.large)'];
  for (const el of document.querySelectorAll(rest.join(','))) el.inert = active;
  if (active) editor.input.focus();
  else button.focus();
}
for (const e of editors) {
  e.input.onscroll = () => syncScroll(e);
  e.input.oninput = () => {
    e.fileName = '';
    e.name.textContent = e.side + '.' + formatFor(e);
    queue(e);
  };
  e.format.onchange = () => queue(e);
  e.file.onchange = () => { loadFile(e, e.file.files[0]); e.file.value = ''; };
  e.pane.querySelector('.upload').onclick = () => e.file.click();
  e.pane.querySelector('.size').onclick = () => resizeEditor(e);
  e.pane.ondragover = event => { event.preventDefault(); e.pane.classList.add('drop'); };
  e.pane.ondragleave = event => { if (!e.pane.contains(event.relatedTarget)) e.pane.classList.remove('drop'); };
  e.pane.ondrop = event => {
    event.preventDefault();
    e.pane.classList.remove('drop');
    loadFile(e, event.dataTransfer.files[0]);
  };
}
get('swap').onclick = () => {
  const state = editors.map(e => [e.input.value, e.format.value, e.fileName, e.name.textContent]).reverse();
  editors.forEach((e, index) => {
    [e.input.value, e.format.value, e.fileName, e.name.textContent] = state[index];
    e.input.scrollTop = e.input.scrollLeft = 0;
  });
  folded.clear();
  compare();
};

const menu = get('presets'), menuButton = get('loadExample');
function openMenu(show) {
  menu.hidden = !show;
  menuButton.setAttribute('aria-expanded', String(show));
  if (show) menu.firstChild.focus();
}
function loadExample(index, override) {
  const sample = examples[index];
  for (const e of editors) {
    e.format.value = override || sample.format;
    e.input.value = sample[e.side];
    e.input.scrollTop = e.input.scrollLeft = 0;
    e.fileName = e.side + '.' + sample.format;
  }
  get('options').reset();
  get('keyField').value = sample.key;
  get('filter').value = '';
  get('showUnchanged').checked = false;
  folded.clear();
  compare();
}
examples.forEach((sample, i) => {
  const button = make('button', '', sample.title);
  button.dataset.testid = 'example-' + (i + 1);
  button.append(make('span', '', sample.format.toUpperCase()));
  button.onclick = () => { openMenu(false); loadExample(i); menuButton.focus(); };
  menu.append(button);
});
menuButton.onclick = () => openMenu(menu.hidden);
document.addEventListener('click', event => { if (!event.target.closest('.examples')) openMenu(false); });
document.addEventListener('focusin', event => { if (!event.target.closest('.examples')) openMenu(false); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (!menu.hidden) { openMenu(false); menuButton.focus(); }
    if (expanded) resizeEditor(expanded);
  }
  if (!menu.hidden && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const delta = event.key === 'ArrowUp' ? -1 : 1;
    const i = Array.from(menu.children).indexOf(document.activeElement);
    menu.children[(i + delta + examples.length) % examples.length].focus();
  }
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    compare();
  }
});
function exportData(type) {
  if (!result) return;
  const md = type === 'markdown';
  const blob = new Blob([core[type](result, metadata)], { type: md ? 'text/markdown' : 'application/json' });
  const anchor = make('a');
  anchor.download = 'diffvault-review.' + (md ? 'md' : 'json');
  anchor.href = URL.createObjectURL(blob);
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 2000);
  notify(md ? 'Markdown download started' : 'JSON download started');
}
get('exportMarkdown').onclick = () => exportData('markdown');
get('exportJson').onclick = () => exportData('json');
get('copyMarkdown').onclick = async () => {
  if (!result) return;
  const content = core.markdown(result, metadata);
  try {
    await navigator.clipboard.writeText(content);
    notify('Markdown copied');
  } catch {
    const field = make('textarea');
    field.value = content;
    field.style.position = 'fixed';
    field.style.top = '0';
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    get('copyMarkdown').focus();
    notify(copied ? 'Markdown copied' : 'Clipboard unavailable. Download the report instead.');
  }
};
const forced = params.get('format')?.toLowerCase();
let initial = Number(params.get('example')) - 1;
if (!examples[initial]) initial = 0;
if (['json', 'yaml', 'csv'].includes(forced) && examples[initial].format !== forced) {
  initial = examples.findIndex(sample => sample.format === forced);
}
loadExample(initial, forced === 'auto' ? 'auto' : undefined);
