(() => {
  'use strict';
  const L = window.GlyphLogic;
  const $ = id => document.getElementById(id);
  const el = (tag, value, className) => {
    const item = document.createElement(tag);
    if (value !== undefined) item.textContent = value;
    if (className) item.className = className;
    return item;
  };
  const query = new URLSearchParams(location.search);
  const pattern = $('pattern'), editor = $('editor'), layer = $('layer'), numbers = $('numbers');
  const flags = [...document.querySelectorAll('.flags input')];
  const list = $('matchList'), replacement = $('replacement');
  const dialog = $('dialog'), body = $('dialogBody');
  let storage;
  try { storage = localStorage; } catch { /* Local storage can be disabled for files. */ }
  const store = L.createStorage(storage);
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  const modes = [...document.querySelectorAll('[data-mode]')];
  let mode = ['light','dark','system'].includes(query.get('theme')) ? query.get('theme') :
    query.get('demo') === '1' ? 'dark' : store.read('theme');
  let result = L.problem(''), replaced = { text: '', count: 0 };
  let selected = 0, full = false, previousText = null, original = '', pending = false;
  let timer, toastTimer, workerURL, abortJob, generation = 0, unavailable = false;
  const initialReplacement = '$<user>@studio.test';

  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2300);
  }
  function theme() {
    document.documentElement.dataset.theme = mode === 'system' ? (systemDark.matches ? 'dark' : 'light') : mode;
    modes.forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  }
  modes.forEach(b => b.onclick = () => {
    mode = b.dataset.mode;
    theme();
    if (!store.write('theme', mode)) toast('Theme changed for this session only.');
  });
  systemDark.addEventListener('change', theme);
  theme();

  function currentFlags() { return flags.filter(b => b.checked).map(b => b.value).join(''); }
  function syncScroll() {
    layer.scrollTop = numbers.scrollTop = editor.scrollTop;
    layer.scrollLeft = editor.scrollLeft;
  }
  function fitLayer() {
    layer.style.width = editor.clientWidth + 'px';
    layer.style.height = numbers.style.height = editor.clientHeight + 'px';
    syncScroll();
  }
  function lineNumbers() {
    const n = editor.value.split('\n').length;
    numbers.textContent = Array.from({length:n}, (_, i) => i + 1).join('\n');
    fitLayer();
  }
  const compact = matchMedia('(max-width: 740px)');
  function wrapText() {
    editor.wrap = compact.matches ? 'soft' : 'off';
    fitLayer();
  }
  compact.addEventListener('change', wrapText);
  wrapText();
  new ResizeObserver(fitLayer).observe(editor);
  editor.onscroll = syncScroll;
  function paintPattern() {
    const target = $('patternLayer'), value = pattern.value;
    const parts = document.createDocumentFragment();
    let last = 0;
    if (value.length <= L.MAX_PATTERN) {
      const pieces = /\(\?<[^>]+>|\[(?:\\.|[^\]\\])*\]|\\.|\{\d+(?:,\d*)?\}|[()|^$*?+]/g;
      for (const item of value.matchAll(pieces)) {
        const s = item[0], first = s[0];
        const cl = first === '[' ? 'class' : first === '\\' ? 'escape' : '()|'.includes(first) ? 'name' : 'op';
        parts.append(value.slice(last, item.index), el('span', s, 'rx-' + cl));
        last = item.index + s.length;
      }
    }
    parts.append(value.slice(last));
    target.replaceChildren(parts);
    target.scrollLeft = pattern.scrollLeft;
  }
  pattern.onscroll = () => { $('patternLayer').scrollLeft = pattern.scrollLeft; };

  // A new worker per run isolates cancellation, time limits and late replies.
  function execute(job, collect) {
    return new Promise(resolve => {
      let worker, ended = false, timeout;
      function finish(value) {
        if (ended) return;
        ended = true;
        clearTimeout(timeout);
        worker?.terminate();
        abortJob = null;
        resolve(value);
      }
      function fallback() {
        if (ended) return;
        unavailable = true;
        if (L.analyzePatternRisk(job.pattern).level !== 'low' || job.text.length > 50000) {
          finish(L.problem('Run paused. Use a low-risk expression and up to 50,000 characters in this browser.'));
          return;
        }
        try { finish(collect(job)); }
        catch { finish(L.problem('Could not complete the match. Simplify the pattern.')); }
      }
      if (unavailable) { fallback(); return; }
      try {
        if (!workerURL) {
          const source = 'const logic = ' + L.workerSource() +
            ';self.onmessage = ({data:j}) => self.postMessage(logic.matchPattern(j.pattern,j.flags,j.text,j));';
          workerURL = URL.createObjectURL(new Blob([source], {type:'text/javascript'}));
        }
        worker = new Worker(workerURL);
        abortJob = () => finish(L.problem(''));
        timeout = setTimeout(() => finish(L.problem('Pattern took too long — possible catastrophic backtracking. Limit the repeats or simplify the pattern.')), 350);
        worker.onmessage = e => finish(e.data);
        worker.onerror = e => { e.preventDefault(); fallback(); };
        worker.postMessage(job);
      } catch { fallback(); }
    });
  }
  window.addEventListener('pagehide', () => {
    if (workerURL) URL.revokeObjectURL(workerURL);
    workerURL = null;
  });

  function mark(match, i) {
    const item = el('mark', match.text, 'hue' + i % 3);
    if (!match.text) item.classList.add('zero');
    else if (!match.text.trim()) item.classList.add('space-match');
    return item;
  }
  function highlight() {
    const text = editor.value, parts = document.createDocumentFragment();
    let start = 0;
    result.matches.forEach((m,i) => {
      parts.append(text.slice(start, m.index), mark(m, i));
      start = m.end;
    });
    parts.append(text.slice(start) + (text.endsWith('\n') ? '\u200b' : ''));
    layer.replaceChildren(parts);
    syncScroll();
  }
  const range = (start, end) => start + '–' + end;
  const visible = s => s.replaceAll('\n', '↵').replaceAll('\t', '⇥');
  function select(i, reveal = false, focus = false) {
    const m = result.matches[i];
    if (!m || pending) return;
    const before = list.children[selected];
    if (before) {
      before.setAttribute('aria-selected', 'false');
      before.tabIndex = -1;
      layer.children[selected].classList.remove('selected');
    }
    const row = list.children[i], hit = layer.children[i];
    selected = i;
    row.setAttribute('aria-selected', 'true');
    row.tabIndex = 0;
    hit.classList.add('selected');
    if (focus) row.focus({preventScroll:true});
    if (reveal) {
      const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (top < 0) list.scrollTop += top;
      if (top + row.offsetHeight > list.clientHeight) list.scrollTop += top + row.offsetHeight - list.clientHeight;
      const rect = hit.getBoundingClientRect(), box = layer.getBoundingClientRect();
      if (rect.top < box.top || rect.bottom > box.bottom)
        editor.scrollTop += rect.top - box.top - box.height / 3;
      if (rect.left < box.left || rect.right > box.right)
        editor.scrollLeft += rect.left - box.left - 24;
      syncScroll();
    }
    $('position').textContent = (i + 1) + ' of ' + result.matches.length;
    $('previous').disabled = i === 0;
    $('following').disabled = i === result.matches.length - 1;
    const text = editor.value, context = $('context');
    const prefix = text.slice(Math.max(0, m.index - 45), m.index).split('\n').at(-1);
    const suffix = text.slice(m.end, m.end + 45).split('\n')[0];
    const center = mark(m, i);
    center.textContent = visible(m.text);
    context.replaceChildren(prefix, center, suffix);
    context.scrollLeft = Math.max(0, center.getBoundingClientRect().left - context.getBoundingClientRect().left - context.clientWidth / 3);
    const rows = $('groupRows');
    rows.replaceChildren();
    $('noGroups').hidden = m.groups.length !== 0;
    $('noGroups').textContent = 'No capture groups. Wrap part of the pattern in parentheses to capture it.';
    rows.closest('.group-scroll').hidden = m.groups.length === 0;
    rows.closest('.group-scroll').scrollTop = 0;
    m.groups.forEach((value, index) => {
      const tr = el('tr'), td = el('td'), pair = m.ranges[index];
      td.append(el('b', '$' + (index + 1)), m.names[index] || '');
      tr.append(td, el('td', value === undefined ? '—' : value === '' ? '""' : value),
        el('td', pair ? range(...pair) : '—'));
      rows.append(tr);
    });
  }
  $('previous').onclick = () => select(selected - 1, true);
  $('following').onclick = () => select(selected + 1, true);
  list.onkeydown = e => {
    const index = { ArrowDown:selected+1, ArrowUp:selected-1, Home:0, End:result.matches.length-1, Enter:selected }[e.key];
    if (typeof index === 'number') {
      e.preventDefault();
      select(index, true, true);
    }
  };
  function renderMatches() {
    $('badge').textContent = result.total;
    const parts = document.createDocumentFragment();
    result.matches.forEach((m, i) => {
      const b = el('button', '', 'match-grid match-row');
      b.dataset.testid = 'match-row';
      b.tabIndex = -1;
      b.setAttribute('role','option');
      b.setAttribute('aria-selected','false');
      b.append(el('span', i+1), el('span', visible(m.text) || 'Empty match'), el('span', range(m.index, m.end)), el('span', m.groups.length));
      b.onclick = () => select(i,true,true);
      parts.append(b);
    });
    list.replaceChildren(parts);
    list.scrollTop = 0;
    $('empty').hidden = !!result.total;
    $('empty').textContent = result.error ? 'Check the message below the expression.' :
      !pattern.value ? 'Enter an expression or choose a template.' :
      !editor.value ? 'Add some input text to search.' : 'No matches. Try a different expression or adjust the flags.';
    $('inspector').hidden = !result.total;
    selected = 0;
    if (result.total) select(0);
    else {
      $('groupRows').replaceChildren();
      $('context').replaceChildren();
    }
  }
  function renderStats() {
    const report = L.stats(editor.value, result, replaced.count);
    Object.entries(report).forEach(([id,n]) => { $(id).textContent = n.toLocaleString('en-US'); });
    const bins = L.density(editor.value.length, result.matches), peak = Math.max(...bins,1);
    $('density').replaceChildren(...bins.map((n,i) => {
      const rect = document.createElementNS('http://www.w3.org/2000/svg','rect');
      const neighbor = Math.max(bins[i-1] || 0,bins[i+1] || 0);
      const height = n ? 9 + n / peak * 17 : neighbor ? 5 + neighbor / peak * 6 : 4;
      Object.entries({x:4*i,y:(28-height)/2,width:2.6,height,rx:1.3,opacity:n ? 1 : neighbor ? .65 : .3})
        .forEach(([k,v]) => rect.setAttribute(k,v));
      return rect;
    }));
  }
  function updatePreview() {
    replaced = L.replaceMatches(editor.value, pending ? [] : result.matches, replacement.value, currentFlags().includes('g'));
    const lines = replaced.text.split('\n');
    $('preview').textContent = full ? replaced.text : lines.slice(0,200).join('\n');
    $('replaceCount').textContent = replaced.count + (replaced.count === 1 ? ' replacement' : ' replacements') +
      (!full && lines.length > 200 ? ' · First 200 lines' : '');
    $('fullBtn').textContent = full ? 'Limit to 200 lines' : 'Show full text';
    $('fullBtn').setAttribute('aria-pressed',full);
    $('apply').disabled = !replaced.count || pending;
    $('copyResult').disabled = $('download').disabled = pending || !!result.error;
    renderStats();
  }
  replacement.oninput = updatePreview;
  $('fullBtn').onclick = () => { full = !full; updatePreview(); };
  function setTab(replace) {
    $('matchesTab').setAttribute('aria-pressed',!replace);
    $('replaceTab').setAttribute('aria-pressed',replace);
    $('matchPanel').hidden = replace;
    $('replacePanel').hidden = !replace;
    if (replace) replacement.focus({preventScroll:true});
    else if (result.total) select(selected,true);
  }
  $('matchesTab').onclick = () => setTab(false);
  $('replaceTab').onclick = () => setTab(true);
  function expand(on) {
    document.querySelector('.workspace').classList.toggle('expanded', on);
    const btn = $('expandBtn');
    btn.title = on ? 'Restore split view' : 'Expand results';
    btn.setAttribute('aria-pressed', on);
    btn.setAttribute('aria-label',btn.title);
    btn.querySelector('use').setAttribute('href',on ? '#collapse' : '#expand');
  }
  $('expandBtn').onclick = () => expand($('expandBtn').getAttribute('aria-pressed') === 'false');
  function remember(value, opts) {
    const item = {pattern:value, flags:opts, count:result.total};
    store.write('recent', [item,...store.read('recent')]);
  }
  function queue(explicit = false) {
    clearTimeout(timer);
    const id = ++generation;
    abortJob?.();
    pending = true;
    $('apply').disabled = $('copyResult').disabled = $('download').disabled = true;
    $('badge').setAttribute('aria-busy', 'true');
    // Never leave old marks beneath newly typed text during the debounce.
    layer.textContent = editor.value + (editor.value.endsWith('\n') ? '\u200b' : '');
    list.inert = true;
    $('previous').disabled = $('following').disabled = true;
    syncScroll();
    async function search() {
      const value = pattern.value, opts = currentFlags();
      const error = L.checkPattern(value, opts);
      const risk = !error && L.analyzePatternRisk(value);
      const res = value ? await L.matchPattern(value, opts, editor.value, {executor:execute}) : L.problem('');
      if (id !== generation) return;
      pending = false;
      list.inert = false;
      result = res;
      $('badge').setAttribute('aria-busy','false');
      pattern.setAttribute('aria-invalid', !!error);
      const messages = [res.error];
      if (risk?.reason) messages.push(risk.reason, risk.suggestion);
      if (unavailable) messages.push('Worker unavailable. Local matching has no timeout and may freeze on complex expressions.');
      if (res.truncated) messages.push('Showing first ' + res.matches.length + ' of ' + res.total + ' matches. Only listed matches can be replaced.');
      $('notice').textContent = messages.filter(Boolean).join(' ');
      $('notice').hidden = !$('notice').textContent;
      $('notice').classList.toggle('error', !!res.error);
      highlight();
      renderMatches();
      updatePreview();
      if (explicit && value && !res.error) remember(value, opts);
    }
    if (explicit) search();
    else timer = setTimeout(search, 150);
  }
  function run() {
    queue(true);
    if (pattern.value && !L.checkPattern(pattern.value, currentFlags())) $('preview').scrollTop = 0;
  }
  $('run').onclick = run;
  pattern.oninput = () => { paintPattern(); queue(); };
  flags.forEach(b => b.onchange = () => queue());
  editor.oninput = () => { original = editor.value; lineNumbers(); queue(); };
  editor.onpaste = e => {
    const pasted = e.clipboardData?.getData('text/plain');
    if (!pasted?.includes('\r')) return;
    e.preventDefault();
    original = editor.value.slice(0,editor.selectionStart) + pasted + editor.value.slice(editor.selectionEnd);
    editor.setRangeText(pasted,editor.selectionStart,editor.selectionEnd,'end');
    lineNumbers();
    queue();
  };
  document.addEventListener('keydown', e => {
    if (dialog.open) return;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
    if (e.key === 'Escape') expand(false);
  });

  function writeText(text, keep = true) {
    if (keep) previousText = original;
    $('undoBtn').disabled = previousText === null;
    original = text;
    editor.value = text;
    editor.scrollTop = editor.scrollLeft = 0;
    lineNumbers();
  }
  $('clearBtn').onclick = () => {
    if (editor.value) writeText('');
    editor.focus();
    queue();
  };
  $('undoBtn').onclick = () => {
    if (previousText === null) return;
    const old = previousText;
    previousText = null;
    writeText(old, false);
    queue();
    toast('Previous text restored.');
  };
  $('apply').onclick = () => {
    if (pending || !replaced.count) return;
    writeText(replaced.text);
    expand(false);
    toast(replaced.count + (replaced.count === 1 ? ' replacement applied.' : ' replacements applied.'));
    queue();
  };
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const tmp = el('textarea');
      tmp.value = text;
      document.body.append(tmp);
      tmp.select();
      let done = false;
      try { done = document.execCommand('copy'); } catch { /* Show manual instructions below. */ }
      tmp.remove();
      if (!done) { toast('Clipboard unavailable. Select the text and copy manually.'); return; }
    }
    toast('Copied to clipboard.');
  }
  $('copyInput').onclick = () => copy(editor.value);
  $('copyResult').onclick = () => copy(replaced.text);
  $('download').onclick = () => {
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([replaced.text], {type:'text/plain;charset=utf-8'}));
    a.download = 'glyph-result.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  function openPanel(title, wide = false) {
    $('dialogTitle').textContent = title;
    body.replaceChildren();
    dialog.classList.toggle('wide', wide);
    if (!dialog.open) dialog.showModal();
    body.scrollTop = 0;
  }
  $('closeBtn').onclick = () => dialog.close();
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  };
  $('syntaxBtn').onclick = () => {
    openPanel('Replacement syntax');
    for (const [key, info] of [
      ['$&','Insert the entire match.'],['$1 … $99','Insert a numbered group.'],
      ['$<name>','Insert a named group.'],['$$','Insert a dollar sign.']
    ]) {
      const p = el('p');
      p.append(el('code', key), '  ' + info);
      body.append(p);
    }
    body.append(el('br'), el('p', 'Turn on g to replace all listed matches. Leave the field empty to remove matched text.'));
  };
  function load(item, initial = false) {
    dialog.close();
    expand(false);
    $('matchesTab').setAttribute('aria-pressed', 'true');
    $('replaceTab').setAttribute('aria-pressed','false');
    $('matchPanel').hidden = false;
    $('replacePanel').hidden = true;
    if (item.sample !== undefined) {
      writeText(item.sample, !initial);
      replacement.value = item.pattern === L.SAMPLE_PATTERN ? initialReplacement : '';
      full = false;
    }
    pattern.value = item.pattern;
    pattern.scrollLeft = 0;
    flags.forEach(b => { b.checked = item.flags.includes(b.value); });
    paintPattern();
    if (initial) queue(false);
    else run();
  }
  const workspaceSample = {...L.templates[0], sample:L.SAMPLE_TEXT};
  $('resetBtn').onclick = () => { load(workspaceSample); toast('Sample workspace restored.'); };
  $('workbench').onclick = () => { expand(false); setTab(false); pattern.focus(); };
  $('templates').onclick = () => {
    openPanel('Pattern templates',true);
    const controls = el('div',undefined,'search-controls'), search = el('input');
    search.type = 'search';
    search.placeholder = 'Search templates';
    search.setAttribute('aria-label','Search templates');
    search.dataset.testid = 'template-search';
    const box = el('div',undefined,'search-field');
    box.replaceChildren(demoNodes('<svg aria-hidden="true"><use href="#search"/></svg>'));
    box.append(search);
    const category = el('select');
    category.id = 'category';
    category.setAttribute('aria-label', 'Category');
    for (const name of ['All categories', ...new Set(L.templates.map(t => t.category))]) category.add(new Option(name));
    controls.append(box, category);
    const items = el('div', undefined, 'library');
    body.append(controls, items, el('p', 'Choosing a template loads its expression, flags and sample. Undo restores your previous text.'));
    function filter() {
      items.replaceChildren();
      const term = search.value.toLowerCase().trim();
      L.templates.forEach((t,i) => {
        if ((category.selectedIndex && t.category !== category.value) ||
            ![t.name,t.category,t.description].join(' ').toLowerCase().includes(term)) return;
        const b = el('button',undefined,'option');
        b.dataset.testid = 'template-' + i;
        b.append(el('small',t.category), el('strong', t.name), el('span', t.description));
        b.onclick = () => load(t);
        items.append(b);
      });
      if (!items.children.length) items.append(el('p', 'No templates found. Try another search.'));
    }
    search.oninput = category.onchange = filter;
    filter();
    search.focus();
  };
  $('textTools').onclick = () => {
    openPanel('Text tools');
    Object.entries(L.tools).forEach(([id,name]) => {
      const b = el('button',name,'tool');
      b.dataset.testid = 'tool-' + id;
      b.append(demoNodes('<svg aria-hidden="true"><use href="#next"/></svg>'));
      b.onclick = () => {
        const change = L.transform(id,original);
        if (change.count) { writeText(change.text); queue(); }
        dialog.close();
        toast(name + ' · ' + change.count + (change.count === 1 ? ' change' : ' changes'));
      };
      body.append(b);
    });
  };
  $('save').onclick = () => {
    const value = pattern.value, opts = currentFlags();
    if (!value || L.checkPattern(value, opts)) { toast('Enter a valid pattern to save.'); pattern.focus(); return; }
    openPanel('Save pattern');
    const items = store.read('saved');
    if (items.length >= 10) {
      const manage = el('button','Manage saved patterns','primary');
      manage.onclick = () => snippets(true);
      body.append(el('p', 'You have 10 saved patterns. Remove one to make room.'),el('br'),manage);
      return;
    }
    const form = el('form'), field = el('input'), label = el('label','Pattern name');
    field.id = 'snippetName';
    field.dataset.testid = 'snippet-name';
    field.maxLength = 60;
    field.required = true;
    field.pattern = '.*\\S.*';
    label.htmlFor = field.id;
    const submit = el('button','Save pattern','primary');
    submit.dataset.testid = 'save-submit';
    form.append(label, field, el('code','/' + value + '/' + opts), submit);
    form.onsubmit = e => {
      e.preventDefault();
      if (!field.value.trim()) return;
      const saved = store.write('saved',[{name:field.value.trim(), pattern:value, flags:opts}, ...items]);
      dialog.close();
      toast(saved ? 'Pattern saved.' : 'Saved for this session only. Storage is unavailable.');
    };
    body.append(form);
    field.focus();
  };
  function snippets(saved) {
    openPanel(saved ? 'Saved patterns' : 'Recent runs');
    const items = store.read(saved ? 'saved' : 'recent');
    if (!items.length) body.append(el('p', saved ? 'Use Save pattern to keep up to 10 expressions here.' :
      'Press Run to keep a history of your last 10 searches.'));
    items.forEach((item,i) => {
      const row = el('div',undefined,'item'), b = el('button',undefined,'snippet');
      b.dataset.testid = (saved ? 'saved-' : 'recent-') + i;
      b.append(el('strong',saved ? item.name : item.count + (item.count === 1 ? ' match' : ' matches')),
        el('code','/' + item.pattern + '/' + item.flags));
      b.onclick = () => load(item);
      row.append(b);
      if (saved) {
        const remove = el('button',undefined,'icon');
        remove.setAttribute('aria-label','Remove ' + item.name);
        remove.replaceChildren(demoNodes('<svg aria-hidden="true"><use href="#trash"/></svg>'));
        remove.onclick = () => {
          store.write('saved',items.filter((_,j) => i !== j));
          snippets(true);
        };
        row.append(remove);
      }
      body.append(row);
    });
  }
  $('saved').onclick = () => snippets(true);
  $('historyBtn').onclick = () => snippets(false);
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('modifier').textContent = '⌘';
  const initial = {...workspaceSample};
  if (query.has('pattern')) initial.pattern = query.get('pattern');
  load(initial, true);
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
