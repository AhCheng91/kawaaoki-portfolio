(() => {
  'use strict';

  const { brand, categories, tiers, process, faqs, projects } = window.KAWAAOKI;
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const make = (tag, text, style) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (style) node.className = style;
    return node;
  };
  const set = (root, selector, text) => { one(selector, root).textContent = text; };
  const list = (root, items) => root.replaceChildren(...items.map(text => make('li', text)));
  const price = tier => '$' + tier.price;
  const html = document.documentElement;
  const dialog = one('#detail');
  const theme = one('#theme');
  const system = matchMedia('(prefers-color-scheme: dark)');
  let followsSystem = !['light', 'dark'].includes(new URLSearchParams(location.search).get('theme'));
  try { followsSystem &&= !['light', 'dark'].includes(localStorage.getItem('kawaaoki-theme')); } catch {}
  function setTheme(value) {
    html.dataset.theme = value;
    theme.setAttribute('aria-label', 'Switch to ' + (value === 'light' ? 'dark' : 'light') + ' theme');
  }
  setTheme(html.dataset.theme);
  system.addEventListener('change', () => {
    if (followsSystem) setTheme(system.matches ? 'dark' : 'light');
  });
  theme.addEventListener('click', () => {
    followsSystem = false;
    setTheme(html.dataset.theme === 'light' ? 'dark' : 'light');
    try { localStorage.setItem('kawaaoki-theme', html.dataset.theme); } catch {}
    const url = new URL(location.href);
    if (url.searchParams.has('theme')) {
      url.searchParams.delete('theme');
      try { history.replaceState(null, '', url); } catch {}
    }
  });

  const menu = one('#menu');
  const nav = one('#navigation');
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', open);
    nav.classList.toggle('expanded', open);
  }
  menu.addEventListener('click', () => {
    const open = !nav.classList.contains('expanded');
    toggleMenu(open);
    if (open) one('a', nav).focus();
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggleMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target) && !nav.contains(event.target)) toggleMenu(false);
  });
  matchMedia('(min-width: 761px)').addEventListener('change', () => toggleMenu(false));

  all('[data-total]').forEach(el => { el.textContent = projects.length; });
  set(document, '#checks', projects.reduce((sum, p) => sum + p.tests, 0));
  set(document, '#groups', new Set(projects.map(p => p.category)).size);

  // Keep one populated article per project so sorting preserves its controls.
  const grid = one('#projects');
  const search = one('#search');
  const sort = one('#sort');
  const clear = one('#clear');
  const filters = one('#filters');
  const cards = new Map();
  let active = categories[0];

  function fillFacts(root, p) {
    set(root, '.number', p.index);
    set(root, '.category', p.category);
    set(root, '.tagline', p.tagline);
    set(root, '.tested', p.testsLabel);
    list(one('.tags', root), p.tags);
    const live = one('.live', root);
    live.href = p.livePath;
    live.setAttribute('aria-label', live.textContent.trim() + ' — ' + p.title + ', ' + p.liveLabel + ' (new tab)');
  }
  projects.forEach(p => {
    const card = one('[data-project="' + p.id + '"]');
    card.append(one('#project-card').content.cloneNode(true));
    fillFacts(card, p);
    const cover = one('img', card);
    cover.alt = p.coverAlt;
    cover.src = p.cover;
    set(card, '.name', p.title);
    set(card, '.price', tiers.map(price).join(' / '));
    for (const trigger of all('button', card)) {
      trigger.setAttribute('aria-haspopup', 'dialog');
      if (!trigger.classList.contains('name')) trigger.setAttribute('aria-label', 'View details for ' + p.title);
      trigger.addEventListener('click', () => openDetail(p, trigger));
    }
    const terms = [p.title, p.subtitle, p.tagline, p.category, ...p.tags, ...p.highlights].join(' ').toLowerCase();
    cards.set(p.id, { card, terms });
  });

  categories.forEach((name, i) => {
    const total = projects.filter(p => !i || p.category === name).length;
    const chip = make('button', name);
    chip.dataset.category = name;
    chip.append(make('span', total));
    chip.addEventListener('click', () => { active = name; update(); });
    filters.append(chip);
  });
  function update() {
    const query = search.value.trim().toLowerCase();
    const matches = projects.filter(p => (active === categories[0] || active === p.category) &&
      cards.get(p.id).terms.includes(query));
    if (sort.value === 'tests') matches.sort((a, b) => b.tests - a.tests);
    if (sort.value === 'alpha') matches.sort((a, b) => a.title.localeCompare(b.title, 'en'));
    grid.replaceChildren(...matches.map(p => cards.get(p.id).card));
    for (const chip of filters.children) chip.setAttribute('aria-pressed', chip.dataset.category === active);
    set(document, '#count', matches.length + ' of ' + projects.length + ' builds');
    clear.hidden = active === categories[0] && !search.value && sort.value === 'featured';
    one('.empty').hidden = matches.length !== 0;
  }
  function reset() {
    active = categories[0];
    search.value = '';
    sort.value = 'featured';
    update();
    search.focus({ preventScroll: true });
  }
  search.addEventListener('input', update);
  sort.addEventListener('change', update);
  clear.addEventListener('click', reset);
  one('#reset').addEventListener('click', reset);
  update();

  const thumbs = one('#thumbs');
  const zoom = one('#zoom');
  const frame = one('#frame');
  const spread = one('.spread');
  const story = one('.story');
  let current, opener, slide, notice;
  function enlarge(on) {
    spread.classList.toggle('enlarged', on);
    zoom.setAttribute('aria-expanded', on);
    zoom.setAttribute('aria-label', on ? 'Return to gallery' : 'Enlarge image');
    if (on) spread.scrollTop = 0;
  }
  function showSlide(index) {
    enlarge(false);
    const images = current.gallery;
    slide = (index + images.length) % images.length;
    const item = images[slide];
    frame.alt = item.alt;
    frame.src = item.src;
    set(dialog, '#position', (slide + 1) + ' / ' + images.length);
    set(dialog, '#caption', item.caption);
    [...thumbs.children].forEach((thumb, i) => thumb.setAttribute('aria-pressed', slide === i));
  }
  one('#next').addEventListener('click', () => showSlide(slide + 1));
  one('#previous').addEventListener('click', () => showSlide(slide - 1));
  zoom.addEventListener('click', () => enlarge(!spread.classList.contains('enlarged')));

  function compare(p) {
    const head = make('tr');
    head.append(make('th', 'Package'));
    tiers.forEach(tier => {
      const cell = make('th', tier.name);
      cell.scope = 'col';
      cell.append(make('strong', price(tier)));
      head.append(cell);
    });
    one('thead', dialog).replaceChildren(head);
    const rows = [
      ['Included', (tier, i) => p.tierNotes[i]],
      ['Scope', t => t.scope], ['QA & hand-off', t => t.handoff],
      ['Delivery', t => t.delivery], ['Revisions', t => t.revisions], ['Best for', t => t.bestFor]
    ];
    one('tbody', dialog).replaceChildren(...rows.map(([name, read]) => {
      const row = make('tr');
      const label = make('th', name);
      label.scope = 'row';
      row.append(label, ...tiers.map((tier, i) => make('td', read(tier, i))));
      return row;
    }));
  }

  function openDetail(p, trigger) {
    current = p;
    opener = trigger;
    fillFacts(dialog, p);
    set(dialog, '#detail-title', p.title);
    set(dialog, '#folder', p.folder);
    set(dialog, '#live-type', p.liveLabel);
    set(dialog, '#status', '');
    one('#report').hidden = p.id !== 'markdown';
    one('#description').replaceChildren(...p.description.map(text => make('p', text)));
    list(one('#highlights'), p.highlights);
    compare(p);
    thumbs.replaceChildren(...p.gallery.map((item, i) => {
      const btn = make('button');
      const img = make('img');
      img.alt = item.alt;
      img.src = item.src;
      btn.setAttribute('aria-label', 'Show ' + item.caption);
      btn.append(img);
      btn.addEventListener('click', () => showSlide(i));
      return btn;
    }));
    showSlide(0);
    if (!dialog.open) dialog.showModal();
    spread.scrollTop = story.scrollTop = one('.table-wrap').scrollLeft = 0;
    one('#close').focus({ preventScroll: true });
    if (trigger) {
      history.pushState({ preview: true }, '', '#project=' + p.id);
    }
  }

  function readRoute() {
    const hash = location.hash.slice(1);
    const id = hash ? hash.replace(/^project=/, '') : new URLSearchParams(location.search).get('project');
    const p = projects.find(entry => entry.id === id);
    if (p && (!dialog.open || p !== current)) openDetail(p, null);
    else if (!p && dialog.open) dialog.close();
  }
  function dismiss() {
    dialog.close();
    if (history.state?.preview) history.back();
    else {
      const url = new URL(location.href);
      url.searchParams.delete('project');
      url.hash = '';
      try { history.replaceState(null, '', url); }
      catch { history.replaceState(null, '', '#work'); }
    }
  }
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener('close', () => {
    clearTimeout(notice);
    (opener || one('#work .details') || search).focus({ preventScroll: true });
  });
  one('#close').addEventListener('click', dismiss);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dismiss();
  });
  window.addEventListener('popstate', readRoute);
  window.addEventListener('hashchange', readRoute);

  function fallbackCopy(text) {
    const field = make('textarea', text, 'clip');
    field.readOnly = true;
    field.setAttribute('aria-label', 'Fiverr summary');
    dialog.append(field);
    field.focus({ preventScroll: true });
    field.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    field.remove();
    one('#copy').focus({ preventScroll: true });
    return copied;
  }
  one('#copy').addEventListener('click', async () => {
    const summary = [
      current.title + ' — ' + brand.name + ' · ' + brand.studio,
      current.tagline, current.testsLabel + ' on the original product.',
      ...tiers.map((t, i) => t.name + ' ' + price(t) + ' — ' + current.tierNotes[i] + ' · ' + t.delivery),
      'Send me your brief and a sample of your content to get started.', brand.url
    ].join('\n');
    let copied;
    try { await navigator.clipboard.writeText(summary); copied = true; }
    catch { copied = fallbackCopy(summary); }
    const status = one('#status');
    clearTimeout(notice);
    status.textContent = copied ? 'Copied to clipboard' : 'Select the summary to copy it';
    if (copied) notice = setTimeout(() => { status.textContent = ''; }, 3000);
    else {
      const manual = make('textarea', summary);
      manual.readOnly = true;
      manual.setAttribute('aria-label', 'Fiverr summary');
      status.append(manual);
      manual.select();
    }
  });

  tiers.forEach((tier, i) => {
    const entry = make('article');
    const title = make('h3', tier.name);
    if (i === 1) title.append(make('span', 'Most chosen'));
    const items = make('ul', undefined, 'checklist');
    list(items, tier.deliverables);
    const link = make('a', 'Start with ' + tier.name, 'button');
    link.href = '#contact';
    entry.append(title, make('p', price(tier), 'cost'), make('p', tier.tagline), items,
      make('p', tier.delivery + ' delivery  ·  ' + tier.revisions + (i ? ' revisions' : ' revision'), 'timing'), link);
    one('#offers').append(entry);
  });
  process.forEach(([title, copy], i) => {
    const step = make('li');
    step.append(make('span', '0' + (i + 1)), make('h3', title), make('p', copy));
    one('#steps').append(step);
  });
  faqs.forEach(({ question, answer }, i) => {
    const heading = make('h3');
    const button = make('button', question);
    const panel = make('div', undefined, 'answer');
    button.setAttribute('aria-controls', panel.id = 'answer-' + i);
    button.setAttribute('aria-expanded', false);
    panel.inert = true;
    const inner = make('div');
    inner.append(make('p', answer));
    panel.append(inner);
    button.addEventListener('click', () => {
      panel.inert = !panel.inert;
      button.setAttribute('aria-expanded', !panel.inert);
    });
    heading.append(button);
    one('#questions').append(heading, panel);
  });

  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (dialog.open) {
      if (event.target.matches('textarea, .table-wrap')) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        showSlide(slide + (event.key === 'ArrowRight' ? 1 : -1));
      }
    } else if (event.key === 'Escape' && nav.classList.contains('expanded')) {
      toggleMenu(false);
      menu.focus();
    } else if (event.key === '/' && !event.target.matches('input, textarea, select, [contenteditable]')) {
      event.preventDefault();
      search.focus({ preventScroll: true });
      search.select();
      one('#work').scrollIntoView();
    }
  });
  readRoute();
})();
