(function () {
  'use strict';
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  function integer(value, min, max, fallback = min) {
    const n = Number(value);
    return Number.isFinite(n) ? clamp(Math.round(n), min, max) : fallback;
  }
  const channels = [
    ['rain', 'Rain', 'rain'], ['storm', 'Heavy Storm', 'storm'],
    ['ocean', 'Ocean Waves', 'waves'], ['wind', 'Wind', 'wind'],
    ['pink', 'Pink Noise', 'waveform'], ['brown', 'Brown Noise', 'bars'],
    ['fire', 'Campfire', 'fire']
  ];
  const defaults = { focus: 25, short: 5, long: 15, cycle: 4, goal: 120 };
  const phases = { focus: 'Focus', short: 'Short break', long: 'Long break' };
  function settings(values = {}) {
    const range = (key, max) => integer(values[key] ?? defaults[key], 1, max, defaults[key]);
    return { focus: range('focus', 180), short: range('short', 60), long: range('long', 60),
      cycle: range('cycle', 12), goal: range('goal', 1440) };
  }
  function mix(levels = {}) {
    return Object.fromEntries(channels.map(([id], i) => [id, {
      on: id in levels, volume: integer(levels[id] ?? [65, 45, 50, 35, 40, 30, 55][i], 0, 100)
    }]));
  }
  const builtins = [
    { name: 'Rainy Desk', mix: mix({rain: 70, wind: 35, brown: 20}) },
    { name: 'Fireplace Night', mix: mix({fire: 75, wind: 25, brown: 30}) },
    { name: 'Pure Noise', mix: mix({pink: 60, brown: 45}) }
  ];
  function fresh() {
    return { mixer: { master: 75, mix: mix() }, timer: settings(), sessions: [], presets: [], theme: 'system' };
  }

  // Each stream owns its seed. No audio graph or global random state is needed.
  function mulberry32(seed) {
    let state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      let n = Math.imul(state ^ (state >>> 15), 1 | state);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rms(samples) {
    let sum = 0;
    for (const x of samples) sum += x * x;
    return Math.sqrt(sum / (samples.length || 1));
  }
  function normalize(samples, target = 0.16) {
    const scale = Math.max(0, target) / (rms(samples) || 1);
    return Float32Array.from(samples, x => clamp(x * scale, -1, 1));
  }
  const pinkDecay = [0.99886, 0.99332, 0.969, 0.8665, 0.55, -0.7616];
  const pinkWeight = [0.0555179, 0.0750759, 0.153852, 0.3104856, 0.5329522, -0.016898];
  function noise(color, size, seed) {
    const random = mulberry32(seed);
    const data = new Float32Array(size);
    const bands = new Float64Array(6);
    let previous = 0;
    for (let i = 0; i < size; i++) {
      const x = random() * 2 - 1;
      if (color === 'pink') {
        let y = previous + x * 0.5362;
        for (let b = 0; b < 6; b++) {
          bands[b] = bands[b] * pinkDecay[b] + x * pinkWeight[b];
          y += bands[b];
        }
        previous = x * 0.115926;
        data[i] = y;
      } else if (color === 'brown') {
        previous = previous * 0.997 + x;
        data[i] = previous;
      } else data[i] = x;
    }
    return normalize(data);
  }
  const whiteNoise = (size, seed) => noise('white', size, seed);
  const pinkNoise = (size, seed) => noise('pink', size, seed);
  const brownNoise = (size, seed) => noise('brown', size, seed);
  function loopNoise(color, length, seed) {
    const overlap = Math.min(2048, Math.floor(length / 3));
    const source = noise(color, length + overlap, seed);
    const loop = source.slice(0, length);
    for (let i = 0; i < overlap; i++) {
      const t = i / overlap;
      loop[i] = source[length + i] * Math.cos(t * Math.PI / 2) + source[i] * Math.sin(t * Math.PI / 2);
    }
    return loop;
  }
  const gain = (master, volume, on = true) => on ? clamp(master, 0, 100) * clamp(volume, 0, 100) / 10000 : 0;
  function fade(from, to, steps = 32) {
    return Float32Array.from({length: steps + 1}, (_, i) => from + (to - from) * i / steps);
  }
  function envelope(level, attack, length) {
    return [[0, 0], [attack, level], [attack + (length - attack) * 0.32, level * 0.28], [length, 0]];
  }
  const eventTypes = {
    droplet: { gap: [0.065, 0.36], hz: [650, 1850], level: [0.003, 0.014], length: [0.025, 0.09], attack: 0.004 },
    crackle: { gap: [0.045, 0.68], hz: [450, 3200], level: [0.025, 0.14], length: [0.012, 0.1], attack: 0.002 },
    thunder: { gap: [6, 11], hz: [65, 130], level: [0.42, 0.82], length: [2.8, 5.4], attack: 0.48 }
  };
  function schedule(kind, seconds, seed) {
    const spec = eventTypes[kind], random = mulberry32(seed);
    const pick = ([lo, hi]) => lo + (hi - lo) * random();
    const events = [];
    for (let at = pick(spec.gap); at < seconds; at += pick(spec.gap)) {
      const hz = pick(spec.hz), level = pick(spec.level), length = pick(spec.length);
      events.push({ at, hz, level, length, endHz: hz * 0.64, shape: envelope(level, spec.attack, length) });
    }
    return events;
  }
  // Filter type, cutoff, resonance, bed amplitude, optional modulation.
  const voices = {
    rain: { beds: [['white', 'lowpass', 6200, 0.2, 0.85], ['pink', 'highpass', 900, 0.4, 0.5]], event: 'droplet' },
    storm: { beds: [['pink', 'lowpass', 3600, 0.5, 0.9], ['white', 'lowpass', 2750, 0.3, 0.85]], event: 'thunder' },
    ocean: { beds: [['pink', 'bandpass', 650, 0.45, 1.2, ['gain', 0.087, 0.94]],
      ['white', 'lowpass', 1900, 0.5, 0.55, ['gain', 0.095, 0.49]]] },
    wind: { beds: [['pink', 'bandpass', 540, 1.14, 1.65, ['frequency', 0.065, 350]]] },
    pink: { beds: [['pink', 'highpass', 25, 0.5, 0.8]] },
    brown: { beds: [['brown', 'highpass', 32, 0.5, 1.25]] },
    fire: { beds: [['brown', 'lowpass', 390, 0.55, 0.7], ['white', 'bandpass', 1200, 0.45, 0.34]], event: 'crackle' }
  };
  const audioPlan = { loopSeconds: 10, batchSeconds: 12, leadSeconds: 1.5, rampSeconds: 0.034, seed: 1024 };
  const chime = [523.25, 784].map((hz, i) => ({hz, at: i * 0.19, length: 1.5, shape: envelope(0.095, 0.04, 1.5)}));

  function nextPhase(timer, prefs) {
    return timer.phase === 'focus' ? ((timer.count + 1) % prefs.cycle ? 'short' : 'long') : 'focus';
  }
  function initialTimer(phase, prefs, count = 0) {
    return { phase, count, status: 'idle', left: prefs[phase] * 60000, deadline: null };
  }
  function transition(state, action, now, prefs) {
    const timer = { ...state };
    if (timer.status === 'running') timer.left = clamp(timer.deadline - now, 0, prefs[timer.phase] * 60000);
    const done = timer.left === 0;
    if (done || action === 'skip') {
      const plannedMinutes = prefs[timer.phase];
      const actualMinutes = plannedMinutes - Math.ceil(timer.left / 60000);
      const session = actualMinutes ? { phase: timer.phase, plannedMinutes, actualMinutes } : null;
      const count = timer.count + Number(done && timer.phase === 'focus');
      const phase = !done && timer.phase === 'focus' ? 'short' : nextPhase(timer, prefs);
      return {timer: initialTimer(phase, prefs, count), session, done};
    }
    if (action === 'reset') return { timer: initialTimer(timer.phase, prefs, timer.count) };
    if ((action === 'start' || action === 'resume') && timer.status !== 'running') {
      timer.status = 'running';
      timer.deadline = now + timer.left;
    } else if (action === 'pause' && timer.status === 'running') {
      timer.status = 'paused';
      timer.deadline = null;
    }
    return { timer };
  }
  function createTimer(prefs, phase = 'focus', count = 0, clock = () => Date.now()) {
    let state = initialTimer(phase, prefs, count);
    return {
      read: () => ({...state}),
      dispatch(action) {
        const result = transition(state, action, clock(), prefs);
        state = result.timer;
        return result;
      }
    };
  }
  function timeText(ms) {
    const seconds = Math.ceil(Math.max(0, ms) / 1000);
    return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  }
  const pad = n => String(n).padStart(2, '0');
  function localDay(date) {
    return [String(date.getFullYear()).padStart(4, '0'), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  }
  const utc = day => new Date(day + 'T00:00:00Z');
  function validDay(day) {
    return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(+utc(day)) &&
      utc(day).toISOString().slice(0, 10) === day;
  }
  function shiftDay(day, delta) {
    const date = utc(day);
    date.setUTCDate(date.getUTCDate() + delta);
    return date.toISOString().slice(0, 10);
  }
  const weekday = day => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][utc(day).getUTCDay()];
  function streaks(totals, today, goal) {
    const dates = Object.keys(totals).filter(day => day <= today && totals[day] >= goal).sort();
    let previous, run = 0, best = 0;
    for (const date of dates) {
      run = previous && shiftDay(previous, 1) === date ? run + 1 : 1;
      best = Math.max(best, run);
      previous = date;
    }
    return { current: previous === today || previous === shiftDay(today, -1) ? run : 0, best };
  }
  function stats(sessions, today, goal) {
    const totals = {};
    let total = 0, completed = 0;
    for (const s of sessions) {
      if (s.phase !== 'focus' || s.date > today) continue;
      total += s.actualMinutes;
      totals[s.date] = (totals[s.date] || 0) + s.actualMinutes;
      if (s.date === today && s.actualMinutes === s.plannedMinutes) completed++;
    }
    const week = Array.from({length: 7}, (_, i) => {
      const day = shiftDay(today, i - 6);
      return {day, label: weekday(day), minutes: totals[day] || 0};
    });
    const minutes = totals[today] || 0;
    return {total, completed, minutes, week, remaining: Math.max(0, goal - minutes),
      percent: Math.min(100, Math.floor(100 * minutes / goal)),
      average: Math.round(week.reduce((sum, d) => sum + d.minutes, 0) / 7),
      ...streaks(totals, today, goal)};
  }
  const newest = sessions => sessions.slice().reverse().sort((a,b) => b.date.localeCompare(a.date));
  function samples(today) {
    const sessions = [];
    const days = [85, 135, 150, 125, 170, 140, 130, 95, 65, 120, 155, 125, 175, 90];
    days.forEach((minutes, i) => {
      const date = shiftDay(today, i - days.length + 1);
      let n = 0;
      while (minutes) {
        const part = minutes >= 50 && n % 2 === 0 ? 50 : Math.min(25, minutes);
        sessions.push({date, phase: 'focus', plannedMinutes: part, actualMinutes: part});
        minutes -= part;
        n++;
        if (minutes) {
          const long = n % 4 === 0;
          sessions.push({date, phase: long ? 'long' : 'short', plannedMinutes: long ? 15 : 5, actualMinutes: long ? 15 : 5});
        }
      }
    });
    return sessions;
  }

  function csvCell(value) {
    let text = String(value);
    if (/^\s*[=+@-]/.test(text)) text = "'" + text;
    return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
  }
  function csv(sessions) {
    const fields = ['date','phase','plannedMinutes','actualMinutes'];
    const rows = newest(sessions).map(row => fields.map(k => csvCell(row[k])).join(','));
    return '\uFEFF' + [fields.join(','), ...rows].join('\r\n') + '\r\n';
  }
  const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const within = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const exact = (obj, keys) => object(obj) && Object.keys(obj).length === keys.length &&
    keys.every(k => Object.hasOwn(obj, k));
  function validMix(value) {
    return exact(value, channels.map(([id]) => id)) && Object.values(value).every(c =>
      exact(c, ['on','volume']) && typeof c.on === 'boolean' && within(c.volume, 0, 100));
  }
  function validName(name, presets) {
    return typeof name === 'string' && name === name.trim() && name.length > 0 && name.length <= 28 &&
      ![...builtins, ...presets].some(p => p.name.toLowerCase() === name.toLowerCase());
  }
  const validators = {
    mixer: v => exact(v, ['master','mix']) && within(v.master, 0, 100) && validMix(v.mix),
    timer: v => exact(v, Object.keys(defaults)) && Object.entries(settings(v)).every(([k,n]) => v[k] === n),
    sessions: v => Array.isArray(v) && v.every(row => exact(row, ['date','phase','plannedMinutes','actualMinutes']) &&
      validDay(row.date) && typeof row.phase === 'string' && Object.hasOwn(phases, row.phase) &&
      within(row.plannedMinutes, 1, row.phase === 'focus' ? 180 : 60) && within(row.actualMinutes, 1, row.plannedMinutes)),
    presets: v => Array.isArray(v) && v.length <= 6 && v.every((p,i) =>
      exact(p, ['name','mix']) && validName(p.name, v.slice(0,i)) && validMix(p.mix)),
    theme: v => ['light','dark','system'].includes(v)
  };
  const version = 1;
  function backup(data) {
    return JSON.stringify({version, data}, null, 2);
  }
  function parseBackup(text) {
    let file;
    try { file = JSON.parse(text); } catch { throw new Error('Choose a valid JSON file exported by Drift.'); }
    if (!exact(file, ['version','data']) || file.version !== version || !exact(file.data, Object.keys(validators))) {
      throw new Error('This file is incomplete or uses a different Drift version.');
    }
    for (const [key, check] of Object.entries(validators)) {
      if (!check(file.data[key])) throw new Error('Check the ' + key + ' section of your backup. Nothing was changed.');
    }
    return file.data;
  }
  const storageKey = key => 'drift.v' + version + '.' + key;
  function storage(store) {
    return {
      read() {
        const data = fresh();
        for (const [key, check] of Object.entries(validators)) {
          try {
            const item = JSON.parse(store.getItem(storageKey(key)));
            if (item?.version === version && check(item.value)) data[key] = item.value;
          } catch { /* This section keeps its defaults. */ }
        }
        return data;
      },
      save(data, keys = Object.keys(validators)) {
        const saved = [];
        try {
          const changes = keys.map(key => {
            if (!validators[key](data[key])) throw new Error('Invalid setting');
            const id = storageKey(key);
            return {id, old: store.getItem(id), text: JSON.stringify({version, value: data[key]})};
          });
          for (const change of changes) {
            store.setItem(change.id, change.text);
            saved.push(change);
          }
          return true;
        } catch {
          for (const {id, old} of saved.reverse()) {
            try {
              if (old == null) store.removeItem(id);
              else store.setItem(id, old);
            } catch { /* The browser may have disabled storage altogether. */ }
          }
          return false;
        }
      }
    };
  }
  const api = { channels, defaults, phases, settings, mix, builtins, fresh, mulberry32, rms, normalize, whiteNoise,
    pinkNoise, brownNoise, loopNoise, gain, fade, envelope, eventTypes, schedule, voices, chime, audioPlan,
    nextPhase, initialTimer, transition, createTimer, timeText, localDay, validDay, shiftDay, weekday,
    streaks, stats, newest, samples, csvCell, csv, validName, validators, backup, parseBackup, storage, storageKey };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.DriftLogic = api;
})();
