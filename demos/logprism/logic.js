(function (root, build) {
  'use strict'
  const api = build()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.LogPrism = api
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict'

  const aliases = {
    time: ['time', 'timestamp', 'ts'], method: ['method'], path: ['path', 'url', 'uri'],
    status: ['status', 'statusCode'], duration: ['duration', 'duration_ms', 'latency', 'request_time'],
    bytes: ['bytes', 'size', 'body_bytes_sent'], ip: ['ip', 'remote_addr', 'client_ip'],
    ua: ['ua', 'user_agent'], referer: ['referer', 'referrer'], protocol: ['protocol']
  }
  const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
  const clean = value => typeof value === 'string' && value.trim() && value !== '-' ? value.trim() : null
  const numeric = value => typeof value === 'number' || (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value))
    ? Number(value) : NaN
  const amount = (value, factor = 1) => {
    const n = numeric(value) * factor
    if (!Number.isFinite(n) || n < 0) return null
    // Keep exact millisecond boundaries when converting decimal seconds.
    return factor === 1000 ? Number(n.toFixed(6)) : n
  }
  const iso = value => value == null ? '—' : new Date(value).toISOString()
  const clock = value => iso(value).slice(11, 19)
  const day = value => iso(value).slice(0, 10)

  function timestamp(value) {
    const number = numeric(value)
    if (Number.isFinite(number)) {
      const ms = new Date(Math.abs(number) < 1e11 ? Math.round(number * 1000) : number).getTime()
      return Number.isFinite(ms) ? ms : null
    }
    if (typeof value !== 'string') return null
    const nginx = /^(\d{1,2})\/([a-z]{3})\/(\d{4}):(\d\d:\d\d:\d\d(?:\.\d+)?) ([+-]\d{4})$/i.exec(value)
    if (nginx) {
      const [, d, mon, y, time, zone] = nginx
      value = `${y}-${String(months.indexOf(mon.toLowerCase()) + 1).padStart(2, '0')}-${d.padStart(2, '0')}T${time}${zone}`
    }
    const parts = /^(\d{4})-(\d\d)-(\d\d)(?:[T ]([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(Z|[+-]\d\d:?\d\d)?)?$/i.exec(value)
    if (!parts || +parts[3] > new Date(Date.UTC(+parts[1], +parts[2], 0)).getUTCDate()) return null
    const ms = Date.parse(value.replace(' ', 'T') + (parts[4] && !parts[5] ? 'Z' : ''))
    return Number.isFinite(ms) ? ms : null
  }

  const linePattern = /^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"((?:[^"\\]|\\.)*)"\s+([1-5]\d\d|-)\s+(\d+|-)(?:\s+("(?:[^"\\]|\\.)*"|-))?(?:\s+("(?:[^"\\]|\\.)*"|-))?(?:\s+(?:rt=)?(\d+(?:\.\d+)?))?$/
  const unquote = s => !s || s === '-' ? null : clean(s.slice(1, -1).replace(/\\(["\\])/g, '$1'))
  const invalidTime = { error: 'Invalid timestamp' }
  const invalidLine = { error: 'Invalid record' }

  function nginxRecord(line) {
    const match = linePattern.exec(line.trim())
    if (!match) return invalidLine
    const [, ip, time, request, status, bytes, ref, ua, duration] = match
    const ts = timestamp(time)
    if (ts === null) return invalidTime
    const parts = /^(\S+)\s+(\S+)(?:\s+(\S+))?$/.exec(request.replace(/\\(["\\])/g, '$1'))
    if (!parts && request !== '-') return invalidLine
    return {
      ts, ip: clean(ip), method: clean(parts?.[1]), path: clean(parts?.[2]), protocol: clean(parts?.[3]),
      status: amount(status), bytes: amount(bytes), referer: unquote(ref), ua: unquote(ua),
      duration: amount(duration, 1000)
    }
  }

  function jsonRecord(line, mapping) {
    let data
    try { data = JSON.parse(line) } catch { return invalidLine }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return invalidLine
    function field(name) {
      if (Object.hasOwn(mapping, name)) return mapping[name]
      return aliases[name].find(key => Object.hasOwn(data, key) && data[key] != null)
    }
    const read = name => {
      const key = field(name)
      return key && Object.hasOwn(data, key) ? data[key] : null
    }
    const ts = timestamp(read('time'))
    if (ts === null) return invalidTime
    const status = numeric(read('status'))
    const path = clean(read('path'))
    if (!path || !Number.isInteger(status) || status < 100 || status > 599) return invalidLine
    return {
      ts, path, status, method: clean(read('method')), protocol: clean(read('protocol')),
      ip: clean(read('ip')), bytes: amount(read('bytes')), ua: clean(read('ua')),
      referer: clean(read('referer')), duration: amount(read('duration'), field('duration') === 'request_time' ? 1000 : 1)
    }
  }

  function parseNginx(line) {
    const row = nginxRecord(line)
    return row.error ? null : row
  }

  function parseJsonl(line, mapping = {}) {
    const row = jsonRecord(line, mapping)
    return row.error ? null : row
  }

  function parseLog(input, { format = 'auto', mapping = {} } = {}) {
    const lines = input.split(/\r?\n/)
    if (!lines.at(-1)) lines.pop()
    if (format === 'auto') {
      // Prefer a valid record over a truncated first line.
      let hint
      for (const line of lines) {
        const candidate = line.trimStart().startsWith('{') ? 'jsonl' : 'nginx'
        if (candidate === 'jsonl') hint ||= candidate
        if (candidate === 'jsonl' ? parseJsonl(line, mapping) : parseNginx(line)) {
          format = candidate
          break
        }
      }
      if (format === 'auto') format = hint || 'nginx'
    }
    if (!['nginx', 'jsonl'].includes(format)) throw new Error('Choose auto, nginx or jsonl')
    const records = [], examples = []
    let badTimestamps = 0
    lines.forEach((line, index) => {
      const row = format === 'jsonl' ? jsonRecord(line, mapping) : nginxRecord(line)
      if (!row.error) records.push(row)
      else {
        if (row === invalidTime) badTimestamps++
        if (examples.length < 5) examples.push({ line: index + 1, reason: row.error, text: line.slice(0, 240) })
      }
    })
    return { format, totalLines: lines.length, malformed: lines.length - records.length, badTimestamps, examples, records }
  }

  function normalizePath(path, stripQuery = true) {
    if (!path) return '—'
    if (/^https?:\/\//i.test(path)) {
      try {
        const url = new URL(path)
        path = url.pathname + url.search
      } catch { /* Keep unusual request targets as written. */ }
    }
    return stripQuery ? path.split('?', 1)[0] : path
  }

  function clusterPath(path) {
    const [base] = path.split('?')
    return base.split('/').map(part => {
      if (/^\d+$/.test(part)) return ':id'
      if (/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(part)) return ':uuid'
      if (/^[a-f\d]{8,}$/i.test(part)) return ':hex'
      return part
    }).join('/') + path.slice(base.length)
  }

  function classifyAgent(ua) {
    if (!ua) return 'unknown'
    if (/bot|spider|crawl|slurp|monitor|headless|uptime|scraper/i.test(ua)) return 'bot'
    if (/curl|wget|httpie|python-requests|httpclient|go-http-client|node-fetch|axios/i.test(ua)) return 'cli'
    if (/mozilla|safari|chrome|firefox|opera|edg\//i.test(ua)) return 'browser'
    return 'unknown'
  }

  function refererHost(value) {
    if (!value || !/^https?:\/\//i.test(value)) return null
    try { return new URL(value).hostname } catch { return null }
  }

  const isError = row => row.status >= 400 && row.status < 600
  const percent = (n, total) => total ? n * 100 / total : 0
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0
  const byCount = (a, b) => b.count - a.count || compare(a.key, b.key)
  const rank = (sorted, p) => sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length * p / 100) - 1)] : null
  const percentile = (values, p) => rank([...values].sort((a, b) => a - b), p)

  function timeline(rows, first, last) {
    let minutes = 1
    while (rows.length) {
      const size = minutes * 60000
      const start = Math.floor(first / size) * size
      const count = Math.floor((last - start) / size) + 1
      if (count <= 60) {
        const buckets = Array.from({ length: count }, (_, i) => ({ ts: start + size * i, count: 0, errors: 0 }))
        for (const row of rows) {
          const bucket = buckets[Math.floor((row.ts - start) / size)]
          bucket.count++
          if (isError(row)) bucket.errors++
        }
        return { minutes, buckets }
      }
      minutes = Math.max(minutes + 1, Math.ceil((last - first) / 60000 / 59))
    }
    return { minutes, buckets: [] }
  }

  function analyze(input, options = {}) {
    const { top = 10, slow = 500, ipThreshold = 200, stripQuery = true } = options
    if (![top, slow, ipThreshold].every(Number.isSafeInteger) || top < 1 || slow < 0 || ipThreshold < 0)
      throw new Error('Use whole numbers, with top at least 1 and thresholds at least 0.')
    const { records, ...meta } = parseLog(input, options)
    const requests = records.length
    const classes = { '1xx': 0, '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0, unknown: 0 }
    const agents = { bot: 0, browser: 0, cli: 0, unknown: 0 }
    const paths = new Map(), ips = new Map(), clusters = new Map(), misses = new Map()
    const codes = new Map(), uas = new Map(), hosts = new Map(), timed = []
    let errors = 0, first = null, last = null, slowCount = 0

    function count(map, key, row, detail) {
      if (!map.has(key)) map.set(key, { key, count: 0, errors: 0, ...detail })
      const item = map.get(key)
      item.count++
      if (isError(row)) item.errors++
    }
    for (const row of records) {
      const { ts, status, ip, ua, duration } = row
      const path = normalizePath(row.path, stripQuery)
      if (first === null || ts < first) first = ts
      if (last === null || ts > last) last = ts
      classes[status ? Math.floor(status / 100) + 'xx' : 'unknown']++
      if (status) count(codes, status, row)
      count(paths, path, row)
      if (status === 404) count(misses, path, row)
      if (ip) count(ips, ip, row)
      if (isError(row)) {
        errors++
        const group = clusterPath(path)
        count(clusters, status + ' ' + group, row, { status, path: group, samplePath: row.path })
      }
      if (duration !== null) {
        timed.push(row)
        if (duration >= slow) slowCount++
      }
      agents[classifyAgent(ua)]++
      if (ua) count(uas, ua, row)
      const host = refererHost(row.referer)
      if (host) count(hosts, host, row)
    }

    const sorted = map => [...map.values()].sort(byCount)
    const leaders = (map, n = top) => sorted(map).slice(0, n)
    const clients = sorted(ips).map(item => ({
      ...item, share: percent(item.count, requests), flagged: item.count > ipThreshold
    }))
    timed.sort((a, b) => b.duration - a.duration || a.ts - b.ts)
    const durations = timed.map(r => r.duration).reverse()
    return {
      ...meta, options: { top, slow, ipThreshold, stripQuery }, requests, parsed: requests,
      errors, errorRate: percent(errors, requests), first, last, durationMs: requests ? last - first : 0,
      classes, codes: leaders(codes), paths: leaders(paths), misses: leaders(misses), clusters: leaders(clusters),
      uniqueIps: ips.size, ips: clients.slice(0, top), flaggedIps: clients.filter(ip => ip.flagged),
      agents, userAgents: leaders(uas, 5), referers: leaders(hosts), timeline: timeline(records, first, last),
      latency: {
        count: timed.length, p50: rank(durations, 50), p90: rank(durations, 90),
        p95: rank(durations, 95), p99: rank(durations, 99), max: rank(durations, 100)
      },
      slowCount, slowest: timed.slice(0, top).map(r => ({ ...r, slow: r.duration >= slow }))
    }
  }

  const escape = value => String(value ?? '—').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c])
  const ms = value => value == null ? '—' : Number(value.toFixed(3)) + ' ms'
  const pct = n => n.toFixed(1) + '%'
  const interval = r => !r.requests ? 'No valid requests' : `${iso(r.first)} – ${iso(r.last)}`
  const labels = { '1xx': 'Information', '2xx': 'Success', '3xx': 'Redirect', '4xx': 'Client error', '5xx': 'Server error', unknown: 'Missing' }
  const colors = { '1xx': '#6394ce', '2xx': '#13b488', '3xx': '#6481fa', '4xx': '#f6a72b', '5xx': '#f45f71', unknown: '#8797ae' }

  function statusRows(r) {
    return Object.entries(r.classes).filter(([key, n]) => n || /^[2345]/.test(key))
      .map(([key, count]) => ({ key, count, label: labels[key], color: colors[key], share: percent(count, r.requests) }))
  }

  function timelineSvg(r, width = 710, height = 196) {
    const { minutes, buckets } = r.timeline
    if (!buckets.length) return '<p class="empty">No traffic in this input.</p>'
    const max = Math.max(...buckets.map(b => b.count))
    const unit = 10 ** Math.max(0, Math.floor(Math.log10(max / 4)))
    const step = Math.ceil(max / 4 / unit) * unit
    const left = 12 + String(step * 4).length * 7, base = height - 26, right = width - 8
    const gap = (right - left) / buckets.length
    const bar = Math.min(36, gap * .69)
    const y = n => base - (base - 11) * n / (step * 4)
    const x = i => left + gap * (i + .5)
    const tickCount = Math.min(buckets.length, Math.max(2, Math.floor(width / (minutes >= 1440 ? 90 : 74))))
    let grid = '', bars = '', ticks = '', points = '', dots = '', hits = ''
    for (let i = 0; i <= 4; i++) {
      const y0 = y(i * step)
      grid += `<path d="M${left} ${y0}H${right}" stroke="var(--grid,#e3e9f3)" stroke-dasharray="4 3"/><text x="${left - 9}" y="${y0 + 4}" text-anchor="end">${i * step}</text>`
    }
    for (let t = 0; t < tickCount; t++) {
      const index = Math.round(t * (buckets.length - 1) / Math.max(1, tickCount - 1))
      const time = buckets[index].ts
      const label = minutes >= 1440 ? day(time).slice(5) : clock(time).slice(0, 5)
      ticks += `<text x="${Math.max(left, Math.min(width - 18, x(index)))}" y="${height - 4}" text-anchor="middle">${label}</text>`
    }
    buckets.forEach(({ ts, count, errors }, i) => {
      const cx = x(i), cy = y(errors)
      bars += `<rect x="${cx - bar / 2}" y="${y(count)}" width="${bar}" height="${base - y(count)}" rx="${Math.min(3, bar / 3)}" fill="url(#volume)"/>`
      points += `${cx},${cy} `
      if (errors || buckets.length === 1) dots += `<circle cx="${cx}" cy="${cy}" r="2.4" stroke="var(--surface,#fff)" stroke-width="1" fill="#fa5269"/>`
      hits += `<rect class="hit" x="${cx - gap / 2}" y="0" width="${gap}" height="${base + 5}" fill="transparent"><title>${day(ts)} ${clock(ts)} UTC · ${minutes} min · ${count} requests · ${errors} errors</title></rect>`
    })
    return `<svg class="timeline" role="img" aria-label="Requests and errors per ${minutes} min, UTC" viewBox="0 0 ${width} ${height}" width="100%" font-size="11" fill="var(--muted,#64748b)">
      <defs><linearGradient id="volume" x2="0" y2="1"><stop stop-color="#526afa"/><stop offset="1" stop-color="#8aa4ff"/></linearGradient></defs>
      ${grid}${bars}${ticks}<polyline points="${points}" stroke="#fa5269" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${dots}${hits}</svg>`
  }

  function summary(r) {
    const { latency, options } = r
    return [
      `${r.requests} requests · ${r.errors} errors (${pct(r.errorRate)}) · ${r.uniqueIps} unique IPs`,
      `${r.totalLines} lines · ${r.parsed} parsed · ${r.malformed} malformed (${r.badTimestamps} invalid timestamps)`,
      `UTC window ${interval(r)} · ${r.durationMs / 1000} s`,
      `Latency p50 ${ms(latency.p50)} · p90 ${ms(latency.p90)} · p95 ${ms(latency.p95)} · p99 ${ms(latency.p99)} · max ${ms(latency.max)}`,
      `${r.slowCount} slow (≥ ${options.slow} ms) · ${latency.count} timed · ${r.flaggedIps.length} IPs over ${options.ipThreshold} requests`,
      statusRows(r).map(row => `${row.key} ${row.count}`).join(' · ')
    ]
  }

  function sections(r) {
    const freq = list => list.map(i => [i.key, i.count])
    return [
      ['Top paths', ['Path', 'Requests', 'Errors'], r.paths.map(i => [i.key, i.count, i.errors])],
      ['Top IPs', ['Client IP', 'Requests', 'Share', 'Flag'], r.ips.map(i => [i.key, i.count, pct(i.share), i.flagged ? 'High volume' : '—'])],
      ['Slowest requests', ['UTC', 'Method', 'Path', 'Status', 'Duration', 'IP', 'Slow'], r.slowest.map(i => [iso(i.ts), i.method, i.path, i.status, ms(i.duration), i.ip, i.slow ? 'Yes' : 'No'])],
      ['Error clusters', ['Status', 'Path', 'Count', 'Example'], r.clusters.map(i => [i.status, i.path, i.count, i.samplePath])],
      ['404 misses', ['Path', 'Count'], freq(r.misses)],
      ['Status codes', ['Status', 'Requests'], freq(r.codes)],
      ['High-volume IPs', ['IP', 'Requests'], freq(r.flaggedIps)],
      ['Agent types', ['Type', 'Requests'], Object.entries(r.agents)],
      ['User agents', ['Agent', 'Requests'], freq(r.userAgents)],
      ['Referer hosts', ['Hostname', 'Requests'], freq(r.referers)],
      ['Malformed lines', ['Line', 'Reason', 'Excerpt'], r.examples.map(e => [e.line, e.reason, e.text])]
    ]
  }

  function markdown(r, { title = 'Access log report', source = 'Log input' } = {}) {
    const md = v => escape(v).replace(/[\r\n]+/g, ' ').replace(/[\\|`_*[\]~]/g, '\\$&')
    const line = cells => '| ' + cells.map(md).join(' | ') + ' |'
    const tables = sections(r).map(([name, headers, rows]) => {
      const body = rows.length ? [line(headers), line(headers.map(() => '---')), ...rows.slice(0, 5).map(line)].join('\n') : 'None recorded.'
      return `## ${name}\n\n${body}`
    })
    return [`# ${md(title)}`, `LogPrism · ${md(source)} · ${r.format.toUpperCase()}`,
      summary(r).map(item => '- ' + item).join('\n'), ...tables].join('\n\n') + '\n'
  }

  function htmlReport(r, { title = 'Access log report', source = 'Log input' } = {}) {
    const stats = [
      ['Requests', r.requests], ['Error rate', pct(r.errorRate)], ['p95 latency', ms(r.latency.p95)],
      ['Slow requests', r.slowCount], ['Unique IPs', r.uniqueIps], ['Malformed', r.malformed]
    ]
    const rows = statusRows(r)
    const tables = sections(r).map(([name, headers, items]) => {
      const body = items.map(row => '<tr>' + row.map(v => `<td>${escape(v)}</td>`).join('') + '</tr>').join('')
      return `<section><h2>${name}</h2>${body ? `<table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>` : '<p>None recorded.</p>'}</section>`
    }).join('')
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${escape(title)} · LogPrism</title>
<style>
*{box-sizing:border-box}body{margin:32px auto;padding:0 16px;max-width:1130px;background:#f4f6fb;color:#17233c;font:14px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
header b{color:#4357ed;font-size:20px}h1{margin:14px 0 4px;font-size:30px}p{color:#53647d;margin:6px 0}h2{font-size:17px;margin:0 0 14px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px;margin:20px 0 12px}
section,.cards div{background:white;border:1px solid #dfe5ef;border-radius:14px;padding:18px;overflow:auto}
.cards div{font-weight:500;color:#55637a}.cards b{display:block;font-size:24px;color:#162647}
section{margin:14px 0}table{border-collapse:collapse;width:100%;text-align:left;font-size:13px}
th,td{padding:9px;border-bottom:1px solid #e8ecf5;min-width:72px;vertical-align:top}th{background:#f4f6fb;color:#51627c}
.strip{display:flex;height:14px;border-radius:8px;overflow:hidden;margin:16px 0}.legend{display:flex;gap:16px;flex-wrap:wrap}
.legend span{border-left:4px solid;padding-left:8px}svg{display:block;min-width:500px}
@media print{body{margin:0;background:white}tr,.cards,svg,h2{break-inside:avoid}h2{break-after:avoid}*{print-color-adjust:exact}section{overflow:visible}}
</style></head><body>
<header><b>◢ LogPrism</b><h1>${escape(title)}</h1><p>${escape(source)} · ${r.format.toUpperCase()} · ${interval(r)}</p></header>
<div class="cards">${stats.map(([label, value]) => `<div>${label}<b>${value}</b></div>`).join('')}</div>
<section><h2>Traffic timeline · ${r.timeline.minutes} min buckets</h2>
<div class="legend"><span style="border-color:#526afa">Requests</span><span style="border-color:#fa5269">Errors</span></div>
${timelineSvg(r, 930, 212)}<p>${summary(r).slice(0, 5).join('</p><p>')}</p></section>
<section><h2>Status distribution</h2>
<div class="strip">${rows.map(s => `<div style="width:${s.share}%;background:${s.color}"></div>`).join('')}</div>
<div class="legend">${rows.map(s => `<span style="border-color:${s.color}">${s.key} ${s.label} · ${s.count} (${pct(s.share)})</span>`).join('')}</div></section>
${tables}</body></html>\n`
  }

  return {
    aliases, timestamp, parseNginx, parseJsonl, parseLog, normalizePath, clusterPath, classifyAgent,
    refererHost, percentile, analyze, statusRows, timelineSvg, summary, markdown, htmlReport, escape, clock, day, iso, pct, ms
  }
})
