(function (root, make) {
  'use strict';
  const logic = make();
  if (typeof module !== 'undefined') module.exports = logic;
  if (root) root.FolioLogic = logic;
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';
  const version = 1;
  const keys = { data: 'folio.resume.v1', layout: 'folio.layout.v1', ui: 'folio.ui.v1' };
  const themes = ['slate', 'nord', 'mono'];
  const accents = ['#6d50ce', '#245eb6', '#10766d', '#40536b', '#a54364', '#ad5729', '#22232a'];
  const headings = {
    summary: 'Profile', experience: 'Experience', projects: 'Projects',
    education: 'Education', skills: 'Skills', certifications: 'Certifications', languages: 'Languages'
  };
  const schemas = {
    links: { label: '', url: '' },
    experience: { role: '', company: '', location: '', start: '', end: '', current: false, bullets: '' },
    projects: { name: '', link: '', bullets: '' },
    education: { school: '', degree: '', field: '', start: '', end: '', notes: '' },
    skills: { category: '', skills: '' }, certifications: { name: '', issuer: '', date: '', link: '' },
    languages: { language: '', proficiency: '' }, custom: { subtitle: '', bullets: '' }
  };
  const fields = ['name', 'title', 'email', 'phone', 'location', 'website', 'summary'];
  const lists = Object.keys(schemas).filter(k => k !== 'custom');
  const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const string = v => typeof v === 'string' ? v : '';
  const array = v => Array.isArray(v) ? v : [];
  const copy = v => JSON.parse(JSON.stringify(v));
  const lines = v => string(v).split(/\r?\n/).map(x => x.trim().replace(/^[-•*]\s+/, '')).filter(Boolean);
  const join = (items, glue = ' · ') => items.map(s => string(s).trim()).filter(Boolean).join(glue);
  const isCustom = id => typeof id === 'string' && /^custom-[1-9]\d*$/.test(id);
  function blank() {
    return { version, ...Object.fromEntries(fields.map(k => [k, ''])),
      ...Object.fromEntries(lists.map(k => [k, []])), custom: [] };
  }
  function sample() {
    return { ...blank(),
      name: 'Avery Quinn', title: 'Senior Product Designer', email: 'hi@avery.example',
      phone: '(415) 555-0142', location: 'San Francisco, CA', website: 'avery.example',
      summary: 'Product designer with 8+ years of experience turning complex workflows into intuitive digital products. I partner with engineering and research teams to build accessible design systems and thoughtful experiences that help people work better.',
      experience: [
        { role: 'Senior Product Designer', company: 'Northwind Studio', location: 'San Francisco, CA',
          start: '2022-03', end: '', current: true,
          bullets: 'Led a redesign of the onboarding flow, increasing activation by 32%.\nBuilt a design system of 80+ components used across four product teams.' },
        { role: 'Product Designer', company: 'Forma Labs', location: 'Oakland, CA',
          start: '2019-06', end: '2022-02', current: false,
          bullets: 'Redesigned the analytics dashboard for 12,000 monthly active users.\nRan weekly usability studies that cut time to first report by 24%.' },
        { role: 'UX Designer', company: 'Fieldwork Digital', location: 'Portland, OR',
          start: '2016-07', end: '2019-05', current: false,
          bullets: 'Designed mobile experiences for six clients in education and healthcare.' }
      ],
      projects: [
        { name: 'Orbit UI Kit', link: 'orbit.example', bullets: 'An accessible component library for early-stage teams.' },
        { name: 'Trail Atlas', link: 'trailatlas.example', bullets: 'An offline trail guide built with local hiking groups.' }
      ],
      education: [{ school: 'Pacific College of Design', degree: 'BFA', field: 'Interaction Design',
        start: '2012-09', end: '2016-05', notes: '' }],
      skills: [
        { category: 'Design', skills: 'Product design, UX/UI' },
        { category: 'Research', skills: 'Interviews, usability testing' },
        { category: 'Tools', skills: 'Figma, FigJam, Framer' },
        { category: 'Systems', skills: 'Accessibility, component libraries' },
        { category: 'Code', skills: 'HTML, CSS' }
      ],
      languages: [{ language: 'English', proficiency: 'Native' }, { language: 'Spanish', proficiency: 'Conversational' }]
    };
  }
  function normalizeList(type, values) {
    return array(values).filter(record).map(item => Object.fromEntries(Object.entries(schemas[type]).map(([k, d]) => {
      const val = item[k];
      return [k, k === 'bullets' && Array.isArray(val) ? val.map(string).join('\n') : typeof val === typeof d ? val : d];
    })));
  }
  function normalize(input) {
    const data = blank();
    if (!record(input) || (input.version != null && ![0, version].includes(input.version))) return data;
    for (const k of fields) data[k] = string(input[k]);
    if (!input.version) {
      data.name ||= string(input.fullName);
      data.title ||= string(input.headline);
      if (record(input.contact)) for (const k of ['phone', 'email', 'location', 'website']) data[k] ||= string(input.contact[k]);
    }
    for (const k of lists) data[k] = normalizeList(k, input[k]);
    const used = new Set();
    for (const c of array(input.custom)) {
      if (record(c) && isCustom(c.id) && !used.has(c.id)) {
        data.custom.push({ id: c.id, items: normalizeList('custom', c.items) });
        used.add(c.id);
      }
    }
    return data;
  }
  function layoutFor(data = blank(), input = {}) {
    const source = record(input) && (input.version == null || input.version === version) ? input : {};
    const layout = { version, theme: 'slate', accent: accents[0], density: 'normal', size: 'M', sections: [] };
    for (const [k, choices] of Object.entries({ theme: themes, accent: accents, density: ['compact', 'normal', 'relaxed'], size: ['S', 'M', 'L'] })) {
      if (choices.includes(source[k])) layout[k] = source[k];
    }
    const remaining = new Map(Object.entries(headings));
    for (const c of data.custom) remaining.set(c.id, 'Custom section');
    for (const s of array(source.sections)) {
      if (record(s) && remaining.has(s.id)) {
        layout.sections.push({ id: s.id, heading: string(s.heading) || remaining.get(s.id), visible: s.visible !== false });
        remaining.delete(s.id);
      }
    }
    for (const [id, heading] of remaining) layout.sections.push({ id, heading, visible: true });
    return layout;
  }
  function addCustom(state, title = 'Custom section') {
    const next = copy(state);
    let i = 1;
    while (next.data.custom.some(c => c.id === 'custom-' + i)) i++;
    const id = 'custom-' + i;
    next.data.custom.push({ id, items: [{ ...schemas.custom }] });
    next.layout.sections.push({ id, heading: title.trim() || 'Custom section', visible: true });
    return next;
  }
  function itemsFor(data, id) {
    return isCustom(id) ? data.custom.find(c => c.id === id)?.items || [] : array(data[id]);
  }
  const validIndex = (list, i) => Number.isInteger(i) && i >= 0 && i < list.length;
  function add(list, item) { return [...list, copy(item)]; }
  function duplicate(list, i) {
    if (!validIndex(list, i)) return list;
    return [...list.slice(0, i + 1), copy(list[i]), ...list.slice(i + 1)];
  }
  function remove(list, i) { return validIndex(list, i) ? list.filter((_, index) => index !== i) : list; }
  function move(list, i, delta) {
    if (!validIndex(list, i) || !Number.isInteger(delta) || !validIndex(list, i + delta) || !delta) return list;
    const result = list.slice();
    result.splice(i + delta, 0, result.splice(i, 1)[0]);
    return result;
  }
  function reorder(sections, id, to) {
    const from = sections.findIndex(s => s.id === id);
    return Number.isInteger(to) ? move(sections, from, to - from) : sections;
  }
  function history(initial, limit = 80) {
    let present = copy(initial), lastKey, lastTime;
    const past = [], future = [];
    return {
      get value() { return copy(present); },
      get canUndo() { return past.length > 0; },
      get canRedo() { return future.length > 0; },
      push(value, key, time = Date.now()) {
        if (JSON.stringify(value) === JSON.stringify(present)) return false;
        if (!key || key !== lastKey || time - lastTime > 650) {
          past.push(present);
          if (past.length > limit) past.shift();
        }
        present = copy(value);
        future.length = 0;
        lastKey = key; lastTime = time;
        return true;
      },
      undo() {
        lastKey = null;
        if (past.length) { future.push(present); present = past.pop(); }
        return this.value;
      },
      redo() {
        lastKey = null;
        if (future.length) { past.push(present); present = future.pop(); }
        return this.value;
      }
    };
  }
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapeHTML = v => string(v).replace(/[&<>"']/g, ch => entities[ch]);
  const validEmail = v => /^[^\s@<>:"']+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(string(v).trim());
  function safeURL(input) {
    let v = string(input).trim();
    if (!v || /[\s<>"'\\\x00-\x1f\x7f]/.test(v)) return '';
    if (/^mailto:/i.test(v)) return validEmail(v.slice(7)) ? v : '';
    if (/^tel:/i.test(v)) return /^tel:\+?[\d().-]+$/i.test(v) && /\d/.test(v) ? v : '';
    if (!/^https?:\/\//i.test(v)) {
      if (!/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/:?#]|$)/i.test(v)) return '';
      v = 'https:' + '//' + v;
    }
    try {
      const u = new URL(v);
      if (!['http:', 'https:'].includes(u.protocol) || u.username || u.port && !Number(u.port)) return '';
      if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(u.hostname)) return '';
      return v;
    } catch { return ''; }
  }
  function shortURL(v) { return string(v).replace(/^https?:\/\//i, '').replace(/\/$/, ''); }
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const validMonth = v => typeof v === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(v);
  const month = v => validMonth(v) ? months[Number(v.slice(5)) - 1] + ' ' + v.slice(0, 4) : '';
  function dateRange({start, end, current}) {
    return join([month(start), current ? 'Present' : month(end)], ' – ');
  }
  function duration(start, end, current = false, now = new Date()) {
    const index = v => Number(v.slice(0, 4)) * 12 + Number(v.slice(5)) - 1;
    if (!validMonth(start) || (!current && !validMonth(end))) return '';
    const total = (current ? now.getFullYear() * 12 + now.getMonth() : index(end)) - index(start) + 1;
    if (total <= 0) return '';
    const y = Math.floor(total / 12), m = total % 12;
    return join([y ? y + (y === 1 ? ' yr' : ' yrs') : '', m ? m + (m === 1 ? ' mo' : ' mos') : ''], ' ');
  }
  function dateError(row) {
    if ([row.start, row.current ? '' : row.end, row.date].some(v => v && !validMonth(v))) return 'Choose a month and year.';
    if (!row.current && row.end && row.start && row.end < row.start) return 'Choose an end date after the start date.';
    return '';
  }
  function validate(data) {
    const errors = {};
    if (!data.name.trim()) errors.name = 'Enter your full name.';
    if (data.email && !validEmail(data.email)) errors.email = 'Use an email like name@site.example.';
    const check = (key, v) => { if (v && !safeURL(v)) errors[key] = 'Use a valid link, like site.example.'; };
    check('website', data.website);
    for (const id of lists) data[id].forEach((item, i) => {
      const path = id + '.' + i + '.';
      for (const k of ['link', 'url']) check(path + k, item[k]);
      const issue = dateError(item);
      if (issue) errors[path + (item.date ? 'date' : 'start')] = issue;
    });
    return errors;
  }
  function count(text) {
    return { words: string(text).trim().split(/\s+/).filter(Boolean).length, characters: Array.from(string(text)).length };
  }
  function completeness(d, layout = layoutFor(d)) {
    const visible = id => layout.sections.some(s => s.id === id && s.visible);
    const remaining = 40 - count(d.summary).words;
    const checks = [
      [10, !!d.name.trim(), 'Add your full name', 'personal'],
      [10, !!d.title.trim(), 'Add a professional title', 'personal'],
      [20, validEmail(d.email) && !!d.phone.trim(), 'Add a valid email and phone', 'personal'],
      [10, visible('summary') && remaining <= 0, 'Add ' + Math.max(0, remaining) + ' more word' + (remaining === 1 ? '' : 's') + ' to your summary', 'summary'],
      [20, visible('experience') && d.experience.some(x => x.role.trim() && x.company.trim() && lines(x.bullets).length >= 2), 'Add a role with a company and two bullets', 'experience'],
      [15, visible('skills') && d.skills.some(x => x.skills.trim()), 'List at least one skill', 'skills'],
      [15, visible('education') && d.education.some(x => x.school.trim()), 'Add your school', 'education']
    ];
    const suggestions = checks.filter(c => !c[1]).map(([, , hint, id]) => ({
      id, hint: id !== 'personal' && !visible(id) ? 'Show ' + (layout.sections.find(s => s.id === id)?.heading || headings[id]) + ' in Sections' : hint
    }));
    return { score: checks.reduce((sum, [points, ok]) => sum + (ok ? points : 0), 0), suggestions };
  }
  function contact(data) {
    return [
      ['mail', data.email, 'mailto:' + data.email.trim()],
      ['phone', data.phone, 'tel:' + data.phone.replace(/\s/g, '')],
      ['pin', data.location, ''], ['globe', shortURL(data.website), data.website],
      ...data.links.map(x => ['link', x.label.trim() || shortURL(x.url), x.url])
    ].filter(x => x[1].trim()).map(([icon, label, url]) => ({ icon, label, href: safeURL(url) }));
  }
  // Shared content projection keeps the three paper layouts and downloads in sync.
  function entry(id, x) {
    const e = { title: '', subtitle: '', date: '', link: '', text: '', bullets: [] };
    switch (id) {
      case 'summary': e.text = x; break;
      case 'experience':
        e.title = x.role; e.subtitle = join([x.company, x.location]); e.date = dateRange(x); e.bullets = lines(x.bullets); break;
      case 'projects': e.title = x.name; e.link = x.link; e.bullets = lines(x.bullets); break;
      case 'education':
        e.title = join([x.degree, x.field], ', '); e.subtitle = x.school; e.date = dateRange(x); e.text = x.notes; break;
      case 'certifications': e.title = x.name; e.subtitle = x.issuer; e.date = month(x.date); e.link = x.link; break;
      case 'languages': e.title = x.language; e.text = x.proficiency; break;
      case 'skills': e.title = x.category; e.text = x.skills; break;
      default: e.title = x.subtitle; e.bullets = lines(x.bullets);
    }
    return e;
  }
  function sections({ data, layout }) {
    return layout.sections.filter(s => s.visible).map(s => ({
      ...s, entries: (s.id === 'summary' ? [data.summary] : itemsFor(data, s.id))
        .map(x => entry(s.id, x)).filter(e => e.bullets.length || join([e.title, e.text, e.subtitle, e.date, e.link]))
    })).filter(s => s.entries.length);
  }
  function build(state, markdown) {
    const {data} = state;
    const encode = v => {
      const clean = escapeHTML(v);
      return markdown ? clean.replace(/[\\`*_\[\]#|~!()]/g, '\\$&').replace(/\n/g, '  \n') : clean;
    };
    function link(label, url) {
      const href = safeURL(url);
      if (!href) return encode(label);
      if (markdown) return '[' + encode(label) + '](' + escapeHTML(href.replace(/\(/g, '%28').replace(/\)/g, '%29')) + ')';
      return encode(label + (/^https?:/i.test(href) && shortURL(href) !== label ? ' (' + shortURL(href) + ')' : ''));
    }
    const output = [];
    if (data.name) output.push((markdown ? '# ' : '') + encode(data.name));
    if (data.title) output.push(encode(data.title));
    const info = contact(data).map(c => link(c.label, c.href));
    if (info.length) output.push(info.join(' | '));
    for (const s of sections(state)) {
      output.push('', markdown ? '## ' + encode(s.heading) : escapeHTML(s.heading.toUpperCase()));
      for (const e of s.entries) {
        const compact = ['skills', 'languages'].includes(s.id);
        if (!compact && s.id !== 'summary') output.push('');
        const title = markdown && e.title ? '**' + encode(e.title) + '**' : encode(e.title);
        const line = join([title, encode(e.subtitle), encode(e.date), e.link && link(shortURL(e.link), e.link)], ' | ');
        if (compact) output.push(join([line, encode(e.text)], ': '));
        else {
          if (line) output.push(line);
          if (e.text) output.push(encode(e.text));
          for (const bullet of e.bullets) output.push('- ' + encode(bullet));
        }
      }
    }
    return output.join(markdown ? '  \n' : '\n').trim() + '\n';
  }
  const ats = state => build(state, false);
  const markdown = state => build(state, true);
  const validList = (id, list) => Array.isArray(list) && list.every(row => record(row) &&
    Object.entries(schemas[id]).every(([k, d]) => typeof row[k] === typeof d));
  function validData(d) {
    if (!record(d) || d.version !== version || !fields.every(k => typeof d[k] === 'string') ||
      !lists.every(id => validList(id, d[id])) || !Array.isArray(d.custom)) return false;
    return d.custom.every(c => record(c) && isCustom(c.id) && validList('custom', c.items)) &&
      new Set(d.custom.map(c => c.id)).size === d.custom.length;
  }
  function validLayout(data, layout) {
    if (!record(layout) || layout.version !== version || !Array.isArray(layout.sections)) return false;
    const normalized = layoutFor(data, layout);
    return ['theme', 'density', 'accent', 'size'].every(k => normalized[k] === layout[k]) &&
      normalized.sections.length === layout.sections.length && normalized.sections.every((s, i) =>
        ['id', 'heading', 'visible'].every(k => s[k] === layout.sections[i]?.[k]));
  }
  function backup(state) {
    return JSON.stringify({ version, data: state.data, layout: state.layout }, null, 2)
      .replace(/[<>&']/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
  }
  function parseBackup(raw) {
    let value;
    try { value = JSON.parse(raw); } catch { throw new Error('This file contains invalid JSON. Choose a Folio backup.'); }
    if (!record(value) || value.version !== version || !validData(value.data) || !validLayout(value.data, value.layout)) {
      throw new Error('This file is missing resume or layout details. Choose a version 1 Folio backup.');
    }
    const data = normalize(value.data);
    return { data, layout: layoutFor(data, value.layout) };
  }
  function storage(adapter) {
    const read = key => { try { return JSON.parse(adapter.getItem(keys[key])); } catch { return null; } };
    const write = (key, value) => {
      try { adapter.setItem(keys[key], JSON.stringify(value)); return true; } catch { return false; }
    };
    return {
      load() {
        const raw = read('data'), saved = read('layout');
        const data = validData(raw) ? normalize(raw) : sample();
        return { data, layout: validLayout(data, saved) ? layoutFor(data, saved) : layoutFor(data) };
      },
      loadUI() { return read('ui') === 'dark' ? 'dark' : 'light'; },
      saveUI(mode) { return write('ui', mode === 'dark' ? 'dark' : 'light'); },
      save(state) { return write('data', state.data) && write('layout', state.layout); }
    };
  }
  return { version, keys, themes, accents, headings, schemas, blank, sample, normalize, layoutFor, addCustom,
    itemsFor, isCustom, add, duplicate, remove, move, reorder, history, escapeHTML, safeURL, shortURL,
    validEmail, validMonth, month, dateRange, duration, dateError, validate, count, completeness, lines,
    contact, sections, ats, markdown, backup, parseBackup, storage, validData, validLayout };
});
