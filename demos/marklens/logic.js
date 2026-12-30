(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MarkLens = factory();
})(typeof window === 'object' ? window : globalThis, function () {
  'use strict';

  const categories = [
    ['meta', 'Meta', 25], ['social', 'Social', 15], ['structure', 'Structure', 15],
    ['media', 'Media', 15], ['links', 'Links', 15], ['schema', 'Structured data', 10],
    ['performance', 'Performance', 5]
  ].map(([id, title, weight]) => Object.freeze({ id, title, weight }));
  Object.freeze(categories);
  const names = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©',
    reg: '®', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘',
    ldquo: '“', rdquo: '”', bull: '•', trade: '™'
  };
  const decode = str => str.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, value) => {
    if (value[0] !== '#') return Object.hasOwn(names, value.toLowerCase()) ? names[value.toLowerCase()] : all;
    const n = value[1].toLowerCase() === 'x' ? parseInt(value.slice(2), 16) : Number(value.slice(1));
    return n > 0 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : '�';
  });
  const clean = s => s.replace(/\s+/g, ' ').trim();
  const clip = s => s.length > 160 ? s.slice(0, 159) + '…' : s;
  const parts = s => (s || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  const length = str => Array.from(str).length;
  function attributes(source) {
    const fields = Object.create(null);
    const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*)))?/g;
    for (const m of source.matchAll(re)) {
      const k = m[1].toLowerCase();
      if (!(k in fields)) fields[k] = decode(m[2] ?? m[3] ?? m[4] ?? '');
    }
    return fields;
  }
  function tagEnd(source, i) {
    let quote = '';
    for (; i < source.length; i++) {
      const c = source[i];
      if (quote) {
        if (quote === c) quote = '';
      } else if (c === '"' || c === "'") quote = c;
      else if (c === '>' || c === '<') break;
    }
    return i;
  }
  function parse(input) {
    const source = String(input);
    const page = {
      doctype: '', lang: '', head: '', body: '', title: '', titles: [], metas: [], links: [],
      scripts: [], styles: [], headings: [], images: [], anchors: [], ids: [], duplicateIds: [],
      legacy: [], iframes: [], text: '', nodes: 0, bytes: 0, jsonLd: []
    };
    for (const ch of source) {
      const n = ch.codePointAt(0);
      page.bytes += n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4;
    }
    const seen = new Set(), duplicates = new Set();
    const text = [], startTag = /<(\/?)([a-z][\w:.-]*)\b/iy;
    let heading, anchor, inHead = true, inBody = false, ended = false;
    let headStart = -1, headEnd = -1, bodyStart = -1, bodyEnd = -1;
    function addText(value) {
      if (ended || !value) return;
      if (!inBody && value.trim() && (headStart === -1 || !inHead)) {
        inHead = false;
        inBody = true;
      }
      if (!inBody) return;
      const s = decode(value);
      text.push(s);
      if (heading) heading.text += s;
      if (anchor) anchor.text += s;
    }
    let i = 0;
    while (i < source.length) {
      if (source[i] !== '<') {
        const end = source.indexOf('<', i);
        addText(source.slice(i, end < 0 ? source.length : end));
        i = end < 0 ? source.length : end;
        continue;
      }
      if (source.startsWith('<!--', i)) {
        const end = source.indexOf('-->', i + 4);
        i = end === -1 ? source.length : end + 3;
        continue;
      }
      if (source[i + 1] === '!' || source[i + 1] === '?') {
        const end = source.indexOf('>', i);
        const declaration = source.slice(i, end < 0 ? source.length : end + 1);
        if (/^<!doctype\s+html\b/i.test(declaration)) page.doctype = declaration;
        i += declaration.length;
        continue;
      }
      startTag.lastIndex = i;
      const m = startTag.exec(source);
      if (!m) { addText('<'); i++; continue; }
      const start = i, tag = m[2].toLowerCase(), end = tagEnd(source, startTag.lastIndex);
      i = end + (source[end] === '>' ? 1 : 0);
      if (tag === 'head' && !m[1]) { headStart = i; inHead = true; }
      if ((tag === 'head' && m[1]) || tag === 'body' ||
        !/^(html|head|title|meta|link|base|style|script|noscript|template)$/.test(tag)) {
        if (inHead && headStart !== -1) headEnd = start;
        inHead = false;
        if (tag !== 'head' && !m[1] && !ended) {
          inBody = true;
          if (bodyStart < 0) bodyStart = tag === 'body' ? i : start;
        }
      }
      if (/^h[1-6]$/.test(tag) || /^(p|section|article|main|header|footer|div|ul|ol)$/.test(tag)) heading = null;
      if (tag === 'a') anchor = null;
      if (/^(h[1-6]|br|hr|p|div|main|section|article|header|footer|aside|nav|li|td|tr|figure|blockquote|pre|address|dt|dd)$/.test(tag)) addText(' ');
      if (m[1]) {
        if (tag === 'body') { bodyEnd = start; ended = true; }
        continue;
      }
      page.nodes++;
      const a = attributes(source.slice(startTag.lastIndex, end));
      const snippet = clip(source.slice(start, i));
      const item = { ...a, snippet };
      if (a.id) {
        if (seen.has(a.id)) duplicates.add(a.id);
        seen.add(a.id);
        page.ids.push(a.id);
      }
      if (tag === 'html') page.lang = (a.lang || '').trim();
      if (tag === 'meta') page.metas.push(item);
      if (tag === 'link') page.links.push({ ...item, rels: parts(a.rel) });
      if (tag === 'img') page.images.push({ ...item, hasAlt: 'alt' in a });
      if (tag === 'iframe') page.iframes.push(item);
      if (/^(font|center|marquee|blink|big|strike)$/.test(tag)) page.legacy.push({ tag, snippet });
      if (/^h[1-6]$/.test(tag)) {
        heading = { level: Number(tag[1]), text: '', snippet };
        page.headings.push(heading);
      }
      if (tag === 'a') {
        anchor = { ...item, text: '', rels: parts(a.rel) };
        page.anchors.push(anchor);
      }
      if (tag === 'script' || tag === 'style' || tag === 'title' || tag === 'textarea') {
        const close = new RegExp(tag === 'title' ? '</title\\s*>|(?=</?head\\b|<body\\b|<meta\\b|<link\\b)' : '</' + tag + '\\s*>', 'ig');
        close.lastIndex = i;
        const match = close.exec(source);
        const content = source.slice(i, match ? match.index : source.length);
        i = match ? close.lastIndex : source.length;
        item.content = content;
        item.snippet = clip(source.slice(start, i));
        if (tag === 'title') {
          page.titles.push(clean(decode(content)));
          if (page.titles.length === 1) page.title = page.titles[0];
        }
        if (tag === 'script') {
          item.async = 'async' in a;
          item.defer = 'defer' in a;
          item.inHead = inHead;
          item.inline = !!content.trim();
          page.scripts.push(item);
          if ((a.type || '').trim().toLowerCase() === 'application/ld+json') page.jsonLd.push(item);
        }
        if (tag === 'style') page.styles.push(item);
      }
    }
    if (headStart >= 0) page.head = source.slice(headStart, headEnd < 0 ? source.length : headEnd);
    page.body = source.slice(bodyStart < 0 ? (headEnd < 0 ? 0 : headEnd) : bodyStart, bodyEnd < 0 ? source.length : bodyEnd);
    for (const entry of [...page.headings, ...page.anchors]) entry.text = clean(entry.text);
    page.text = clean(text.join(''));
    page.duplicateIds = [...duplicates];
    return page;
  }

  const grade = n => n >= 90 ? 'A' : n >= 80 ? 'B' : n >= 70 ? 'C' : n >= 60 ? 'D' : 'F';
  function score(checks) {
    let total = 0;
    const breakdown = categories.map(cat => {
      const entries = checks.filter(c => c.category === cat.id);
      const max = entries.reduce((n, c) => n + c.weight, 0);
      const earned = entries.reduce((n, c) => n + c.weight * (c.severity === 'pass' ? 1 : c.severity === 'warning' ? 0.5 : 0), 0);
      const fraction = max ? earned / max : 0;
      total += cat.weight * fraction;
      return { ...cat, score: Math.round(100 * fraction), count: entries.length };
    });
    const value = Math.round(total);
    return { score: value, grade: grade(value), categories: breakdown };
  }

  function absolute(value) {
    if (!/^https?:\/\/[^/\s]/i.test(value)) return null;
    try { return new URL(value); } catch { return null; }
  }
  const recommendations = {
    Article: ['headline', 'author', 'datePublished', 'image'],
    Product: ['name', 'image', 'description', 'offers'],
    Organization: ['name', 'url', 'logo'],
    WebSite: ['name', 'url'],
    BreadcrumbList: ['itemListElement']
  };
  function inspectData(blocks) {
    const errors = [], missing = [], types = new Set();
    blocks.forEach(({ content }, index) => {
      let data;
      try { data = JSON.parse(content); }
      catch (e) { errors.push({ index, message: 'Block ' + (index + 1) + ' — ' + clip(e.message) }); return; }
      const pending = [data];
      while (pending.length) {
        const obj = pending.pop();
        if (!obj || typeof obj !== 'object') continue;
        for (const child of Object.values(obj)) if (child && typeof child === 'object') pending.push(child);
        for (const raw of [obj['@type']].flat()) {
          if (typeof raw !== 'string' || !raw.trim()) continue;
          const type = raw.trim().split('/').pop();
          if (!type) continue;
          types.add(type);
          if (!Object.hasOwn(recommendations, type)) continue;
          const fields = recommendations[type].filter(k => {
            const v = obj[k];
            if (!v) return true;
            if (typeof v === 'object') return !Object.keys(v).length;
            return !String(v).trim();
          });
          if (fields.length) missing.push(type + ' needs ' + fields.join(', '));
        }
      }
    });
    return { errors, missing, types: Array.from(types) };
  }

  const quantity = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');

  function audit(input, label = '') {
    const p = parse(input);
    const checks = [];
    const head = (p.head || input).trim(), body = p.body.trim() || input.trim();
    let category = 'meta';
    const add = (id, weight, severity, title, found, fix, sample) => {
      checks.push({ id, category, weight, severity, title, found, fix, snippet: clip(sample || (category === 'meta' || category === 'social' ? head : body)) });
    };
    const warn = bad => bad ? 'warning' : 'pass';
    const fail = bad => bad ? 'critical' : 'pass';
    const meta = name => p.metas.find(m => [m.name, m.property].some(s => (s || '').trim().toLowerCase() === name));
    const content = name => (meta(name)?.content || '').trim();
    const links = rel => p.links.filter(l => l.rels.includes(rel));
    const tag = (v, missing) => v ? clip(v) : missing;
    add('doctype', 1, warn(!p.doctype), p.doctype ? 'HTML doctype declared' : 'Missing HTML doctype',
      tag(p.doctype, 'No HTML doctype found.'), 'Start the document with <!doctype html>.', p.doctype || input.trim());
    const encoding = p.metas.find(m => m.charset?.trim() || (m['http-equiv']?.toLowerCase() === 'content-type' && /charset\s*=\s*[\w-]+/i.test(m.content)));
    add('charset', 2, warn(!encoding), encoding ? 'Character encoding declared' : 'Missing character encoding',
      encoding ? (encoding.charset || encoding.content) : 'No charset declaration found.', 'Add <meta charset="utf-8"> near the start of the head.', encoding?.snippet);
    function range(id, weight, name, value, min, max, fix, sample) {
      const n = length(value);
      const title = !n ? 'Missing ' + name.toLowerCase() : name + (n < min ? ' is too short' : n > max ? ' is too long' : ' length looks good');
      add(id, weight, !n ? 'critical' : warn(n < min || n > max), title,
        n ? n + ' characters · Recommended ' + min + '–' + max + '. “' + clip(value) + '”' : 'No nonempty ' + name.toLowerCase() + ' found.',
        fix + ' Aim for ' + min + '–' + max + ' characters.', sample);
    }
    range('title', 5, 'Page title', p.title, 15, 60, 'Write a specific <title> with the page topic first.', p.titles.length ? '<title>' + p.title + '</title>' : head);
    range('description', 4, 'Meta description', content('description'), 50, 160, 'Add a unique summary in <meta name="description" content="…">.', meta('description')?.snippet);
    const canonical = links('canonical')[0];
    const url = absolute(canonical?.href?.trim() || '');
    add('canonical', 3, warn(!url), url ? 'Absolute canonical URL' : canonical ? 'Invalid canonical URL' : 'Missing canonical URL',
      tag(canonical?.href, 'No canonical destination found.'), 'Set <link rel="canonical"> to the full preferred HTTPS page address.', canonical?.snippet);
    add('viewport', 2, warn(!content('viewport')), content('viewport') ? 'Viewport defined' : 'Missing viewport settings',
      tag(content('viewport'), 'No viewport settings found.'), 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.', meta('viewport')?.snippet);
    const robots = p.metas.filter(m => m.name?.trim().toLowerCase() === 'robots');
    const blocked = robots.find(m => /\b(noindex|none)\b/i.test(m.content || ''));
    add('robots', 4, fail(blocked), blocked ? 'Page blocked from indexing' : 'Indexing allowed by meta robots',
      blocked ? blocked.content : 'No noindex or none directive found.', 'For a public page, remove noindex or none from the robots directive.', blocked?.snippet || robots[0]?.snippet);
    add('lang', 2, warn(!p.lang), p.lang ? 'Page language declared' : 'Missing page language',
      tag(p.lang, 'No language on the HTML element.'), 'Set the document language, for example <html lang="en">.', input.match(/<html\b[^>]*>/i)?.[0]);
    const icon = links('icon').find(l => l.href?.trim());
    add('favicon', 1, warn(!icon), icon ? 'Favicon linked' : 'Missing favicon',
      tag(icon?.href, 'No icon link found.'), 'Add <link rel="icon" href="/favicon.ico"> to the head.', icon?.snippet);

    category = 'social';
    for (const [name, weight, tip] of [
      ['og:title', 3, 'Use a concise headline for shared links.'],
      ['og:description', 2, 'Summarize the benefit of visiting this page.'],
      ['og:image', 3, 'Use a full URL for a 1200 × 630 preview image.'],
      ['og:url', 1, 'Use the same full URL as the canonical link.'],
      ['twitter:card', 1, 'Choose summary or summary_large_image.']
    ]) {
      const value = content(name);
      add(name, weight, warn(!value), value ? name + ' provided' : 'Missing ' + name,
        tag(value, 'No value found for ' + name + '.'), 'Add <meta ' + (name.startsWith('og:') ? 'property' : 'name') + '="' + name + '" content="…">. ' + tip, meta(name)?.snippet);
    }

    category = 'structure';
    const h1 = p.headings.filter(h => h.level === 1);
    const skip = p.headings.find((h, i) => h.level > (p.headings[i - 1]?.level || 0) + 1);
    const words = (p.text.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) || []).length;
    const minutes = Math.ceil(words / 200);
    const count = p.headings.length;
    add('h1', 4, fail(h1.length !== 1 || !h1[0]?.text), !h1.length ? 'Missing H1 heading' : h1.length > 1 ? 'Multiple H1 headings' : !h1[0].text ? 'Empty H1 heading' : 'One H1 heading',
      quantity(h1.length, 'H1 heading') + ' found.' + (h1.length ? ' ' + clip(h1[0].text) : ''), 'Use one descriptive <h1> for the page topic. Move subsections to <h2>.', h1.length > 1 ? h1.slice(0, 2).map(h => '<h1>' + h.text + '</h1>').join('\n') : (h1[0] || p.headings[0])?.snippet);
    add('levels', 2, warn(skip), skip ? 'Skipped heading level' : 'Heading levels in order',
      skip ? 'Unexpected H' + skip.level + ' at “' + clip(skip.text) + '”.' : 'No heading jumps detected.', 'Start at H1 and descend one level at a time, such as H2 to H3.', skip?.snippet);
    add('headings', 1, warn(count < 1 || count > 50), 'Heading count', quantity(count, 'heading') + ' found.',
      'Organize the page into 1–50 meaningful headings. Use CSS for visual emphasis.', p.headings[0]?.snippet);
    add('words', 1, warn(words < 200), words < 200 ? 'Limited page copy' : 'Reading time',
      quantity(words, 'word') + ' · ' + minutes + ' min read at 200 wpm.', 'For an editorial page, aim for at least 200 useful words. Keep short pages focused.');
    add('body', 4, fail(!p.text), p.text ? 'Body text present' : 'Missing body text', quantity(length(p.text), 'visible text character') + ' estimated.',
      'Include meaningful, readable text in the body of the source HTML.');

    category = 'media';
    const imgs = p.images;
    const missing = imgs.filter(im => !im.hasAlt);
    const empty = imgs.filter(im => im.hasAlt && !im.alt.trim());
    const size = imgs.filter(im => ![im.width, im.height].every(n => /^\d+$/.test(n) && Number(n) > 0));
    const eager = imgs.slice(2).filter(im => im.loading?.toLowerCase() !== 'lazy');
    add('alt', 5, fail(missing.length), missing.length ? 'Missing image alt text' : 'Image alt attributes present',
      missing.length + ' of ' + quantity(imgs.length, 'image') + ' missing alt · ' + empty.length + ' empty.',
      'Describe each meaningful image in its alt attribute. Use alt="" for decorative images.', (missing[0] || imgs[0])?.snippet);
    add('dimensions', 2, warn(size.length), size.length ? 'Missing image dimensions' : 'Image dimensions specified',
      size.length + ' of ' + quantity(imgs.length, 'image') + ' without width or height.', 'Set numeric width and height on each image to reserve space before loading.', size[0]?.snippet);
    add('lazy', 1, warn(eager.length), eager.length ? 'Images could load lazily' : 'Lazy loading checked',
      quantity(eager.length, 'image') + ' after the first two without lazy loading.', 'Add loading="lazy" to images below the fold. Keep the main image eager.', eager[0]?.snippet);
    add('legacy', 1, warn(p.legacy.length), p.legacy.length ? 'Deprecated elements' : 'No deprecated elements',
      quantity(p.legacy.length, 'legacy tag') + ' found.' + (p.legacy.length ? ' ' + [...new Set(p.legacy.map(i => i.tag))].join(', ') : ''),
      'Replace legacy presentation tags with semantic elements and CSS.', p.legacy[0]?.snippet);
    const frames = p.iframes.filter(f => !f.title?.trim());
    add('frames', 1, warn(frames.length), frames.length ? 'Untitled inline frames' : 'Frame titles checked',
      p.iframes.length ? frames.length + ' of ' + quantity(p.iframes.length, 'frame') + ' without a title.' : 'No inline frames found.', 'Give each iframe a short title describing its embedded content.', frames[0]?.snippet);

    category = 'links';
    const anchors = p.anchors;
    const base = url || absolute(content('og:url'));
    let internal = 0, external = 0;
    for (const a of anchors) {
      const href = a.href?.trim();
      if (!href || href === '#') continue;
      const dest = absolute(href.startsWith('//') ? 'https:' + href : href);
      if (dest && dest.hostname !== base?.hostname) external++;
      else if (dest || !/^[a-z][\w+.-]*:/i.test(href)) internal++;
    }
    add('destinations', 1, warn(!internal && !external), 'Link destinations',
      internal + ' internal · ' + external + ' external · ' + quantity(anchors.length, 'anchor') + '.', 'Include descriptive links to useful internal or external pages.', anchors[0]?.snippet);
    for (const [id, weight, match, bad, good, detail, fix] of [
      ['href', 3, a => !a.href?.trim() || a.href.trim() === '#', 'Empty link destinations', 'Link destinations filled', 'missing a usable href', 'Replace empty or # destinations with a real URL. Use a button for actions.'],
      ['generic', 2, a => /^(click here|here|read more|learn more|more)[.!…]?$/i.test(a.text), 'Generic anchor text', 'Descriptive anchor wording', 'with generic text', 'Replace “Click here” or “Read more” with the destination title.'],
      ['noopener', 2, a => a.target?.toLowerCase() === '_blank' && !a.rels.includes('noopener'), 'New tabs without noopener', 'New tab links checked', 'opening a new tab without noopener', 'Include rel="noopener" on links with target="_blank".'],
      ['anchorText', 1, a => !a.text, 'Links without text', 'Anchor text present', 'without text', 'Add visible link text or verify that an image link has a descriptive accessible name.']
    ]) {
      const list = anchors.filter(match);
      add(id, weight, warn(list.length), list.length ? bad : good, quantity(list.length, 'anchor') + ' ' + detail + '.',
        fix, list[0] && list[0].snippet + list[0].text + '</a>');
    }
    add('ids', 2, warn(p.duplicateIds.length), p.duplicateIds.length ? 'Duplicate element IDs' : 'Unique element IDs',
      p.duplicateIds.length ? 'Repeated IDs include ' + clip(p.duplicateIds.slice(0, 5).join(', ')) + '.' : quantity(p.ids.length, 'ID') + ' checked.',
      'Give each element a unique id and update links and labels that refer to it.', p.duplicateIds.length ? 'id="' + p.duplicateIds[0] + '"' : '');

    category = 'schema';
    const data = inspectData(p.jsonLd);
    const block = p.jsonLd[0]?.snippet || head;
    const firstError = data.errors[0];
    const pos = Number(firstError?.message.match(/position (\d+)/)?.[1] || 0);
    const invalid = firstError && p.jsonLd[firstError.index];
    const context = pos > 90 ? '…' + invalid.content.slice(pos - 75, pos + 75) : invalid?.snippet;
    add('json', 4, data.errors.length ? 'critical' : warn(!p.jsonLd.length), data.errors.length ? 'Invalid JSON-LD' : p.jsonLd.length ? 'Valid JSON-LD' : 'Missing JSON-LD',
      data.errors.length ? data.errors.map(e => e.message).join(' · ') : quantity(p.jsonLd.length, 'JSON-LD block') + ' found.',
      data.errors.length ? 'Fix the reported JSON syntax. Check quotes, brackets and trailing commas.' : 'Add a script with type="application/ld+json" describing the main page entity.', context || block);
    add('types', 3, warn(!data.types.length), data.types.length ? 'Schema types found' : 'Missing schema type',
      data.types.length ? 'Types include ' + clip(data.types.join(', ')) + '.' : 'No usable @type found.', 'Declare an appropriate schema.org @type such as Article or Product.', block);
    add('fields', 1, warn(data.missing.length), data.missing.length ? 'Incomplete schema fields' : 'Recommended fields checked',
      data.missing.length ? data.missing.join(' · ') : 'No omissions detected for recognized types.', 'Add the listed fields to each matching entity using accurate page content.', block);

    category = 'performance';
    const blocking = p.scripts.filter(s => s.src?.trim() && s.inHead && !s.async && !s.defer && /^(|(?:application|text)\/(?:java|ecma)script)$/i.test((s.type || '').trim().split(';')[0]));
    const sheets = links('stylesheet').filter(l => l.href?.trim());
    const kb = p.bytes / 1024;
    const hints = [...links('preload'), ...links('preconnect')].filter(l => l.href?.trim());
    add('blocking', 3, warn(blocking.length), blocking.length ? 'Render-blocking scripts' : 'No blocking head scripts',
      quantity(blocking.length, 'external head script') + ' without async or defer.', 'Use defer for ordered scripts or async for independent scripts.', blocking[0]?.snippet || head);
    add('styles', 1, warn(p.styles.length > 3), 'Inline styles', quantity(p.styles.length, 'inline style block') + '.',
      'Consolidate into at most three style blocks and move reusable CSS to a stylesheet.', p.styles[0]?.snippet || head);
    add('sheets', 1, warn(sheets.length > 4), 'External stylesheets', quantity(sheets.length, 'stylesheet link') + '.',
      'Reduce the page to four or fewer stylesheet links where practical.', sheets[0]?.snippet || head);
    add('size', 2, warn(p.bytes > 100 * 1024), 'Document size', kb.toFixed(1) + ' KB of source HTML.',
      'Aim for 100 KB or less by trimming inline data, repeated markup and unused code.', head);
    add('nodes', 2, warn(p.nodes > 1500), 'Estimated element count', 'About ' + quantity(p.nodes, 'element') + '.',
      'Reduce nested wrappers and defer long lists to stay near 1,500 elements or fewer.');
    add('hints', 1, warn(!hints.length), hints.length ? 'Resource hints found' : 'No resource hints',
      quantity(hints.length, 'preload or preconnect link') + '.', 'Consider preloading the main image or preconnecting to a critical origin after measuring the benefit.', hints[0]?.snippet || head);
    const counts = { critical: 0, warning: 0, pass: 0 };
    checks.forEach(c => counts[c.severity]++);
    return {
      title: label.trim() || p.title || 'Untitled page', ...score(checks), counts, checks,
      metrics: { words, minutes, images: imgs.length, missingAlt: missing.length, emptyAlt: empty.length,
        internal, external, headings: count, bytes: p.bytes, nodes: p.nodes }
    };
  }

  const severityNames = { critical: 'Critical', warning: 'Warnings', pass: 'Passed checks' };
  function prioritize(report) {
    const scale = {};
    for (const cat of categories) {
      scale[cat.id] = cat.weight / report.checks.reduce((sum, c) => sum + (c.category === cat.id ? c.weight : 0), 0);
    }
    const rank = { critical: 0, warning: 1, pass: 2 };
    return report.checks.slice().sort((a, b) => rank[a.severity] - rank[b.severity] || b.weight * scale[b.category] - a.weight * scale[a.category]);
  }
  const categoryName = c => categories.find(item => item.id === c.category).title;
  function summary(report) {
    const { score, grade, title, counts } = report;
    const lines = [
      'MarkLens · ' + clean(title),
      `Score ${score}/100 · Grade ${grade}`,
      `${counts.critical} critical · ${quantity(counts.warning, 'warning')} · ${counts.pass} passed`
    ];
    const issues = prioritize(report).filter(c => c.severity !== 'pass').slice(0, 5);
    if (issues.length) lines.push('', 'Top issues', ...issues.map(c => `- [${c.severity}] ${c.title} — ${c.fix}`));
    return lines.join('\n');
  }
  const escapeHTML = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => clean(String(s)).replace(/[\\`*_[\]|]/g, '\\$&').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function markdown(r) {
    const lines = [
      '# MarkLens · ' + md(r.title), '',
      `**Score ${r.score}/100 · Grade ${r.grade}**`, '',
      '| Category | Weight | Score |', '| --- | ---: | ---: |',
      ...r.categories.map(c => `| ${c.title} | ${c.weight}% | ${c.score}/100 |`)
    ];
    const sorted = prioritize(r);
    for (const [key, label] of Object.entries(severityNames)) {
      lines.push('', '## ' + label + ' (' + r.counts[key] + ')', '');
      if (!r.counts[key]) lines.push('None.');
      for (const c of sorted.filter(c => c.severity === key)) {
        lines.push(`- **${md(c.title)}** · ${categoryName(c)} — ${md(c.found)}`);
        if (key !== 'pass') lines.push('  - Fix — ' + md(c.fix));
      }
    }
    return lines.join('\n') + '\n';
  }
  function htmlReport(r) {
    const esc = escapeHTML;
    const sorted = prioritize(r);
    const sections = Object.entries(severityNames).map(([key, label]) => {
      const items = sorted.filter(c => c.severity === key).map(c => `<article><small>${categoryName(c)}</small>
<h3>${esc(c.title)}</h3><p>${esc(c.found)}</p>${key === 'pass' ? '' : `<p><b>Fix</b> · ${esc(c.fix)}</p><pre>${esc(c.snippet)}</pre>`}</article>`);
      return `<section class="${key}"><h2>${label} · ${r.counts[key]}</h2>${items.join('\n') || '<p>None.</p>'}</section>`;
    });
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>MarkLens · ${esc(r.title)}</title>
<style>
*{box-sizing:border-box}body{max-width:860px;margin:36px auto;padding:0 20px 44px;background:#f6f7fb;color:#192037;font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
header,article,table{background:white;border:1px solid #dfe3ec;border-radius:14px;padding:18px 24px;margin-bottom:12px}
header{display:flex;align-items:center;gap:20px}svg{width:122px;flex:none}h1,h3,p{margin:4px 0}h1{font-size:1.5rem}h2{margin-top:36px;font-size:1.3rem}
small,b{font-weight:700;color:#5442bf}small{letter-spacing:.06em;text-transform:uppercase}table{width:100%;text-align:right}td,th{padding:5px}td:first-child,th:first-child{text-align:left}
pre{font-size:13px;background:#f4f5fa;border-radius:6px;white-space:pre-wrap;overflow-wrap:anywhere;padding:12px;margin:10px 0 0}
.critical h2{color:#b2253d}.warning h2{color:#944700}.pass h2{color:#08734f}article,table,header{break-inside:avoid}h2{break-after:avoid}
@media(max-width:550px){header{display:block}article,table,header{padding:12px}body{padding:0 12px;font-size:14px}}
@media print{body{background:white;margin:0;font-size:11pt}}
</style></head><body>
<header><svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Score ${r.score} out of 100">
<g fill="none" stroke-width="10"><circle cx="60" cy="60" r="51" stroke="#eceafc"/>
<circle cx="60" cy="60" r="51" stroke="#6552dc" stroke-linecap="round" pathLength="100" stroke-dasharray="${r.score} 100" transform="rotate(-90 60 60)"/></g>
<text x="60" y="70" font-size="32" text-anchor="middle" font-weight="700" fill="#192037">${r.score}</text></svg>
<div><small>MarkLens · HTML &amp; SEO audit</small><h1>${esc(r.title)}</h1><b>Score ${r.score}/100 · Grade ${r.grade}</b>
<p>${r.counts.critical} critical · ${quantity(r.counts.warning, 'warning')} · ${r.counts.pass} passed</p></div></header>
<table><thead><tr><th scope="col">Category</th><th scope="col">Weight</th><th scope="col">Score</th></tr></thead><tbody>
${r.categories.map(c => `<tr><th scope="row">${c.title}</th><td>${c.weight}%</td><td>${c.score}/100</td></tr>`).join('\n')}
</tbody></table>
${sections.join('\n')}
</body></html>\n`;
  }
  return { parse, audit, categories, score, grade, prioritize, summary, markdown, htmlReport };
});
