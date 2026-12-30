'use strict';
(() => {
  // Keep copies here so opening the app from a local file never requires a fetch.
  const samples = {
  "marketing": "<!DOCTYPE html>\n<html>\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Orbit Studio</title>\n  <meta property=\"og:title\" content=\"Orbit\">\n  <link rel=\"stylesheet\" href=\"style.css\">\n  <script src=\"analytics.js\"></script>\n</head>\n<body>\n  <header class=\"hero\">\n    <h2>We build digital experiences</h2>\n    <p>Design and development studio</p>\n    <a href=\"#\">Get started</a>\n  </header>\n\n  <section id=\"work\">\n    <h4>Our latest projects</h4>\n    <img src=\"project-01.jpg\">\n    <img src=\"project-02.jpg\">\n    <img src=\"project-03.jpg\" alt=\"\">\n    <a href=\"/work\">Read more</a>\n  </section>\n\n  <section id=\"work\">\n    <h4>Meet the team</h4>\n    <p>Small team. Big ideas.</p>\n    <a href=\"/team\" target=\"_blank\">Here</a>\n  </section>\n\n  <footer>\n    <a href=\"/contact\">Contact us</a>\n    <a href=\"/news\"></a>\n  </footer>\n</body>\n</html>",
  "article": "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>A pocket guide to rooftop gardens | Fieldnote</title>\n  <meta name=\"description\" content=\"Plan a small rooftop garden with a wind map, lightweight containers and a simple watering routine for summer.\">\n  <link rel=\"canonical\" href=\"https://example.org/gardens\">\n  <link rel=\"icon\" href=\"/leaf.svg\">\n  <meta property=\"og:title\" content=\"A pocket guide to rooftop gardens\">\n  <meta property=\"og:image\" content=\"https://example.org/basil.jpg\">\n  <meta property=\"og:url\" content=\"https://example.org/gardens\">\n  <script type=\"application/ld+json\">\n  {\n    \"@type\": \"Article\",\n    \"headline\": \"A pocket guide to rooftop gardens\",\n    \"datePublished\": \"2026-05-01\",\n    \"author\": {\"@type\": \"Organization\", \"name\": \"Fieldnote\", \"url\": \"https://example.org\"},\n    \"image\": \"https://example.org/basil.jpg\"\n  }\n  </script>\n</head>\n<body>\n  <main>\n    <article>\n      <h1>A pocket guide to rooftop gardens</h1>\n      <p>Before buying a planter, check that your roof is approved for gardening and find out how much weight it can support when the soil is wet. A few small pots near the door are a good way to start.</p>\n      <img src=\"/basil.jpg\" width=\"960\" height=\"640\" alt=\"Basil in two clay pots beside a low brick wall\">\n      <h2>Map the wind</h2>\n      <p>Visit in the morning and again at noon. Watch the edges of nearby leaves. Draw a rough plan and mark the places where the breeze changes direction. Mint likes a little shade, while thyme prefers a bright corner.</p>\n      <h2>Make watering easy</h2>\n      <p>Keep the first pots close to the tap. Water slowly until a little runs out of the base. Return the next morning and check the top layer with a finger before adding more. A thin layer of straw keeps the roots cool on hot days.</p>\n      <p>Use our <a href=\"/journal\">planting journal</a> to record what grows well. A few notes each week will help you choose the next crop.</p>\n    </article>\n  </main>\n</body>\n</html>",
  "product": "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Ember One portable lamp | Cove Works</title>\n  <meta name=\"description\" content=\"A warm, dimmable reading light in brushed clay with a compact base and a folding handle.\">\n  <link rel=\"canonical\" href=\"https://example.com/shop/ember\">\n  <link rel=\"icon\" href=\"/icon.svg\">\n  <meta property=\"og:title\" content=\"Ember One portable lamp\">\n  <meta property=\"og:image\" content=\"https://example.com/light.jpg\">\n  <script type=\"application/ld+json\">\n  {\n    \"@type\": \"Product\",\n    \"name\": \"Ember One\",\n    \"description\": \"A portable reading light\",\n    \"offers\": {\"price\": 64, \"priceCurrency\": \"USD\",}\n  }\n  </script>\n</head>\n<body>\n  <main>\n    <h1>Ember One portable lamp</h1>\n    <img src=\"/light.jpg\" alt=\"Clay lamp with a curved handle\">\n    <p>Bring a soft pool of light to the reading chair or the balcony.</p>\n    <h2>Inside the box</h2>\n    <p>Lamp, woven carry pouch and a printed care guide.</p>\n    <a href=\"/cart/ember\">Add to cart for $64</a>\n  </main>\n</body>\n</html>"
};
  const core = window.MarkLens;
  const byId = id => document.getElementById(id);
  const input = byId('source');
  const select = byId('example');
  const file = byId('file-input');
  const themeButton = byId('theme');
  const filters = byId('filters');
  const list = byId('issues');
  const highlight = byId('highlight');
  const gutter = byId('gutter');
  const stats = byId('stats');
  const status = byId('notice');
  const labels = { all: 'All', critical: 'Critical', warning: 'Warning', pass: 'Pass' };
  const params = new URLSearchParams(location.search);
  const node = (name, className, text) => {
    const el = document.createElement(name);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  function icon(name) {
    const ns = document.querySelector('svg').namespaceURI;
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + name);
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('ico');
    svg.append(use);
    return svg;
  }
  let report, active = 'all', timer;
  function notify(message) {
    clearTimeout(timer);
    status.textContent = message;
    timer = setTimeout(() => { status.textContent = ''; }, 2600);
  }
  function theme(dark, persist) {
    const name = dark ? 'dark' : 'light';
    document.documentElement.dataset.theme = name;
    themeButton.setAttribute('aria-pressed', String(dark));
    themeButton.replaceChildren(icon(dark ? 'sun' : 'moon'));
    if (persist) {
      try { localStorage.setItem('marklens-theme', name); }
      catch { notify('Theme changed for this visit.'); }
    }
  }
  let saved;
  try { saved = localStorage.getItem('marklens-theme'); } catch { saved = 'light'; }
  theme((params.get('theme') || saved) === 'dark');
  themeButton.onclick = () => theme(document.documentElement.dataset.theme !== 'dark', true);

  // The highlighted layer only contains text nodes and spans. The textarea handles editing.
  function paint(text) {
    const fragment = document.createDocumentFragment();
    let last = 0, inside = false;
    const pattern = /<!--[\s\S]*?(?:-->|$)|<\/?!?[a-z][\w:-]*|\/?>|"[^"\n]*"|'[^'\n]*'|\b[\w:-]+(?=\s*=)/gi;
    for (const match of text.matchAll(pattern)) {
      const value = match[0];
      let kind = '';
      if (value.startsWith('<!--')) kind = 'comment';
      else if (value[0] === '<') { inside = true; kind = 'tag'; }
      else if (!inside) continue;
      else if (value === '>' || value === '/>') { inside = false; kind = 'tag'; }
      else kind = /^["']/.test(value) ? 'string' : 'attr';
      fragment.append(text.slice(last, match.index), node('span', kind, value));
      last = match.index + value.length;
    }
    fragment.append(text.slice(last), '\n');
    highlight.replaceChildren(fragment);
  }
  function sync() {
    gutter.scrollTop = highlight.scrollTop = input.scrollTop;
    highlight.scrollLeft = input.scrollLeft;
  }
  function updateSource() {
    const source = input.value;
    const n = source ? source.split('\n').length : 0;
    const kb = (new Blob([source]).size / 1024).toFixed(1);
    stats.textContent = n + (n === 1 ? ' line' : ' lines') + '  ·  ' + kb + ' KB';
    const plain = source.length > 120000;
    input.parentElement.classList.toggle('plain', plain);
    gutter.textContent = n <= 15000 ? Array.from({length: n}, (_, i) => i + 1).join('\n') + '\n' : '';
    if (!plain) paint(source);
    else highlight.replaceChildren();
    sync();
  }
  input.addEventListener('scroll', sync);
  input.addEventListener('input', () => {
    select.value = '';
    updateSource();
    byId('summary').textContent = 'Source changed. Run audit to refresh results.';
    stats.textContent = input.value ? 'Edited · Run audit' : 'Empty source';
    setActions(false);
  });
  byId('clear').onclick = () => {
    input.value = '';
    input.dispatchEvent(new Event('input'));
    input.focus();
  };
  function setActions(enabled) {
    for (const button of document.querySelectorAll('.actions button')) button.disabled = !enabled;
  }
  const tone = score => score < 50 ? 'low' : score < 80 ? 'mid' : 'good';
  function overview() {
    const { score, grade, categories, counts } = report;
    byId('value').textContent = score;
    byId('grade').textContent = 'Grade ' + grade;
    byId('progress').setAttribute('stroke-dasharray', score + ' 100');
    document.querySelector('.score').dataset.tone = tone(score);
    byId('categories').replaceChildren(...categories.map(c => {
      const tile = node('div', 'category');
      tile.dataset.tone = tone(c.score);
      tile.dataset.testid = 'category-' + c.id;
      const bar = node('span', 'bar');
      const fill = node('i');
      fill.style.width = c.score + '%';
      bar.append(fill);
      tile.append(icon(c.id), node('span', 'name', c.title), bar, node('b', '', c.score));
      return tile;
    }));
    byId('summary').textContent = `Score ${score} out of 100, grade ${grade}. ${counts.critical} critical, ${counts.warning} warnings, ${counts.pass} passed.`;
  }
  function issue(c) {
    const entry = node('details', c.severity);
    entry.dataset.testid = 'issue';
    entry.dataset.check = c.id;
    const summary = node('summary');
    summary.append(icon(c.severity), node('span', '', c.title), node('span', 'badge', labels[c.severity]), icon('down'));
    const detail = node('div', 'detail');
    const advice = node('p');
    advice.append(node('b', '', c.severity === 'pass' ? 'Tip  ' : 'Fix  '), c.fix);
    detail.append(node('p', '', c.found), advice, node('pre', '', c.snippet));
    entry.append(summary, detail);
    return entry;
  }
  function findings() {
    for (const btn of filters.children) btn.setAttribute('aria-pressed', String(btn.dataset.filter === active));
    const groups = new Map();
    const sorted = core.prioritize(report);
    for (const c of sorted) {
      if (active !== 'all' && c.severity !== active) continue;
      if (!groups.has(c.category)) groups.set(c.category, []);
      groups.get(c.category).push(c);
    }
    list.replaceChildren();
    for (const [id, checks] of groups) {
      const category = core.categories.find(cat => cat.id === id);
      const heading = node('h3');
      heading.append(icon(id), category.title, node('span', '', checks.length));
      list.append(heading, ...checks.map(issue));
    }
    if (!groups.size) list.append(node('p', 'empty', 'No ' + labels[active].toLowerCase() + ' findings for this page.'));
    list.scrollTop = 0;
  }
  for (const [key, label] of Object.entries(labels)) {
    const btn = node('button', key);
    btn.dataset.filter = key;
    btn.dataset.testid = 'filter-' + key;
    if (key !== 'all') btn.append(icon(key));
    btn.append(label, node('span'));
    btn.onclick = () => { active = key; findings(); };
    filters.append(btn);
  }
  function run() {
    if (!input.value.trim()) {
      notify('Paste HTML or open a file to run an audit.');
      input.focus();
      return false;
    }
    report = core.audit(input.value);
    active = 'all';
    for (const btn of filters.children) btn.lastChild.textContent = btn.dataset.filter === 'all' ? report.checks.length : report.counts[btn.dataset.filter];
    overview();
    findings();
    setActions(true);
    return true;
  }
  function load(text, example = '') {
    select.value = example;
    input.value = text;
    input.scrollTop = input.scrollLeft = 0;
    updateSource();
    run();
  }
  byId('audit').onclick = () => {
    updateSource();
    if (run()) notify('Audit complete · ' + report.score + '/100');
  };
  byId('open').onclick = () => file.click();
  file.onchange = () => {
    const chosen = file.files[0];
    if (!chosen) return;
    file.value = '';
    const reader = new FileReader();
    reader.onload = () => {
      if (!reader.result.trim()) return notify('This file is empty. Choose another HTML file.');
      load(reader.result);
      notify('Audited ' + chosen.name);
    };
    reader.onerror = () => notify('Unable to read the selected file.');
    reader.readAsText(chosen);
  };
  select.onchange = () => load(samples[select.value], select.value);
  function download(type) {
    const html = type === 'html';
    const blob = new Blob([html ? core.htmlReport(report) : core.markdown(report)], {
      type: (html ? 'text/html' : 'text/markdown') + ';charset=utf-8'
    });
    const link = node('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'marklens-report.' + type;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }
  byId('markdown').onclick = () => download('md');
  byId('html-report').onclick = () => download('html');
  byId('copy').onclick = async () => {
    const text = core.summary(report);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const temp = node('textarea', 'sr');
      temp.value = text;
      document.body.append(temp);
      temp.select();
      const ok = document.execCommand('copy');
      temp.remove();
      byId('copy').focus();
      if (!ok) return notify('Clipboard unavailable. Download the Markdown report instead.');
    }
    notify('Summary copied');
  };
  const example = Object.hasOwn(samples, params.get('example')) ? params.get('example') : 'marketing';
  load(samples[example], example);
})();
