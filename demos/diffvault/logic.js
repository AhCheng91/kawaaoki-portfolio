(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DiffVault = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const kind = value => value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  const clean = text => String(text).replace(/^\uFEFF/, '');
  const csvData = Symbol('csv');
  const fail = (format, line, message) => { throw new SyntaxError(format + ' line ' + line + ' — ' + message); };

  function parseJSON(source) {
    const text = clean(source);
    try {
      return JSON.parse(text);
    } catch (error) {
      const location = /line (\d+) column (\d+)/i.exec(error.message);
      const offset = /position (\d+)/.exec(error.message);
      // Some engines include only a short excerpt. Locate the first invalid lexical unit.
      let position = offset ? Number(offset[1]) : text.length;
      if (!offset && !/end of JSON|unterminated/i.test(error.message)) {
        const lexeme = /\s+|[{}\[\],:]|"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[Ee][+-]?\d+)?|true|false|null/y;
        while (lexeme.lastIndex < text.length) {
          const start = lexeme.lastIndex;
          if (!lexeme.exec(text)) { position = start; break; }
        }
      }
      const lines = text.slice(0, position).split(/\r\n?|\n/);
      const line = location?.[1] || lines.length;
      const col = location?.[2] || lines.at(-1).length + 1;
      const detail = error.message.replace(/ at position .*/, '').replace(/, [\s\S]*is not valid JSON.*/, '')
        .replace(/^Unexpected \w+ '/, "Unexpected character '");
      throw new SyntaxError('JSON line ' + line + ', column ' + col + ' — ' + detail);
    }
  }

  function parseCSV(source) {
    const text = clean(source);
    const rows = [];
    Object.defineProperty(rows, csvData, { value: true });
    let header, cells = [], field = '', line = 1, start = 1, quoted = false, closed = false;
    const error = message => fail('CSV', start, message);
    function finishField() {
      cells.push(field);
      field = '';
      closed = false;
    }
    function finishRow() {
      finishField();
      if (!header) {
        header = cells.map(name => name.trim());
        if (header.some(name => !name)) error('A header with non-empty column names is required.');
        if (new Set(header).size !== header.length) error('Duplicate column name.');
        if (header.includes('_row')) error('The column name _row is reserved.');
      } else {
        if (cells.length !== header.length) error('Expected ' + header.length + ' columns, found ' + cells.length + '.');
        const row = Object.fromEntries(header.map((name, i) => [name, cells[i]]));
        row._row = rows.length;
        Object.defineProperty(row, csvData, { value: true });
        rows.push(row);
      }
      cells = [];
    }
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      const crlf = c === '\r' && text[i + 1] === '\n';
      if (c === '\n' || c === '\r') {
        if (quoted) field += crlf ? '\r\n' : c;
        else finishRow();
        if (crlf) i++;
        line++;
        if (!quoted) start = line;
      } else if (quoted) {
        if (c !== '"') field += c;
        else if (text[i + 1] === '"') { field += '"'; i++; }
        else { closed = true; quoted = false; }
      } else if (c === ',') finishField();
      else if (closed) error('Unexpected text after a closing quote.');
      else if (c === '"') {
        if (field) error('A quote must begin a field.');
        quoted = true;
      } else field += c;
    }
    if (quoted) error('Unclosed quoted field.');
    if (field || closed || cells.length) finishRow();
    if (!header) error('A header row is required.');
    return rows;
  }

  // Scan block syntax only outside quoted text and nested flow collections.
  function scanLine(s) {
    let quote = '', depth = 0, colon = -1;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (quote) {
        if (ch === '\\' && quote === '"') i++;
        else if (ch === "'" && quote === "'" && s[i + 1] === "'") i++;
        else if (ch === quote) quote = '';
      } else if ((ch === '"' || ch === "'") && (!i || /[\s:,[{]/.test(s[i - 1]))) quote = ch;
      else if (ch === '#' && (!i || /\s/.test(s[i - 1]))) return { colon, body: s.slice(0, i).trimEnd() };
      else if (ch === '[' || ch === '{') depth++;
      else if (ch === ']' || ch === '}') depth--;
      else if (ch === ':' && depth === 0 && colon === -1 && (!s[i + 1] || /\s/.test(s[i + 1]))) colon = i;
    }
    return { colon, body: s.trimEnd() };
  }

  function parseYAML(source) {
    const lines = [];
    const error = (line, reason) => fail('YAML', line, reason);
    function put(object, key, value, line) {
      if (!key) error(line, 'Expected a mapping key.');
      if (own(object, key)) error(line, 'Duplicate key "' + key + '".');
      Object.defineProperty(object, key, { value, writable: true, enumerable: true, configurable: true });
    }
    function validate(s, line) {
      if (/^[&*!|>%]|^(?:---|\.\.\.|\?)(?:\s|$)/.test(s)) error(line, 'Unsupported YAML feature.');
    }
    function scalar(s, line) {
      validate(s, line);
      if (/^(?:null|~)?$/i.test(s)) return null;
      if (/^(true|false)$/i.test(s)) return s.toLowerCase() === 'true';
      if (/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(s) && Number.isFinite(+s)) return +s;
      if (scanLine(s).colon !== -1 || /^-(?:\s|$)/.test(s)) error(line, 'Unexpected mapping or sequence in a value.');
      return s;
    }
    function flow(s, line, asKey = false) {
      let i = 0;
      const bad = message => error(line, message);
      function space() { while (i < s.length && /\s/.test(s[i])) i++; }
      function quoted() {
        const start = i, q = s[i++];
        while (i < s.length) {
          const ch = s[i++];
          if (q === '"' && ch === '\\') { i++; continue; }
          if (ch !== q) continue;
          if (q === "'" && s[i] === "'") { i++; continue; }
          if (q === "'") return s.slice(start + 1, i - 1).replace(/''/g, "'");
          try { return JSON.parse(s.slice(start, i)); }
          catch { bad('Invalid double-quoted string or escape.'); }
        }
        bad('Unclosed quoted string.');
      }
      function read(key, nested) {
        space();
        const ch = s[i];
        if (ch === '"' || ch === "'") return quoted();
        if (ch === '[' || ch === '{') {
          if (key) bad('Only string keys are supported.');
          const map = ch === '{', end = map ? '}' : ']', result = map ? {} : [];
          i++;
          space();
          while (s[i] !== end) {
            if (i >= s.length) bad('Missing ' + end + '.');
            if (map) {
              const name = read(true, true);
              space();
              if (s[i++] !== ':') bad('Expected a colon in the flow mapping.');
              space();
              put(result, name, s[i] === ',' || s[i] === '}' ? null : read(false, true), line);
            } else result.push(read(false, true));
            space();
            if (s[i] === end) break;
            if (s[i++] !== ',') bad('Expected a comma or ' + end + '.');
            space();
          }
          i++;
          return result;
        }
        const start = i;
        while (i < s.length && (!nested || (!/[\[\]{},]/.test(s[i]) && !(key && s[i] === ':')))) i++;
        const raw = s.slice(start, i).trim();
        if (!raw && (key || nested)) bad('Expected a key or value.');
        validate(raw, line);
        return key ? raw : scalar(raw, line);
      }
      const result = read(asKey, false);
      space();
      if (i !== s.length) bad('Unexpected text after a value.');
      return result;
    }

    clean(source).split(/\r\n?|\n/).forEach((raw, index) => {
      const line = index + 1;
      if (/^ *\t/.test(raw)) error(line, 'Indent with spaces.');
      const indent = raw.length - raw.trimStart().length;
      const { body } = scanLine(raw.slice(indent));
      if (!body) return;
      validate(body, line);
      lines.push({ indent, body, line });
    });
    let cursor = 0;
    const sequence = s => /^-(?:\s|$)/.test(s);
    function block(indent, flushList = false) {
      const first = lines[cursor];
      const list = sequence(first.body);
      if (!list && scanLine(first.body).colon < 0) {
        cursor++;
        return flow(first.body, first.line);
      }
      const result = list ? [] : {};
      function nested() {
        return lines[cursor]?.indent > indent ? block(lines[cursor].indent) : null;
      }
      while (cursor < lines.length && lines[cursor].indent >= indent) {
        const { body, line, indent: level } = lines[cursor];
        if (level !== indent) error(line, 'Unexpected indentation.');
        if (flushList && !sequence(body)) break;
        if (list !== sequence(body)) error(line, 'Cannot mix a mapping and a sequence here.');
        cursor++;
        const pos = scanLine(body).colon;
        if (list) {
          const tail = body.slice(1).trimStart();
          if (!tail) result.push(nested());
          else if (pos >= 0 || sequence(tail)) {
            // A compact "- key: value" starts a mapping at the key column.
            lines[--cursor] = { line, body: tail, indent: indent + body.length - tail.length };
            result.push(block(lines[cursor].indent));
          } else result.push(flow(tail, line));
        } else {
          if (pos < 1) error(line, 'Expected key: value.');
          const key = flow(body.slice(0, pos).trim(), line, true);
          const tail = body.slice(pos + 1).trim();
          const flush = !tail && lines[cursor]?.indent === indent && sequence(lines[cursor].body);
          put(result, key, tail ? flow(tail, line) : flush ? block(indent, true) : nested(), line);
        }
      }
      return result;
    }
    if (!lines.length) return null;
    const result = block(lines[0].indent);
    if (cursor < lines.length) error(lines[cursor].line, 'Unexpected indentation.');
    return result;
  }

  function detectFormat(source, filename = '') {
    const ext = /\.(json|ya?ml|csv)$/i.exec(filename)?.[1].toLowerCase();
    if (ext) return ext === 'yml' ? 'yaml' : ext;
    const text = clean(source).trim();
    if (/^[{[]/.test(text)) {
      try { JSON.parse(text); return 'json'; }
      catch {
        if (/^\{\s*[^"\s}][^{}\n]*:/.test(text) || /^\[\s*(?:[a-zA-Z_]+|'|\{\s*[^"\s}])/.test(text)) return 'yaml';
        if (/^\[.*(?:,|\[)\s*(?:'|[a-zA-Z_]+|{[a-zA-Z_])/.test(text) && !/,\s*]$/.test(text)) {
          try { parseYAML(text); return 'yaml'; } catch { return 'json'; }
        }
        return 'json';
      }
    }
    const first = text.split(/[\n\r]/, 1)[0];
    if (/^(?:#|-(?:\s|$)|---)/.test(first) || scanLine(first).colon >= 0) return 'yaml';
    if (first.includes(',')) return 'csv';
    if (!text || /^(?:"|true$|false$|null$|-?\d)/.test(text)) return 'json';
    return 'yaml';
  }
  function parse(source, format = 'auto', filename = '') {
    if (!format || format === 'auto') format = detectFormat(source, filename);
    if (format === 'json') return parseJSON(source);
    if (format === 'yaml' || format === 'yml') return parseYAML(source);
    if (format === 'csv') return parseCSV(source);
    throw new Error('Unknown input format ' + format + '.');
  }

  const escapePart = part => String(part).replace(/~/g, '~0').replace(/\//g, '~1');
  const childPath = (path, part) => path + '/' + escapePart(part);
  const keys = obj => Object.keys(obj).filter(k => k !== '_row' || !obj[csvData]);
  function optionsFor(input) {
    const tolerance = Number(input.tolerance ?? 0);
    if (!Number.isFinite(tolerance) || tolerance < 0) throw new RangeError('Tolerance must be a non-negative number.');
    const paths = input.ignorePaths ?? input.ignore ?? [];
    const keyField = (input.keyField ?? input.key ?? '').trim();
    const mode = input.mode || (keyField ? 'rows' : 'index');
    if (mode !== 'rows' && mode !== 'index') throw new Error('Use index or rows mode.');
    if (mode === 'rows' && !keyField) throw new Error('Rows mode requires a key field.');
    return {
      mode, keyField, tolerance, ignoreCase: !!input.ignoreCase,
      ignorePaths: (Array.isArray(paths) ? paths : [paths]).flatMap(s => s.split(',')).map(s => s.trim()).filter(Boolean)
    };
  }

  function ignorePattern(pattern) {
    const pointer = pattern.startsWith('/');
    const path = pointer ? pattern : '/' + pattern.split('.').map(escapePart).join('/');
    const parts = path.split(/\*+/).map(s => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&'));
    const expression = parts.join('.*');
    const re = new RegExp('^' + (path.startsWith('/*/') ? '(?:/.*)?' + expression.slice(3) : expression) + '$');
    return path => re.test(path);
  }

  // The longest increasing subsequence of old positions is the LCS for unique keys.
  function stableIndices(indices) {
    // Preserve fixed positions when multiple alignments compete.
    const stable = new Set(), prior = [], tails = [];
    function finish() {
      for (let i = tails.at(-1); i !== undefined; i = prior[i]) stable.add(i);
      tails.length = 0;
    }
    const fixed = indices.flatMap((value, i) => value === i ? [i] : []);
    let low = -1, next = 0;
    for (let i = 0; i < indices.length; i++) {
      if (i === fixed[next]) {
        finish();
        stable.add(i);
        low = i;
        next++;
        continue;
      }
      if (indices[i] === undefined || indices[i] <= low || indices[i] > fixed[next]) continue;
      let lo = 0, hi = tails.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (indices[tails[mid]] < indices[i]) lo = mid + 1;
        else hi = mid;
      }
      prior[i] = tails[lo - 1];
      tails[lo] = i;
    }
    finish();
    return stable;
  }

  function align(a, b, same, id) {
    // Each result maps one old position to a new position, or a gap.
    const pairs = [];
    if (id) {
      const positions = new Map(a.map((v, i) => [id(v), i]));
      const indices = b.map(v => positions.get(id(v)));
      const stable = stableIndices(indices);
      const used = new Set(indices);
      indices.forEach((i, j) => pairs.push([i, j, i !== undefined && i !== j && !stable.has(j)]));
      a.forEach((_, i) => { if (!used.has(i)) pairs.push([i, undefined, false]); });
      return pairs;
    }

    let start = 0, endA = a.length, endB = b.length;
    while (start < endA && start < endB && same(start, start)) {
      pairs.push([start, start, false]);
      start++;
    }
    while (start < endA && start < endB && same(endA - 1, endB - 1)) { endA--; endB--; }
    const n = endA - start, m = endB - start;
    if (n * m > 4000000) throw new RangeError('Large unmatched arrays need a unique key field or a smaller comparison.');
    const width = m + 1;
    const score = new Uint32Array((n + 1) * width);
    const weight = Math.min(n, m) + 1;
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        const cell = i * width + j;
        const match = same(i + start, j + start) ? score[cell + width + 1] + weight + Number(i === j) : 0;
        score[cell] = Math.max(match, score[cell + 1], score[cell + width]);
      }
    }
    // Keep exact anchors. Reclaim displaced equal items before pairing edits inside each gap.
    const gaps = [{ old: [], next: [] }], anchors = [];
    let i = 0, j = 0;
    while (i < n || j < m) {
      const cell = i * width + j, gap = gaps.at(-1);
      if (i < n && score[cell] === score[cell + width]) gap.old.push(start + i++);
      else if (j < m && score[cell] === score[cell + 1]) gap.next.push(start + j++);
      else {
        anchors.push([start + i++, start + j++, false]);
        gaps.push({ old: [], next: [] });
      }
    }
    const remaining = gaps.flatMap(gap => gap.old);
    const taken = new Set(), moves = new Map();
    for (const gap of gaps) {
      for (const to of gap.next) {
        const from = remaining.find(index => !taken.has(index) && same(index, to));
        if (from !== undefined) { taken.add(from); moves.set(to, from); }
      }
    }
    gaps.forEach((gap, k) => {
      const old = gap.old.filter(index => !taken.has(index));
      let p = 0;
      for (const to of gap.next) {
        if (moves.has(to)) pairs.push([moves.get(to), to, moves.get(to) !== to]);
        else pairs.push([old[p++], to, false]);
      }
      while (p < old.length) pairs.push([old[p++], undefined, false]);
      if (anchors[k]) pairs.push(anchors[k]);
    });
    for (let k = 0; k < a.length - endA; k++) pairs.push([endA + k, endB + k, false]);
    return pairs;
  }

  function diff(before, after, input = {}) {
    const options = optionsFor(input);
    const patterns = options.ignorePaths.map(ignorePattern);
    const ignored = path => patterns.some(test => test(path));
    const summary = { added: 0, removed: 0, changed: 0, moved: 0, typeChanged: 0, unchanged: 0, similarity: 100 };
    const changes = [];
    const normalize = v => options.ignoreCase && typeof v === 'string' ? v.toLowerCase() : v;
    function equal(a, b, path) {
      if (a === b || ignored(path)) return true;
      const type = kind(a);
      if (type !== kind(b)) return false;
      if (type === 'number') {
        const t = options.tolerance;
        return t > 0 && Math.abs(a - b) <= t + Number.EPSILON * Math.max(Math.abs(a), Math.abs(b));
      }
      if (type === 'string') return normalize(a) === normalize(b);
      if (type === 'array') return a.length === b.length && a.every((v, i) => equal(v, b[i], childPath(path, i)));
      if (type === 'object') {
        return keys(a).every(k => equal(a[k], own(b, k) ? b[k] : undefined, childPath(path, k))) &&
          keys(b).every(k => own(a, k) || ignored(childPath(path, k)));
      }
      return false;
    }

    function keyFor(a, b) {
      if (options.mode !== 'rows') return null;
      const name = options.keyField;
      const id = item => normalize(item[name]);
      const valid = list => list.every(v => kind(v) === 'object' && own(v, name) &&
        ['string', 'number', 'boolean'].includes(typeof v[name]) && v[name] !== '') &&
        new Set(list.map(id)).size === list.length;
      if (valid(a) && valid(b)) return id;
      if (a[csvData] || b[csvData]) throw new Error('CSV needs a unique non-empty "' + name + '" in each row.');
      return null;
    }
    function record(node) {
      changes.push(node);
      summary[node.status]++;
      if (node.typeChanged) summary.typeChanged++;
      return node;
    }
    function walk(a, b, path, moved = null, insideMove = false) {
      if (ignored(path)) return null;
      const base = { path };
      if (moved) {
        base.move = record({ path, status: 'moved', ...moved, before: a, after: b });
        insideMove = true;
      }
      const type = kind(a);
      if (a === undefined || b === undefined || type !== kind(b)) {
        const status = a === undefined ? 'added' : b === undefined ? 'removed' : 'changed';
        const node = { ...base, status, typeChanged: status === 'changed' || a === null || b === null };
        if (a !== undefined) node.before = a;
        if (b !== undefined) node.after = b;
        return record(node);
      }
      if (type === 'object' || type === 'array') {
        let children;
        if (type === 'object') {
          const fields = new Set([...keys(a), ...keys(b)]);
          children = Array.from(fields, key => walk(own(a, key) ? a[key] : undefined,
            own(b, key) ? b[key] : undefined, childPath(path, key), null, insideMove));
        } else {
          const pairs = align(a, b, (i, j) => equal(a[i], b[j], childPath(path, j)), keyFor(a, b));
          children = pairs.map(([i, j, isMove]) => walk(i === undefined ? undefined : a[i],
            j === undefined ? undefined : b[j], childPath(path, j ?? i),
            isMove ? { from: i, to: j, fromPath: childPath(path, i) } : null, insideMove));
        }
        const empty = !children.length;
        children = children.filter(Boolean);
        const dirty = base.move || children.some(c => c.status !== 'unchanged' || c.move);
        if (empty && !insideMove) summary.unchanged++;
        return { ...base, status: dirty ? 'group' : 'unchanged', type, children };
      }
      if (!equal(a, b, path)) return record({ ...base, status: 'changed', typeChanged: false, before: a, after: b });
      if (!insideMove) summary.unchanged++;
      return { ...base, status: 'unchanged', before: a, after: b };
    }

    const tree = walk(before, after, '') || { path: '', status: 'unchanged', children: [] };
    const total = summary.unchanged + changes.length;
    if (changes.length) summary.similarity = Math.min(99.9, Math.round(1000 * summary.unchanged / total) / 10);
    return { options, summary, changes, tree };
  }

  function display(value, limit = 100) {
    if (value === undefined) return '—';
    const str = typeof value === 'string' ? '"' + value + '"' : JSON.stringify(value);
    const chars = Array.from(str);
    return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : str;
  }
  function cells(change) {
    if (change.status === 'moved') return ['Index ' + change.from, 'Index ' + change.to];
    return [display(change.before), display(change.after)];
  }
  function escapeCell(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\\/g, '&#92;').replace(/\|/g, '&#124;').replace(/\x60/g, '&#96;')
      .replace(/\*/g, '&#42;').replace(/_/g, '&#95;').replace(/\[/g, '&#91;')
      .replace(/\]/g, '&#93;').replace(/\r\n?|\n/g, '<br>');
  }
  const columns = {
    added: 'Added', removed: 'Removed', changed: 'Changed', moved: 'Moved',
    typeChanged: 'Type changed', unchanged: 'Unchanged', similarity: 'Similarity'
  };
  function markdown(result, meta = {}) {
    const { options: o, summary: s } = result;
    const row = values => '| ' + values.map(escapeCell).join(' | ') + ' |';
    const rule = n => row(Array(n).fill('---'));
    const describe = (name, format) => escapeCell(name) + ' (' + escapeCell(format || 'auto') + ')';
    const lines = [
      '# DiffVault review', '',
      '- **Before** ' + describe(meta.before || 'Before', meta.beforeFormat),
      '- **After** ' + describe(meta.after || 'After', meta.afterFormat),
      '- **Generated** ' + escapeCell(meta.generatedAt || new Date().toISOString()),
      '- **Options** ' + escapeCell('Mode ' + o.mode + ', key ' + (o.keyField || 'none') +
        ', tolerance ' + o.tolerance + ', ignore case ' + (o.ignoreCase ? 'on' : 'off') +
        ', ignored paths ' + (o.ignorePaths.join(', ') || 'none')), '',
      '## Summary', '', row(Object.values(columns)), rule(7),
      row(Object.keys(columns).map(k => k === 'similarity' ? s[k] + '%' : s[k])), '',
      'Type changes are also counted in their original categories.', ''
    ];
    for (const k of ['added', 'removed', 'changed', 'moved', 'typeChanged']) {
      const entries = result.changes.filter(c => k === 'typeChanged' ? c.typeChanged : c.status === k);
      lines.push('## ' + columns[k], '', row(['Path', 'Before', 'After']), rule(3));
      for (const c of entries) lines.push(row([c.path || '/', ...cells(c)]));
      if (!entries.length) lines.push(row(['None', '—', '—']));
      lines.push('');
    }
    return lines.join('\n');
  }
  function text(result) {
    const s = result.summary;
    const lines = ['DiffVault  +' + s.added + ' added  −' + s.removed + ' removed  ~' + s.changed +
      ' changed  →' + s.moved + ' moved  ' + s.typeChanged + ' type changed  ' +
      s.unchanged + ' unchanged  ' + s.similarity + '% similar'];
    const marks = { added: '+', removed: '−', changed: '~', moved: '→' };
    const single = value => value.replace(/[\u0000-\u001f\u007f-\u009f]/g, c => JSON.stringify(c).slice(1, -1).replace(/[\u007f-\u009f]/g, '?'));
    for (const c of result.changes) {
      const values = cells(c).map(single);
      const detail = c.status === 'added' ? values[1] : c.status === 'removed' ? values[0] : values.join(' → ');
      lines.push(marks[c.status] + ' ' + single(c.path || '/') + '  ' + detail + (c.typeChanged ? '  [type]' : ''));
    }
    return lines.join('\n') + '\n';
  }
  function json(result, meta = {}) {
    const { options, summary, changes } = result;
    return JSON.stringify({ metadata: meta, options, summary, changes }) + '\n';
  }
  return { parseJSON, parseCSV, parseYAML, detectFormat, parse, diff, display, markdown, text, json };
});
