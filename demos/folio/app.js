(() => {
  'use strict';
  const L = window.FolioLogic;
  const { escapeHTML: esc } = L;
  const $ = id => document.getElementById(id);
  const all = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const paths = {
    down: 'm6 9 6 6 6-6', up: 'm6 15 6-6 6 6', right: 'm9 6 6 6-6 6',
    plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
    undo: 'M9 4 3.5 9.5 9 15M4 9.5h10.5a6 6 0 0 1 0 12H11',
    redo: 'm15 4 5.5 5.5L15 15m5-5.5H9.5a6 6 0 0 0 0 12H13',
    printer: 'M6 8V3h12v5M6 17H3V9a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v8h-3M6 14h12v7H6zM17 11h1',
    download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    upload: 'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
    moon: 'M21 13A9 9 0 0 1 11 3 9 9 0 1 0 21 13Z',
    sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
    cloud: 'M6 18H5a4.5 4.5 0 0 1 0-9A7 7 0 0 1 18.5 10 4 4 0 0 1 19 18h-1M8.5 15l2.5 2.5 5-5',
    edit: 'M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M10 14l1-4 8-8 3 3-8 8z',
    palette: 'M12 3a9 9 0 1 0 0 18c2.5 0 3-1.8 2-3.4S14.5 15 16 15h2c5 0 4.5-12-6-12zM7 11h.5M10 7.5h.5M14.5 7.5h.5M17.5 11h.5',
    layers: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    shrink: 'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6',
    mail: 'M2 5h20v14H2zM2 6l10 7 10-7',
    phone: 'M7.5 3H4C1 3 4 13 8 16s13 8 13 4v-4l-5-2-2 2a15 15 0 0 1-6-6l2-2z',
    pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0m-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
    link: 'm10 13.5 4-4M8 10l-3 3a4.5 4.5 0 0 0 6 7l3-3m2-3 3-3a4.5 4.5 0 0 0-6-7l-3 3',
    personal: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2',
    summary: 'M4 5h16M4 10h16M4 15h16M4 20h10',
    experience: 'M3 7h18v14H3zM8 7V3h8v4M3 12q9 4 18 0m-9 1v3',
    projects: 'M2 5h8l2 3h10v12H2zM2 11h20',
    education: 'm2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6m4-2v8',
    skills: 'm12 2 3 7 7 .5-5.5 5.2L18 22l-6-4-6 4 1.5-7.3L2 9.5 9 9z',
    certifications: 'M19 9a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-11 6-1 7 5-3 5 3-1-7',
    file: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h4',
    code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
    trash: 'M3 6h18M6 6l1 15h10l1-15m-9 0V3h6v3m-5 4v7m4-7v7',
    copy: 'M9 9h12v12H9zM5 15H3V3h12v2', check: 'm4 12 5 5L20 6',
    eye: 'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    off: 'M3 3l18 18M6 6q-2 2-4 6 6 9 14 7m-6-14q7-2 12 7l-2 3M9 9a4 4 0 0 0 6 6',
    grip: 'M9 5h.1m5.9 0h.1M9 12h.1m5.9 0h.1M9 19h.1m5.9 0h.1'
  };
  paths.text = paths.summary;
  paths.languages = paths.globe;
  const icon = name => '<svg class="icon i-' + name + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (paths[name] || paths.file) + '"/></svg>';
  all('[data-icon]').forEach(el => el.replaceWith(demoNodes(icon(el.dataset.icon))));
  const query = new URLSearchParams(location.search);
  const demo = query.get('demo') === '1';
  let adapter;
  try { adapter = window.localStorage; } catch {}
  const store = L.storage(adapter);
  let state = demo ? { data: L.sample(), layout: L.layoutFor() } : store.load();
  if (L.themes.includes(query.get('theme'))) state.layout.theme = query.get('theme');
  const stack = L.history(state);
  let tab = 'content', zoom = ['fit', '75', '100'].includes(query.get('zoom')) ? query.get('zoom') : '75';
  const opened = new Set(['personal']);
  const panel = $('panel');
  let toastTimer, saveTimer, dirty = false;
  function toast(message) {
    $('toast').hidden = false;
    $('toast').textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2800);
  }
  function saveStatus(text) {
    $('save').replaceChildren(demoNodes(icon(demo ? 'eye' : 'cloud') + esc(text)));
  }
  function flush() {
    clearTimeout(saveTimer);
    if (dirty && !demo) {
      dirty = !store.save(state);
      saveStatus(dirty ? 'Unsaved · export a backup' : 'Saved locally');
    }
  }
  function changed() {
    $('undo').disabled = !stack.canUndo;
    $('redo').disabled = !stack.canRedo;
    if (demo) return;
    dirty = true;
    saveStatus('Saving…');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 350);
  }
  function commit(next, key) {
    if (!stack.push(next, key)) return;
    state = next;
    changed();
    if (!key) renderEditor();
    update();
  }
  function travel(action) {
    if (action === 'undo' ? !stack.canUndo : !stack.canRedo) return;
    const el = document.activeElement;
    const path = el.dataset.path;
    const pos = el.selectionStart;
    state = stack[action]();
    changed();
    renderEditor();
    update();
    if (path) {
      const target = panel.querySelector('[data-path="' + path + '"]');
      target?.focus({preventScroll: true});
      if (target && pos != null && target.selectionStart != null) target.setSelectionRange(pos, pos);
    }
  }
  function setUI(mode) {
    document.documentElement.dataset.ui = mode;
    $('ui').replaceChildren(demoNodes(icon(mode === 'dark' ? 'sun' : 'moon')));
    $('ui').title = 'Use ' + (mode === 'dark' ? 'light' : 'dark') + ' mode';
    $('ui').setAttribute('aria-label', $('ui').title);
  }
  $('ui').onclick = () => {
    const mode = document.documentElement.dataset.ui === 'dark' ? 'light' : 'dark';
    setUI(mode);
    if (!demo) store.saveUI(mode);
  };
  $('undo').onclick = () => travel('undo');
  $('redo').onclick = () => travel('redo');
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  const labels = {
    personal: 'Personal details', summary: 'Summary', links: 'Link', experience: 'Position',
    projects: 'Project', education: 'Education', skills: 'Skill group', certifications: 'Certification',
    languages: 'Language', custom: 'Entry'
  };
  const fieldNames = {
    name: 'Full name', title: 'Professional title', email: 'Email', phone: 'Phone', website: 'Website',
    url: 'URL', start: 'Start date', end: 'End date', current: 'I currently work here',
    bullets: 'Highlights · one bullet per line', subtitle: 'Subtitle (optional)', field: 'Field of study',
    skills: 'Skills · separate with commas', notes: 'Additional notes', link: 'Link (optional)', role: 'Job title'
  };
  const fieldIcons = { email: 'mail', phone: 'phone', location: 'pin', website: 'globe' };
  const upper = s => s[0].toUpperCase() + s.slice(1);
  const typeOf = id => L.isCustom(id) ? 'custom' : id;
  const sectionTitle = s => s.id === 'summary' && s.heading === 'Profile' ? 'Summary' : s.heading;
  const getByPath = (obj, path) => path.split('.').reduce((item, k) => item[k], obj);
  const itemPath = id => L.isCustom(id) ? 'custom.' + state.data.custom.findIndex(c => c.id === id) + '.items' : id;
  function field(key, path = '', row = state.data) {
    const full = path + key, value = row[key];
    const label = key === 'name' && path ? 'Name' : key === 'summary' ? 'Professional summary' : fieldNames[key] || upper(key);
    let type = ['date', 'start', 'end'].includes(key) ? 'month' : 'text';
    if (key === 'email') type = 'email';
    if (key === 'phone') type = 'tel';
    const common = 'data-path="' + full + '" data-testid="' + full.replaceAll('.', '-') + '" aria-describedby="error-' + full + '"';
    if (key === 'current') return '<label class="check wide"><input type="checkbox" data-path="' + full + '" data-testid="' + full.replaceAll('.', '-') + '"' + (value ? ' checked' : '') + '>' + esc(label) + '</label>';
    const area = ['summary', 'notes', 'bullets'].includes(key);
    const small = ['start','end','company','role','degree','field','language','proficiency','issuer','date','url','label'].includes(key) || (!path && fieldIcons[key]);
    const leading = path ? '' : fieldIcons[key];
    const input = area ? '<textarea rows="' + (key === 'summary' ? 6 : 4) + '" ' + common + '>' + esc(value) + '</textarea>' :
      '<input type="' + type + '" ' + common + ' value="' + esc(value) + '"' + (key === 'end' && row.current ? ' disabled' : '') +
      (key === 'name' && !path ? ' required' : '') + '>';
    return '<label class="field' + (small ? '' : ' wide') + '">' + esc(label) +
      '<span class="input-wrap">' + (leading ? icon(leading) : '') + input + '</span>' +
      '<small id="error-' + full + '" class="error" hidden></small></label>';
  }
  function tool(act, symbol, title, disabled = false) {
    return '<button class="tool" data-do="' + act + '" data-testid="' + act + '" aria-label="' + title +
      '" title="' + title + '"' + (disabled ? ' disabled' : '') + '>' + icon(symbol) + '</button>';
  }
  const grip = '<span class="grip" draggable="true" title="Drag to reorder">' + icon('grip') + '</span>';
  function moves(index, length) {
    return tool('move-up', 'up', 'Move up', !index) + tool('move-down', 'down', 'Move down', index === length - 1);
  }
  function list(id) {
    const items = L.itemsFor(state.data, id), type = typeOf(id);
    return '<div class="item-list" data-list="' + id + '">' + items.map((row, i) =>
      '<div class="entry-box row-item" data-index="' + i + '"><div class="entry-tools">' + grip +
      '<b>' + labels[type] + ' ' + (i+1) + '</b>' + moves(i, items.length) +
      tool('duplicate', 'copy', 'Duplicate') + tool('delete', 'trash', 'Delete') + '</div>' +
      '<div class="grid">' + Object.keys(L.schemas[type]).map(key => field(key, itemPath(id) + '.' + i + '.', row)).join('') +
      '</div><small class="duration"></small></div>').join('') +
      '<button class="add" data-do="add" data-testid="add-' + id + '">' + icon('plus') + 'Add ' + labels[type].toLowerCase() + '</button></div>';
  }
  function accordion({ id, heading, visible = true }) {
    const open = opened.has(id);
    let body = '', count = '';
    if (id === 'personal') body = '<div class="grid">' +
      ['name','title','email','phone','location','website'].map(k => field(k)).join('') + '</div>' + list('links');
    else if (id === 'summary') body = field(id) + '<small id="counter" data-testid="summary-count"></small>';
    else {
      body = list(id);
      const size = L.itemsFor(state.data, id).length;
      if (size) count = '<span class="count">' + size + '</span>';
    }
    return '<section class="accordion" data-id="' + id + '"><button class="accordion-title" data-do="fold" data-testid="section-' + id + '" aria-expanded="' + open + '">' +
      '<span class="badge">' + icon(id) + '</span><span>' + esc(sectionTitle({id,heading})) + '</span>' + count +
      (visible ? '' : icon('off')) + icon(open ? 'up' : 'down') + '</button>' +
      '<div class="accordion-body"' + (open ? '' : ' hidden') + '>' + body + '</div></section>';
  }
  function sectionsPanel() {
    const sections = state.layout.sections;
    return '<h2>Sections</h2><p>Drag to reorder, edit a heading, or hide a section from your resume.</p>' +
      '<div class="section-list" data-list="sections">' +
      sections.map((s, i) => '<div class="section-row row-item' + (s.visible ? '' : ' muted') + '" data-index="' + i + '">' +
        grip + '<input aria-label="Rename ' + esc(L.headings[s.id] || 'custom section') + '" data-testid="heading-' + s.id +
        '" data-heading="' + i + '" value="' + esc(s.heading) + '">' + moves(i, sections.length) +
        tool('toggle', s.visible ? 'eye' : 'off', s.visible ? 'Hide section' : 'Show section') +
        (L.isCustom(s.id) ? tool('delete', 'trash', 'Delete section') : '') + '</div>').join('') + '</div>' +
      addSection() + '<p>Nord places skills and languages in the sidebar. Empty sections stay off the page.</p>';
  }
  function addSection() {
    return '<button class="outline new-section" data-do="custom" data-testid="add-custom">' + icon('plus') + 'Add custom section</button>';
  }
  function designPanel() {
    const l = state.layout;
    function group(label, key, items) {
      return '<h3>' + label + '</h3><div class="options">' + items.map(x =>
        '<button data-setting="' + key + '" data-value="' + x + '" data-testid="' + key + '-' + x +
        '" aria-pressed="' + (x === l[key]) + '">' + upper(x) + '</button>').join('') + '</div>';
    }
    return '<h2>Design</h2><p>These settings apply to every page and your PDF.</p>' +
      '<h3>Template</h3><div class="template-cards">' + L.themes.map((t,i) =>
        '<button data-theme="' + t + '" aria-pressed="' + (t === l.theme) + '"><span class="mini"></span>' + upper(t) +
        '<small>' + ['Classic serif','Two columns','Minimal type'][i] + '</small></button>').join('') +
      '</div><h3>Accent color</h3><div class="swatches">' + L.accents.map((c,i) =>
        '<button style="--color:' + c + '" aria-label="' + ['Violet','Blue','Teal','Slate','Berry','Copper','Ink'][i] +
        '" aria-pressed="' + (c === l.accent) + '" data-setting="accent" data-value="' + c + '" data-testid="accent-' + i + '">' +
        (c === l.accent ? icon('check') : '') + '</button>').join('') + '</div>' +
      group('Density', 'density', ['compact','normal','relaxed']) + group('Font size', 'size', ['S','M','L']);
  }
  function renderEditor() {
    for (const b of all('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    $('score').hidden = tab !== 'content';
    panel.replaceChildren(demoNodes(tab === 'design' ? designPanel() : tab === 'sections' ? sectionsPanel() :
      accordion({id:'personal',heading:labels.personal}) + state.layout.sections.map(accordion).join('') + addSection()));
    annotate();
  }
  function annotate() {
    const {data,layout} = state;
    $('file-title').textContent = (data.name.trim() ? data.name.trim() + ' — ' : 'My ') + 'Resume';
    const { score, suggestions } = L.completeness(data,layout);
    $('percentage').textContent = score + '%';
    $('ring').setAttribute('stroke-dasharray', score + ' 100');
    $('hint').textContent = suggestions[0]?.hint || 'All essentials covered. Review your layout';
    if (tab !== 'content') return;
    const errors = L.validate(data);
    for (const el of all('[data-path]', panel)) {
      const key = el.dataset.path, msg = errors[key] || '';
      el.setAttribute('aria-invalid', !!msg);
      const error = $('error-' + key);
      if (error) { error.hidden = !msg; error.textContent = msg; }
    }
    for (const row of all('[data-list="experience"] .row-item', panel)) {
      const x = data.experience[row.dataset.index];
      row.querySelector('.duration').textContent = L.duration(x.start, x.end, x.current);
      row.querySelector('[data-path$=".end"]').disabled = x.current;
    }
    const c = L.count(data.summary);
    $('counter').textContent = c.words + ' words · ' + c.characters + ' characters';
  }
  function switchTab(next) {
    tab = next;
    renderEditor();
    $('editor-scroll').scrollTop = 0;
  }
  function reveal(id) {
    opened.add(id);
    switchTab('content');
    const section = panel.querySelector('[data-id="' + id + '"]');
    section.scrollIntoView({ block: 'start' });
    section.querySelector('input, textarea, .add')?.focus({preventScroll:true});
  }
  $('score').onclick = () => {
    const suggestions = L.completeness(state.data, state.layout).suggestions;
    if (!suggestions.length) return switchTab('design');
    if (state.layout.sections.some(s => !s.visible && s.id === suggestions[0].id)) return switchTab('sections');
    reveal(suggestions[0].id);
  };
  all('[data-tab]').forEach(el => el.onclick = () => switchTab(el.dataset.tab));
  panel.addEventListener('input', e => {
    const el = e.target;
    const next = structuredClone(state);
    if (el.dataset.heading !== undefined) {
      const s = next.layout.sections[el.dataset.heading];
      s.heading = el.value.trim() || L.headings[s.id] || 'Custom section';
      commit(next, 'heading' + s.id);
    } else if (el.dataset.path) {
      const keys = el.dataset.path.split('.');
      const key = keys.pop();
      const target = keys.reduce((o, k) => o[k], next.data);
      target[key] = el.type === 'checkbox' ? el.checked : el.value;
      commit(next, el.dataset.path);
    }
  });
  panel.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.heading !== undefined) el.value = state.layout.sections[el.dataset.heading].heading;
    if (/(^website$|\.(url|link)$)/.test(el.dataset.path)) {
      const url = L.safeURL(el.value);
      if (url && url !== el.value) { el.value = url; el.dispatchEvent(new Event('input', {bubbles:true})); }
    }
  });
  function changeList(id, i, action, to) {
    const next = structuredClone(state);
    const sections = id === 'sections';
    const path = sections ? 'layout.sections' : 'data.' + itemPath(id);
    const list = getByPath(next, path);
    if (action === 'add') { to = list.length; list.push({ ...L.schemas[typeOf(id)] }); }
    else if (action === 'duplicate') { to = i + 1; list.splice(to, 0, { ...list[i] }); }
    else if (action === 'delete') {
      if (sections) next.data.custom = next.data.custom.filter(c => c.id !== list[i].id);
      list.splice(i, 1);
      to = Math.min(list.length - 1, i);
    } else {
      if (action !== 'drag') to = i + (action === 'move-up' ? -1 : 1);
      const result = sections ? L.reorder(list, list[i].id, to) : L.move(list, i, to - i);
      if (result === list) return;
      list.splice(0, list.length, ...result);
    }
    commit(next);
    const group = panel.querySelector('[data-list="' + id + '"]');
    const row = group.querySelector('[data-index="' + to + '"]');
    const button = row?.querySelector('[data-do="' + action + '"]:not(:disabled)');
    const focus = (action.startsWith('move') && button) || row?.querySelector('input,textarea') || group.querySelector('.add');
    focus?.focus();
    if (action === 'delete') toast('Removed · Undo to restore');
    if (action === 'duplicate') toast('Entry duplicated');
    if (action === 'drag') toast('Order updated');
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const action = b.dataset.do;
    if (action === 'fold') {
      const section = b.closest('.accordion');
      const id = section.dataset.id;
      if (opened.has(id)) opened.delete(id); else opened.add(id);
      b.setAttribute('aria-expanded', opened.has(id));
      b.lastElementChild.replaceWith(demoNodes(icon(opened.has(id) ? 'up' : 'down')));
      section.lastElementChild.hidden = !opened.has(id);
    } else if (action === 'custom') {
      const next = L.addCustom(state);
      const id = next.layout.sections.at(-1).id;
      tab = 'sections';
      opened.add(id);
      commit(next);
      const field = panel.querySelector('[data-testid="heading-' + id + '"]');
      field.focus(); field.select();
      toast('Name your section, then edit it in Content');
    } else if (b.dataset.setting) {
      const next = structuredClone(state);
      next.layout[b.dataset.setting] = b.dataset.value;
      commit(next);
      panel.querySelector('[data-testid="' + b.dataset.testid + '"]').focus();
    } else if (action) {
      const i = Number(b.closest('.row-item')?.dataset.index);
      if (action === 'toggle') {
        const next = structuredClone(state);
        const section = next.layout.sections[i];
        section.visible = !section.visible;
        commit(next);
        all('[data-do="toggle"]', panel)[i].focus();
        toast(section.visible ? 'Section visible' : 'Section hidden');
      } else changeList(b.closest('[data-list]').dataset.list, i, action);
    }
  });
  let drag;
  function clearDrops() {
    all('.before, .after', panel).forEach(el => el.classList.remove('before','after'));
  }
  panel.addEventListener('dragstart', e => {
    if (!e.target.matches('.grip')) return;
    const row = e.target.closest('.row-item');
    drag = { group: row.parentElement, from: Number(row.dataset.index) };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(drag.from));
    row.classList.add('dragging');
  });
  function dropTarget(e) {
    const row = e.target.closest('.row-item');
    if (!drag || row?.parentElement !== drag.group) return;
    const rect = row.getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    const index = Number(row.dataset.index) + Number(after);
    e.preventDefault();
    return { row, after, to: index - Number(index > drag.from) };
  }
  panel.addEventListener('dragover', e => {
    clearDrops();
    const target = dropTarget(e);
    if (target) target.row.classList.add(target.after ? 'after' : 'before');
  });
  panel.addEventListener('dragleave', e => { if (!panel.contains(e.relatedTarget)) clearDrops(); });
  function endDrag() {
    clearDrops();
    panel.querySelector('.dragging')?.classList.remove('dragging');
    drag = null;
  }
  panel.addEventListener('dragend', endDrag);
  panel.addEventListener('drop', e => {
    const target = dropTarget(e);
    if (target) changeList(drag.group.dataset.list, drag.from, 'drag', target.to);
    endDrag();
  });

  function closeMenus() {
    for (const b of all('[aria-controls]')) { $(b.getAttribute('aria-controls')).hidden = true; b.setAttribute('aria-expanded','false'); }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    const menu = b?.getAttribute('aria-controls');
    const show = menu && $(menu).hidden;
    closeMenus();
    if (show) { $(menu).hidden = false; b.setAttribute('aria-expanded','true'); }
    if (b?.dataset.theme) {
      const next = structuredClone(state);
      next.layout.theme = b.dataset.theme;
      const inPanel = panel.contains(b);
      commit(next);
      if (inPanel) panel.querySelector('[data-theme="' + b.dataset.theme + '"]').focus();
    }
    if (b?.dataset.zoom) { setZoom(b.dataset.zoom); $('zoom').focus(); }
    if (b?.dataset.action) fileAction(b.dataset.action);
  });
  document.addEventListener('focusin', e => { if (!e.target.closest('.popup')) closeMenus(); });
  function replace(title, message, label, next) {
    const dialog = $('confirm');
    $('dialog-title').textContent = title;
    $('dialog-message').textContent = message + ' This replaces all current content and design settings. You can undo this change.';
    $('accept').textContent = label;
    dialog.returnValue = '';
    dialog.onclose = () => {
      if (dialog.returnValue !== 'ok') return;
      opened.clear(); opened.add('personal');
      switchTab('content');
      commit(next);
      $('viewport').scrollTop = 0;
      toast('Resume updated');
    };
    dialog.showModal();
  }
  function fileAction(action) {
    if (action === 'import') return $('import-file').click();
    if (action === 'sample') return replace('Load sample resume?', 'Use Avery Quinn’s fictional design resume.', 'Load sample', {data:L.sample(),layout:L.layoutFor()});
    if (action === 'clear') return replace('Clear your resume?', 'Start with a blank resume.', 'Clear all', {data:L.blank(),layout:L.layoutFor()});
    if (action === 'print') { flush(); window.print(); return; }
    const [build, type] = { txt: [L.ats, 'text/plain'], md: [L.markdown, 'text/markdown'], json: [L.backup,'application/json'] }[action];
    const blob = new Blob([build(state)], {type:type + ';charset=utf-8'});
    const anchor = document.createElement('a');
    anchor.download = 'folio-resume.' + action;
    anchor.href = URL.createObjectURL(blob);
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 3000);
    toast('Exported ' + anchor.download);
  }
  $('import-file').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const incoming = L.parseBackup(await file.text());
      replace('Import resume?', 'Open the selected Folio backup.', 'Import', incoming);
    } catch (err) { toast(err.message || 'Could not read this file. Choose a Folio backup.'); }
  };

  // Printed sheets and screen previews share these exact nodes.
  function flower() {
    return '<svg class="rosette" viewBox="-52 -52 104 104" aria-hidden="true">' +
      Array.from({length: 32}, (_,i) => '<ellipse cx="0" cy="-18" rx="16" ry="31" transform="rotate(' + i * 11.25 + ')"/>').join('') + '</svg>';
  }
  function linked(label, url) {
    const href = L.safeURL(url);
    return href ? '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>' : esc(label);
  }
  function header(side) {
    const {data, layout} = state;
    const nord = layout.theme === 'nord';
    const contacts = L.contact(data);
    const info = '<div class="contact-line">' + contacts.map(c =>
      '<span>' + icon(c.icon) + '<span>' + linked(c.label, c.href) + '</span></span>').join('') + '</div>';
    if (side) return flower() + (contacts.length ? '<h2>Contact</h2>' + info : '');
    const name = data.name.trim() ? '<h1>' + esc(data.name) + '</h1>' : '';
    const title = data.title.trim() ? '<p>' + esc(data.title) + '</p>' : '';
    return '<div class="identity"><div>' + name + title + '</div>' + (layout.theme === 'slate' ? flower() : '') + '</div>' +
      (!nord && contacts.length ? info : '');
  }
  function entryHTML(id, e) {
    const url = e.link && linked(L.shortURL(e.link), e.link);
    const date = e.date && '<time>' + esc(e.date) + '</time>';
    const right = (url || date) ? '<span class="meta">' + [url,date].filter(Boolean).join(' · ') + '</span>' : '';
    const head = e.title || right ? '<div class="entry-head"><b>' + esc(e.title) + '</b>' + right + '</div>' : '';
    const sub = e.subtitle ? '<div class="sub">' + esc(e.subtitle) + '</div>' : '';
    const bullets = e.bullets.map(b => '<li>' + esc(b) + '</li>').join('');
    return '<div class="entry' + (e.bullets.length > 1 ? ' multiple' : '') + '">' + head + sub + (e.text ? '<p>' + esc(e.text) + '</p>' : '') +
      (bullets ? '<ul>' + bullets + '</ul>' : '') + '</div>';
  }
  const pages = $('pages');
  function newSheet() {
    const paper = document.createElement('article');
    paper.className = 'paper theme-' + state.layout.theme;
    paper.dataset.testid = 'a4-page';
    paper.dataset.density = state.layout.density;
    paper.dataset.size = state.layout.size;
    paper.setAttribute('aria-label','Page ' + (pages.childElementCount + 1));
    paper.replaceChildren(demoNodes((state.layout.theme === 'nord' ? '<div class="column side"></div>' : '') + '<div class="column main"></div>'));
    pages.append(paper);
    return paper;
  }
  // Split only an entry taller than a full column. Range keeps formatting and links intact.
  function partition(block, offset) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.length >= offset) break;
      offset -= node.length;
    }
    if (!node) return;
    const range = document.createRange();
    range.selectNodeContents(block);
    range.setStart(node,offset);
    const rest = block.cloneNode(false);
    rest.append(range.extractContents());
    return rest;
  }
  function flow(side, content) {
    let index = 0, column;
    function advance() {
      column = (pages.children[index++] || newSheet()).querySelector(side ? '.side' : '.main');
    }
    advance();
    const over = () => column.scrollHeight > column.clientHeight;
    function place(block) {
      column.append(block);
      if (over() && column.childElementCount > 1) {
        advance();
        column.append(block);
      }
      while (over() && block.textContent.length > 1) {
        const text = block.textContent;
        let lo = 1, hi = text.length - 1;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          const trial = block.cloneNode(true);
          partition(trial, mid);
          column.replaceChildren(trial);
          if (over()) hi = mid - 1; else lo = mid;
        }
        const boundary = text.lastIndexOf(' ',lo - 1);
        if (boundary > lo * .85) lo = boundary + 1;
        if (/[\uD800-\uDBFF]/.test(text[lo-1])) lo++;
        const rest = partition(block,lo);
        column.replaceChildren(block);
        advance();
        column.append(rest);
        block = rest;
      }
    }
    function fragment(cls, html) {
      const block = document.createElement('div');
      block.className = 'block ' + cls;
      block.replaceChildren(demoNodes(html));
      place(block);
    }
    fragment('paper-header',header(side));
    for (const s of content) {
      const heading = '<h2>' + esc(s.heading) + '</h2>';
      if (['skills','languages'].includes(s.id)) {
        const items = s.entries.map(e => '<span class="pair">' + (e.title ? '<b>' + esc(e.title) + '</b> ' : '') + esc(e.text) + '</span>');
        fragment('start ' + s.id, heading + '<div class="pairs">' + items.join(' ') + '</div>');
      } else s.entries.forEach((e,i) => fragment((i ? 'following ' : 'start ') + s.id, (i ? '' : heading) + entryHTML(s.id,e)));
    }
  }
  function renderPreview() {
    const {theme,accent} = state.layout;
    all('#themes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.theme === theme));
    const sections = L.sections(state);
    const sidebar = s => theme === 'nord' && ['skills','languages'].includes(s.id);
    pages.style.setProperty('--ink',accent);
    pages.replaceChildren();
    flow(false, sections.filter(s => !sidebar(s)));
    if (theme === 'nord') flow(true, sections.filter(sidebar));
    const n = pages.childElementCount;
    $('page-info').textContent = 'A4  ·  ' + n + (n === 1 ? ' page' : ' pages');
    resize();
  }
  function update() {
    annotate();
    renderPreview();
  }
  const viewport = $('viewport');
  const mobile = matchMedia('screen and (max-width: 820px)');
  let scale;
  function resize() {
    const sheet = pages.firstElementChild;
    if (!sheet) return;
    const width = sheet.offsetWidth, height = sheet.offsetHeight;
    const stacked = mobile.matches && !document.body.classList.contains('expanded');
    const space = (viewport.clientWidth - (stacked ? 30 : 48)) / width;
    const fit = Math.min(space, (viewport.clientHeight - 30) / height, 1);
    scale = zoom === 'fit' ? fit : Number(zoom) / 100;
    $('page-info').hidden = viewport.clientWidth - width * scale < 204;
    $('level').textContent = zoom === 'fit' ? 'Fit' : zoom + '%';
    $('minus').disabled = scale <= .25;
    $('plus').disabled = scale >= 1.5;
    $('sheet-frame').style.width = width * scale + 'px';
    $('sheet-frame').style.height = pages.offsetHeight * scale + 'px';
    pages.style.transform = 'scale(' + scale + ')';
  }
  function setZoom(next) {
    const ratio = viewport.scrollTop / scale;
    zoom = next;
    resize();
    viewport.scrollTop = ratio * scale;
  }
  function bump(direction) {
    const stops = [25, 40, 50, 60, 75, 85, 100, 125, 150];
    const next = (direction > 0 ? stops : stops.reverse()).find(x => (x - scale*100) * direction > .01);
    if (next) setZoom(String(next));
  }
  $('minus').onclick = () => bump(-1);
  $('plus').onclick = () => bump(1);
  function toggleExpand() {
    const on = document.body.classList.toggle('expanded');
    const b = $('expand');
    b.replaceChildren(demoNodes(icon(on ? 'shrink' : 'expand')));
    b.title = on ? 'Return to editor' : 'Expand preview';
    b.setAttribute('aria-label',b.title);
    resize();
    if (on) b.focus();
  }
  $('expand').onclick = toggleExpand;
  let savedScroll = 0;
  $('jump').onclick = () => {
    const shown = document.querySelector('.workspace').getBoundingClientRect().top < innerHeight * .5;
    if (shown) window.scrollTo(0, savedScroll);
    else {
      savedScroll = window.scrollY;
      document.querySelector('.workspace').scrollIntoView();
    }
  };
  function jumpLabel() {
    const shown = document.querySelector('.workspace').getBoundingClientRect().top < innerHeight * .5;
    const label = shown ? 'Back to editor' : 'Preview resume';
    const jump = $('jump');
    if (jump.title === label) return;
    jump.title = label;
    jump.setAttribute('aria-label',label);
    jump.replaceChildren(demoNodes(icon(shown ? 'edit' : 'eye') + '<span>' + (shown ? 'Editor' : 'Preview') + '</span>'));
  }
  window.addEventListener('scroll',jumpLabel,{passive:true});
  const narrow = matchMedia('screen and (max-width: 1030px)');
  let wideZoom = zoom;
  window.addEventListener('resize', () => {
    if (matchMedia('print').matches) return;
    if (narrow.matches !== stackedBefore) {
      if (narrow.matches) { wideZoom = zoom; setZoom('fit'); }
      else setZoom(wideZoom);
      stackedBefore = narrow.matches;
    }
  });
  let stackedBefore = narrow.matches;
  new ResizeObserver(resize).observe(viewport);
  document.addEventListener('keydown', e => {
    if ($('confirm').open) return;
    if (e.key === 'Escape') {
      const active = document.querySelector('[aria-controls][aria-expanded="true"]');
      if (active) { closeMenus(); active.focus(); }
      else if (document.body.classList.contains('expanded')) toggleExpand();
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && ['z','y'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      travel(e.key.toLowerCase() === 'y' || e.shiftKey ? 'redo' : 'undo');
    }
  });
  if (narrow.matches && !query.has('zoom')) zoom = 'fit';
  setUI(['light','dark'].includes(query.get('ui')) ? query.get('ui') : demo ? 'light' : store.loadUI());
  saveStatus(demo ? 'Demo mode' : adapter ? 'Saved locally' : 'Local storage unavailable');
  if (demo) $('save').title = 'Fictional sample · changes stay in this tab only';
  renderEditor();
  update();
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
