(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RateCraft = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';

  const names = {
    'permit-bucket': 'Permit bucket',
    'leaky-bucket': 'Leaky bucket',
    'fixed-window': 'Fixed window',
    'sliding-log': 'Sliding window log',
    'sliding-counter': 'Sliding window counter'
  };
  const patterns = ['steady', 'bursty', 'ramp', 'spiky', 'diurnal', 'custom'];
  const maxRequests = 250000;
  const defaults = { algo: 'permit-bucket', pattern: 'bursty', rate: 10, burst: 20,
    durationSeconds: 120, seed: 42 };

  // Each initializer and transition is self-contained so the same source can
  // run in an exported limiter. States belong to the caller, one per client.
  function initPermit({ rate, burst }) {
    return { rate, burst, permits: burst };
  }
  function takePermit(s, now, elapsed) {
    s.permits = Math.min(s.burst, s.permits + elapsed * s.rate);
    if (s.permits + 1e-9 < 1) return (1 - s.permits) / s.rate;
    s.permits = Math.max(0, s.permits - 1);
    s.remaining = Math.floor(s.permits + 1e-9);
    return 0;
  }

  function initQueue({ rate, burst }) {
    return { rate, burst, queued: 0, progress: 0 };
  }
  function takeQueue(s, now, elapsed) {
    // A slot opens only when service of a whole request completes.
    const work = s.progress + elapsed * s.rate;
    const finished = Math.floor(work + 1e-9);
    s.queued = Math.max(0, s.queued - finished);
    s.progress = s.queued ? Math.max(0, work - finished) : 0;
    if (s.queued >= s.burst) return (1 - s.progress) / s.rate;
    s.queued++;
    s.remaining = s.burst - s.queued;
    return 0;
  }

  function initFixed({ limit, windowSeconds }) {
    return { limit, windowSeconds, start: 0, count: 0 };
  }
  function takeFixed(s, now) {
    const start = Math.floor(now / s.windowSeconds) * s.windowSeconds;
    if (start !== s.start) {
      s.start = start;
      s.count = 0;
    }
    if (s.count >= s.limit) return start + s.windowSeconds - now;
    s.remaining = s.limit - ++s.count;
    return 0;
  }

  function initLog({ limit, windowSeconds }) {
    return { limit, windowSeconds, times: [], head: 0 };
  }
  function takeLog(s, now) {
    while (s.head < s.times.length && s.times[s.head] + s.windowSeconds <= now) s.head++;
    if (s.head > 0 && s.head * 2 >= s.times.length) {
      s.times = s.times.slice(s.head);
      s.head = 0;
    }
    const live = s.times.length - s.head;
    if (live >= s.limit) return s.times[s.head] + s.windowSeconds - now;
    s.times.push(now);
    s.remaining = s.limit - live - 1;
    return 0;
  }

  function initCounter({ limit, windowSeconds }) {
    return { limit, windowSeconds, index: 0, previous: 0, count: 0 };
  }
  function takeCounter(s, now) {
    const w = s.windowSeconds;
    const index = Math.floor(now / w);
    if (index !== s.index) {
      s.previous = index === s.index + 1 ? s.count : 0;
      s.index = index;
      s.count = 0;
    }
    const age = now - index * w;
    const estimate = s.count + s.previous * (1 - age / w);
    if (estimate + 1 > s.limit + 1e-9) {
      // If this window alone is full, it must first become the previous one.
      if (s.count === s.limit) return w - age + w / s.count;
      return w * (1 - (s.limit - s.count - 1) / s.previous) - age;
    }
    s.count++;
    s.remaining = Math.floor(s.limit - estimate - 1 + 1e-9);
    return 0;
  }

  function makeLimiter(initial, take, bucket) {
    function create(config) {
      const capacity = bucket ? config.burst : config.limit;
      const speed = bucket ? config.rate : config.windowSeconds;
      if (!Number.isSafeInteger(capacity) || capacity < 1 || !Number.isFinite(speed) || speed <= 0)
        throw new RangeError('Provide a positive integer capacity and positive rate or window.');
      return { ...initial(config), last: 0, remaining: capacity };
    }
    function tryRequest(state, now) {
      if (!Number.isFinite(now) || now < state.last)
        throw new RangeError('Time must be nonnegative, in increasing order (ties allowed).');
      const retryAfterSeconds = take(state, now, now - state.last);
      state.last = now;
      if (retryAfterSeconds > 0) state.remaining = 0;
      return { allowed: retryAfterSeconds === 0, retryAfterSeconds, state };
    }
    return { create, tryRequest };
  }

  const definitions = {
    'permit-bucket': [initPermit, takePermit, true],
    'leaky-bucket': [initQueue, takeQueue, true],
    'fixed-window': [initFixed, takeFixed, false],
    'sliding-log': [initLog, takeLog, false],
    'sliding-counter': [initCounter, takeCounter, false]
  };
  const algorithms = Object.fromEntries(Object.entries(definitions)
    .map(([id, args]) => [id, makeLimiter(...args)]));

  function number(value, label, min, max, whole = false) {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) value = NaN;
    const n = Number(value);
    if (!Number.isFinite(n) || n < min || n > max || (whole && !Number.isInteger(n)))
      throw new RangeError(label + ' must be ' + (whole ? 'an integer ' : '') + 'from ' + min + ' to ' + max + '.');
    return n;
  }

  function normalize(input = {}) {
    const x = { ...defaults, ...input };
    if (!Object.hasOwn(algorithms, x.algo)) throw new Error('Unknown algorithm. Choose ' + Object.keys(names).join(', ') + '.');
    if (!patterns.includes(x.pattern)) throw new Error('Unknown pattern. Choose ' + patterns.join(', ') + '.');
    const durationSeconds = number(input.durationSeconds ?? input.seconds ?? input.duration ?? 120, 'Duration', 1, 86400, true);
    const seed = number(x.seed, 'Seed', 0, 4294967295, true);
    const hasLimit = input.limit != null;
    const suppliedRate = number(x.rate, 'Rate', 1 / 86400, 250000);
    const periods = [1, 10, 60, 100, 1000, 3600, 86400].filter(p => suppliedRate * p <= 250000);
    const autoPeriod = periods.find(p => Number.isInteger(suppliedRate * p)) ?? periods.at(-1);
    const windowSeconds = number(input.windowSeconds ?? input.window ?? (hasLimit ? 1 : autoPeriod), 'Window', 1, 86400, true);
    const limit = number(input.limit ?? Math.max(1, Math.round(suppliedRate * windowSeconds)), 'Limit', 1, 250000, true);
    const rate = (hasLimit && input.rate == null) || !definitions[x.algo][2] ? limit / windowSeconds : suppliedRate;
    const burst = number(input.burst ?? (hasLimit ? limit : defaults.burst), 'Burst', 1, 250000, true);
    const trafficRate = number(input.trafficRate ?? rate, 'Traffic rate', 1 / 86400, 250000);
    const config = { algo: x.algo, pattern: x.pattern, durationSeconds, seed, rate, burst, limit, windowSeconds, trafficRate };
    if (x.pattern === 'custom') {
      const offsets = typeof x.offsets === 'string' ? x.offsets.trim().split(/[\s,]+/) : x.offsets;
      if (!Array.isArray(offsets) || !offsets.length || offsets.length > maxRequests)
        throw new RangeError('Supply 1 to 250000 custom offsets in seconds.');
      config.offsets = offsets.map(t => {
        const time = number(t, 'Offset', 0, durationSeconds);
        if (time >= durationSeconds) throw new Error('Offsets must be less than the duration.');
        return time;
      }).sort((a, b) => a - b);
    }
    return config;
  }

  function randomFor(seed) {
    let n = seed;
    return () => {
      n = (n + 0x6D2B79F5) >>> 0;
      let t = Math.imul(n ^ (n >>> 15), n | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function traffic(c) {
    const { pattern, durationSeconds: duration, trafficRate: rate } = c;
    if (pattern === 'custom') return c.offsets.slice();
    const rand = randomFor(c.seed);
    const times = [];
    function add(t) {
      if (t >= duration) return;
      if (times.length >= maxRequests) throw new RangeError('Over 250000 requests. Reduce duration or traffic rate.');
      times.push(t);
    }
    if (pattern === 'steady') {
      for (let i = 0; i / rate < duration; i++) add(i / rate);
      return times;
    }
    // Integrate each second's intensity. Carry the fractional part forward
    // so low rates still produce traffic. Jitter arrivals within each second.
    let fraction = 0;
    let spikeUntil = 0;
    const phase = rand() * 2 * Math.PI;
    for (let second = 0; second < duration; second++) {
      const position = (second + 0.5) / duration;
      let factor;
      if (pattern === 'ramp') factor = 2 * position;
      if (pattern === 'diurnal') factor = 1 + 0.85 * Math.sin(position * 2 * Math.PI - Math.PI / 2);
      if (pattern === 'spiky') {
        if (second >= spikeUntil && rand() < 0.075) spikeUntil = second + 2;
        factor = second < spikeUntil ? 3 : 1;
      }
      if (pattern === 'bursty') {
        factor = 0.66 + 0.28 * Math.sin(second * 0.21 + phase) + 0.36 * (rand() - 0.5);
      }
      fraction += rate * factor;
      const count = Math.floor(fraction + 1e-10);
      fraction -= count;
      for (let j = 0; j < count; j++) add(second + rand());
    }
    if (pattern === 'bursty') {
      // Short clusters of 20–50, with cadence scaled to the offered load.
      const period = Math.max(0.05, 60 / rate);
      for (let t = Math.min(0.45 * period, duration * 0.15); t < duration; t += period * (0.58 + rand() * 0.84)) {
        const count = 20 + Math.floor(rand() * 31);
        for (let j = 0; j < count; j++) add(t + rand() * 0.65);
      }
    }
    return times.sort((a, b) => a - b);
  }

  function generateTraffic(input) { return traffic(normalize(input)); }

  function run(c, times, detailed) {
    const limiter = algorithms[c.algo];
    const state = limiter.create(c);
    const results = [];
    const accepted = [];
    const gaps = [];
    const timeline = Array.from({ length: 60 }, (_, i) => ({
      start: i * c.durationSeconds / 60, end: (i + 1) * c.durationSeconds / 60,
      allowed: 0, blocked: 0, rollingRate: 0, maxRetryAfter: 0, p95InterArrival: 0
    }));
    const binGaps = timeline.map(() => []);
    let left = 0, peak10s = 0, maxRetryAfter = 0;
    times.forEach((time, index) => {
      const { allowed, retryAfterSeconds } = limiter.tryRequest(state, time);
      const bin = Math.min(59, Math.floor(time * 60 / c.durationSeconds));
      const bucket = timeline[bin];
      if (allowed) {
        accepted.push(time);
        while (accepted[left] <= time - 10) left++;
        peak10s = Math.max(peak10s, accepted.length - left);
        bucket.allowed++;
      } else {
        bucket.blocked++;
        maxRetryAfter = Math.max(maxRetryAfter, retryAfterSeconds);
        bucket.maxRetryAfter = Math.max(bucket.maxRetryAfter, retryAfterSeconds);
      }
      if (detailed) {
        if (index) {
          const gap = time - times[index - 1];
          gaps.push(gap);
          binGaps[bin].push(gap);
        }
        results.push({ index, time, allowed, retryAfterSeconds });
      }
    });
    const total = times.length;
    const allowed = accepted.length;
    const blocked = total - allowed;
    const metrics = { algo: c.algo, total, allowed, blocked, blockRate: total ? blocked / total : 0,
      allowedRate: total ? allowed / total : 0, peak10s, maxRetryAfter,
      suggestedConcurrency: allowed ? Math.max(1, Math.floor(Math.min(c.rate, allowed / c.durationSeconds) * 0.2)) : 0 };
    if (!detailed) return metrics;

    const p95 = values => values.length ? values.sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1] : 0;
    left = 0;
    let right = 0;
    timeline.forEach((bucket, i) => {
      while (accepted[right] < bucket.end) right++;
      while (accepted[left] < bucket.end - 10) left++;
      bucket.rollingRate = (right - left) / Math.min(10, bucket.end);
      bucket.p95InterArrival = p95(binGaps[i]);
    });
    return { ...metrics, p95InterArrival: p95(gaps), config: c, results, timeline };
  }

  function simulate(input) {
    const config = normalize(input);
    return run(config, traffic(config), true);
  }

  function compare(input) {
    const config = normalize(input);
    const times = traffic(config);
    return Object.keys(algorithms).map(algo => run({ ...config, algo }, times, false))
      .sort((a, b) => b.allowed - a.allowed || a.peak10s - b.peak10s)
      .map((row, i) => ({ ...row, rank: i + 1, verdict: row.blocked === 0 ? 'No drops'
        : row.blockRate < 0.1 ? 'Light' : row.blockRate < 0.25 ? 'Moderate' : 'Heavy' }));
  }

  function nginx(c) {
    const perSecond = Number.isInteger(c.rate);
    const speed = perSecond ? c.rate : Math.max(1, Math.round(c.rate * 60));
    return [
      '# In the http block, track requests by client IP',
      'limit_req_zone $binary_remote_addr zone=ratecraft:10m rate=' + speed + (perSecond ? 'r/s;' : 'r/m;'),
      '',
      '# In the protected server or location block',
      'limit_req zone=ratecraft burst=' + c.burst + ' nodelay;',
      'limit_req_status 429;      # Return 429 instead of the default 503',
      'limit_req_log_level warn;  # Log refusals at warning level',
      '',
      '# Nginx applies leaky-bucket accounting. Burst counts excess requests.',
      ...(perSecond ? [] : ['# Fractional rates use the nearest positive whole requests per minute.'])
    ].join('\n');
  }

  function cloudflare(c, action) {
    if (!['block', 'managed_challenge'].includes(action)) throw new Error('Choose block or managed_challenge.');
    const periods = [10, 60, 120, 300, 600, 3600];
    const period = periods.includes(c.windowSeconds) ? c.windowSeconds
      : periods.find(p => Number.isInteger(c.rate * p)) || 3600;
    return JSON.stringify({
      phase: 'http_ratelimit',
      rules: [{
        description: 'RateCraft | ' + names[c.algo] + ' | per IP on /api/',
        expression: 'starts_with(http.request.uri.path, "/api/")',
        action,
        ratelimit: {
          characteristics: ['cf.colo.id', 'ip.src'],
          period,
          requests_per_period: Math.max(1, Math.round(c.rate * period)),
          mitigation_timeout: period
        },
        enabled: true
      }]
    }, null, 2);
  }

  // Serialized into the CommonJS export. Defaults and limiter are included there.
  function rateLimit(options = {}) {
    const config = { ...defaults, ...options };
    const clients = new Map();
    const clock = options.clock || (() => Date.now() / 1000);
    const ttl = Math.max(1, config.windowSeconds ? 2 * config.windowSeconds : config.burst / config.rate);
    const limit = config.limit ?? config.burst;
    limiter.create(config); // Validate before serving any traffic.
    const sweep = setInterval(() => {
      const cutoff = clock() - ttl;
      for (const [address, state] of clients) {
        if (state.last <= cutoff) clients.delete(address);
      }
    }, 60000);
    sweep.unref();
    return (req, res, next) => {
      const address = req.ip || req.socket.remoteAddress;
      const state = clients.get(address) || limiter.create(config);
      clients.set(address, state);
      const result = limiter.tryRequest(state, Math.max(state.last, clock()));
      res.setHeader('X-RateLimit-Limit', String(limit));
      res.setHeader('X-RateLimit-Remaining', String(state.remaining));
      if (result.allowed) return next();
      const retry = Math.ceil(result.retryAfterSeconds);
      res.setHeader('Retry-After', String(retry));
      return res.status(429).json({ error: 'Too many requests', retryAfterSeconds: retry });
    };
  }

  function javascript(c, express) {
    const [init, take, bucket] = definitions[c.algo];
    const settings = bucket ? { rate: c.rate, burst: c.burst } : { limit: c.limit, windowSeconds: c.windowSeconds };
    const source = fn => fn.toString().replace(/^  /gm, '');
    const lines = [
      '// RateCraft — ' + names[c.algo] + '. Time is in seconds.',
      express ? "'use strict';" : '// Create one state per client. Supply nondecreasing timestamps.',
      'const defaults = ' + JSON.stringify(settings) + ';', '',
      source(init), '', source(take), '', source(makeLimiter), '',
      'const limiter = makeLimiter(' + init.name + ', ' + take.name + ', ' + bucket + ');', ''
    ];
    if (express) lines.push('// In memory, per process. Configure proxy trust before relying on req.ip.',
      source(rateLimit), '', 'module.exports = rateLimit;');
    else lines.push('export function create(options = {}) {',
      '  return limiter.create({ ...defaults, ...options });', '}',
      'export const tryRequest = limiter.tryRequest;');
    return lines.join('\n');
  }

  function emit(target, input = {}) {
    const c = normalize(input);
    switch (target) {
      case 'nginx': return nginx(c);
      case 'express': return javascript(c, true);
      case 'cloudflare': return cloudflare(c, input.action ?? 'block');
      case 'js': return javascript(c, false);
      case 'curl': {
        const count = Math.min(100, (definitions[c.algo][2] ? c.burst : c.limit) + 2);
        return [
          '# Test a local service only. Send ' + count + ' requests and print status and headers.',
          'for i in $(seq 1 ' + count + '); do',
          '  curl -sS -o /dev/null -D - localhost:8080/api/',
          'done'
        ].join('\n');
      }
      default: throw new Error('Unknown target. Choose nginx, express, cloudflare, js or curl.');
    }
  }
  return { names, patterns, defaults, algorithms, normalize, generateTraffic, simulate, compare, emit };
});
