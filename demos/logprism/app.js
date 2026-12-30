(() => {
  'use strict'
  const p = window.LogPrism
  const $ = id => document.getElementById(id)
  const esc = p.escape
  const params = new URLSearchParams(location.search)
  const narrow = matchMedia('(max-width:900px)')
  const icons = {
    moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
    sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 5V4q0-1-1-1H5q-2 0-2 2v9q0 2 2 2',
    download: 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
    upload: 'M12 16V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
    chevron: 'm6 9 6 6 6-6', right: 'm9 6 6 6-6 6', close: 'M6 6l12 12M6 18 18 6',
    code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
    file: 'M6 2h8l5 5v13q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM14 2v6h5M8 12h7m-7 4h5',
    terminal: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM7 9l3 3-3 3m6 0h4',
    database: 'M3 6a9 3.5 0 0 0 18 0 9 3.5 0 0 0-18 0Zm0 0v12a9 3.5 0 0 0 18 0V6M3 12a9 3.5 0 0 0 18 0',
    sliders: 'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    play: 'M6 4q0-1.5 1.6-.6L20 11q1.5 1 0 2L7.6 20.6Q6 21.5 6 20Z',
    calendar: 'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM7 3v4m10-4v4M3 10h18',
    activity: 'M2 12h5l3-9 4 18 3-9h5',
    pie: 'M10 3a9.2 9.2 0 1 0 11 11H10ZM14 2v8h8a9 9 0 0 0-8-8Z',
    layers: 'm12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
    alert: 'M12 8v5m0 3h.01M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0',
    timer: 'M9 2h6m-3 0v3m6 2 2-2M4 13a8 8 0 1 1 16 0 8 8 0 1 1-16 0m8 0 3-4',
    clock: 'M12 7v5l3.5 2M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0',
    users: 'M15 21v-2q0-5-6.5-5T2 19v2M5 7.5a3.5 3.5 0 1 1 7 0 3.5 3.5 0 1 1-7 0ZM16 4a3.5 3.5 0 0 1 0 7m1 3q5 .5 5 5v2',
    warning: 'M10.5 4q1.5-2.5 3 0l8.3 14.4q1 2-1.4 2H3.6q-2.4 0-1.4-2ZM12 9v4m0 3.5h.01',
    paths: 'm10 13a4.5 4.5 0 0 0 6.5 0l3.4-3.4a4.5 4.5 0 0 0-6.4-6.4L11 5.7m3 5.3a4.5 4.5 0 0 0-6.5 0L4 14.5a4.5 4.5 0 0 0 6.4 6.4l2.6-2.6',
    globe: 'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18Z'
  }
  function icon(name) {
    return `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="${name === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
  }
  document.querySelectorAll('[data-icon]').forEach(i => { i.outerHTML = icon(i.dataset.icon) })

  let result, source, timer, messageTimer, detail
  const total = n => n.toLocaleString('en-US')
  const time = n => p.clock(n).slice(0,5)
  const date = n => new Date(n).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'})
  const compact = n => n > 99999 ? new Intl.NumberFormat('en-US', {notation:'compact'}).format(n) : total(n)

  function renderOverview(r) {
    $('summary').textContent = p.summary(r).slice(0,2).join('. ')
    $('period').innerHTML = r.requests
      ? `${icon('calendar')} ${date(r.first)} <em>·</em> ${time(r.first)} – ${p.day(r.first) === p.day(r.last) ? '' : date(r.last) + ' '}${time(r.last)} UTC`
      : 'No valid requests'
    const metrics = [
      ['requests','Requests','layers','#4c59ee',compact(r.requests),'', `${r.requests} parsed requests`],
      ['error-rate','Error rate','alert','#f04660',r.errorRate.toFixed(1),'%', `${r.errors} client and server errors`],
      ['p95','P95 latency','timer','#8953eb',r.latency.p95 == null ? '—' : compact(Math.round(r.latency.p95)), r.latency.count ? 'ms' : '', `95th percentile from ${r.latency.count} timed requests`],
      ['slow-count','Slow requests','clock','#ea9216',compact(r.slowCount),'', `At least ${r.options.slow} ms`],
      ['unique-ips','Unique IPs','users','#00a98a',compact(r.uniqueIps),'', `${r.flaggedIps.length} high-volume clients`],
      ['malformed','Malformed','warning','#64748d',compact(r.malformed),'', `${r.badTimestamps} invalid timestamps`]
    ]
    $('stats').innerHTML = metrics.map(([id,label,symbol,tone,value,unit,note]) => `<div class="metric" title="${note}" style="--tone:${tone}">
      <div class="metric-label"><b>${icon(symbol)}</b>${label}</div><strong data-testid="${id}">${value}${unit ? `<small>${unit}</small>` : ''}</strong></div>`).join('')
    const rows = p.statusRows(r)
    $('status').innerHTML = `<div class="status-strip">${rows.filter(s => s.count).map(s =>
      `<span style="flex:${s.count};background:${s.color}" title="${s.key} · ${s.count}"></span>`).join('')}</div>` +
      rows.map(s => `<div class="status-row"><i class="dot" style="background:${s.color}"></i><b>${s.key}</b><span>${s.label}</span><b>${total(s.count)}</b><span>${p.pct(s.share)}</span></div>`).join('')
    drawChart()
  }

  function drawChart() {
    const node = $('timeline')
    if (result && node.clientWidth) node.innerHTML = p.timelineSvg(result, node.clientWidth, node.clientHeight)
  }
  new ResizeObserver(drawChart).observe($('timeline'))

  const mono = v => `<span class="mono" title="${esc(v)}">${esc(v)}</span>`
  const badge = n => `<span class="tag ${n >= 400 ? 'alert' : ''}">${esc(n)}</span>`
  function table(headers, rows, css = '') {
    if (!rows.length) return '<p class="empty">No matching records</p>'
    return `<table class="${css}"><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>` +
      rows.map(row => `<tr>${row.map(value => `<td>${value}</td>`).join('')}</tr>`).join('') + '</tbody></table>'
  }

  const groups = {
    paths: ['Top paths', 'paths'], ips: ['Top IPs','globe'],
    slowest: ['Slowest requests','timer'], clusters: ['Error clusters','layers']
  }
  function renderTables(r) {
    for (const [id, [name,symbol]] of Object.entries(groups)) {
      const list = r[id]
      let content
      if (id === 'paths' || id === 'ips') {
        content = table([id === 'ips' ? 'Client IP' : 'Path','Requests','Share'], list.map(item => [
          mono(item.key), item.flagged ? `<span title="High volume" class="tag alert">${item.count}</span>` : total(item.count),
          `<div class="share"><i title="Relative to leading count"><b style="width:${item.count * 100 / list[0].count}%"></b></i><span>${p.pct(item.count * 100 / r.requests)}</span></div>`
        ]), 'ranking')
      } else if (id === 'slowest') {
        content = table(['Method','Path','Status','Time'], list.map(i => [
          esc(i.method), mono(i.path), badge(i.status), `<span class="${i.slow ? 'tag alert' : ''}">${p.ms(i.duration)}</span>`
        ]), 'events')
      } else content = table(['Status','Path','Count'], list.map(i => [badge(i.status),mono(i.path),total(i.count)]), 'events')
      $(id).innerHTML = `<div class="panel-head"><h3>${icon(symbol)}${name}</h3>${list.length ?
        `<button type="button" class="more" data-view="${id}" aria-label="View all ${name.toLowerCase()}">View all${icon('right')}</button>` : ''}</div>${content}`
    }
    const freq = (label, items) => table([label,'Requests'],items.map(i => [mono(i.key),total(i.count)]))
    const {latency: l} = r
    const more = [
      ['Latency percentiles', table(['P50','P90','P95','P99','Max'], [ [l.p50,l.p90,l.p95,l.p99,l.max].map(p.ms) ])],
      ['Status codes',freq('Code',r.codes)],['404 misses',freq('Path',r.misses)],
      [`High-volume IPs · ${r.flaggedIps.length}`,freq('IP',r.flaggedIps)],
      ['User agents',table(['Type','Requests'], Object.entries(r.agents)) + freq('Agent',r.userAgents)],
      ['Referer hosts',freq('Hostname',r.referers)],
      [`Malformed lines · ${r.malformed}`, `<p class="note">${r.badTimestamps} invalid timestamps. Showing up to five excerpts.</p>` +
        table(['Excerpt','Line'],r.examples.map(i => [mono(i.text), i.line]))]
    ]
    $('details').innerHTML = more.map(([title,body]) => `<details><summary>${title}</summary>${body}</details>`).join('')
  }

  function showRows() {
    const search = $('search').value.toLowerCase()
    const filtered = detail.rows.filter(row => row.join(' ').toLowerCase().includes(search))
    $('dialog-table').innerHTML = table(detail.headers, filtered.map(row => row.map(esc)))
    $('dialog-table').scrollTop = 0
  }
  document.querySelector('.tables').addEventListener('click', e => {
    const id = e.target.closest('[data-view]')?.dataset.view
    if (!id) return
    const all = p.analyze($('log-input').value, { ...result.options, format:result.format, top:Math.max(1,result.requests) })
    const rows = all[id]
    if (id === 'slowest') detail = {
      headers:['UTC','Method','Path','Status','Duration','IP','Slow'],
      rows:rows.map(i => [p.iso(i.ts),i.method,i.path,i.status,p.ms(i.duration),i.ip,i.slow ? 'Yes' : 'No'])
    }
    else if (id === 'clusters') detail = {
      headers:['Status','Path','Count','Example'], rows:rows.map(i => [i.status,i.path,i.count,i.samplePath])
    }
    else detail = {
      headers:[id === 'ips' ? 'Client IP' : 'Path','Requests','Share','Errors',...(id === 'ips' ? ['Volume'] : [])],
      rows:rows.map(i => [i.key,i.count,p.pct(i.count * 100 / all.requests),i.errors,...(id === 'ips' ? [i.flagged ? 'High' : 'Normal'] : [])])
    }
    $('detail-title').textContent = groups[id][0]
    $('search').value = ''
    showRows()
    $('detail-dialog').showModal()
    $('search').focus()
  })
  $('search').addEventListener('input', showRows)
  $('close-dialog').onclick = () => $('detail-dialog').close()
  $('detail-dialog').onclose = () => { detail = null; $('dialog-table').replaceChildren() }

  function toast(text) {
    $('toast').textContent = text
    $('toast').hidden = false
    clearTimeout(messageTimer)
    messageTimer = setTimeout(() => { $('toast').hidden = true }, 3000)
  }

  function closeMenus() {
    for (const button of [$('load-sample'),$('export')]) {
      button.setAttribute('aria-expanded','false')
      $(button.getAttribute('aria-controls')).hidden = true
    }
  }
  for (const button of [$('load-sample'),$('export')]) {
    const menu = $(button.getAttribute('aria-controls'))
    button.onclick = () => {
      const open = menu.hidden
      closeMenus()
      menu.hidden = !open
      button.setAttribute('aria-expanded',String(open))
    }
    menu.addEventListener('click', () => { closeMenus(); button.focus() })
  }
  document.addEventListener('click', e => { if (!e.target.closest('.dropdown')) closeMenus() })
  document.addEventListener('focusin', e => { if (!e.target.closest('.dropdown')) closeMenus() })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const button = document.querySelector('.dropdown [aria-expanded="true"]')
      if (button) { closeMenus(); button.focus() }
    }
  })

  function fold(value) {
    $('input-panel').classList.toggle('folded', value)
    $('input-toggle').setAttribute('aria-expanded',String(!value))
    $('input-toggle').querySelector('span').textContent = value ? 'Edit input' : 'Collapse'
  }
  $('input-toggle').onclick = () => fold(!$('input-panel').classList.contains('folded'))
  narrow.addEventListener('change', () => fold(narrow.matches && !!result?.requests))

  function applyTheme(theme) {
    const dark = theme === 'dark'
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    $('theme-toggle').setAttribute('aria-pressed',String(dark))
    $('theme-toggle').innerHTML = icon(dark ? 'sun' : 'moon')
  }
  let preference
  try { preference = localStorage.getItem('logprism-theme') } catch { /* Some file viewers disable storage. */ }
  applyTheme(params.get('theme') || preference)
  $('theme-toggle').onclick = () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')
    try { localStorage.setItem('logprism-theme',document.documentElement.dataset.theme) } catch { /* Session only. */ }
  }

  function analyze(collapse = false) {
    clearTimeout(timer)
    if (!$('inputs').checkValidity()) return
    try {
      const input = $('log-input').value
      result = p.analyze(input, {
        format:$('inputs').elements.format.value,
        top:$('top').valueAsNumber, slow:$('slow').valueAsNumber, ipThreshold:$('ip-threshold').valueAsNumber
      })
      $('source').textContent = source
      $('line-count').textContent = `${total(result.totalLines)} ${result.totalLines === 1 ? 'line' : 'lines'}`
      $('detected').textContent = input ? (result.format === 'nginx' ? 'Nginx' : 'JSONL') : ''
      $('clear').disabled = !input
      $('copy').disabled = $('export').disabled = !input
      renderOverview(result)
      renderTables(result)
      if (collapse && narrow.matches && result.requests) fold(true)
      if (collapse && !result.requests) toast(input ? 'No valid requests. Check the format and skipped lines.' : 'Open a file or paste log lines to analyze.')
    } catch (error) { toast(error.message) }
  }
  function schedule(collapse = false) {
    clearTimeout(timer)
    $('copy').disabled = $('export').disabled = true
    timer = setTimeout(() => analyze(collapse), 180)
  }
  function load(text, name, auto = true) {
    source = name
    $('log-input').value = text
    $('log-input').scrollTop = 0
    $('inputs').elements.format.value = 'auto'
    $('source').textContent = source
    if (auto) schedule(true)
    else analyze(true)
  }
  function sample(type, auto) {
    load(window.sampleLog(type), type === 'jsonl' ? 'access-jsonl.jsonl' : 'access-nginx.log', auto)
  }
  $('sample-nginx').onclick = () => sample('nginx')
  $('sample-jsonl').onclick = () => sample('jsonl')
  $('open-file').onclick = () => $('local-file').click()
  $('local-file').onchange = () => {
    const file = $('local-file').files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => load(reader.result,file.name)
    reader.onerror = () => toast('Unable to read this file. Choose a readable text log.')
    reader.readAsText(file)
    $('local-file').value = ''
  }
  $('inputs').onsubmit = e => {
    e.preventDefault()
    analyze(true)
    if (result.requests) toast(`Analyzed ${total(result.requests)} requests`)
  }
  $('inputs').oninput = e => {
    if (e.target === $('log-input')) source = e.target.value ? 'Pasted log' : 'Paste access log'
    schedule()
  }
  $('clear').onclick = () => {
    $('log-input').value = ''
    source = 'Paste access log'
    analyze()
    $('log-input').focus()
  }
  function download(format) {
    const html = format === 'html'
    const content = (html ? p.htmlReport : p.markdown)(result,{source})
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([content], {type: html ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8'}))
    link.download = 'logprism.' + format
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  }
  $('download-html').onclick = () => download('html')
  $('download-md').onclick = () => download('md')
  $('copy').onclick = async () => {
    const text = p.markdown(result,{source})
    try {
      await navigator.clipboard.writeText(text)
      toast('Summary copied')
    } catch {
      const box = document.createElement('textarea')
      box.value = text
      box.className = 'sr-only'
      document.body.append(box)
      box.select()
      const copied = document.execCommand('copy')
      box.remove()
      $('copy').focus()
      toast(copied ? 'Summary copied' : 'Clipboard unavailable. Download Markdown instead.')
    }
  }
  if (/^\d+$/.test(params.get('slow')) && Number.isSafeInteger(Number(params.get('slow')))) $('slow').value = params.get('slow')
  sample(params.get('sample') === 'jsonl' ? 'jsonl' : 'nginx', false)
})()
