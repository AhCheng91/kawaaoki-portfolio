(() => {
  'use strict'
  const L = window.InvoiceLogic
  const $ = id => document.getElementById(id)
  const all = selector => Array.from(document.querySelectorAll(selector))
  const params = new URLSearchParams(location.search)
  const demo = params.has('demo')
  const storageKey = 'invoiceStudio.drafts.v1'
  const themeKey = 'invoiceStudio.theme'
  const icon = name => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const use = document.createElementNS(node.namespaceURI, 'use')
    use.setAttribute('href', '#' + (name === 'forma' ? name : 'i-' + name))
    node.append(use)
    node.setAttribute('aria-hidden', 'true')
    return node
  }
  const el = (tag, content, className) => {
    const node = document.createElement(tag)
    if (content !== undefined) node.textContent = content
    if (className) node.className = className
    return node
  }
  const on = (id, fn) => $(id).addEventListener('click', fn)
  function get(key) {
    try { return localStorage.getItem(key) } catch { return null }
  }
  function put(key, value) {
    try { localStorage.setItem(key, value); return true } catch { return false }
  }
  let toastTimer
  function toast(message) {
    clearTimeout(toastTimer)
    $('toast').textContent = message
    $('toast').classList.add('visible')
    toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3200)
  }
  for (const dialog of all('dialog')) {
    dialog.querySelectorAll('[data-dismiss]').forEach(button => {
      button.addEventListener('click', () => dialog.close('cancel'))
    })
  }
  function confirmAction(title, description, label, yes) {
    $('question').textContent = title
    $('explain').textContent = description
    $('proceed').textContent = label
    $('proceed').onclick = () => {
      $('confirmDialog').close()
      yes()
    }
    $('confirmDialog').showModal()
  }

  const scheme = matchMedia('(prefers-color-scheme: dark)')
  let preference = demo ? 'light' : get(themeKey)
  function theme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    $('theme').replaceChildren(icon(dark ? 'sun' : 'moon'))
    $('theme').setAttribute('aria-pressed', String(dark))
    $('theme').title = dark ? 'Switch to light theme' : 'Switch to dark theme'
  }
  theme(preference === 'dark' || (preference !== 'light' && scheme.matches))
  scheme.addEventListener('change', e => { if (!preference) theme(e.matches) })
  on('theme', () => {
    preference = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    theme(preference === 'dark')
    if (!put(themeKey, preference)) toast('Theme changed for this session only.')
  })

  const example = () => demo ? L.sample('2026-06-12') : L.sample()
  let doc = example()
  let activeId = null
  let dirty = false
  let showErrors = false
  const digits = () => L.currencies[doc.currency].digits
  const symbol = () => L.currencies[doc.currency].symbol
  const money = n => L.formatMoney(n, doc.currency)
  const contactName = party => party.company || party.name
  const caption = () => doc.type === 'invoice' ? 'Invoice' : 'Quote'
  const rowFields = new Map()
  const touched = new Set()
  function mark(key) {
    dirty = true
    if (key) touched.add(key)
  }

  function validationMessage(input, message = '') {
    const group = input.id === 'add' ? input.parentElement : input.closest('.control') || input
    const old = group.nextElementSibling
    if (old?.classList.contains('validation')) old.remove()
    input.removeAttribute('aria-invalid')
    input.removeAttribute('aria-describedby')
    if (!message) return
    input.setAttribute('aria-invalid', 'true')
    const error = el('div', message, 'error validation')
    error.id = 'error-' + (input.id || input.dataset.key)
    input.setAttribute('aria-describedby', error.id)
    group.after(error)
  }
  const fixedFields = ['number', 'issueDate', 'dueDate', 'from', 'to', 'discount', 'tax', 'shipping']
  function check(focus = false) {
    if (focus) showErrors = true
    const errors = L.validate(doc)
    const inputs = new Map([...fixedFields.map(key => [key, $(key)]), ...rowFields, ['items', $('add')]])
    for (const [key, input] of inputs) {
      const message = showErrors || touched.has(key) ? errors[key] : ''
      if (message || input.hasAttribute('aria-invalid')) validationMessage(input, message)
    }
    if (focus && Object.keys(errors).length) {
      const input = inputs.get(Object.keys(errors)[0])
      input?.focus()
      input?.scrollIntoView({ block: 'center' })
      toast('Check the highlighted fields before continuing.')
      return false
    }
    return true
  }
  function replaceDocument(next, id = null) {
    doc = next
    dirty = false
    activeId = id
    touched.clear()
    showErrors = false
    render()
    window.scrollTo(0, 0)
    $('viewport').scrollTop = 0
  }
  function start(next, id = null, message = '') {
    function apply() {
      replaceDocument(next, id)
      if (message) toast(message)
    }
    if (!dirty) return apply()
    confirmAction('Replace unsaved changes?', 'Changes since your last save will be lost. Saved drafts will stay in this browser.', 'Replace', apply)
  }

  function availableNumber(type) {
    const list = readStorage().drafts.map(record => record.document.number)
    return L.nextNumber(type, L.validDate(doc.issueDate) ? doc.issueDate : L.localDay(), [...list, doc.number])
  }
  on('sample', () => start(example(), null, 'Sample invoice loaded.'))
  on('generate', () => {
    doc.number = availableNumber(doc.type)
    $('number').value = doc.number
    mark('number')
    update()
  })
  on('newDoc', () => {
    const next = L.newDocument()
    next.number = L.nextNumber('invoice', next.issueDate, [...readStorage().drafts.map(r => r.document.number), doc.number])
    next.currency = doc.currency
    next.from = { ...doc.from }
    next.logo = doc.logo
    if (!L.validate(doc).tax) next.tax = Number(doc.tax)
    start(next)
  })
  for (const type of ['invoice', 'quote']) {
    on(type, () => {
      if (doc.type === type) return
      const sampleTerms = L.sample().notes
      const quoteTerms = 'Estimate valid for 30 days. Work begins upon written approval.'
      if (doc.notes === sampleTerms && type === 'quote') doc.notes = quoteTerms
      else if (doc.notes === quoteTerms && type === 'invoice') doc.notes = sampleTerms
      doc.type = type
      doc.number = L.switchType(doc.number, type).slice(0, 36)
      mark()
      render()
    })
  }

  const flags = {
    USD: '<path fill="#fff" d="M0 0h30v20H0z"/><path stroke="#c73b49" stroke-width="1.65" d="M0 1h30M0 4h30M0 7h30M0 10h30M0 13h30M0 16h30M0 19h30"/><path fill="#36568a" d="M0 0h13v11H0z"/><path stroke="#fff" stroke-width="1.3" stroke-dasharray="1.4 1.5" d="M1.5 2h11M1.5 5.5h11M1.5 9h11"/>',
    EUR: '<path fill="#2950ae" d="M0 0h30v20H0z"/><circle cx="15" cy="10" r="6" stroke="#ffdd49" stroke-width="2" fill="none" stroke-dasharray="1.6 1.54"/>',
    GBP: '<path fill="#284887" d="M0 0h30v20H0z"/><path stroke="white" stroke-width="4" d="m0 0 30 20M0 20 30 0"/><path stroke="#ca2b42" stroke-width="1.6" d="m0 0 30 20M0 20 30 0"/><path stroke="white" stroke-width="7" d="M0 10h30M15 0v20"/><path stroke="#ca2b42" stroke-width="4" d="M0 10h30M15 0v20"/>',
    CNY: '<path fill="#df343a" d="M0 0h30v20H0z"/><path fill="#ffde45" d="m6 2 1 3 3 .2-2.5 2 .9 3L6 8.5l-2.5 1.7.8-3-2.4-2L5 5Z"/><path stroke="#ffde45" stroke-width="1.6" d="M11 2h1.5M14 5h1.5M14 9h1.5M11 12h1.5"/>',
    JPY: '<path fill="white" d="M0 0h30v20H0z"/><circle fill="#c92442" cx="15" cy="10" r="6"/>'
  }
  for (const [code, currency] of Object.entries(L.currencies)) {
    $('currency').add(new Option(code + ' – ' + currency.name, code))
  }
  function changeCurrency() {
    const p = digits()
    if (!p) {
      const whole = v => Number(v) >= 0 && Number(v) <= 9999999.99 && v !== '' ? Math.min(9999999, L.round(v, 0)) : v
      for (const item of doc.items) item.price = whole(item.price)
      if (doc.discountMode === 'fixed') doc.discount = whole(doc.discount)
      doc.shipping = whole(doc.shipping)
      toast('JPY uses whole yen. Amounts have been rounded.')
    }
    render()
  }
  $('currency').addEventListener('change', e => {
    doc.currency = e.target.value
    mark()
    changeCurrency()
  })

  function logoNode(logo) {
    if (logo === 'forma') return icon('forma')
    const img = el('img')
    img.alt = 'Business logo'
    img.src = logo
    return img
  }
  function paintContact(side) {
    const isSender = side === 'from'
    const party = doc[side]
    const name = contactName(party)
    const avatar = el('span', '', 'avatar')
    if (isSender && doc.logo) avatar.append(logoNode(doc.logo))
    else if (name) avatar.textContent = name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
    else avatar.append(icon('add'))
    const text = el('span', '', 'contact-text')
    text.append(el('span', name || (isSender ? 'Add business' : 'Add client')),
      el('small', party.email || (isSender ? 'Details & logo' : 'Contact details')))
    $(side).replaceChildren(avatar, text, icon('pen'))
    $(side).setAttribute('aria-label', (isSender ? 'Edit business details and logo' : 'Edit client details') + ' ' + name)
    const target = isSender ? $('sender') : $('client')
    target.replaceChildren(el('b', name || '—'),
      document.createTextNode([party.company && party.name, party.address, party.email].filter(Boolean).join('\n')))
    if (isSender) {
      $('paperBrand').replaceChildren()
      if (doc.logo) $('paperBrand').append(logoNode(doc.logo))
      if (name) $('paperBrand').append(el('span', name))
    }
  }

  let contactSide
  let pendingLogo
  let imageRequest = 0
  function showLogo() {
    $('logoView').replaceChildren()
    if (pendingLogo) $('logoView').append(logoNode(pendingLogo))
    $('removeLogo').hidden = !pendingLogo
  }
  for (const side of ['from', 'to']) {
    on(side, () => {
      imageRequest++
      contactSide = side
      $('contactTitle').textContent = side === 'from' ? 'Business details' : 'Client details'
      $('logoSection').hidden = side !== 'from'
      pendingLogo = doc.logo
      $('imageError').textContent = ''
      $('logo').value = ''
      $('applyContact').disabled = false
      showLogo()
      for (const [key, value] of Object.entries(doc[side])) {
        $(key).value = value
        validationMessage($(key))
      }
      $('contactDialog').showModal()
      $('company').focus()
    })
  }
  function contactData() {
    return Object.fromEntries(['company', 'name', 'email', 'address'].map(key => [key, $(key).value.trim()]))
  }
  $('contactForm').addEventListener('input', () => {
    const errors = L.partyErrors(contactData())
    for (const key of ['email', 'company']) {
      if ($(key).hasAttribute('aria-invalid')) validationMessage($(key), errors[key])
    }
  })
  $('contactForm').addEventListener('submit', e => {
    e.preventDefault()
    const party = contactData()
    const errors = L.partyErrors(party)
    for (const key of ['company', 'email']) validationMessage($(key), errors[key])
    if (Object.keys(errors).length) return $(Object.keys(errors)[0]).focus()
    doc[contactSide] = party
    if (contactSide === 'from') doc.logo = pendingLogo
    mark(contactSide)
    paintContact(contactSide)
    check()
    $('contactDialog').close()
  })

  function loadDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(new Error('Could not read this image. Try another file.'))
      reader.readAsDataURL(file)
    })
  }
  async function decode(url) {
    const image = new Image()
    image.src = url
    try { await image.decode() }
    catch { throw new Error('This image cannot be opened. Try a valid PNG or JPG.') }
    return image
  }
  async function resizedLogo(file) {
    if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPG, GIF or WebP image.')
    if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Choose a nonempty image up to 5 MB.')
    const url = await loadDataUrl(file)
    const img = await decode(url)
    const size = Math.max(img.naturalWidth, img.naturalHeight)
    if (size <= 720 && L.validLogo(url)) return url
    const canvas = el('canvas')
    for (const limit of [720, 512, 320, 240]) {
      const factor = Math.min(1, limit / size)
      canvas.width = Math.max(1, Math.round(img.naturalWidth * factor))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * factor))
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      const data = canvas.toDataURL('image/png')
      if (L.validLogo(data)) return data
    }
    throw new Error('Choose a smaller logo.')
  }
  on('upload', () => $('logo').click())
  $('contactDialog').addEventListener('close', () => { if (!$('contactDialog').open) imageRequest++ })
  on('removeLogo', () => {
    imageRequest++
    pendingLogo = ''
    $('imageError').textContent = ''
    $('applyContact').disabled = false
    showLogo()
  })
  $('logo').addEventListener('change', async e => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    $('imageError').textContent = ''
    const request = ++imageRequest
    $('applyContact').disabled = true
    try {
      const data = await resizedLogo(file)
      if (request !== imageRequest) return
      pendingLogo = data
      showLogo()
    } catch (error) {
      if (request === imageRequest) $('imageError').textContent = error.message
    } finally {
      if (request === imageRequest) $('applyContact').disabled = false
    }
  })

  function numeric(input) {
    return input.value === '' ? '' : Number(input.value)
  }
  function makeInput(item, index, key, text, maxLength) {
    const input = el('input')
    input.setAttribute('aria-label', text + ' for item ' + (index + 1))
    input.dataset.key = key + index
    if (maxLength) {
      input.maxLength = maxLength
      input.placeholder = text
    } else {
      input.type = 'number'
      input.inputMode = 'decimal'
      input.min = key === 'quantity' ? '0.001' : '0'
      input.max = key === 'quantity' ? '9999.999' : digits() ? '9999999.99' : '9999999'
      input.step = key === 'quantity' ? '0.001' : digits() ? '0.01' : '1'
    }
    const sync = () => {
      input.value = key === 'price' && item.price !== '' && !L.numericError(item.price, Number(input.max), digits())
        ? Number(item.price).toFixed(digits()) : item[key]
    }
    sync()
    input.addEventListener('input', () => {
      item[key] = maxLength ? input.value : numeric(input)
      mark(key + index)
      update()
    })
    if (key === 'price') input.addEventListener('blur', sync)
    rowFields.set(key + index, input)
    return input
  }

  function renderItems() {
    rowFields.clear()
    $('items').replaceChildren()
    $('add').disabled = doc.items.length >= L.MAX_ITEMS
    if (!doc.items.length) $('items').append(el('p', 'No items yet. Add a service or product to get started.', 'empty'))
    doc.items.forEach((item, i) => {
      const row = el('div', undefined, 'item-grid item')
      const description = el('div')
      description.append(makeInput(item, i, 'description', 'Description', 300))
      const qty = el('div')
      const qtyBox = el('div', '', 'control quantity')
      qtyBox.append(makeInput(item, i, 'quantity', 'Quantity'), makeInput(item, i, 'unit', 'Unit', 12))
      qty.append(el('span', 'Qty / Unit', 'mobile-label'), qtyBox)
      const price = el('div')
      const priceBox = el('div', '', 'control')
      priceBox.append(el('span', symbol()), makeInput(item, i, 'price', 'Unit price'))
      price.append(el('span', 'Unit price', 'mobile-label'), priceBox)
      const total = el('div', undefined, 'amount')
      total.append(el('span', 'Amount', 'mobile-label'), el('output'))
      const remove = el('button', '', 'icon')
      remove.setAttribute('aria-label', 'Remove item ' + (i + 1))
      remove.title = 'Remove item'
      remove.append(icon('bin'))
      remove.addEventListener('click', () => {
        doc.items.splice(i, 1)
        mark('items')
        renderItems()
        update()
        const buttons = all('.item button')
        ;(buttons[Math.min(i, buttons.length - 1)] || $('add')).focus()
      })
      row.append(description, qty, price, total, remove)
      $('items').append(row)
    })
  }
  on('add', () => {
    if (doc.items.length >= L.MAX_ITEMS) return
    doc.items.push(L.emptyItem())
    mark()
    renderItems()
    update()
    rowFields.get('description' + (doc.items.length - 1)).focus()
  })
  for (const key of ['issueDate', 'dueDate', 'number', 'notes', 'discount', 'tax', 'shipping']) {
    $(key).addEventListener('input', e => {
      doc[key] = e.target.type === 'number' ? numeric(e.target) : e.target.value
      mark(key)
      if (key === 'issueDate') touched.add('dueDate')
      update()
    })
  }
  $('discountMode').addEventListener('change', e => {
    doc.discountMode = e.target.value
    if (doc.discountMode === 'percent' && doc.discount > 100) doc.discount = 100
    if (doc.discountMode === 'fixed' && digits() === 0) doc.discount = L.round(doc.discount, 0)
    mark('discount')
    render()
  })

  function totals(node, t) {
    const pct = doc.discountMode === 'percent' ? ' (' + (doc.discount || 0) + '%)' : ''
    const rows = [
      ['Subtotal', t.subtotal],
      ['Discount' + pct, t.discount, 'discount'],
      ['Taxable amount', t.taxable],
      ['Tax (' + (doc.tax || 0) + '%)', t.tax],
      ['Shipping / fee', t.shipping],
      ['Total (' + doc.currency + ')', t.total, 'final']
    ]
    node.replaceChildren()
    for (const [key, value, className] of rows) {
      const line = el('div', '', 'sum-line ' + (className || ''))
      line.append(el('span', key), el('span', (className === 'discount' && value ? '−' : '') + money(value)))
      node.append(line)
    }
  }

  function update() {
    $('paperNumber').textContent = doc.number ? '#' + doc.number : ''
    $('issued').textContent = $('issueText').textContent = L.formatDate(doc.issueDate)
    $('deadline').textContent = $('dueText').textContent = L.formatDate(doc.dueDate)
    if ($('dueDate').min !== doc.issueDate) $('dueDate').min = doc.issueDate
    const sums = L.calculate(doc)
    $('balance').textContent = money(sums.total)
    const outputs = all('.item output')
    const lines = doc.items.map((item, i) => {
      const tr = el('tr')
      const amount = money(L.lineTotal(item, doc.currency))
      outputs[i].textContent = amount
      tr.append(el('td', item.description || '—'), el('td', [item.quantity, item.unit].filter(v => v !== '').join(' ')),
        el('td', money(item.price)), el('td', amount))
      return tr
    })
    $('lines').replaceChildren(...lines)
    $('discountHelp').hidden = !(doc.discountMode === 'fixed' && doc.discount > sums.subtotal)
    totals($('paperTotals'), sums)
    totals($('summary'), sums)
    $('terms').hidden = !doc.notes.trim()
    $('paperNotes').textContent = doc.notes
    check()
  }

  function render() {
    const invoice = doc.type === 'invoice'
    for (const type of ['invoice', 'quote']) $(type).setAttribute('aria-pressed', String(doc.type === type))
    $('paperType').textContent = caption()
    $('numberLabel').textContent = caption() + ' number'
    $('toLabel').textContent = $('recipientLabel').textContent = invoice ? 'Bill to' : 'Prepared for'
    $('dueLabel').textContent = $('deadlineLabel').textContent = invoice ? 'Due date' : 'Valid until'
    $('balanceLabel').textContent = invoice ? 'Amount due' : 'Quote total'
    for (const key of ['number', 'issueDate', 'dueDate', 'currency', 'notes', 'tax', 'discount', 'discountMode', 'shipping']) {
      $(key).value = doc[key]
    }
    $('fixed').textContent = doc.currency
    $('feeSign').textContent = symbol()
    $('flag').replaceChildren(demoNodes('<svg viewBox="0 0 30 20">' + (flags[doc.currency] || '') + '</svg>'))
    $('shipping').step = digits() ? '0.01' : '1'
    $('discount').step = doc.discountMode === 'fixed' ? $('shipping').step : '0.01'
    $('discount').max = doc.discountMode === 'percent' ? '100' : digits() ? '9999999.99' : '9999999'
    paintContact('from')
    paintContact('to')
    renderItems()
    update()
  }

  // Named drafts. Read fresh snapshots for each write so other tabs' drafts survive.
  function readStorage() {
    const data = L.readDrafts(get(storageKey))
    $('count').textContent = data.drafts.length
    $('count').hidden = !data.drafts.length
    return data
  }
  function saveAs(newId) {
    if (!$('draftForm').reportValidity()) return
    const data = readStorage()
    const id = (!newId && activeId) || (crypto.randomUUID?.() ?? (Date.now().toString(36) + Math.random().toString(36).slice(2)))
    const record = L.readDraft({
      id, version: 1, name: $('draftName').value, updatedAt: Date.now(), document: doc
    })
    const other = data.drafts.filter(draft => draft.id !== id)
    if (!put(storageKey, JSON.stringify([record, ...other]))) {
      $('saveError').textContent = 'Browser storage is full or disabled. Export JSON as a backup or remove an older draft.'
      return
    }
    activeId = id
    dirty = false
    readStorage()
    $('saveDialog').close()
    toast('Draft saved in this browser.')
  }
  on('save', () => {
    if (!check(true)) return
    const data = readStorage()
    const existing = data.drafts.find(r => r.id === activeId)
    $('draftName').value = existing ? existing.name : (contactName(doc.to) + ' · ' + doc.number).slice(0, 80)
    $('saveCopy').hidden = !existing
    $('confirmSave').textContent = existing ? 'Update draft' : 'Save draft'
    $('saveError').textContent = ''
    $('storageHelp').textContent = data.skipped
      ? 'Saving keeps readable drafts and removes damaged records. Export JSON for a portable backup.'
      : 'Stored only in this browser. Export JSON for a portable backup.'
    $('saveDialog').showModal()
    $('draftName').select()
  })
  $('draftForm').addEventListener('submit', e => { e.preventDefault(); saveAs(false) })
  on('saveCopy', () => saveAs(true))

  function drawLibrary() {
    const { drafts, skipped } = readStorage()
    $('libraryInfo').textContent = skipped ? 'Some older or damaged drafts could not be read.' : 'Saved locally in this browser.'
    $('libraryError').textContent = ''
    $('draftList').replaceChildren()
    if (!drafts.length) $('draftList').append(el('p', 'No drafts yet. Use Save draft to store a document here.', 'empty'))
    for (const draft of drafts) {
      const entry = draft.document
      const row = el('div', '', 'draft row')
      const details = el('div')
      details.append(el('strong', draft.name),
        el('small', contactName(entry.to) + ' · ' + entry.currency + ' ' + L.formatMoney(L.calculate(entry).total, entry.currency)),
        el('small', entry.number + ' · Updated ' + new Date(draft.updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })))
      const load = el('button', 'Load', 'btn')
      load.addEventListener('click', async () => {
        if (entry.logo.startsWith('data:')) {
          try { await decode(entry.logo) }
          catch { $('libraryError').textContent = 'This draft has an unreadable logo.'; return }
        }
        $('library').close()
        start(entry, draft.id, 'Draft loaded.')
      })
      const remove = el('button', '', 'icon danger')
      remove.append(icon('bin'))
      remove.setAttribute('aria-label', 'Delete ' + draft.name)
      remove.addEventListener('click', () => {
        confirmAction('Delete draft?', '“' + draft.name + '” will be permanently removed from this browser.', 'Delete draft', () => {
          const remaining = readStorage().drafts.filter(r => r.id !== draft.id)
          if (!put(storageKey, JSON.stringify(remaining))) {
            $('libraryError').textContent = 'Could not update browser storage.'
            return
          }
          if (activeId === draft.id) { activeId = null; dirty = true }
          drawLibrary()
        })
      })
      row.append(details, load, remove)
      $('draftList').append(row)
    }
  }
  on('drafts', () => {
    drawLibrary()
    $('library').showModal()
  })
  window.addEventListener('storage', readStorage)

  // Downloads stay in the browser.
  function menu(open) {
    $('menu').hidden = !open
    $('more').setAttribute('aria-expanded', String(open))
    if (open) $('printMenu').focus()
  }
  on('more', () => menu($('menu').hidden))
  document.addEventListener('click', e => {
    if (!e.target.closest('#more') && !$('menu').hidden) menu(false)
  })
  document.addEventListener('focusin', e => {
    if (!e.target.closest('.split') && !$('menu').hidden) menu(false)
  })
  const print = () => {
    menu(false)
    if (check(true)) window.print()
  }
  on('print', print)
  on('printMenu', print)
  function download(data, ext, mime) {
    const link = el('a')
    const blob = new Blob([data], { type: mime })
    const url = URL.createObjectURL(blob)
    link.href = url
    link.download = (doc.number.trim().replace(/[^a-zA-Z0-9_-]+/g, '_') || doc.type) + '.' + ext
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    toast(ext.toUpperCase() + ' export ready.')
  }
  on('csv', () => { if (check(true)) download(L.csv(doc), 'csv', 'text/csv;charset=utf-8') })
  on('json', () => { if (check(true)) download(L.serialize(doc), 'json', 'application/json') })
  on('restore', () => {
    $('paste').value = $('jsonFile').value = $('importError').textContent = ''
    $('importDialog').showModal()
  })
  $('jsonFile').addEventListener('change', async e => {
    const file = e.target.files[0]
    if (!file) return
    $('paste').value = $('importError').textContent = ''
    if (file.size > 1200000) {
      $('importError').textContent = 'Choose an Invoice Studio JSON file under 1.2 MB.'
      return
    }
    try { $('paste').value = await file.text() }
    catch { $('importError').textContent = 'This file could not be opened. Try pasting its contents.' }
  })
  $('importForm').addEventListener('submit', async e => {
    e.preventDefault()
    try {
      const next = L.parse($('paste').value)
      if (next.logo.startsWith('data:')) await decode(next.logo)
      if (!$('importDialog').open) return
      $('importDialog').close()
      start(next, null, 'Document imported.')
    } catch (error) {
      $('importError').textContent = error.message
    }
  })

  let zoom = 1
  let returnFocus
  function fit() {
    const viewport = $('viewport')
    if (!viewport.clientWidth) return
    const free = viewport.clientWidth - 2 * parseFloat(getComputedStyle(viewport).paddingLeft)
    const pageWidth = Math.min(free, document.body.classList.contains('expanded') ? 790 : 705) * zoom
    const style = $('paper').style
    style.width = pageWidth + 'px'
    style.minHeight = (pageWidth * 297 / 210) + 'px'
    style.fontSize = (pageWidth / 47.5) + 'px'
    $('zoomReset').textContent = Math.round(zoom * 100) + '%'
    $('zoomIn').disabled = zoom >= 2
    $('zoomOut').disabled = zoom <= .6
  }
  function togglePreview() {
    const expanded = document.body.classList.toggle('expanded')
    if (expanded) returnFocus = document.activeElement
    $('editor').inert = document.querySelector('.topbar').inert = expanded
    $('expand').title = expanded ? 'Close preview' : 'Expand preview'
    $('expand').setAttribute('aria-label', $('expand').title)
    $('expand').replaceChildren(icon(expanded ? 'close' : 'full'))
    zoom = 1
    fit()
    if (expanded) $('expand').focus()
    else returnFocus?.focus()
  }
  on('mobilePreview', togglePreview)
  on('expand', togglePreview)
  on('zoomOut', () => { zoom = Math.max(.6, zoom - .2); fit() })
  on('zoomIn', () => { zoom = Math.min(2, zoom + .2); fit() })
  on('zoomReset', () => { zoom = 1; fit() })
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return
    if (!$('menu').hidden) { menu(false); $('more').focus() }
    else if (document.body.classList.contains('expanded')) togglePreview()
  })
  new ResizeObserver(fit).observe($('viewport'))
  all('button svg').forEach(svg => svg.setAttribute('aria-hidden', 'true'))
  readStorage()
  render()
  fit()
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
