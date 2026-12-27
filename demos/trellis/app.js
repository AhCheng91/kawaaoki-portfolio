(() => {
  'use strict'
  const L = window.TrellisLogic
  const $ = id => document.getElementById(id)
  const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
  const paths = {
    board: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2z M9 3v18 M15 3v18',
    chart: 'M3 3v16q0 2 2 2h16 M6.5 7l5 5 4-3 5 6',
    transfer: 'M3 7h17l-4-4m4 4-4 4M21 17H4l4-4m-4 4 4 4',
    drive: 'M3 12l3-8h12l3 8v6q0 2-2 2H5q-2 0-2-2z M3 12h18M7 16h.1M11 16h.1',
    check: 'M4 12l5 5L20 6', down: 'M6 9l6 6 6-6', plus: 'M5 12h14M12 5v14',
    sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
    moon: 'M21 14a9 9 0 0 1-11-11 9.2 9.2 0 1 0 11 11Z',
    system: 'M3 4h18v13H3z M8 21h8m-4-4v4',
    search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
    filter: 'M3 7h4m5 0h9M3 17h9m5 0h4M7 7a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0M12 17a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0',
    flag: 'M5 22V4c5-5 10 4 15-1v11c-5 5-10-4-15 1',
    calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2z M3 10h18M8 3v4m8-4v4',
    expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    cards: 'M4 7h12a1 1 0 0 1 1 1v12H4z M8 3h13v13M7 11h6m-6 4h3',
    capacity: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1',
    speed: 'M3 17a10 10 0 1 1 18 0M12 14l5-6M5 9l1 1m6-5v2m7 6h1M4 13h1M11 15a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
    clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
    density: 'M3 6h18M3 12h18M3 18h18', x: 'M6 6l12 12M6 18 18 6',
    edit: 'M4 16 16 4q1.5-1.5 3 0l1 1q1.5 1.5 0 3L8 20l-5 1zM14 6l4 4',
    trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    copy: 'M8 8h13v13H8zM4 16H3V3h13v1',
    right: 'M4 12h16m-7-7 7 7-7 7', left: 'M20 12H4m7-7-7 7 7 7',
    up: 'M12 20V4m-7 7 7-7 7 7', below: 'M12 4v16m-7-7 7 7 7-7',
    upload: 'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
    download: 'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
    reset: 'M3 5v6h6m-6 0a9 9 0 1 1 2 7',
    points: 'M12 2l9 10-9 10-9-10z', warning: 'M12 3 2 21h20zM12 9v5m0 3v.1',
    tag: 'M3 3h9l9 9-9 9-9-9zM8 8h.1',
    urgent: 'M5 12l7-7 7 7M5 19l7-7 7 7'
  }
  function icon(name, size = 18) {
    const shape = name === 'more' ? [5,12,19].map(x => `<circle cx="${x}" cy="12" r="1.7" fill="currentColor" stroke="none"/>`).join('')
      : `<path d="${paths[name]}"/>`
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shape}</svg>`
  }
  document.querySelectorAll('[data-icon]').forEach(el => el.replaceWith(demoNodes(icon(el.dataset.icon))))
  function avatar(name) {
    const i = L.people.indexOf(name)
    if (i === -1) return `<span class="initials" title="${esc(name || 'Unassigned')}">${esc(name ? name.split(' ').map(w => w[0]).join('').slice(0,2) : '–')}</span>`
    const [wall, skin, hair, shirt] = [
      ['#a3dbce','#dd956c','#302134','#325870'], ['#ffcfad','#ffca9f','#302331','#c15038'],
      ['#b9d6ff','#ffc49b','#874331','#315192'], ['#e0c6f9','#b96a48','#261a2c','#f7ab4c'],
      ['#f7d68f','#8f4d36','#261c24','#347666']
    ][i]
    const hairline = [
      'M9 19Q6 9 11 8Q12 2 19 4Q32 0 31 17L28 15Q28 9 23 12Q17 15 13 12L11 19',
      'M8 20Q5 5 19 4Q33 4 32 20Q26 18 21 10Q19 15 8 20',
      'M10 19Q6 13 10 9L8 5Q13 7 18 4Q30 0 31 10L29 19L27 12Q21 16 14 12L11 19',
      'M8 20Q4 4 20 4Q31 3 32 18Q25 17 23 10Q18 15 11 16L10 21',
      'M9 18Q5 15 8 12Q6 8 11 7Q11 3 16 4Q20 0 24 4Q29 3 30 8Q35 10 30 19L28 13L13 12L11 18'
    ][i]
    return `<svg class="avatar" role="img" aria-label="${esc(name)}" viewBox="0 0 40 40">
      <title>${esc(name)}</title><rect width="40" height="40" fill="${wall}"/>
      ${i === 1 || i === 3 ? `<path fill="${hair}" d="M8 14Q8 4 20 4Q32 4 32 17L35 33H4Z"/>` : ''}
      ${i === 3 ? '<circle fill="#261a2c" cx="13" cy="7" r="6"/>' : ''}
      <path fill="${shirt}" d="M3 41Q5 30 20 30Q35 30 37 41Z"/>
      <path fill="${skin}" d="M16 24h8v8q-4 6-8 0z"/><ellipse cx="20" cy="30" rx="4" ry="1.6" opacity=".15"/>
      <g fill="${skin}"><ellipse cx="20" cy="19" rx="10" ry="11.5"/><circle cx="10" cy="20" r="2.5"/><circle cx="30" cy="20" r="2.5"/></g>
      <path fill="${hair}" d="${hairline}"/>
      ${i === 2 || i === 4 ? `<path fill="${hair}" d="M10 20Q14 25 20 24Q26 25 30 20Q29 31 20 31Q11 31 10 20" opacity=".85"/>` : ''}
      <g fill="#301d20"><circle cx="16" cy="19.4" r="1.15"/><circle cx="24" cy="19.4" r="1.15"/></g>
      <path fill="none" stroke="${i===2||i===4?'white':'#772e2a'}" stroke-width="1.2" stroke-linecap="round" d="M18 25q2 2 4 0"/>
      ${i === 0 || i === 4 ? '<g stroke="#332337" stroke-width="1.3" fill="none"><circle cx="15.5" cy="19.5" r="3.4"/><circle cx="24.5" cy="19.5" r="3.4"/><path d="M19 19h2"/></g>' : ''}
    </svg>`
  }
  const params = new URLSearchParams(location.search)
  const demo = params.get('demo') === '1'
  const today = L.validDate(params.get('date')) && params.get('date') < '9999-11-30' && params.get('date') > '1000-02-01' ? params.get('date') : L.localDate()
  const store = L.storage({ getItem: k => localStorage.getItem(k), setItem: (k,v) => localStorage.setItem(k,v), removeItem: k => localStorage.removeItem(k) })
  const sample = () => L.sample(today, params.get('sprint') === 'done')
  const state = demo ? { ...sample(), theme: 'system' } : store.load(sample())
  let { board, sprint, theme } = state
  if (L.themes.includes(params.get('theme'))) theme = params.get('theme')
  let saved = demo || (!state.recovered && (!state.fresh || store.save(board, sprint)))
  let filters = {}, view = 'board', compact = false, timer
  const matches = () => board.cards.filter(L.predicate(board, filters))
  const modal = $('modal'), popup = $('popup')
  const dateText = (d, year = false) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC', ...(year ? {year:'numeric'} : {}) })
  const num = (n, unit) => n + ' ' + unit + (n === 1 ? '' : 's')
  function toast(msg) {
    clearTimeout(timer)
    $('toast').textContent = msg
    $('toast').classList.add('on')
    timer = setTimeout(() => $('toast').classList.remove('on'), 3300)
  }
  function persist() {
    saved = demo || store.save(board, sprint)
    if (!saved) toast('Storage unavailable. Export JSON to keep your changes.')
  }
  function commit(result, msg) {
    board = result
    persist()
    render()
    if (saved && msg) toast(msg)
  }
  const media = matchMedia('(prefers-color-scheme: dark)')
  function applyTheme() {
    const current = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
    document.documentElement.dataset.theme = current
    $('theme').replaceChildren(demoNodes(icon(current === 'dark' ? 'moon' : 'sun', 20)))
    $('theme').title = 'Theme: ' + theme
  }
  media.addEventListener('change', applyTheme)
  function miniature(action, glyph, title, extra = '') {
    return `<button type="button" class="square" data-action="${action}" aria-label="${esc(title)}" title="${esc(title)}" ${extra}>${icon(glyph)}</button>`
  }
  function phase() {
    const r = L.range(sprint, today)
    const timing = r.status === 'Planned' ? 'Starts in ' + num(L.diff(today, sprint.start), 'day') : r.status === 'Ended' ? 'Period ended' : r.left ? num(r.left, 'day') + ' left' : 'Last day'
    return `<div class="phase"><span class="flag">${icon('flag', 19)}</span><h2>${esc(sprint.name)}</h2><span class="pill ${r.status}">${r.status}</span></div>
      <div class="dates">${icon('calendar',15)} ${dateText(sprint.start)} – ${dateText(r.end)} <b>·</b> ${timing}</div>`
  }
  function progress(st) {
    return `<div class="progressText"><span><strong>${st.done}</strong> of ${st.total} pts complete</span><strong>${st.percent}%</strong></div>
      <div class="track"><div style="width:${st.percent}%"></div></div>`
  }
  function metrics(st) {
    const vel = L.velocity(board, sprint, today)
    return [['cards','Sprint cards',st.count], ['capacity','Capacity', sprint.capacity + ' pts'],
      ['speed','Velocity', vel === null ? '—' : vel + ' pts/wk'], ['clock','Overdue', st.overdue]]
  }
  function chartFrame(large = false) {
    return `<div class="chart ${large ? 'large panel' : ''}">
      <div class="chartHead"><h3>${large ? 'Sprint burndown' : 'Burndown'}</h3>
        <div class="legend"><span>Actual</span><span>Ideal</span>${large ? '<span>Weekend</span>' : ''}</div>
        ${large ? '' : miniature('sprint','expand','View sprint details','data-testid="open-sprint"')}</div>
      <div id="plot" data-testid="burndown"></div></div>`
  }
  function drawPlot() {
    const el = document.querySelector('[data-testid=burndown]')
    if (!el) return
    const values = L.burndown(board, sprint, today)
    if (!values.length) {
      el.replaceChildren(demoNodes('<p class="empty">Move cards out of Backlog to see the burndown.</p>'))
      return
    }
    const w = el.clientWidth, h = el.clientHeight
    const big = view === 'sprint', pad = big ? 39 : 27, top = 10, base = h - (big ? 32 : 22)
    const days = values.length - 1, dx = (w - pad - 22) / days
    const peak = Math.max(1,...values.map(v => Math.max(v.ideal,v.actual)))
    const count = Math.min(peak, big && peak > 50 ? 5 : 4)
    const max = Math.ceil(peak / count) * count
    const x = i => pad + dx*i, y = v => base - (base-top)*v/max
    const labelEvery = [1,2,4,7,14].find(n => dx * n > (big ? 65 : 50)) || 14
    const actual = values.filter(v => v.actual !== null)
    const line = actual.map(v => x(v.day) + ',' + y(v.actual)).join(' ')
    const title = v => (v.day ? dateText(v.date) : 'Start') + ' · Ideal ' + Math.round(v.ideal*10)/10 + (v.actual === null ? '' : ' · Actual ' + v.actual)
    el.replaceChildren(demoNodes(`<svg width="${w}" height="${h}" role="img" aria-label="Points remaining by sprint day. ${actual.map(title).join('. ')}">
      <defs>
        <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--line)" stop-opacity=".22"/><stop offset="1" stop-color="var(--line)" stop-opacity=".015"/></linearGradient>
        <pattern id="shade" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="var(--muted)" opacity=".13"/></pattern>
      </defs>
      ${values.filter(v => v.weekend).map(v => `<rect x="${x(v.day-1)}" y="${top}" width="${dx}" height="${base-top}" fill="url(#shade)"/>`).join('')}
      ${Array.from({length: count+1}, (_,i) => {
        const n = i * max/count
        return `<path d="M${pad} ${y(n)}H${x(days)}" stroke="var(--border)" stroke-dasharray="${i ? '3 3' : 'none'}"/><text x="${pad-9}" y="${y(n)+4}" text-anchor="end">${n}</text>`
      }).join('')}
      ${values.filter(v => !(v.day % labelEvery) && days-v.day >= labelEvery || v.day === days).map(v =>
        `<text text-anchor="middle" x="${x(v.day)}" y="${h-4}">${v.day ? dateText(v.date) : 'Start'}</text>`).join('')}
      <path d="M${x(0)} ${y(values[0].ideal)}L${x(days)} ${base}" stroke="var(--ideal)" stroke-width="1.7" stroke-dasharray="5 5"/>
      ${actual.length ? `<polygon fill="url(#fill)" points="${pad},${base} ${line} ${x(actual.at(-1).day)},${base}"/>
      <polyline fill="none" stroke="var(--line)" stroke-width="${big ? 3.2 : 2.6}" stroke-linejoin="round" points="${line}"/>` : ''}
      ${actual.map(v => `<circle cx="${x(v.day)}" cy="${y(v.actual)}" r="${big?4:3}" fill="var(--paper)" stroke="var(--line)" stroke-width="2"><title>${title(v)}</title></circle>`).join('')}
      ${values.map(v => `<rect x="${x(v.day)-dx/2}" y="0" width="${dx}" height="${base+4}" fill="transparent"><title>${title(v)}</title></rect>`).join('')}
    </svg>`))
  }
  const observer = new ResizeObserver(drawPlot)
  function sprintHTML(st) {
    const r = L.range(sprint,today)
    const data = metrics(st)
    return `<div class="heading"><div>${phase()}</div><button class="btn primary" data-action="editSprint" data-testid="edit-sprint">${icon('edit')}Edit sprint</button></div>
      <div class="stats">${[data[0], ['points','Total points',st.total], ['check','Done points',st.done], ['capacity','Complete',st.percent+'%'], data[3]].map(([glyph,title,value]) => `<div class="panel"><span>${icon(glyph)}${title}</span><strong>${value}</strong></div>`).join('')}</div>
      <div class="detailGrid">${chartFrame(true)}<div class="panel details"><h3>Sprint plan</h3>
      ${[['Start date',dateText(sprint.start,true)],['End date',dateText(r.end,true)],['Duration',num(sprint.weeks,'week')],['Working days',r.working],['Capacity',data[1][2]],['Velocity',data[2][2]]].map(([name,value]) => `<div>${name}<strong>${value}</strong></div>`).join('')}
      <section>${progress(st)}</section></div></div>
      <p class="hint">All lanes except Backlog count toward the sprint. Weekend shading marks Saturdays and Sundays. Velocity is based on points completed during this sprint.</p>`
  }
  function tag(label) {
    const rgb = label.color.slice(1).match(/../g).map(v=>parseInt(v,16))
    const pale = rgb[0]*.21 + rgb[1]*.72 + rgb[2]*.07 > 150
    return `<span class="tag" style="--color:${label.color};--mix:${pale?'42%':'80%'}">${esc(label.name)}</span>`
  }
  function priority(value) {
    const level = L.priorities.indexOf(value) + 1
    return `<span class="priority level${level}" role="img" aria-label="${value} priority" title="${value} priority">${level === 4 ? icon('urgent',17) : [1,2,3].map(n => `<i class="${n>level?'dim':''}"></i>`).join('')}</span>`
  }
  function cardHTML(c) {
    const late = L.overdue(c,today)
    return `<article class="card ${c.completedAt?'complete':''}" draggable="true" data-card="${c.id}" data-testid="card" data-action="editCard">
      <div class="cardTop"><div class="tags">${c.labels.map(id => tag(L.get(board.labels,id))).join('')}</div>
        ${priority(c.priority)}${miniature('cardMenu','more','Actions for '+c.title,'data-testid="card-menu" aria-expanded="false"')}</div>
      <button class="cardTitle" data-testid="card-title">${esc(c.title)}</button>
      <div class="cardFoot">
        ${c.due?`<span class="due ${late?'late':''}" title="${late?'Overdue':'Due'} ${c.due}">${icon('calendar',14)}${dateText(c.due)}</span>`:''}
        <span class="points" title="${num(c.points,'story point')}">${icon('points',13)}${c.points}</span>
        ${avatar(c.assignee)}
      </div></article>`
  }
  function laneHTML(lane, visible) {
    const s = L.laneStats(board, lane.id)
    const cards = visible.filter(c => c.lane === lane.id)
    const type = lane.role === 'active' && lane.id === 'lane2' ? 'progress' : lane.role
    return `<section class="lane ${s.over?'excess':''}" data-lane="${lane.id}" data-testid="lane" aria-label="${esc(lane.name)}">
      <div class="laneHead">
        <span class="marker ${type}">${type==='done'?icon('check',13):''}</span>
        <h2><button data-action="renameLane" title="Rename ${esc(lane.name)}">${esc(lane.name)}</button></h2>
        <span class="count" title="${lane.limit?'Work in progress limit: '+lane.limit:num(s.count,'card')}">${s.count}${lane.limit?' / '+lane.limit:''}</span>
        <span class="lanePoints">${s.points} pts</span>
        ${miniature('new','plus','New card in '+lane.name,'data-testid="lane-add"')}
        ${miniature('laneMenu','more','Options for '+lane.name,'data-testid="lane-menu" aria-expanded="false"')}
      </div>
      ${s.over?`<div class="limit">${icon('warning',15)}WIP limit exceeded by ${s.count-lane.limit}</div>`:''}
      <div class="stack">${cards.map(cardHTML).join('') || `<div class="empty">${s.count?'No matching cards':'Drop cards here'}</div>`}</div>
      <button class="addMore" data-action="new">${icon('plus',16)}Add card</button></section>`
  }
  function drawLanes() {
    const visible = matches()
    $('lanes').replaceChildren(demoNodes(board.lanes.map(l => laneHTML(l,visible)).join('')))
    $('showing').replaceChildren(demoNodes(`Showing <b>${visible.length}</b> of <b>${board.cards.length}</b> cards`))
    $('hide').checked = !!filters.hide
    const chips = []
    for (const [name, value] of Object.entries(filters)) {
      if (!value || name === 'labels') continue
      chips.push([name, name === 'hide' ? 'Hide done' : value === '_none' ? 'Unassigned' : value])
    }
    for (const id of filters.labels || []) chips.push(['label.'+id, L.get(board.labels,id).name])
    $('chips').replaceChildren(demoNodes(chips.length ? chips.map(([id, text]) =>
      `<button data-action="removeFilter" data-id="${id}"><span>${esc(text)}</span>${icon('x',14)}</button>`).join('') +
      '<button data-action="clear" data-testid="clear-filters">Clear filters</button>' : ''))
    $('filterButton').classList.toggle('chosen', !!(filters.labels?.length || filters.priority || filters.assignee))
    $('team').replaceChildren(demoNodes(L.people.slice(1).map(name => `<button data-action="member" data-name="${name}" title="Filter by ${name}" aria-pressed="${filters.assignee === name}">${avatar(name)}</button>`).join('')))
  }
  function render() {
    hidePopup()
    document.title = board.name + ' · Trellis'
    const planning = view === 'sprint'
    $('boardTab').setAttribute('aria-pressed', !planning)
    $('sprintTab').setAttribute('aria-pressed', planning)
    $('boardView').hidden = planning
    $('sprintView').hidden = !planning
    $('status').replaceChildren(demoNodes(icon('drive',16) + (demo ? 'Demo mode' : saved ? 'Saved locally' : 'Memory only')))
    const st = L.stats(board,today)
    observer.disconnect()
    $('overview').replaceChildren(demoNodes(''))
    $('sprintView').replaceChildren(demoNodes(''))
    if (planning) $('sprintView').replaceChildren(demoNodes(sprintHTML(st)))
    else {
      $('boardName').replaceChildren(demoNodes(`<span>${esc(board.name)}</span>${icon('down',20)}`))
      $('overview').replaceChildren(demoNodes(`<div class="summary">${phase()}${progress(st)}</div>
        <div class="metrics">${metrics(st).map(([glyph,title,value]) => `<div>${icon(glyph,16)}${title}<strong class="${glyph==='clock'&&value?'late':''}">${value}</strong></div>`).join('')}</div>
        ${chartFrame()}`))
      drawLanes()
    }
    drawPlot()
    observer.observe(document.querySelector('[data-testid=burndown]'))
  }
  let opener, context, onSave, anchor
  function hidePopup(focus = false) {
    popup.hidden = true
    popup.replaceChildren()
    if (opener) {
      opener.setAttribute('aria-expanded','false')
      if (focus) opener.focus({preventScroll:true})
      opener = null
    }
  }
  function showPopup(button, html, wide = false) {
    hidePopup()
    opener = button
    button.setAttribute('aria-expanded','true')
    popup.replaceChildren(demoNodes(html))
    popup.className = wide ? 'wide' : ''
    popup.hidden = false
    const box = button.getBoundingClientRect()
    anchor = box
    const x = Math.max(8, Math.min(innerWidth - popup.offsetWidth - 8, box.right - popup.offsetWidth))
    const y = box.bottom + 7
    popup.style.left = x + 'px'
    popup.style.top = Math.max(8,y + popup.offsetHeight < innerHeight - 8 ? y : Math.min(innerHeight - popup.offsetHeight - 8,box.top - popup.offsetHeight - 6)) + 'px'
    popup.querySelector('button:enabled, input, select')?.focus({ preventScroll: true })
  }
  function menu(button, items) {
    showPopup(button, items.map(item => {
      if (!item) return '<hr>'
      const [action,label,glyph,disabled,extra=''] = item
      return `<button data-action="${action}" data-testid="${action}" ${disabled?'disabled':''} ${extra} class="${glyph==='trash'?'danger':''}">${icon(glyph,16)}${label}</button>`
    }).join(''))
  }
  function options(items, selected) {
    return items.map(item => {
      const [v,label] = Array.isArray(item) ? item : [item,item]
      return `<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(label)}</option>`
    }).join('')
  }
  function select(name,title,items,value) {
    return `<label>${title}<select name="${name}" data-testid="${name}">${options(items,value)}</select></label>`
  }
  function field(name,label,value,attrs='') {
    const input = `<input name="${name}" data-testid="${name}" value="${esc(value)}" ${attrs}>`
    return `<label>${label}${attrs.includes('type="date"') ? '<span class="dateInput">'+input+icon('calendar',17)+'</span>' : input}</label>`
  }
  const btn = (action,label,style='') => `<button class="btn ${style}" type="button" data-action="${action}" data-testid="${action}">${label}</button>`
  function dialog(title,html,saveLabel,save,destructive=false,extra='') {
    $('dialogTitle').textContent = title
    $('fields').replaceChildren(demoNodes(html))
    $('error').textContent = ''
    $('actions').replaceChildren(demoNodes(extra + (save ? btn('cancel','Cancel') + `<button class="btn ${destructive?'remove':'primary'}" data-testid="save" type="submit">${saveLabel}</button>` : btn('cancel','Close'))))
    onSave = save
    if (!modal.open) modal.showModal()
    modal.scrollTop = 0
    modal.querySelector('[autofocus], #fields input:not([type=hidden]), #fields select, footer button')?.focus()
  }
  $('editor').onsubmit = e => {
    e.preventDefault()
    try {
      const form = new FormData(e.target)
      if (onSave && onSave(Object.fromEntries(form), form) !== false) modal.close()
    } catch (err) { $('error').textContent = err.message }
  }
  function confirmAction(title,description,action,save) {
    dialog(title,`<p>${esc(description)}</p>`,action,save,true)
  }
  function checks(labels,selected=[]) {
    return labels.map(l => `<label class="pick"><input type="checkbox" name="labels" value="${l.id}" ${selected.includes(l.id)?'checked':''}>${tag(l)}</label>`).join('')
  }
  function filterPanel(button) {
    showPopup(button,`<form id="filterForm">
      <h3>Filter cards</h3>
      ${select('priority','Priority',[['','All priorities'],...L.priorities],filters.priority)}
      ${select('assignee','Assignee',[['','Everyone'],['_none','Unassigned'],...L.assignees(board)],filters.assignee)}
      ${board.labels.length?`<fieldset><legend>Labels · match any</legend><div class="choices">${checks(board.labels,filters.labels)}</div></fieldset>`:''}
      <footer>${btn('clear','Clear filters')}<button type="submit" class="btn primary" data-testid="apply-filters">Apply filters</button></footer>
    </form>`,true)
    popup.querySelector('form').onsubmit = e => {
      e.preventDefault()
      const f = new FormData(e.target)
      filters = { ...filters, priority:f.get('priority'),assignee:f.get('assignee'),labels:f.getAll('labels') }
      hidePopup(true)
      drawLanes()
    }
  }
  const laneOptions = () => board.lanes.map(l => [l.id,l.name])
  const colors = value => `<div class="colors"><input type="color" name="color" value="${value}" aria-label="Label color">${L.palette.map(c => `<button type="button" data-action="color" data-color="${c}" style="background:${c}" aria-label="Use ${c}"></button>`).join('')}</div>`
  let draft
  function cardEditor(id,lane) {
    draft = board
    const c = id ? L.get(board.cards,id) : {title:'',lane:lane || board.lanes[0].id,notes:'',labels:[],priority:'Medium',points:0,due:'',assignee:''}
    dialog(id?'Edit card':'New card',`
      ${field('title','Title',c.title,'autofocus required maxlength="200" placeholder="Card title"')}
      <div class="grid">${select('lane','Lane',laneOptions(),c.lane)}${select('priority','Priority',L.priorities,c.priority)}
      ${select('assignee','Assignee',[['','Unassigned'],...L.assignees(board)],c.assignee)}
      ${select('points','Story points',L.estimates,c.points)}
      ${field('due','Due date',c.due,'type="date" min="1000-01-01" max="9999-12-31"')}
      <div class="record">${id?'Created '+dateText(c.createdAt,true):''}${c.completedAt?'<br>Completed '+dateText(c.completedAt,true):''}</div></div>
      <fieldset><legend>Labels</legend><div class="choices">${checks(board.labels,c.labels)}</div>
      <details><summary>+ Create label</summary>
        ${field('labelName','Label name','','maxlength="32"')}<div class="labelEntry">${colors(L.palette[board.labels.length % L.palette.length])}${btn('attach','Add')}</div>
      </details></fieldset>
      <label>Notes<textarea name="notes" maxlength="20000" rows="3" placeholder="Add details or context...">${esc(c.notes)}</textarea></label>`,
    id?'Save changes':'Create card',(v,f) => {
      if ($('fields').querySelector('details').open && v.labelName.trim()) {
        attachLabel()
        f = new FormData($('editor'))
      }
      const fields = {...v, labels:f.getAll('labels'),points:Number(v.points)}
      const updated = id?L.editCard(draft,id,fields,today):L.addCard(draft,fields,today)
      const card = id ? L.get(updated.cards,id) : updated.cards.at(-1)
      const hidden = !L.predicate(updated,filters)(card)
      commit(updated,(id?'Card updated':'Card created')+(hidden?' · Hidden by filters':''))
      if (!hidden && !id) reveal(card.id)
    })
  }
  function attachLabel() {
    const name = $('editor').elements.labelName
    draft = L.saveLabel(draft,null,name.value,$('editor').elements.color.value)
    const current = new FormData($('editor')).getAll('labels')
    $('fields').querySelector('.choices').replaceChildren(demoNodes(checks(draft.labels,[...current,draft.labels.at(-1).id])))
    name.value = ''
    $('fields').querySelector('details').open = false
    $('error').textContent = ''
  }
  function editSprint() {
    dialog('Edit sprint',`${field('name','Sprint name',sprint.name,'required maxlength="60"')}
      <div class="grid">${field('start','Start date',sprint.start,'type="date" min="1000-01-01" max="9999-12-01" required')}
      ${select('weeks','Duration',[1,2,3,4].map(n=>[n,num(n,'week')]),sprint.weeks)}</div>
      <p></p>${field('capacity','Capacity in points',sprint.capacity,'type="number" min="0" max="99999" required')}`,
      'Save sprint',v => {
        sprint = L.checkSprint({...v,weeks:+v.weeks,capacity:+v.capacity})
        commit(board,'Sprint updated')
      })
    const update = () => {
      const form = $('editor').elements
      try {
        const r = L.range({...sprint,start:form.start.value,weeks:+form.weeks.value},today)
        $('fields').querySelector('p').textContent = 'Ends '+dateText(r.end,true)+' · '+r.working+' working days'
      } catch { $('fields').querySelector('p').textContent = 'Choose a valid start date.' }
    }
    $('fields').oninput = update
    update()
  }
  modal.addEventListener('close',() => { $('fields').oninput = null })
  function editLane(id) {
    const l = id ? L.get(board.lanes,id) : {name:'',limit:null,role:'active'}
    dialog(id?'Lane settings':'Add lane',field('name','Lane name',l.name,'required maxlength="50"') +
      field('limit','WIP limit (optional)',l.limit ?? '','type="number" min="1" max="9999" placeholder="No limit"') +
      select('role','Sprint role',[['active','Active work'],['backlog','Backlog · outside sprint'],['done','Done · completed']],l.role) +
      '<p>Only one lane can hold each special role. Assigning Backlog or Done turns the previous holder into active work and updates completion dates.</p>',
      id?'Save changes':'Add lane',v => {
        const limit = v.limit ? +v.limit : null
        const next = id ? board : L.addLane(board,v.name,limit)
        commit(L.editLane(next,id||next.lanes.at(-1).id,{name:v.name,role:v.role,limit},today),id?'Lane updated':'Lane added')
        if (!id) $('lanes').scrollLeft = $('lanes').scrollWidth
      })
  }
  function renameLane(button,id) {
    const input = document.createElement('input')
    input.value = L.get(board.lanes,id).name
    input.maxLength = 50
    input.dataset.testid = 'lane-name'
    input.setAttribute('aria-label','Lane name')
    button.replaceWith(input)
    input.focus()
    input.select()
    let cancelled = false
    input.onkeydown = e => {
      if (e.key === 'Escape') cancelled = true
      if (cancelled || e.key === 'Enter') { e.preventDefault(); input.blur() }
    }
    input.onblur = () => {
      if (cancelled || input.value === L.get(board.lanes,id).name) return input.replaceWith(button)
      try { commit(L.editLane(board,id,{name:input.value},today),'Lane renamed') }
      catch (err) { toast(err.message); input.replaceWith(button) }
    }
  }
  function clearFilters() {
    filters = {}
    $('query').value = ''
  }
  function replace(data) {
    clearFilters()
    sprint = data.sprint
    $('lanes').scrollLeft = 0
    commit(data.board,'Board loaded')
  }
  function download(format) {
    const csv = format === 'csv'
    const file = new Blob([csv?L.exportCSV(board):L.exportJSON(board,sprint)],{type:csv?'text/csv;charset=utf-8':'application/json'})
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = 'trellis-'+today+'.'+format
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href),5000)
  }
  $('file').onchange = async e => {
    const file = e.target.files[0]
    if (!file) return
    const json = e.target.accept === '.json'
    e.target.value = ''
    try {
      const raw = await file.text()
      if (json) {
        const result = L.importJSON(raw)
        confirmAction('Replace this board?', 'Restore “'+result.board.name+'” with '+num(result.board.cards.length,'card')+' and its sprint settings? This replaces all current data for the board.', 'Restore backup',() => replace(result))
      } else {
        const result = L.importCSV(board,raw,today)
        const rows = result.skipped.map(r=>`<li>Row ${r.row} · ${esc(r.reason)}</li>`).join('')
        dialog('CSV import', `<p>${num(result.added,'card')} ready to add. ${num(result.skipped.length,'row')} skipped.</p>${rows?'<ul>'+rows+'</ul>':''}`, 'Import cards',
          result.added ? () => commit(result.board,'Cards imported') : null)
      }
    } catch (err) { dialog('Unable to import',`<p>${esc(err.message)}</p>`) }
  }
  function reveal(id) {
    const card = document.querySelector('[data-card="'+id+'"]')
    if (!card) return
    card.querySelector('.cardTitle').focus({preventScroll:true})
    card.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function labelEditor(id) {
    const label = L.get(board.labels,id)
    dialog('Edit label',field('name','Name',label.name,'required maxlength="32"')+colors(label.color),'Save label',
      v => commit(L.saveLabel(board,id,v.name,v.color),'Label saved'),false,btn('deleteLabel','Delete','danger'))
  }
  function action(button) {
    const a = button.dataset.action
    if (opener === button) return hidePopup(true)
    const inMenu = popup.contains(button)
    if (!inMenu && !modal.open) context = {card:button.closest('[data-card]')?.dataset.card,lane:button.closest('[data-lane]')?.dataset.lane}
    const {card,lane} = context
    if (!popup.hidden) hidePopup(true)
    const i = board.lanes.findIndex(l=>l.id===lane)
    switch (a) {
      case 'board': case 'sprint':
        view = a
        render()
        window.scrollTo(0,0)
        break
      case 'theme':
        menu(button,L.themes.map((t,i)=>['mode'+i,t[0].toUpperCase()+t.slice(1),['sun','moon','system'][i],false,`aria-pressed="${theme===t}"`]))
        break
      case 'mode0': case 'mode1': case 'mode2':
        theme = L.themes[+a.at(-1)]
        applyTheme()
        if (!demo && !store.theme(theme)) toast('Theme set for this session')
        break
      case 'files':
        menu(button,[['csvOut','Export cards CSV','download'],['jsonOut','Export JSON backup','download'],null,['csvIn','Import cards CSV','upload'],['jsonIn','Restore JSON backup','upload']])
        break
      case 'csvOut': case 'jsonOut': download(a.slice(0,-3)); break
      case 'csvIn': case 'jsonIn':
        $('file').accept = '.' + a.slice(0,-2)
        $('file').click()
        break
      case 'project':
        menu(button,[['rename','Rename board','edit'],['labels','Manage labels','tag'],null,['sample','Load sample board','reset'],['reset','Clear board','trash']])
        break
      case 'rename':
        dialog('Rename board',field('name','Board name',board.name,'required maxlength="70"'),'Save',v => commit(L.renameBoard(board,v.name),'Board renamed'))
        break
      case 'labels':
        dialog('Manage labels',board.labels.map(l => `<button type="button" class="labelRow" data-action="labelEdit" data-id="${l.id}">${tag(l)}${icon('edit',16)}</button>`).join('')+
          field('name','New label','','required maxlength="32"')+colors(L.palette[0]),'Create label',v => commit(L.saveLabel(board,null,v.name,v.color),'Label created'))
        break
      case 'labelEdit': context.label = button.dataset.id; labelEditor(context.label); break
      case 'deleteLabel':
        confirmAction('Delete label?','This removes the label from all cards.','Delete label',() => {
          filters.labels = filters.labels?.filter(id=>id!==context.label)
          commit(L.deleteLabel(board,context.label),'Label deleted')
        })
        break
      case 'sample': case 'reset':
        confirmAction(a==='sample'?'Load sample board?':'Clear board?', 'This replaces all cards, lanes, labels and sprint settings. Export JSON first to keep a copy.',a==='sample'?'Load sample board':'Clear board',()=>replace(a==='sample'?sample():L.empty(today)))
        break
      case 'member':
        filters.assignee = filters.assignee===button.dataset.name?'':button.dataset.name
        drawLanes()
        break
      case 'filters': filterPanel(button); break
      case 'clear': clearFilters(); drawLanes(); break
      case 'removeFilter': {
        const name = button.dataset.id
        if (name.startsWith('label.')) filters.labels = filters.labels.filter(id=>id!==name.slice(6))
        else delete filters[name]
        $('query').value = filters.text || ''
        drawLanes()
        break
      }
      case 'density':
        compact = !compact
        $('lanes').classList.toggle('compact',compact)
        button.setAttribute('aria-pressed',compact)
        break
      case 'editSprint': editSprint(); break
      case 'new': cardEditor(null,lane); break
      case 'editCard': cardEditor(card); break
      case 'cancel': modal.close(); break
      case 'attach': attachLabel(); break
      case 'color': $('editor').elements.color.value = button.dataset.color; break
      case 'cardMenu': {
        const peers = matches().filter(c=>c.lane===lane)
        menu(button,[['editCard','Edit card','edit'],['duplicate','Duplicate','copy'],null,
          ['moveLeft','Move left','left',!i],['moveRight','Move right','right',i===board.lanes.length-1],
          ['moveUp','Move up','up',peers[0]?.id===card],['moveDown','Move down','below',peers.at(-1)?.id===card],
          null,['deleteCard','Delete card','trash']])
        break
      }
      case 'moveLeft': case 'moveRight': case 'moveUp': case 'moveDown':
        commit(L.nudge(board,card,a.slice(4).toLowerCase(),today,matches()),'Card moved')
        reveal(card)
        break
      case 'duplicate': {
        const result = L.duplicateCard(board,card,today)
        commit(result,'Card duplicated')
        reveal(result.cards.at(-1).id)
        break
      }
      case 'deleteCard':
        confirmAction('Delete card?','Delete “'+L.get(board.cards,card).title+'” and its point history?','Delete card',()=>commit(L.deleteCard(board,card),'Card deleted'))
        break
      case 'addLane': editLane(); break
      case 'laneMenu':
        menu(button,[['renameLane','Rename lane','edit'],['settings','Lane settings & WIP','filter'],null,
          ['laneLeft','Move left','left',!i],['laneRight','Move right','right',i===board.lanes.length-1],null,
          ['deleteLane','Delete lane','trash',board.lanes.length===1]])
        break
      case 'renameLane':
        renameLane(button.closest('.lane')?button:document.querySelector('[data-lane="'+lane+'"] h2 button'),lane)
        break
      case 'settings': editLane(lane); break
      case 'laneLeft': case 'laneRight':
        commit(L.reorderLane(board,lane,i+(a==='laneLeft'?-1:1)),'Lane moved')
        document.querySelector('[data-lane="'+lane+'"] [data-action="laneMenu"]').focus()
        break
      case 'deleteLane': {
        const count = L.cardsIn(board,lane).length
        dialog('Delete lane?',`<p>Remove “${esc(board.lanes[i].name)}” and its lane role? You can reassign roles in Lane settings.</p>`+
          (count ? select('target','What happens to '+num(count,'card')+'?',laneOptions().filter(([id])=>id!==lane).map(([id,name])=>[id,'Move to '+name]).concat([['','Permanently delete these cards']])):''),
          'Delete lane',v=>commit(L.deleteLane(board,lane,v.target||null,today),'Lane deleted'),true)
        break
      }
    }
  }
  document.addEventListener('click',e => {
    const button = e.target.closest('[data-action]')
    if (!button) {
      if (!popup.contains(e.target)) hidePopup()
      return
    }
    try { action(button) }
    catch (err) {
      if (modal.open) $('error').textContent = err.message
      else toast(err.message)
    }
  })
  document.addEventListener('keydown',e=>{
    if (modal.open) return
    if (e.key==='Escape' && !popup.hidden) hidePopup(true)
    if (e.key==='/' && view==='board' && !e.target.closest('input,select,textarea') && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      hidePopup()
      $('query').focus()
    }
    if (!popup.hidden && !popup.classList.contains('wide') && ['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault()
      const list = [...popup.querySelectorAll('button:enabled')]
      list[(list.indexOf(document.activeElement)+(e.key==='ArrowUp'?-1:1)+list.length)%list.length].focus()
    }
  })
  popup.addEventListener('focusout',()=>setTimeout(()=>{
    if (!popup.contains(document.activeElement) && document.activeElement!==opener && !popup.hidden) hidePopup()
  },0))
  window.addEventListener('resize',()=>hidePopup())
  document.addEventListener('scroll',e => {
    if (!opener || popup.contains(e.target)) return
    const r = opener.getBoundingClientRect()
    if (r.x !== anchor.x || r.y !== anchor.y) hidePopup()
  },true)
  $('query').oninput = e => { filters.text = e.target.value; drawLanes() }
  $('hide').onchange = e => { filters.hide = e.target.checked; drawLanes() }
  let dragging,drop
  const lanes = $('lanes')
  function clearDrop() {
    lanes.querySelectorAll('.before,.after,.target').forEach(el=>el.classList.remove('before','after','target'))
    drop = null
  }
  function endDrag() {
    clearDrop()
    dragging?.classList.remove('dragging')
    dragging = null
  }
  lanes.addEventListener('dragstart',e=>{
    dragging = e.target.closest('[data-card]')
    if (!dragging) return
    hidePopup()
    e.dataTransfer.setData('text/plain',dragging.dataset.card)
    e.dataTransfer.effectAllowed = 'move'
    requestAnimationFrame(()=>dragging?.classList.add('dragging'))
  })
  function indicateDrop(e) {
    if (!dragging) return
    const target = e.target.closest('[data-lane]')
    if (!target) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    clearDrop()
    const rect = lanes.getBoundingClientRect()
    if (e.clientX > rect.right - 35) lanes.scrollLeft += 20
    if (e.clientX < rect.left + 35) lanes.scrollLeft -= 20
    const peers = [...target.querySelectorAll('[data-card]')].filter(c=>c!==dragging)
    const before = peers.find(el=>e.clientY < el.getBoundingClientRect().top+el.offsetHeight/2)
    target.classList.add('target')
    if (before) before.classList.add('before')
    else peers.at(-1)?.classList.add('after')
    const id = dragging.dataset.card, lane = target.dataset.lane
    const rest = L.cardsIn(board,lane).filter(c=>c.id!==id)
    drop = {id,lane,index:before?rest.findIndex(c=>c.id===before.dataset.card):rest.length}
  }
  lanes.addEventListener('dragenter',indicateDrop)
  lanes.addEventListener('dragover',indicateDrop)
  lanes.addEventListener('dragleave',e=>{ if(!lanes.contains(e.relatedTarget)) clearDrop() })
  lanes.addEventListener('drop',e=>{
    if (!drop || !dragging) return
    e.preventDefault()
    const {id,lane,index} = drop
    endDrag()
    commit(L.moveCard(board,id,lane,index,today),'Card moved')
  })
  document.addEventListener('dragend',endDrag)
  $('owner').replaceChildren(demoNodes('<span title="Avery Quinn">AQ</span>'))
  applyTheme()
  render()
  if (!saved) toast('Stored data unavailable. Using a sample until your next change.')
})()

// The demo templates use escaped text and a small set of HTML and SVG elements.
// Build only those elements. Text and attribute values never go through an HTML sink.
function demoNodes(markup) {
  const root = document.createDocumentFragment();
  const entities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", '#39':"'", '#x27':"'", nbsp:'\u00a0'};
  const decode = value => value.replace(/&(amp|lt|gt|quot|apos|#39|#x27|nbsp);/g, (_, key) => entities[key]);
  const html = new Set('a article b br button details div fieldset footer form h1 h2 h3 h4 h5 h6 hr i input label legend li option output p section select small span strong summary table tbody td textarea th thead time tr ul'.split(' '));
  const svg = new Set('svg circle defs ellipse g line linearGradient path pattern polygon polyline radialGradient rect stop text title use'.split(' '));
  const attrs = new Set(('id class title role type value name for min max step maxlength tabindex placeholder rows inputmode pattern colspan draggable rel target required selected checked disabled autofocus hidden readonly autocomplete spellcheck multiple open datetime alt list ' +
    'cx cy d fill fill-opacity fill-rule font-family font-size font-weight height lengthAdjust letter-spacing offset opacity patternUnits points preserveAspectRatio r rx ry stop-color stop-opacity stroke stroke-dasharray stroke-linecap stroke-linejoin stroke-opacity stroke-width text-anchor textLength transform vector-effect viewBox width x x1 x2 y y1 y2').split(' '));
  let node = root;
  for (const part of markup.matchAll(/<(\/?)(\w+)((?:"[^"]*"|'[^']*'|[^"'<>])*)>|[^<]+|</g)) {
    const [text, end, tag, fields] = part;
    if (!tag) {
      node.append(document.createTextNode(decode(text)));
      continue;
    }
    if (end) {
      if (node.localName === tag) node = node.parentNode;
      continue;
    }
    if (!html.has(tag) && !svg.has(tag)) continue;
    const el = svg.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    for (const [, key, raw] of fields.matchAll(/([\w-]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)) {
      const value = decode(raw ? (/^['"]/.test(raw) ? raw.slice(1,-1) : raw) : '');
      if (key === 'href') {
        if (/^#[\w-]+$/.test(value) || (tag === 'a' && /^(?:https?:\/\/|mailto:|tel:)/i.test(value))) el.setAttribute(key, value);
      } else if (key === 'style') {
        for (const rule of value.split(';')) {
          const [property, color] = rule.split(':');
          if (/^(?:color|background|width|--(?:mix|color|tone|habit))$/.test(property) && /^(?:var\(--[\w-]+\)|[#\w.%-]+)$/.test(color)) el.style.setProperty(property, color);
        }
      } else if (attrs.has(key) || /^(?:data|aria)-/.test(key)) {
        if ((key === 'fill' || key === 'stroke') && !/^(?:url\(#[\w-]+\)|var\(--[\w-]+\)|[#\w.%-]+|rgba?\([\d., %]+\))$/.test(value)) continue;
        el.setAttribute(key, value);
      }
    }
    node.append(el);
    if (!['input','br','hr'].includes(tag) && !fields.trimEnd().endsWith('/')) node = el;
  }
  return root;
}
