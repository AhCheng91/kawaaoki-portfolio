(function (factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.CronLoom = api;
})(function () {
  'use strict';

  const months = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const specs = [
    ['Minute', 0, 59], ['Hour', 0, 23], ['Day of month', 1, 31],
    ['Month', 1, 12, months], ['Weekday', 0, 7, weekdays]
  ];
  const macros = {
    '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *',
    '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *',
    '@hourly': '0 * * * *'
  };
  const pad = value => String(value).padStart(2, '0');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' :
    ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));
  const join = parts => parts.length < 3 ? parts.join(' and ') :
    parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1);
  const every = (step, unit) => step === 1 ? 'every ' + unit : 'every ' + step + ' ' + unit + 's';

  class CronError extends Error {
    constructor(field, detail) {
      super(field + ': ' + detail);
      this.name = 'CronError';
      this.field = field;
    }
  }

  function parseField(source, index) {
    const [name, min, max, names] = specs[index];
    function fail(reason) { throw new CronError(name, reason); }
    function number(value) {
      if (/^\d+$/.test(value)) {
        const n = Number(value);
        if (n < min || n > max) fail('use ' + min + '–' + max + ' instead of “' + value + '”.');
        return n;
      }
      if (names && /^[a-z]+$/i.test(value)) {
        const at = names.findIndex(s => s.slice(0, 3).toUpperCase() === value.toUpperCase());
        if (at !== -1) return at + min;
        fail('unknown name “' + value + '”. Use ' + (index === 3 ? 'JAN–DEC' : 'SUN–SAT') + '.');
      }
      fail('“' + value + '” is not a valid value. Use a number, range or *.');
    }
    const values = new Set();
    const parts = source.split(',').map(item => {
      if (!item) fail('a list cannot contain an empty item.');
      const [base, stride, ...extra] = item.split('/');
      const step = stride === undefined ? 1 : Number(stride);
      const limit = index === 4 ? 7 : max - min + 1;
      if (extra.length || (stride !== undefined && !/^\d+$/.test(stride)) || step < 1 || step > limit)
        fail('the step must be a whole number from 1 to ' + limit + '.');
      let lo = min, hi = max, type = 'all';
      if (base !== '*') {
        const bounds = base.split('-');
        if (bounds.length > 2 || bounds.includes('')) fail('incomplete range “' + base + '”.');
        lo = number(bounds[0]);
        hi = bounds.length === 1 ? lo : number(bounds[1]);
        type = bounds.length === 1 ? 'value' : 'range';
        if (lo > hi) fail('range “' + base + '” is reversed. Put the smaller value first.');
        if (stride !== undefined && type === 'value') fail('apply a step to * or to a range.');
      }
      for (let i = lo; i <= hi; i += step) values.add(index === 4 ? i % 7 : i);
      return { type, lo, hi, step };
    });
    const field = { name, source, parts, values: [...values].sort((a, b) => a - b), any: source === '*' };
    field.meaning = meaning(field, index);
    return field;
  }

  const units = ['minute', 'hour', 'day', 'month', 'weekday'];
  function label(n, index) {
    return [pad(n), pad(n) + ':00', ordinal(n), months[n - 1], weekdays[n % 7]][index];
  }
  function describePart(p, i) {
    const a = label(p.lo, i), b = label(p.hi, i);
    if (p.type === 'all') return every(p.step, units[i]);
    if (p.type === 'value') return a;
    if (p.step > 1) return every(p.step, units[i]) + ' from ' + a + ' to ' + b;
    return a + ' through ' + b;
  }
  function meaning(f, i) {
    if (f.any) return ['Every minute', 'Every hour', 'Every day', 'Every month', 'Any weekday'][i];
    if (i === 4 && single(f)) return weekdays[f.values[0]];
    if (i === 4 && f.values.join() === '1,2,3,4,5') return 'Monday – Friday';
    if (i === 4 && f.values.join() === '0,6') return 'Weekends';
    if (i === 0 && f.values.length === 1) return 'Minute ' + pad(f.values[0]);
    if (i === 4 && f.parts.some(p => p.step > 1))
      return join(f.values.map(n => weekdays[n]));
    return cap(join(f.parts.map(p => describePart(p, i))));
  }
  function parseCron(input) {
    const expression = String(input ?? '').trim();
    const shortcut = expression.toLowerCase();
    if (shortcut.startsWith('@') && !Object.hasOwn(macros, shortcut))
      throw new CronError('Macro', 'unknown shortcut “' + expression + '”. Try @daily or @hourly.');
    const cron = Object.hasOwn(macros, shortcut) ? macros[shortcut] : expression.replace(/\s+/g, ' ');
    const fields = cron ? cron.split(' ') : [];
    if (fields.length !== 5)
      throw new CronError('Expression', 'expected 5 fields (minute hour day month weekday), received ' + fields.length + '.');
    return { expression, cron, fields: fields.map(parseField) };
  }
  const parsed = value => typeof value === 'string' ? parseCron(value) : value;
  function validateCron(input) {
    try { return { valid: true, ...parseCron(input) }; }
    catch (e) { return { valid: false, field: e.field, error: e.message }; }
  }

  const single = f => f.values.length === 1;
  const unrestrictedStep = f => f.parts.length === 1 && f.parts[0].type === 'all';
  function list(f, i) {
    if (i >= 3 && (single(f) || f.parts.some(p => p.step > 1)))
      return join(f.values.map(n => label(n, i)));
    return join(f.parts.map(p => describePart(p, i)));
  }
  function describeTime(m, h) {
    if (single(m) && single(h)) {
      const minute = m.values[0], hour = h.values[0];
      return 'at ' + (hour + minute === 0 ? 'midnight' : pad(hour) + ':' + pad(minute));
    }
    if (single(m) && m.values[0] === 0 && unrestrictedStep(h)) return list(h, 1);
    if (single(m) && h.values.length <= 4 && h.parts.every(p => p.type === 'value'))
      return 'at ' + join(h.values.map(hour => pad(hour) + ':' + pad(m.values[0])));
    let phrase;
    if (unrestrictedStep(m)) phrase = list(m, 0);
    else if (m.parts.length === 1 && m.parts[0].type === 'range' && m.parts[0].step > 1) {
      const { lo, hi, step } = m.parts[0];
      phrase = every(step, 'minute') + ' from minute ' + pad(lo) + ' through ' + pad(hi);
    } else {
      const groups = m.parts.map(p => p.step === 1 && p.type !== 'all' ?
        'minute' + (p.type === 'value' ? ' ' : 's ') + describePart(p, 0) :
        describePart(p, 0).replace(' from ', ' from minute '));
      phrase = m.parts.every(p => p.type === 'value') ?
        'at minute' + (single(m) ? ' ' : 's ') + join(m.values.map(pad)) :
        join(groups.map(g => g.startsWith('every') ? g : 'at ' + g));
    }
    if (h.any) return phrase + (unrestrictedStep(m) ? '' : ' of every hour');
    if (unrestrictedStep(h) || h.parts.some(p => p.step > 1)) {
      const hours = h.values.map(n => pad(n) + ':00');
      if (hours.length > 6 && unrestrictedStep(h)) {
        const stride = h.parts[0].step;
        return phrase + ' within hours starting at 00:00 and repeating every ' + stride + ' hours';
      }
      return phrase + ' in the hours beginning at ' + join(hours);
    }
    const hours = h.parts.map(p => {
      if (p.type === 'all') return describePart(p, 1);
      return pad(p.lo) + ':00–' + pad(p.hi) + ':59';
    });
    return phrase + ' during ' + join(hours);
  }
  function explain(input) {
    const [m, h, d, mo, w] = parsed(input).fields;
    const time = describeTime(m, h);
    const week = w.values.join();
    const weekText = week === '1,2,3,4,5' ? 'weekdays' : week === '0,6' ? 'weekends' : list(w, 4);
    const monthText = list(mo, 3);
    const dayText = d.parts.some(p => p.type === 'all' || p.step > 1) ?
      ['the ' + join(d.values.map(ordinal))] : d.parts.map(p => 'the ' + describePart(p, 2));
    let date = '';
    if (!d.any && !w.any) {
      date = ' on ' + join(dayText) + ' or on ' + weekText + (mo.any ? '' : ', in ' + monthText);
    } else if (!d.any) {
      if (single(mo) && single(d)) date = ' on ' + months[mo.values[0] - 1] + ' ' + ordinal(d.values[0]);
      else date = ' on ' + join(dayText) + ' of ' + (mo.any ? 'every month' : monthText);
    } else {
      if (!w.any) {
        if (mo.any && single(m) && single(h) && ['weekdays', 'weekends'].includes(weekText))
          return 'Every ' + weekText.slice(0, -1) + ' ' + time;
        date = ' on ' + weekText;
      }
      if (!mo.any) date += ' in ' + monthText;
    }
    return cap(time + date);
  }

  function integer(input, name, max) {
    const n = Number(input);
    if (!/^\d+$/.test(String(input)) || !Number.isInteger(n) || n < 1 || n > max)
      throw new CronError(name, 'choose a whole number from 1 to ' + max + '.');
    return n;
  }
  function parseDate(input = new Date()) {
    if (input instanceof Date && Number.isFinite(input.getTime())) return new Date(input);
    const match = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?$/.exec(String(input));
    if (match) {
      const [, y, month, d, h = '00', m = '00', s = '00'] = match;
      const date = new Date(y + '-' + month + '-' + d + 'T' + h + ':' + m + ':' + s);
      if (Number.isFinite(+date) && stamp(date) === y + '-' + month + '-' + d + 'T' + h + ':' + m + ':' + s)
        return date;
    }
    throw new CronError('Start', 'enter a real local date and time in YYYY-MM-DD HH:mm format.');
  }
  const dayKey = date => String(date.getFullYear()).padStart(4, '0') + '-' +
    pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  const stamp = date => dayKey(date) + 'T' + pad(date.getHours()) + ':' +
    pad(date.getMinutes()) + ':' + pad(date.getSeconds());
  function relative(ms) {
    if (ms === 0) return 'now';
    if (ms < 60000) return 'in <1 minute';
    const [size, unit] = ms >= 86400000 ? [86400000, 'day'] :
      ms >= 3600000 ? [3600000, 'hour'] : [60000, 'minute'];
    const n = Math.round(ms / size);
    return 'in ' + n + ' ' + unit + (n === 1 ? '' : 's');
  }
  function run(date, start) {
    return { timestamp: stamp(date), weekday: weekdays[date.getDay()], relative: relative(date - start) };
  }
  function matchesDay(fields, day) {
    const [, , dom, month, dow] = fields;
    if (!month.values.includes(day.getMonth() + 1)) return false;
    const a = dom.values.includes(day.getDate()), b = dow.values.includes(day.getDay());
    return (!dom.any && !dow.any) ? a || b : a && b;
  }
  // Scan calendar days, then only the permitted local hours and minutes.
  function* fires(fields, start, end, inclusive) {
    const [minutes, hours] = fields;
    const day = new Date(start);
    day.setHours(0, 0, 0, 0);
    while (day <= end) {
      if (matchesDay(fields, day)) {
        for (const h of hours.values) {
          for (const m of minutes.values) {
            const date = new Date(day);
            date.setHours(h, m, 0, 0);
            if (date > end) return;
            if (date.getHours() !== h || date.getMinutes() !== m) continue;
            if (date > start || (inclusive && +date === +start)) yield date;
          }
        }
      }
      day.setDate(day.getDate() + 1);
    }
  }
  function nextRuns(input, from, count = 10, includeStart = false) {
    const { fields } = parsed(input);
    const start = parseDate(from), end = new Date(start);
    const limit = integer(count, 'Count', 100);
    end.setFullYear(end.getFullYear() + 5);
    const results = [];
    for (const date of fires(fields, start, end, includeStart)) {
      results.push(run(date, start));
      if (results.length === limit) break;
      // Each subsequent occurrence has its own search horizon, even for leap days.
      end.setFullYear(date.getFullYear() + 5, date.getMonth(), date.getDate());
      end.setHours(date.getHours(), date.getMinutes(), 0, 0);
    }
    if (!results.length) throw new CronError('Schedule', 'No upcoming run in the next 5 years');
    return results;
  }
  function activity(input, from) {
    const { fields } = parsed(input);
    const day = parseDate(from);
    day.setHours(12, 0, 0, 0);
    return Array.from({ length: 30 }, () => {
      const item = { date: dayKey(day), weekday: weekdays[day.getDay()], active: matchesDay(fields, day) };
      day.setDate(day.getDate() + 1);
      return item;
    });
  }
  function conflicts(inputA, inputB, from, days = 30) {
    const a = parsed(inputA), b = parsed(inputB);
    const start = parseDate(from), end = new Date(start);
    const windowDays = integer(days, 'Days', 366);
    end.setDate(end.getDate() + windowDays);
    const left = fires(a.fields, start, end, false), right = fires(b.fields, start, end, false);
    let x = left.next().value, y = right.next().value, near = null;
    const collisions = [];
    function considerPair(first, second) {
      const gap = Math.abs(second - first) / 60000;
      if (gap > 0 && gap <= 30 && (!near || gap < near.minutes))
        near = { first: stamp(first), second: stamp(second), minutes: gap };
    }
    while (x && y) {
      if (+x === +y) {
        collisions.push(stamp(x));
        if (collisions.length === 10) break;
        const shared = x;
        x = left.next().value;
        y = right.next().value;
        // A single extra start after a shared run can also be a nearby pair.
        if (x && (!y || x < y)) considerPair(x, shared);
        if (y && (!x || y < x)) considerPair(shared, y);
      } else {
        considerPair(x, y);
        if (x < y) x = left.next().value;
        else y = right.next().value;
      }
    }
    return { days: windowDays, collisions, near };
  }

  function readTime(text) {
    if (text === 'noon') return '0 12';
    if (text === 'midnight') return '0 0';
    const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(text);
    if (!match) return null;
    let h = Number(match[1]);
    const m = Number(match[2] || 0), period = match[3];
    if (m > 59 || (period ? h < 1 || h > 12 : h > 23)) return null;
    if (period) h = h % 12 + (period === 'pm' ? 12 : 0);
    return m + ' ' + h;
  }
  function translate(input) {
    const raw = String(input ?? '').trim().replace(/\s+/g, ' ');
    const text = raw.toLowerCase().replace(/\.$/, '');
    const ok = cron => ({ cron, matched: true, confidence: 1, unknownParts: [] });
    const fail = parts => ({
      cron: null, matched: false, confidence: 0, unknownParts: parts,
      error: 'Could not match “' + parts.join('”, “') + '”. Try “every weekday at 9:30am”.'
    });
    const interval = /^every (?:([0-9]+) )?(minute|hour)s?$/.exec(text);
    if (interval) {
      const n = Number(interval[1] || 1), hourly = interval[2] === 'hour';
      if (n < 1 || n > (hourly ? 24 : 60)) return fail([text]);
      const field = n === 1 ? '*' : '*/' + n;
      return ok((hourly ? '0 ' + field : field + ' *') + ' * * *');
    }
    const [schedule, clock, ...extra] = text.split(' at ');
    if (extra.length) return fail([text]);
    const time = readTime(clock ?? 'midnight');
    if (!time) return fail([clock]);
    const timed = fields => ok(time + ' ' + fields);
    if (['every day', 'daily'].includes(schedule)) return timed('* * *');
    if (/^(?:every )?weekdays?$/.test(schedule)) return timed('* * 1-5');
    if (/^(?:every )?weekends?$/.test(schedule)) return timed('* * 0,6');
    const monthly = /^(?:every month on (?:the )?(\d{1,2})(st|nd|rd|th)?|(?:on )?(?:the )?(\d{1,2})(st|nd|rd|th)? of every month)$/.exec(schedule);
    const yearly = /^(?:every year on|yearly on) ([a-z]+) (\d{1,2})(st|nd|rd|th)?$/.exec(schedule);
    if (monthly || yearly) {
      const day = Number(yearly ? yearly[2] : monthly[1] || monthly[3]);
      const suffix = yearly ? yearly[3] : monthly[2] || monthly[4];
      const month = yearly ? months.findIndex(v => v.toLowerCase() === yearly[1]) + 1 : '*';
      if (!month) return fail([yearly[1]]);
      const max = yearly ? new Date(2000, month, 0).getDate() : 31;
      if (day < 1 || day > max || (suffix && ordinal(day) !== day + suffix)) return fail([schedule]);
      return timed(day + ' ' + month + ' *');
    }
    const words = schedule.replace(/^(every|on) /, '').split(/,\s*(?:and )?| and /);
    const days = words.map(word => weekdays.findIndex(v => v.toLowerCase() === word.replace(/s$/, '')));
    if (days.includes(-1)) {
      const unknown = words.filter((_, i) => days[i] === -1);
      return fail(unknown.length === words.length || unknown.includes('') ? [schedule || 'empty schedule'] : unknown);
    }
    return timed('* * ' + [...new Set(days)].join(','));
  }

  return { parseCron, validateCron, parseDate, explain, nextRuns, activity, translate, conflicts };
});
