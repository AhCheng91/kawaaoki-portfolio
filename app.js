(() => {
  'use strict';
  const { projects, categories } = window.KAWAAOKI;
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const make = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const put = (selector, value, root) => { $(selector,root).textContent = value; };
  const money = n => '$' + Math.round(n);
  const from = p => p.tiers[0].price;
  const pressed = (button, on) => button.setAttribute('aria-pressed', on);
  const total = projects.length;
  all('[data-count]').forEach(el => { el.textContent = total; });
  put('#groups', categories.length);
  put('#checks', projects.reduce((n,p) => n + p.tests, 0).toLocaleString('en-US'));
  put('#minimum', money(Math.min(...projects.map(from))));

  const html = document.documentElement;
  const theme = $('#theme');
  function themeLabel() {
    theme.ariaLabel = 'Switch to ' + (html.dataset.theme === 'light' ? 'dark' : 'light') + ' theme';
  }
  themeLabel();
  theme.addEventListener('click', () => {
    const value = html.dataset.theme === 'light' ? 'dark' : 'light';
    html.dataset.theme = value;
    try { localStorage.setItem('kawaaoki-theme', value); } catch {}
    themeLabel();
  });
  const menu = $('#menu');
  function setMenu(open) {
    menu.setAttribute('aria-expanded',open);
    $('#nav').classList.toggle('expanded',open);
  }
  menu.addEventListener('click', () => setMenu(menu.ariaExpanded !== 'true'));
  document.addEventListener('click', e => { if (!menu.contains(e.target)) setMenu(false); });
  document.addEventListener('focusin', e => { if (!e.target.closest('header')) setMenu(false); });
  matchMedia('(max-width: 760px)').addEventListener('change', () => setMenu(false));

  const search = $('#search');
  const sort = $('#sort');
  const dialog = $('#project');
  let group = 'All';
  function labelGroup(root,p) {
    put('.number',p.index,root);
    put('.category',p.category,root);
  }
  const tagList = tags => tags.map(tag => make('span',tag));
  const cards = new Map();
  const words = new Map();
  for (const p of projects) {
    const card = $('#card').content.firstElementChild.cloneNode(true);
    card.dataset.project = p.id;
    const img = $('img',card);
    img.src = p.cover;
    img.alt = p.name + ' product cover';
    labelGroup(card,p);
    put('h3',p.name,card);
    put('.tagline',p.tagline,card);
    $('.tags',card).append(...tagList(p.tags.slice(0,2)));
    put('.badge span',p.testsLabel,card);
    put('.price strong','From ' + money(from(p)),card);
    put('.price small',p.tiers.map(t => money(t.price)).join(' · '),card);
    const btn = $('.details',card);
    btn.ariaLabel = 'Preview & details for ' + p.name;
    btn.setAttribute('aria-haspopup','dialog');
    btn.addEventListener('click', () => show(p,btn));
    cards.set(p.id,card);
    words.set(p.id,[p.name,p.subtitle,p.tagline,p.category,...p.tags,...p.highlights].join(' ').toLowerCase());
  }
  const orders = {
    featured:(a,b) => a.index.localeCompare(b.index),
    tests:(a,b) => b.tests - a.tests,
    price:(a,b) => from(a) - from(b) || a.tiers[1].price - b.tiers[1].price,
    alpha:(a,b) => a.name.localeCompare(b.name,'en')
  };
  function render() {
    const key = search.value.trim().toLowerCase();
    const results = projects.filter(p => (group === 'All' || p.category === group) &&
      words.get(p.id).includes(key)).sort(orders[sort.value]);
    $('#cards').replaceChildren(...results.map(p => cards.get(p.id)));
    all('#chips button').forEach(el => pressed(el,el.dataset.category === group));
    put('#count','Showing ' + results.length + ' of ' + total);
    $('#empty').hidden = results.length > 0;
    $('#clear').hidden = !search.value && group === 'All' && sort.value === 'featured';
  }
  for (const {label,count} of [{label:'All',count:total},...categories]) {
    const btn = make('button',label);
    btn.dataset.category = label;
    btn.append(make('span',count));
    btn.addEventListener('click', () => { group = label; render(); });
    $('#chips').append(btn);
  }
  function reset() {
    group = 'All';
    search.value = '';
    sort.value = 'featured';
    $('#chips').scrollLeft = 0;
    render();
    search.focus();
  }
  $('#clear').addEventListener('click',reset);
  $('#reset').addEventListener('click',reset);
  search.addEventListener('input',render);
  sort.addEventListener('change',render);
  render();

  // Native modal and local previews
  let current, opener, position = 0;
  const screenBox = $('#screen');
  function fitFrame() {
    const frame = $('iframe',screenBox);
    const width = screenBox.clientWidth;
    if (!width || !frame) return;
    const scale = width >= 540 ? width / 1100 : 1;
    frame.style.width = width / scale + 'px';
    frame.style.height = screenBox.clientHeight / scale + 'px';
    frame.style.transform = 'scale(' + scale + ')';
  }
  new ResizeObserver(fitFrame).observe(screenBox);
  function loadFrame() {
    const frame = make('iframe');
    frame.title = current.name + ' · ' + current.previewLabel;
    frame.src = current.preview;
    frame.addEventListener('load', () => {
      const doc = frame.contentDocument;
      if (!doc) return;
      doc.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !doc.querySelector('dialog[open]') && !e.defaultPrevented) dialog.close();
      });
    });
    screenBox.replaceChildren(frame);
    fitFrame();
  }
  function tab(live) {
    // Retain frame dimensions so charts can still measure their canvas behind the gallery.
    $('#stage').inert = !live;
    $('#gallery').hidden = live;
    $('#reload').hidden = !live;
    pressed($('#live'), live);
    pressed($('#photos'), !live);
    fitFrame();
  }
  function slide(i) {
    const list = current.gallery;
    position = (i + list.length) % list.length;
    const item = list[position];
    $('#slide').src = item.src;
    $('#slide').alt = current.name + ' · ' + item.caption;
    put('#position',(position + 1) + ' / ' + list.length);
    put('#caption',item.caption);
    all('#thumbs button').forEach((el,n) => pressed(el,n === position));
  }
  function showTiers(tiers) {
    const names = make('tr'), details = make('tr'), terms = make('tr');
    for (const t of tiers) {
      const th = make('th',t.name);
      th.scope = 'col';
      th.append(make('strong',money(t.price)));
      names.append(th);
      details.append(make('td',t.scope));
      terms.append(make('td',t.delivery + ' · ' + t.revisions + (t.revisions === 1 ? ' revision' : ' revisions')));
    }
    $('#tiers tbody').replaceChildren(names,details,terms);
  }
  function projectParam(id) {
    const url = new URL(location.href);
    if (id) url.searchParams.set('project',id);
    else url.searchParams.delete('project');
    history.replaceState(null,'',url);
  }
  function show(p,trigger) {
    current = p;
    opener = trigger || $('.details',cards.get(p.id));
    labelGroup(dialog,p);
    put('#project-title',p.name);
    put('#subtitle',p.subtitle);
    put('#selling',p.tagline);
    $('#description').replaceChildren(...p.description.map(line => make('p',line)));
    $('#features').replaceChildren(...tagList(p.tags));
    put('#tested',p.testsLabel);
    put('#stack',p.stack);
    $('#highlights').replaceChildren(...p.highlights.map(line => make('li',line)));
    showTiers(p.tiers);
    put('#path',p.preview);
    $('#open-tab').href = p.preview;
    put('#live',p.previewLabel);
    put('#photos','Gallery (' + p.gallery.length + ')');
    $('#thumbs').replaceChildren(...p.gallery.map((item,i) => {
      const button = make('button');
      const img = make('img');
      img.alt = item.caption;
      img.src = item.src;
      button.append(img);
      button.addEventListener('click', () => slide(i));
      return button;
    }));
    slide(0);
    tab(true);
    dialog.showModal();
    dialog.scrollTop = 0;
    $('#close').focus({preventScroll:true});
    projectParam(p.id);
    loadFrame();
  }
  $('#prev').addEventListener('click', () => slide(position - 1));
  $('#next').addEventListener('click', () => slide(position + 1));
  $('#live').addEventListener('click', () => tab(true));
  $('#photos').addEventListener('click', () => tab(false));
  $('#reload').addEventListener('click',loadFrame);
  $('#close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    screenBox.replaceChildren();
    projectParam(null);
    opener?.focus({preventScroll:true});
    opener = null;
  });

  // All pricing comes from the selected build, or the full span in a category.
  const type = $('#type');
  for (const [label,list] of [['Categories', categories],['Products', projects]]) {
    const options = make('optgroup');
    options.label = label;
    list.forEach(p => options.append(new Option(p.label || p.name,p.id)));
    type.append(options);
  }
  type.value = projects[0].id;
  let pages = 1;
  const speeds = {Relaxed:0.9, Standard:1, Rush:1.35};
  const plural = (n,word) => n + ' ' + word + (n === 1 ? '' : 's');
  function estimate() {
    const category = categories.find(c => c.id === type.value);
    const list = projects.filter(p => category ? p.category === category.label : p.id === type.value);
    const extras = all('#controls input[type=checkbox]:checked').map(el => el.value);
    const pace = $('#controls input[type=radio]:checked').value;
    const tier = pages - 1 + extras.length >= 2 ? 1 : 0;
    const low = Math.min(...list.map(p => p.tiers[tier].price));
    const high = Math.max(...list.map(p => p.tiers[tier + 1].price));
    const weight = 1 + (pages - 1) * .15 + extras.length * .1;
    const price = n => money(Math.max(from(list[0]), n * weight * speeds[pace]));
    const range = price(low) + ' – ' + price(high);
    put('#pages',pages);
    $('#less').disabled = pages <= 1;
    $('#more').disabled = pages >= 6;
    put('#anchor-title', tier ? 'Standard to Premium' : 'Basic to Standard');
    put('#anchors',money(low) + ' – ' + money(high));
    put('#scope',plural(pages,'page') + ' · ' + plural(extras.length,'add-on'));
    put('#weight','× ' + weight.toFixed(2));
    put('#pace',pace + ' delivery');
    put('#factor','× ' + speeds[pace].toFixed(2));
    put('#range',range);
    put('#summary',[type.selectedOptions[0].text,pages === 1 ? '1 page or screen' : pages + ' pages or screens',...extras,pace + ' delivery',range + ' USD reference estimate'].join(' · '));
    put('#notice','');
  }
  $('#less').addEventListener('click', () => { pages--; estimate(); });
  $('#more').addEventListener('click', () => { pages++; estimate(); });
  $('#controls').addEventListener('change',estimate);
  $('#estimate-build').addEventListener('click', () => {
    type.value = current.id;
    estimate();
    opener = null;
    dialog.close();
    location.hash = 'estimator';
    type.focus({preventScroll:true});
  });
  estimate();
  $('#use').addEventListener('click', () => { $('#brief').hidden = false; });
  $('#copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('#summary').textContent);
      put('#notice','Scope copied.');
    } catch {
      const range = document.createRange();
      range.selectNodeContents($('#summary'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      put('#notice','Text selected. Use Copy on your device.');
    }
  });

  const questions = [
    ['How soon can I expect delivery?', 'Listed delivery times range from one to seven days. Open a product to see its timing by tier. I’ll confirm the deadline after reviewing your brief.'],
    ['What does Basic include?', 'Each build has its own starting scope. For example, Prism includes primary and neutral scales, while CronLoom covers up to three schedules. The comparison in each preview lists the exact scope.'],
    ['Can I request custom features?', 'Yes. Pick the closest example, outline the change and include a small fictional sample if data is involved. I’ll confirm the scope and cost before we start.'],
    ['What does zero dependencies mean?', 'The browser previews use local files and system fonts. The command line tools run on Node 22 or Python using built-in libraries. There are no extra packages to install.'],
    ['Do I get the source files and revisions?', 'Source delivery varies by build and tier. Some packages deliver a report or artwork. I’ll confirm which editable files and usage rights are included in your brief. Basic includes one revision, Standard two and Premium three.'],
    ['Can you help me publish the site?', 'Yes. Rillway Premium includes deployment to one existing static host. For another build, choose launch help in the estimator and share your hosting plans.']
  ];
  questions.forEach(([question,answer],i) => {
    const heading = make('h3');
    const button = make('button',question);
    const panel = make('div',undefined,'answer');
    panel.id = 'answer-' + i;
    panel.inert = true;
    const inner = make('div');
    inner.append(make('p',answer));
    panel.append(inner);
    button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-controls',panel.id);
    button.addEventListener('click', () => {
      panel.inert = !panel.inert;
      button.setAttribute('aria-expanded',!panel.inert);
    });
    heading.append(button);
    $('#questions').append(heading,panel);
  });
  document.addEventListener('keydown', e => {
    if (dialog.open) {
      if (!$('#gallery').hidden && ['ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        slide(position + (e.key === 'ArrowLeft' ? -1 : 1));
      }
      return;
    }
    if (e.key === 'Escape') {
      if (menu.ariaExpanded === 'true') { setMenu(false); menu.focus(); }
      else if (!$('#clear').hidden) reset();
    } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches('input,select,textarea')) {
      e.preventDefault();
      search.focus();
      search.scrollIntoView({block:'center'});
    }
  });
  const selected = new URLSearchParams(location.search).get('project');
  const match = projects.find(p => p.id === selected);
  if (match) show(match);
})();
