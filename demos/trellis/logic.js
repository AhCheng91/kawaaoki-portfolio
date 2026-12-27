(function (root, factory) {
  const api = factory()
  if (typeof module !== 'undefined') module.exports = api
  if (root) root.TrellisLogic = api
})(typeof window === 'undefined' ? null : window, function () {
  'use strict'
  const priorities = ['Low', 'Medium', 'High', 'Urgent']
  const estimates = [0, 1, 2, 3, 5, 8, 13]
  const people = ['Avery Quinn', 'Maya Chen', 'Leo Brooks', 'Nina Patel', 'Jon Bell']
  const palette = ['#7952cd', '#2271ce', '#c57a0e', '#cc467d', '#078579', '#d64a33', '#52637c']
  const roles = ['backlog', 'active', 'done']
  const themes = ['light', 'dark', 'system']
  const iso = /^\d{4}-\d\d-\d\d$/
  const validDate = s => typeof s === 'string' && iso.test(s) && +s.slice(0, 4) >= 1000 &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s
  const shift = (s, days) => new Date(Date.parse(s) + days * 86400000).toISOString().slice(0, 10)
  const diff = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
  const weekend = s => [0, 6].includes(new Date(s).getUTCDay())
  function localDate(now = new Date()) {
    return new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  }
  function createIdFactory(seed = Date.now().toString(36) + Math.random().toString(36).slice(2, 7)) {
    let i = 0
    return type => type + '_' + seed + '_' + (++i).toString(36)
  }
  const next = createIdFactory()
  const requireThat = (value, msg) => { if (!value) throw new Error(msg) }
  const safeText = (s, max = 120) => typeof s === 'string' && !!s.trim() && s.length <= max
  const key = s => s.trim().toLowerCase()
  const validId = s => typeof s === 'string' && /^[a-z0-9_-]{1,100}$/i.test(s)
  const validColor = s => typeof s === 'string' && /^#[a-f0-9]{6}$/i.test(s)
  const sameName = (items, name) => items.find(item => key(item.name) === key(name))
  function uniqueName(items, name, max) {
    requireThat(safeText(name, max), 'Enter a name of up to ' + max + ' characters.')
    requireThat(!sameName(items, name), 'That name is already in use.')
    return name.trim()
  }
  function get(items, id) {
    const item = items.find(x => x.id === id)
    requireThat(item, 'This item no longer exists.')
    return item
  }
  const clamp = (i, n) => Number.isFinite(i) ? Math.min(n, Math.max(0, Math.trunc(i))) : n
  const cardsIn = (b, id) => b.cards.filter(c => c.lane === id)
  const sum = cards => cards.reduce((acc, c) => acc + c.points, 0)
  const isDone = (b, card) => get(b.lanes, card.lane).role === 'done'
  const overdue = (c, today) => !!c.due && c.due < today && !c.completedAt
  function laneStats(b, id) {
    const lane = get(b.lanes, id)
    const cards = cardsIn(b, id)
    return { count: cards.length, points: sum(cards), over: !!lane.limit && cards.length > lane.limit }
  }
  const validLimit = v => v === null || (Number.isInteger(v) && v > 0 && v <= 9999)
  function addLane(b, name, limit = null, make = next) {
    const lane = { id: make('lane'), name: uniqueName(b.lanes, name, 50), limit, role: 'active' }
    requireThat(validLimit(limit), 'Use a whole number from 1 to 9999 or leave the limit blank.')
    if (!b.lanes.some(l => l.role === 'done') && key(name) === 'done') lane.role = 'done'
    if (!b.lanes.some(l => l.role === 'backlog') && key(name) === 'backlog') lane.role = 'backlog'
    return { ...b, lanes: [...b.lanes, lane] }
  }
  function reorderLane(b, id, index) {
    const lane = get(b.lanes, id)
    const lanes = b.lanes.filter(l => l.id !== id)
    lanes.splice(clamp(index, lanes.length), 0, lane)
    return { ...b, lanes }
  }
  // Coalesce changes made on the same day. A later change replaces future snapshots.
  function record(card, done, date) {
    const remaining = done ? 0 : card.points
    const pointHistory = card.pointHistory.filter(e => e.date < date)
    pointHistory.push({ date, remaining })
    return { ...card, createdAt: date < card.createdAt ? date : card.createdAt,
      completedAt: done ? (card.completedAt && card.completedAt < date ? card.completedAt : date) : null,
      pointHistory: pointHistory.slice(-64) }
  }
  function editLane(b, id, changes, date = localDate()) {
    const lane = { ...get(b.lanes, id), ...changes, id }
    lane.name = uniqueName(b.lanes.filter(l => l.id !== id), lane.name, 50)
    requireThat(validLimit(lane.limit) && roles.includes(lane.role), 'Check the lane limit and role.')
    const lanes = b.lanes.map(l => l.id === id ? lane :
      l.role === lane.role && lane.role !== 'active' ? { ...l, role: 'active' } : l)
    const cards = b.cards.map(c => {
      const done = get(lanes, c.lane).role === 'done'
      return done === isDone(b, c) ? c : record(c, done, date)
    })
    return { ...b, lanes, cards }
  }
  function deleteLane(b, id, target, date = localDate()) {
    get(b.lanes, id)
    requireThat(b.lanes.length > 1, 'Keep at least one lane.')
    requireThat(target !== id, 'Choose another lane.')
    const cards = b.cards.filter(c => c.lane !== id)
    if (target !== null) {
      get(b.lanes, target)
      for (const card of cardsIn(b, id)) {
        cards.push(updateCard(b, card, { lane: target }, date))
      }
    }
    return { ...b, lanes: b.lanes.filter(l => l.id !== id), cards }
  }
  function renameBoard(b, name) {
    requireThat(safeText(name, 70), 'Enter a board name of up to 70 characters.')
    return { ...b, name: name.trim() }
  }
  function saveLabel(b, id, name, color, make = next) {
    if (id) get(b.labels, id)
    name = uniqueName(b.labels.filter(l => l.id !== id), name, 32)
    requireThat(!name.includes('|'), 'Label names cannot contain a vertical bar.')
    requireThat(validColor(color), 'Choose a label color.')
    const label = { name, color, id: id || make('label') }
    return { ...b, labels: id ? b.labels.map(l => l.id === id ? label : l) : [...b.labels, label] }
  }
  const deleteLabel = (b, id) => ({ ...b, labels: b.labels.filter(l => l.id !== id),
    cards: b.cards.map(c => ({ ...c, labels: c.labels.filter(l => l !== id) })) })
  function checkCard(b, c) {
    requireThat(safeText(c.title, 200), 'Enter a title of up to 200 characters.')
    get(b.lanes, c.lane)
    requireThat(priorities.includes(c.priority), 'Use Low, Medium, High or Urgent for priority.')
    requireThat(estimates.includes(c.points), 'Points must be 0, 1, 2, 3, 5, 8 or 13.')
    requireThat(c.due === '' || validDate(c.due), 'Use a valid date in YYYY-MM-DD format.')
    requireThat(typeof c.notes === 'string' && c.notes.length <= 20000, 'Notes may have up to 20,000 characters.')
    requireThat(typeof c.assignee === 'string' && c.assignee.length <= 80, 'Use a name of up to 80 characters.')
    requireThat(Array.isArray(c.labels) && new Set(c.labels).size === c.labels.length, 'Check card labels.')
    c.labels.forEach(id => get(b.labels, id))
  }
  function updateCard(b, card, changes, date) {
    const c = { ...card }
    for (const field of ['title', 'lane', 'priority', 'labels', 'due', 'points', 'assignee', 'notes']) {
      if (Object.hasOwn(changes, field)) c[field] = changes[field]
    }
    checkCard(b, c)
    c.title = c.title.trim()
    c.assignee = c.assignee.trim()
    c.labels = [...c.labels]
    const done = isDone(b, c)
    if (!card.pointHistory.length || done !== !!card.completedAt || c.points !== card.points) return record(c, done, date)
    return c
  }
  function addCard(b, fields, date = localDate(), make = next) {
    const c = updateCard(b, { id: make('card'), lane: b.lanes[0].id, priority: 'Medium', labels: [],
      due: '', points: 0, assignee: '', notes: '', createdAt: date, completedAt: null, pointHistory: [] }, fields, date)
    return { ...b, cards: [...b.cards, c] }
  }
  function editCard(b, id, changes, date = localDate()) {
    const old = get(b.cards, id)
    const card = updateCard(b, old, changes, date)
    const cards = old.lane === card.lane ? b.cards.map(c => c.id === id ? card : c)
      : [...b.cards.filter(c => c.id !== id), card]
    return { ...b, cards }
  }
  function duplicateCard(b, id, date = localDate(), make = next) {
    const source = get(b.cards, id)
    return addCard(b, { ...source, title: source.title.slice(0, 193) + ' (copy)' }, date, make)
  }
  const deleteCard = (b, id) => ({ ...b, cards: b.cards.filter(c => c.id !== id) })
  // Index is the final zero-based position, after removal from the old lane.
  function moveCard(b, id, lane, index, date = localDate()) {
    const card = updateCard(b, get(b.cards, id), { lane }, date)
    const rest = b.cards.filter(c => c.id !== id)
    const peers = rest.filter(c => c.lane === lane)
    const before = peers[clamp(index, peers.length)]
    rest.splice(before ? rest.indexOf(before) : rest.length, 0, card)
    return { ...b, cards: rest }
  }
  function nudge(b, id, direction, date = localDate(), visible = b.cards) {
    const card = get(b.cards, id)
    const i = b.lanes.findIndex(l => l.id === card.lane)
    if (direction === 'left' || direction === 'right') {
      const target = b.lanes[i + (direction === 'left' ? -1 : 1)]
      return target ? moveCard(b, id, target.id, undefined, date) : b
    }
    const peers = visible.filter(c => c.lane === card.lane)
    const target = peers[peers.indexOf(card) + (direction === 'up' ? -1 : 1)]
    return target ? moveCard(b, id, card.lane, cardsIn(b, card.lane).indexOf(target), date) : b
  }
  const assignees = b => [...new Set([...people, ...b.cards.map(c => c.assignee).filter(Boolean)])]
  function predicate(b, f = {}) {
    const term = key(f.text || '')
    return c => !(f.hide && isDone(b, c)) &&
      (!f.priority || f.priority === c.priority) &&
      (!f.assignee || (f.assignee === '_none' ? !c.assignee : c.assignee === f.assignee)) &&
      (!f.labels?.length || f.labels.some(id => c.labels.includes(id))) &&
      (!term || [c.title, c.notes, c.assignee, ...c.labels.map(id => get(b.labels, id).name)]
        .some(s => key(s).includes(term)))
  }
  function checkSprint(s) {
    requireThat(safeText(s?.name, 60), 'Enter a sprint name.')
    requireThat(validDate(s.start) && s.start <= '9999-12-01', 'Choose a valid start date.')
    requireThat([1, 2, 3, 4].includes(s.weeks), 'Choose a duration of 1 to 4 weeks.')
    requireThat(Number.isInteger(s.capacity) && s.capacity >= 0 && s.capacity <= 99999, 'Choose a capacity from 0 to 99999.')
    return s
  }
  function range(s, today = localDate()) {
    checkSprint(s)
    const days = s.weeks * 7
    const end = shift(s.start, days - 1)
    const elapsed = clamp(diff(s.start, today) + 1, days)
    return { days, end, working: s.weeks * 5, elapsed, left: days - elapsed,
      status: today < s.start ? 'Planned' : today > end ? 'Ended' : 'Active' }
  }
  const sprintCards = b => b.cards.filter(c => get(b.lanes, c.lane).role !== 'backlog')
  function stats(b, today = localDate()) {
    const cards = sprintCards(b)
    const total = sum(cards)
    const done = sum(cards.filter(c => c.completedAt && c.completedAt <= today))
    return { count: cards.length, total, done, percent: total ? Math.round(100 * done / total) : 0,
      overdue: cards.filter(c => overdue(c, today)).length }
  }
  function remainingAt(c, day) {
    if (c.createdAt > day) return 0
    if (c.completedAt && c.completedAt <= day) return 0
    return c.pointHistory.findLast(e => e.date <= day)?.remaining ?? c.points
  }
  function burndown(b, s, today = localDate()) {
    const cards = sprintCards(b)
    if (!cards.length) return []
    const { days, elapsed } = range(s, today)
    const total = sum(cards)
    return Array.from({ length: days + 1 }, (_, i) => {
      const date = shift(s.start, i - 1)
      return { date, day: i, weekend: i > 0 && weekend(date), ideal: total * (days - i) / days,
        actual: i > elapsed || today < s.start ? null : cards.reduce((v, c) => v + remainingAt(c, date), 0) }
    })
  }
  function velocity(b, s, today = localDate()) {
    const { elapsed, end } = range(s, today)
    const completed = sprintCards(b).filter(c => c.completedAt && c.completedAt >= s.start && c.completedAt <= today && c.completedAt <= end)
    return completed.length ? Math.round(sum(completed) * 70 / elapsed) / 10 : null
  }
  function empty(today = localDate()) {
    const lanes = ['Backlog', 'To Do', 'In Progress', 'Done'].map((name, i) => ({
      name, id: 'lane' + i, role: ['backlog', 'active', 'active', 'done'][i], limit: i === 2 ? 4 : null
    }))
    return { board: { name: 'My board', lanes, cards: [], labels: [] },
      sprint: { name: 'Sprint 01', start: today, weeks: 2, capacity: 40 } }
  }
  function sample(today = localDate(), finished = false) {
    const start = shift(today, finished ? -14 : -9)
    let { board } = empty(start)
    const sprint = { name: 'Sprint 04', start, weeks: 2, capacity: 45 }
    board.name = 'Website redesign'
    const make = createIdFactory('studio')
    for (const [i, name] of ['Design', 'Development', 'Content', 'Research', 'QA'].entries()) {
      board = saveLabel(board, null, name, palette[i], make)
    }
    const rows = [
      [0, 'Explore illustration styles', [0], 3, 1, 1, 15, 'Compare hand-drawn spot art with a geometric style for the feature pages.'],
      [0, 'Audit competitor landing pages', [3], 2, 3, 0, 16, 'Review the navigation, page structure and sign-up flow of three studio sites.'],
      [0, 'Write pricing page FAQs', [2], 3, 4, 1, 18, 'Cover billing, plan changes and cancellation.'],
      [0, 'Prototype page transitions', [1,0], 5, 2, 0, null, 'Check reduced motion and focus after navigation.'],
      [1, 'Build responsive navigation', [1], 3, 2, 2, 10, 'Include the mobile menu, focus handling and sticky header.'],
      [1, 'Draft homepage copy', [2], 2, 4, 1, 11, 'Lead with the studio promise and include two short customer stories.'],
      [1, 'Prepare usability test script', [3], 1, 0, 0, 12, 'Write five prompts for finding a service and contacting the studio.'],
      [1, 'Check color contrast', [4], 1, 3, 1, 13, 'Review button text and inline links in both themes.'],
      [2, 'Design hero section', [0], 5, 3, 3, 8, 'Finalize the typography and image treatment for desktop and mobile.'],
      [2, 'Build component library', [1], 3, 0, 2, 10, 'Start with buttons, form fields and cards. Document each state.'],
      [2, 'Review mobile layouts', [4,0], 2, 1, 1, 12, 'Check spacing at 360, 390 and 430 pixels.'],
      [3, 'Create wireframes', [0], 5, 1, 2, 2, 'Map the homepage, services and case study templates.', 1],
      [3, 'Define site architecture', [3], 5, 0, 1, 4, 'Group pages by visitor intent and agree on the primary navigation.', 3],
      [3, 'Set up project structure', [1], 3, 2, 0, 5, 'Organize the page templates and shared components.', 5],
      [3, 'Map user journeys', [3], 5, 3, 1, 7, 'Trace the discovery and quote-request paths.', 6],
      [3, 'Refresh brand guidelines', [0,2], 5, 4, 2, 9, 'Publish the updated voice, palette and type scale.', 8]
    ]
    for (const [i, [lane, title, labels, points, person, priority, due, notes, closed]] of rows.entries()) {
      board = addCard(board, { title, labels: labels.map(j => board.labels[j].id), points, assignee: people[person],
        priority: priorities[priority], due: due === null ? '' : shift(start, due), notes,
        lane: board.lanes[lane === 3 ? 1 : lane].id }, shift(start, -5 + i % 5), make)
      if (lane === 3 || (finished && lane !== 0)) {
        board = moveCard(board, board.cards.at(-1).id, 'lane3', undefined, shift(start, closed ?? 10 + (i % 4)))
      }
    }
    return { board, sprint }
  }
  const headers = ['id', 'lane', 'title', 'priority', 'labels', 'points', 'due', 'assignee', 'notes']
  function csvCell(value) {
    let s = String(value)
    if (/^\s*[=+@-]/.test(s)) s = "'" + s
    return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s
  }
  function exportCSV(b) {
    const rows = b.lanes.flatMap(l => cardsIn(b, l.id).map(c => [c.id, l.name, c.title, c.priority,
      c.labels.map(id => get(b.labels, id).name).join('|'), c.points, c.due, c.assignee, c.notes]))
    return '\uFEFF' + [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
  }
  function parseCSV(raw) {
    const s = raw.replace(/^\uFEFF/, '')
    const rows = []
    let row = [], field = '', quoted = false, closed = false
    for (let i = 0; i < s.length; i++) {
      const ch = s[i]
      if (quoted) {
        if (ch !== '"') field += ch
        else if (s[i + 1] === '"') { field += '"'; i++ }
        else { quoted = false; closed = true }
      } else if (ch === ',' || ch === '\n' || ch === '\r') {
        row.push(field)
        field = ''
        closed = false
        if (ch !== ',') {
          rows.push(row)
          row = []
          if (ch === '\r' && s[i + 1] === '\n') i++
        }
      } else if (ch === '"' && !field && !closed) quoted = true
      else {
        requireThat(!closed && ch !== '"', 'Check quotation marks in row ' + (rows.length + 1) + '.')
        field += ch
      }
    }
    requireThat(!quoted, 'Unclosed quotation mark in row ' + (rows.length + 1) + '.')
    if (row.length || field || closed) rows.push([...row, field])
    return rows
  }
  function importCSV(board, raw, date = localDate(), make = next) {
    const [first = [], ...rows] = parseCSV(raw)
    const names = first.map(key)
    requireThat(names.length === headers.length && headers.every(h => names.includes(h)), 'Expected CSV columns: ' + headers.join(', '))
    const skipped = []
    let added = 0
    for (const [i, row] of rows.entries()) {
      if (row.length === 1 && !row[0].trim()) continue
      try {
        requireThat(row.length === names.length, 'Expected nine cells.')
        const data = Object.fromEntries(names.map((name, j) => [name, row[j].replace(/^'(?=\s*[=+@-])/, '')]))
        let draft = board
        if (!sameName(draft.lanes, data.lane)) draft = addLane(draft, data.lane, null, make)
        const labels = []
        for (const name of data.labels.split('|').filter(s => s.trim())) {
          if (!sameName(draft.labels, name)) draft = saveLabel(draft, null, name, palette[draft.labels.length % palette.length], make)
          const id = sameName(draft.labels, name).id
          if (!labels.includes(id)) labels.push(id)
        }
        requireThat(/^\d+$/.test(data.points.trim() || '0'), 'Points must be a whole number.')
        const id = validId(data.id) && !draft.cards.some(c => c.id === data.id) ? data.id : make('card')
        board = addCard(draft, { ...data, lane: sameName(draft.lanes, data.lane).id, labels,
          points: Number(data.points), priority: data.priority.trim() || 'Medium', due: data.due.trim() }, date, () => id)
        added++
      } catch (e) { skipped.push({ row: i + 2, reason: e.message }) }
    }
    return { board, added, skipped }
  }
  function checkBoard(b) {
    requireThat(safeText(b?.name, 70) && b.lanes?.length, 'A board needs a name and at least one lane.')
    for (const items of [b.lanes, b.labels, b.cards]) {
      requireThat(Array.isArray(items) && items.every(x => validId(x?.id)) &&
        new Set(items.map(x => x.id)).size === items.length, 'Missing or repeated item IDs in this board.')
    }
    for (const list of [b.lanes, b.labels]) {
      requireThat(list.every(l => safeText(l.name, list === b.lanes ? 50 : 32)) &&
        new Set(list.map(l => key(l.name))).size === list.length, 'Missing or repeated lane or label names.')
    }
    requireThat(b.labels.every(l => validColor(l.color) && !l.name.includes('|')), 'Invalid label name or color.')
    requireThat(b.lanes.every(l => validLimit(l.limit) && roles.includes(l.role)) &&
      ['backlog', 'done'].every(role => b.lanes.filter(l => l.role === role).length < 2), 'Check lane roles and limits.')
    for (const c of b.cards) {
      checkCard(b, c)
      const h = c.pointHistory
      requireThat(validDate(c.createdAt) && (isDone(b, c) ? validDate(c.completedAt) && c.completedAt >= c.createdAt : c.completedAt === null)
        && Array.isArray(h) && h.length > 0 && h.length <= 64 &&
        h.every((e, i) => validDate(e?.date) && e.date >= c.createdAt && estimates.includes(e.remaining) && (!i || e.date > h[i-1].date))
        && h.at(-1).remaining === (c.completedAt ? 0 : c.points), 'Invalid dates or point history on a card.')
    }
    return b
  }
  const exportJSON = (board, sprint) => JSON.stringify({ version: 1, board, sprint }, null, 2)
  function importJSON(raw) {
    let data
    try { data = JSON.parse(raw) } catch { throw new Error('This file is not valid JSON. Choose a Trellis backup.') }
    requireThat(data?.version === 1, 'Choose a version 1 Trellis backup.')
    return { board: checkBoard(data.board), sprint: checkSprint(data.sprint) }
  }
  const keys = { board: 'trellis.board.v1', sprint: 'trellis.sprint.v1', theme: 'trellis.theme.v1' }
  function storage(store) {
    return {
      load(fallback) {
        let theme = 'system'
        try {
          const pref = store.getItem(keys.theme)
          if (themes.includes(pref)) theme = pref
          const raw = store.getItem(keys.board), settings = store.getItem(keys.sprint)
          if (raw === null && settings === null) return { ...fallback, theme, fresh: true }
          return { board: checkBoard(JSON.parse(raw)), sprint: checkSprint(JSON.parse(settings)), theme }
        } catch { return { ...fallback, theme, recovered: true } }
      },
      save(board, sprint) {
        try {
          const old = store.getItem(keys.sprint)
          store.setItem(keys.sprint, JSON.stringify(checkSprint(sprint)))
          try { store.setItem(keys.board, JSON.stringify(checkBoard(board))) }
          catch (e) {
            if (old === null) store.removeItem(keys.sprint)
            else store.setItem(keys.sprint, old)
            throw e
          }
          return true
        } catch { return false }
      },
      theme(value) {
        try { if (!themes.includes(value)) return false; store.setItem(keys.theme, value); return true }
        catch { return false }
      }
    }
  }
  return { priorities, estimates, people, palette, themes, localDate, validDate, shift, diff, weekend, createIdFactory,
    get, cardsIn, isDone, overdue, laneStats, addLane, reorderLane, editLane, deleteLane, renameBoard, saveLabel, deleteLabel,
    addCard, editCard, deleteCard, duplicateCard, moveCard, nudge, assignees, predicate, range, checkSprint,
    sprintCards, stats, burndown, velocity, sample, empty, headers, csvCell, exportCSV, parseCSV, importCSV,
    checkBoard, exportJSON, importJSON, keys, storage }
})
