(function (root, factory) {
  'use strict';
  const logic = factory();
  if (typeof module !== 'undefined') module.exports = logic;
  if (root) root.CadenceLogic = logic;
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';

  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  const DAYS = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
  const COLORS = ['violet', 'green', 'blue', 'pink', 'amber', 'indigo', 'orange', 'teal'];
  const ICONS = ['book', 'walk', 'water', 'lotus', 'apple', 'moon', 'star', 'target'];
  const VERSION = 1;
  const pad = n => String(n).padStart(2, '0');
  const localDay = d => [String(d.getFullYear()).padStart(4, '0'), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
  const iso = d => d.toISOString().slice(0, 10);
  function parseDay(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const d = new Date(value + 'T00:00:00Z');
    return Number.isFinite(+d) && iso(d) === value ? d : null;
  }
  function addDays(day, delta) {
    const d = parseDay(day);
    d.setUTCDate(d.getUTCDate() + delta);
    return iso(d);
  }
  const weekday = day => (parseDay(day).getUTCDay() + 6) % 7;
  const weekStart = day => addDays(day, -weekday(day));
  function dateLabel(day, long = false) {
    const d = parseDay(day);
    const month = MONTHS[d.getUTCMonth()];
    return (long ? DAYS[weekday(day)] + ', ' + month : month.slice(0, 3)) +
      ' ' + d.getUTCDate() + ', ' + day.slice(0, 4);
  }

  function changeCheck(history, day, id, checked, today) {
    if (!parseDay(day) || day > today) return history;
    const ids = new Set(history[day]);
    if (checked) ids.add(id);
    else ids.delete(id);
    return { ...history, [day]: [...ids] };
  }
  function streak(history, id, today) {
    const dates = Object.keys(history).filter(day => day <= today && history[day].includes(id)).sort();
    let previous, run = 0, longest = 0;
    for (const day of dates) {
      run = previous && addDays(previous, 1) === day ? run + 1 : 1;
      longest = Math.max(longest, run);
      previous = day;
    }
    return { current: previous === today || previous === addDays(today, -1) ? run : 0, longest };
  }
  function streaks(habits, history, today) {
    const rows = habits.map(h => ({ ...h, ...streak(history, h.id, today) }));
    return { rows, best: rows.reduce((best, row) => Math.max(best, row.current), 0) };
  }
  function level(done, total) {
    if (!total || !done) return 0;
    return done >= total ? 4 : Math.ceil(3 * done / total);
  }
  function dayStats(habits, history, date) {
    const total = habits.length;
    const ids = history[date] || [];
    const done = habits.filter(h => ids.includes(h.id)).length;
    return { date, total, done, percent: total ? Math.round(100 * done / total) : 0,
      level: level(done, total), label: DAYS[weekday(date)].slice(0, 3) };
  }
  function heatmap(habits, history, today, range = 365) {
    const first = addDays(today, 1 - range);
    const start = weekStart(first);
    const columns = Math.ceil((weekday(first) + range) / 7);
    const cells = [], months = [];
    let previousMonth;
    for (let i = 0; i < columns * 7; i++) {
      const date = addDays(start, i);
      const col = Math.floor(i / 7);
      const row = i % 7;
      if (date < first) continue;
      const future = date > today;
      const stats = dayStats(habits, future ? {} : history, date);
      cells.push({ ...stats, col, row, future, known: !future && Object.hasOwn(history, date),
        title: dateLabel(date) + (future ? ' — Future' : ' — ' + stats.done + '/' + stats.total + ' habits') });
      const month = date.slice(0, 7);
      if (!future && month !== previousMonth) {
        if (months.length && col - months.at(-1).col < 2) months.pop();
        months.push({ col, text: MONTHS[+date.slice(5, 7) - 1].slice(0, 3) });
        previousMonth = month;
      }
    }
    return { cells, columns, months, first, last: today };
  }
  function weekly(habits, history, today) {
    const days = Array.from({ length: 7 }, (_, i) => dayStats(habits, history, addDays(today, i - 6)));
    const sum = days.reduce((n, d) => n + d.done, 0);
    return { days, average: habits.length ? Math.round(100 * sum / (habits.length * 7)) : 0 };
  }

  const clampMinutes = n => Math.max(1, Math.min(120, Math.round(Number(n) || 1)));
  function makeTimer(settings, mode = 'focus') {
    const focus = clampMinutes(settings.focus), rest = clampMinutes(settings.break);
    return { focus, break: rest, sessions: { ...settings.sessions }, mode, status: 'idle',
      left: 60000 * (mode === 'focus' ? focus : rest), until: null };
  }
  // A deadline stays fixed between Start and Pause. A finished interval waits for a new Start.
  function advance(state, event, now, day) {
    let s = state;
    if (s.status === 'running') {
      const left = Math.max(0, s.until - now);
      if (!left) {
        const next = makeTimer(s, s.mode === 'focus' ? 'break' : 'focus');
        if (s.mode === 'focus') next.sessions[day] = (next.sessions[day] || 0) + 1;
        return next;
      }
      s = { ...s, left };
    }
    if (event === 'reset') return makeTimer(s, s.mode);
    if (event === 'focus' || event === 'break') return makeTimer(s, event);
    if (event === 'start' && s.status !== 'running') {
      return { ...s, status: 'running', until: now + s.left };
    }
    if (event === 'pause' && s.status === 'running') return { ...s, until: null, status: 'paused' };
    return s;
  }
  function clockText(ms) {
    const seconds = Math.ceil(Math.max(0, ms) / 1000);
    return pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60);
  }
  const defaultSettings = () => ({ focus: 25, break: 5, sessions: {} });
  function empty(theme) {
    return { habits: [], history: {}, settings: defaultSettings(), theme };
  }
  function sample(today, theme = 'light') {
    const names = ['Read 20 pages', 'Morning walk', 'Drink water', 'Meditate', 'No added sugar', 'Sleep by 11:30 PM'];
    const habits = names.map((name, i) => ({ id: 'h' + i, color: COLORS[i], icon: ICONS[i], name, note: '' }));
    const history = {}, settings = defaultSettings();
    // Fixed seed keeps previews reproducible for any anchor date.
    let seed = 1417;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const recent = ['111010', '111111', '111011', '111111', '110110', '111011', '110100'];
    // Sparse early check-ins give way to a regular routine over the last twelve weeks.
    const early = Array.from({ length: 281 }, (_, i) => ({ offset: i + 84, rank: random() * (1 + i / 620) }));
    const logged = new Set(early.sort((a, b) => a.rank - b.rank).slice(0, 91).map(d => d.offset));
    for (let i = 364; i >= 0; i--) {
      if (i >= 84 && !logged.has(i)) continue;
      const day = addDays(today, -i);
      const rate = i < 84 && i % 27 === 16 ? 0 : 0.29 + random() * 0.68;
      history[day] = habits.filter((h, j) => {
        if (i < recent.length) return recent[i][j] === '1';
        if (j === 0 && i <= 12) return i < 12;
        if (j === 1 && i <= 24) return i < 24;
        if (j === 2 && i >= 42 && i <= 72) return true;
        return random() < rate;
      }).map(h => h.id);
      if (i >= 84 && !history[day].length) history[day].push(habits[i % habits.length].id);
      settings.sessions[day] = i === 0 ? 2 : Math.floor(random() * 5);
    }
    return { habits, history, settings, theme };
  }

  const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const validTheme = v => v === 'light' || v === 'dark';
  const validName = v => typeof v === 'string' && v.trim().length > 0 && v.trim() === v && v.length <= 60 && !/[\r\n]/.test(v);
  function validHabits(v) {
    return Array.isArray(v) && v.every(h => record(h) &&
      typeof h.id === 'string' && /^[a-zA-Z0-9_]{1,64}$/.test(h.id) && validName(h.name) &&
      typeof h.note === 'string' && h.note.length <= 120 && COLORS.includes(h.color) && ICONS.includes(h.icon)) &&
      new Set(v.map(h => h.id)).size === v.length &&
      new Set(v.map(h => h.name.toLowerCase())).size === v.length;
  }
  function validHistory(v, habits) {
    const ids = new Set(habits.map(h => h.id));
    return record(v) && Object.entries(v).every(([key, row]) => parseDay(key) && Array.isArray(row) &&
      row.every(id => ids.has(id)) && new Set(row).size === row.length);
  }
  function validSettings(v) {
    return record(v) && [v.focus, v.break].every(n => n === clampMinutes(n)) &&
      record(v.sessions) && Object.entries(v.sessions).every(([day, count]) =>
        parseDay(day) && Number.isSafeInteger(count) && count >= 0);
  }
  function backup(data) {
    return JSON.stringify({ version: VERSION, ...data }, null, 2);
  }
  function restore(raw) {
    let data;
    try { data = JSON.parse(raw); }
    catch { throw Error('This file is not valid JSON. Choose a Cadence backup.'); }
    if (!record(data) || data.version !== VERSION) throw Error('Choose a Cadence version 1 backup.');
    const { habits, history, settings, theme } = data;
    if (!validHabits(habits) || !validHistory(history, habits) || !validSettings(settings) || !validTheme(theme)) {
      throw Error('The backup contains invalid habits, check-ins or settings. Your data is unchanged.');
    }
    return { habits, history, settings, theme };
  }

  const keys = ['habits', 'history', 'settings', 'theme'];
  function storage(store) {
    function read(key, validate, fallback) {
      try {
        const saved = JSON.parse(store.getItem('cadence.' + key));
        if (saved?.version === VERSION && validate(saved.value)) return saved.value;
      } catch { /* Storage may be disabled or unreadable. */ }
      return fallback;
    }
    return {
      load(fallback) {
        const habits = read('habits', validHabits, fallback.habits);
        const history = read('history', v => validHistory(v, habits), habits === fallback.habits ? fallback.history : {});
        return { habits, history, settings: read('settings', validSettings, fallback.settings),
          theme: read('theme', validTheme, fallback.theme) };
      },
      save(data) {
        try {
          for (const key of keys) {
            store.setItem('cadence.' + key, JSON.stringify({ version: VERSION, value: data[key] }));
          }
          return true;
        } catch { return false; }
      }
    };
  }

  function csvCell(value) {
    let s = String(value);
    if (/^[=+@-]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
  }
  function toCSV({ habits, history }) {
    const rows = ['date,habit,checked'];
    for (const date of Object.keys(history).sort()) {
      for (const h of habits) {
        rows.push([date, h.name, history[date].includes(h.id)].map(csvCell).join(','));
      }
    }
    return '\uFEFF' + rows.join('\r\n') + '\r\n';
  }
  function parseCSV(input) {
    const text = input.replace(/^\uFEFF/, '');
    const rows = [];
    let row = [], field = '', quoted = false, closed = false;
    const finish = () => { row.push(field); field = ''; closed = false; };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') field += c;
        else if (text[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else if (c === ',') finish();
      else if (c === '\n' || c === '\r') {
        finish();
        rows.push(row);
        row = [];
        if (c === '\r' && text[i + 1] === '\n') i++;
      } else if (closed || (c === '"' && field)) throw Error('Check the quotation marks in your CSV file.');
      else if (c === '"') quoted = true;
      else field += c;
    }
    if (quoted) throw Error('A quoted field in your CSV is missing its closing quote.');
    if (field || closed || row.length) { finish(); rows.push(row); }
    return rows;
  }
  function mergeCSV(text, { habits, history }, today) {
    const [header, ...rows] = parseCSV(text);
    if (header?.length !== 3 || header.map(c => c.trim().toLowerCase()).join(',') !== 'date,habit,checked') {
      throw Error('Expected CSV header “date,habit,checked”.');
    }
    const names = new Map(habits.map(h => [h.name.toLowerCase(), h.id]));
    const result = { ...history };
    let merged = 0, skipped = 0;
    for (const row of rows) {
      if (row.length === 1 && !row[0].trim()) continue;
      const [date, name = '', value = ''] = row.map(v => v.trim());
      const key = name.toLowerCase();
      const id = names.get(key) || (/^'[=+@-]/.test(key) && names.get(key.slice(1)));
      if (row.length !== 3 || !parseDay(date) || date > today || !id || !/^(1|0|true|false|yes|no)$/i.test(value)) {
        skipped++;
        continue;
      }
      const ids = new Set(result[date]);
      if (/^(1|yes|true)$/i.test(value)) ids.add(id);
      else ids.delete(id);
      result[date] = [...ids];
      merged++;
    }
    return { history: result, merged, skipped };
  }

  return { MONTHS, DAYS, COLORS, ICONS, VERSION, localDay, parseDay, iso, addDays, weekday, weekStart,
    dateLabel, changeCheck, streak, streaks, level, dayStats, heatmap, weekly, clampMinutes, makeTimer,
    advance, clockText, defaultSettings, empty, sample, validName, validHabits, validHistory, validSettings,
    backup, restore, storage, csvCell, toCSV, parseCSV, mergeCSV };
});
