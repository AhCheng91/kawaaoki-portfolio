(function publish(make) {
  'use strict';
  const logic = make();
  if (typeof module !== 'undefined') module.exports = logic;
  if (typeof window !== 'undefined') window.GlyphLogic = logic;
})(function createLogic() {
  'use strict';
  const MAX_PATTERN = 512;
  const LIMIT = 500;
  const FLAG_ORDER = 'gimsu';
  const supportsIndices = (() => {
    try { return new RegExp('', 'd').hasIndices; } catch { return false; }
  })();

  const SAMPLE_PATTERN = String.raw`(?<user>[\w.+-]+)@(?<domain>[\w.-]+\.[a-z]{2,})`;
  const SAMPLE_TEXT = `[2026-04-08 09:14]  #4821  Account access
From: mia.chen@orbit.test
Please restore access for leo@orbit.test before 10:00.

[2026-04-08 09:32]  #4822  Invoice request
Send to nora@lumen.test and cc sam.lee@lumen.test
Plan: Studio Pro   |   Ref: INV-2048   #billing

[2026-04-08 10:05]  #4823  Theme feedback
From: alex@pixel.test
Change the accent from #8B5CF6 to #14B8A6.  #design
Preview: ` + 'https:' + `//pixel.test/themes/ocean

[2026-04-08 10:48]  #4824  Shipping update
Reply to jo.rivera@atlas.test or call +12025550148
The package is is still in transit.   #shipping

[2026-04-08 11:20]  #4825  Team import
Owner: mia.chen@orbit.test
Please   check the following rows for duplicates.

id,name,email,status
108,"Park, Eli",eli@river.test,active
109,"Lin, Tess",tess@nova.test,pending
109,"Lin, Tess",tess@nova.test,pending`;

  const template = (category, name, description, pattern, flags, sample) =>
    ({ category, name, description, pattern, flags, sample });
  const raw = String.raw;
  const templates = [
    template('Contact', 'Email address', 'Capture the user and domain separately.',
      SAMPLE_PATTERN, 'gi', 'From: mia.chen@orbit.test\nTo: alex@pixel.test\nCc: sam.lee@lumen.test'),
    template('Contact', 'Phone number', 'Find international numbers with a leading plus.',
      raw`\+[1-9]\d{6,14}\b`, 'g', 'Support +12025550143\nBilling +12025550161\nExtension 402'),
    template('Web', 'URL', 'Find web links including paths and queries.',
      raw`https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)]`, 'gi',
      'Guide https:' + '//orbit.test/docs?q=help\nPreview http:' + '//lumen.test/design.'),
    template('Web', 'IPv4 address', 'Match four octets in the range 0 to 255.',
      raw`\b(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b`,
      'g', 'Office 192.0.2.12\nStudio 203.0.113.85\nIgnore 999.55.24.16'),
    template('Dates', 'ISO date', 'Split a date into year, month and day.',
      raw`\b(?<year>\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\d|3[01])\b`, 'g',
      'Created 2026-04-08\nUpdated 2026-04-13\nDue 2026-05-01'),
    template('Dates', '24-hour time', 'Match hours and minutes with optional seconds.',
      raw`\b([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?\b`, 'g',
      'Open 09:15\nSync 16:30:48\nClose 20:00\nInvalid 26:00'),
    template('Web', 'Hex color', 'Pick out three or six hex digits after a hash.',
      raw`#(?:[\da-f]{6}|[\da-f]{3})\b`, 'gi', 'Accent #8B5CF6\nCanvas #fff\nInk #18181b'),
    template('Social', 'Hashtag', 'Extract a tag without its hash in group 1.',
      raw`#([\p{L}_][\p{L}\p{N}_]*)`, 'gu', 'New release #design #café\nSee #team_2'),
    template('Social', '@mention', 'Capture a handle after an at sign.',
      raw`(?<!\w)@([a-z]\w*)`, 'gi', 'Please ping @mia and @leo_2\nSkip hello@orbit.test'),
    template('Cleanup', 'Quoted CSV field', 'Find quoted fields including doubled quotes.',
      raw`"((?:[^"]|"")*)"`, 'g', 'id,name,note\n42,"Bell, Kai","Says ""Hi"""\n43,"Lin, Jo",open'),
    template('Cleanup', 'Duplicate words', 'Find adjacent copies of a word ignoring case.',
      raw`\b(\w+)\s+\1\b`, 'gi', 'This is is ready.\nCheck the The last row.\nAll clear.'),
    template('Markup', 'Markdown heading', 'Separate heading markers and title.',
      raw`^(#{1,6})[ \t]+(.+)$`, 'gm', '# Release notes\nA summary.\n## Improvements\n### Editor'),
    template('Markup', 'Markdown link', 'Capture the link label and destination.',
      raw`\[(?<label>[^\]\n]+)\]\((?<target>[^)\s]+)\)`, 'g',
      'Open [help](/guide) or [settings](/preferences).'),
    template('Markup', 'HTML tag', 'Select simple tags for removal with an empty replacement.',
      raw`<\/?[a-z][\w:-]*(?:\s[^<>]*)?\/?>`, 'gi', '<p>Ready <em>today</em>.</p>\n<p>2 < 5</p>'),
    template('Cleanup', 'Extra whitespace', 'Select repeated horizontal spaces and tabs.',
      raw`[ \t]{2,}`, 'g', 'Account    status\nStudio\t\tactive\nTeam   pending')
  ];
  function validateTemplate(item, probe = 'plain') {
    try {
      const re = new RegExp(item.pattern, item.flags);
      const found = re.test(item.sample);
      re.lastIndex = 0;
      return found && !re.test(probe);
    } catch { return false; }
  }

  // Walk the pattern once, ignoring escaped characters and class contents.
  function scan(pattern) {
    const names = [];
    const frame = () => ({ repeated: false, alternate: false });
    const stack = [frame()];
    let inClass = false, closed, chain = 0, nested = false, branches = false;
    for (let i = 0; i < pattern.length; i++) {
      const c = pattern[i];
      if (c === '\\') { i++; closed = null; continue; }
      if (inClass) { if (c === ']') inClass = false; continue; }
      const parent = stack[stack.length - 1];
      if (c === '[') inClass = true;
      if (c === '(') {
        if (pattern[i + 1] !== '?') names.push(null);
        else if (pattern[i + 2] === '<' && !/[=!]/.test(pattern[i + 3])) {
          const end = pattern.indexOf('>', i + 3);
          if (end > i) { names.push(pattern.slice(i + 3, end)); i = end; }
        }
        stack.push(frame());
      }
      if (c === ')' && stack.length > 1) {
        closed = stack.pop();
        const outer = stack[stack.length - 1];
        outer.repeated ||= closed.repeated;
        outer.alternate ||= closed.alternate;
        continue;
      }
      if (c === '|') parent.alternate = true;
      const braces = c === '{' && /^\{(\d+)(?:,(\d*))?\}/.exec(pattern.slice(i));
      const open = c === '+' || c === '*' || (braces && braces[2] === '');
      if (open || (braces && Number(braces[2] ?? braces[1]) > 1)) {
        if (closed?.repeated) nested = true;
        if (closed?.alternate) branches = true;
        if (open) { parent.repeated = true; chain++; }
      }
      closed = null;
    }
    return { names, nested, branches, chain };
  }

  function analyzePatternRisk(pattern) {
    const { nested, branches, chain } = scan(pattern);
    if (nested) return { level: 'high', reason: 'Nested quantifiers can cause excessive backtracking.',
      suggestion: 'Remove one layer of repetition or bound the inner group.' };
    if (branches) return { level: 'medium', reason: 'Repeated alternatives may match the same prefix.',
      suggestion: 'Separate the alternatives or limit the repeat count.' };
    if (chain >= 4) return { level: 'medium', reason: 'A long chain of unbounded repeats may be slow.',
      suggestion: 'Add specific delimiters or use bounded repeats.' };
    return { level: 'low', reason: '', suggestion: '' };
  }

  function problem(message) {
    return { error: message, matches: [], total: 0, distinct: 0, truncated: false };
  }
  function checkPattern(pattern, flags) {
    if (pattern.length > MAX_PATTERN) return 'Pattern too long. Use up to ' + MAX_PATTERN + ' characters.';
    if (!/^[gimsu]*$/.test(flags) || new Set(flags).size !== flags.length)
      return 'Check the flags. Use each of g, i, m, s and u at most once.';
    try { new RegExp(pattern, flags); return ''; }
    catch (e) {
      const reason = e.message.split(': ').pop();
      if (/class|bracket/i.test(reason)) return 'Invalid pattern. Check the brackets and ranges in your character class, such as [a-z].';
      if (/unterminated group|unmatched/i.test(reason)) return 'Invalid pattern. Pair each opening parenthesis with a closing one.';
      if (/repeat|quantifier/i.test(reason)) return 'Invalid pattern. Put a repeat operator after a character or group, such as a+.';
      return 'Invalid pattern. ' + reason + '. Check the grouping and escapes.';
    }
  }
  function advance(text, index, unicode) {
    return index + (unicode && text.codePointAt(index) > 65535 ? 2 : 1);
  }
  function collect({ pattern, flags, text, limit, indices }) {
    const useRanges = indices && supportsIndices;
    const re = new RegExp(pattern, flags.replace('g', '') + 'g' + (useRanges ? 'd' : ''));
    const names = scan(pattern).names;
    const matches = [], seen = new Set();
    let total = 0, m;
    while ((m = re.exec(text)) !== null) {
      total++;
      seen.add(m[0]);
      if (matches.length < limit) {
        const groups = m.slice(1);
        matches.push({ index: m.index, end: m.index + m[0].length, text: m[0],
          groups, names, namedGroups: { ...m.groups },
          ranges: useRanges ? groups.map((_, i) => m.indices[i + 1]) : [] });
      }
      if (!m[0].length) re.lastIndex = advance(text, re.lastIndex, re.unicode);
    }
    return { matches, total, distinct: seen.size, truncated: total > matches.length, error: '' };
  }
  function matchPattern(pattern, flags, text, options = {}) {
    const error = checkPattern(pattern, flags);
    if (error) return problem(error);
    const limit = Number.isInteger(options.limit) && options.limit >= 0 ? options.limit : LIMIT;
    const execute = options.executor || collect;
    const fail = () => problem('The matcher could not finish. Simplify the pattern and try again.');
    try {
      const result = execute({ pattern, flags, text, limit, indices: options.indices !== false }, collect);
      return typeof result?.then === 'function' ? result.catch(fail) : result;
    } catch { return fail(); }
  }

  // Forward scanning keeps inserted text literal even when it contains a dollar sign.
  function expandReplacement(replacement, match) {
    let out = '';
    for (let i = 0; i < replacement.length; i++) {
      const c = replacement[i], next = replacement[i + 1];
      if (c !== '$') { out += c; continue; }
      if (next === '$' || next === '&') {
        out += next === '$' ? '$' : match.text;
        i++;
      } else if (next === '<' && Object.keys(match.namedGroups).length) {
        const end = replacement.indexOf('>', i + 2);
        if (end < 0) { out += '$'; continue; }
        const name = replacement.slice(i + 2, end);
        out += Object.hasOwn(match.namedGroups, name) ? match.namedGroups[name] ?? '' : '';
        i = end;
      } else if (/[0-9]/.test(next)) {
        const two = replacement.slice(i + 1, i + 3);
        const digits = /^\d\d$/.test(two) && Number(two) <= match.groups.length ? two : next;
        const n = Number(digits);
        if (n && n <= match.groups.length) { out += match.groups[n - 1] ?? ''; i += digits.length; }
        else out += '$';
      } else out += '$';
    }
    return out;
  }
  function replaceMatches(text, matches, replacement, global = true) {
    const parts = [];
    let cursor = 0, count = 0;
    for (const match of matches) {
      parts.push(text.slice(cursor, match.index), expandReplacement(replacement, match));
      cursor = match.end;
      count++;
      if (!global) break;
    }
    parts.push(text.slice(cursor));
    return { text: parts.join(''), count };
  }

  const tools = {
    trim: 'Trim trailing spaces', blank: 'Remove blank lines', dedupe: 'Deduplicate lines',
    asc: 'Sort lines A → Z', desc: 'Sort lines Z → A', reverse: 'Reverse lines',
    space: 'Collapse whitespace', tags: 'Strip HTML tags', lf: 'Convert line endings to LF'
  };
  const breaks = /\r\n?|\n/g;
  function transform(id, text) {
    if (!Object.hasOwn(tools, id)) throw new RangeError('Unknown text tool');
    if (!text) return { text, count: 0 };
    let count = 0;
    const replace = (re, value) => {
      const result = text.replace(re, () => { count++; return value; });
      return { text: result, count };
    };
    if (id === 'trim') return replace(/[ \t]+(?=\r?$|\r)/gm, '');
    if (id === 'space') return replace(/\s{2,}/g, ' ');
    if (id === 'tags') return replace(/<\/?[a-z][\w:-]*(?:\s[^<>]*)?\/?>/gi, '');
    if (id === 'lf') return replace(/\r\n?/g, '\n');
    const endings = text.match(breaks) || [];
    const lines = text.split(breaks);
    const finalBreak = lines.at(-1) === '' ? endings.pop() : '';
    if (finalBreak) lines.pop();
    let changed = lines.slice();
    if (id === 'blank') changed = lines.filter(line => line.trim());
    if (id === 'dedupe') changed = [...new Set(lines)];
    if (id === 'asc' || id === 'desc') changed.sort();
    if (id === 'desc' || id === 'reverse') changed.reverse();
    count = id === 'blank' || id === 'dedupe' ? lines.length - changed.length :
      changed.filter((line, i) => line !== lines[i]).length;
    return { text: changed.map((line, i) => line + (i === changed.length - 1 ? finalBreak : endings[i])).join(''), count };
  }
  function stats(text, result, replacements = 0) {
    return { characters: text.length, words: (text.match(/\S+/g) || []).length,
      lines: text ? text.split(breaks).length : 0, matches: result.total,
      distinct: result.distinct, replacements };
  }
  function density(length, matches, size = 48) {
    const bins = Array(size).fill(0);
    for (const m of matches) bins[Math.min(size - 1, Math.floor(m.index * size / Math.max(length, 1)))]++;
    return bins;
  }
  function escapeHtml(value) {
    return value.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  }
  function validPattern(item) {
    return item && typeof item.pattern === 'string' && item.pattern.length > 0 &&
      typeof item.flags === 'string' && !checkPattern(item.pattern, item.flags);
  }
  function validate(kind, value) {
    if (kind === 'theme') return ['system','light','dark'].includes(value) ? value : 'dark';
    if (!Array.isArray(value)) return [];
    return value.filter(item => validPattern(item) && (kind === 'saved'
      ? typeof item.name === 'string' && item.name.trim() && item.name.length <= 60
      : Number.isSafeInteger(item.count) && item.count >= 0)).slice(0, 10);
  }
  function createStorage(storage) {
    const memory = new Map();
    const key = kind => 'glyph.v1.' + kind;
    return {
      read(kind) {
        if (memory.has(kind)) return memory.get(kind);
        try { return validate(kind, JSON.parse(storage.getItem(key(kind)))); }
        catch { return validate(kind, null); }
      },
      write(kind, value) {
        const checked = validate(kind, value);
        memory.set(kind, checked);
        try { storage.setItem(key(kind), JSON.stringify(checked)); return true; }
        catch { return false; }
      }
    };
  }
  return { MAX_PATTERN, LIMIT, FLAG_ORDER, SAMPLE_PATTERN, SAMPLE_TEXT, templates, validateTemplate,
    supportsIndices, checkPattern, analyzePatternRisk, matchPattern, problem, expandReplacement,
    replaceMatches, tools, transform, stats, density, escapeHtml, validate, createStorage,
    workerSource: () => '(' + createLogic.toString() + ')()' };
});
