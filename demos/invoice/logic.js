(function (root, factory) {
  'use strict'
  const api = factory()
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.InvoiceLogic = api
})(globalThis, function () {
  'use strict'

  const currencies = {
    USD: { name: 'US Dollar', symbol: '$', digits: 2 },
    EUR: { name: 'Euro', symbol: '€', digits: 2 },
    GBP: { name: 'British Pound', symbol: '£', digits: 2 },
    CNY: { name: 'Chinese Yuan', symbol: '¥', digits: 2 },
    JPY: { name: 'Japanese Yen', symbol: '¥', digits: 0 }
  }
  const MAX_LOGO = 400000
  const MAX_ITEMS = 100
  const MAX_MONEY = 9999999.99
  const limits = { name: 80, company: 80, email: 160, address: 320 }
  const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v)
  const isText = (v, max) => typeof v === 'string' && v.length <= max
  const codeFor = code => Object.hasOwn(currencies, code) ? code : 'USD'
  const digitsFor = code => currencies[codeFor(code)].digits

  // Decimal strings keep ties exact. All financial operations use integer scales.
  function divide(n, divisor) {
    return (n + divisor / 2n) / divisor
  }

  function scaled(value, places) {
    if (typeof value !== 'string' && typeof value !== 'number') return 0n
    const text = String(value).trim()
    if (text.length > 40 || !/^(?:\d+\.?\d*|\.\d+)$/.test(text)) return 0n
    const [whole, frac = ''] = text.split('.')
    return BigInt((whole || '0') + frac.padEnd(places, '0').slice(0, places)) +
      (Number(frac[places]) >= 5 ? 1n : 0n)
  }

  const amount = (value, places) => Number(value) / 10 ** places
  function round(value, places = 2) {
    return amount(scaled(value, places), places)
  }

  function formatMoney(value, currency = 'USD') {
    const { symbol, digits } = currencies[codeFor(currency)]
    const units = scaled(value, digits).toString().padStart(digits + 1, '0')
    const whole = digits ? units.slice(0, -digits) : units
    return symbol + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') +
      (digits ? '.' + units.slice(-digits) : '')
  }

  function lineUnits(item, places) {
    return divide(scaled(item.quantity, 3) * scaled(item.price, places), 1000n)
  }

  function lineTotal(item, currency = 'USD') {
    const p = digitsFor(currency)
    return amount(lineUnits(item, p), p)
  }

  function calculate(doc) {
    const p = digitsFor(doc.currency)
    const lines = doc.items.map(item => lineUnits(item, p))
    const subtotal = lines.reduce((sum, line) => sum + line, 0n)
    const rate = v => scaled(Math.min(100, Number(v) || 0), 2)
    const discountRaw = doc.discountMode === 'fixed'
      ? scaled(doc.discount, p) : divide(subtotal * rate(doc.discount), 10000n)
    const discount = discountRaw > subtotal ? subtotal : discountRaw
    const taxable = subtotal - discount
    const tax = divide(taxable * rate(doc.tax), 10000n)
    const shipping = scaled(doc.shipping, p)
    const total = taxable + tax + shipping
    const values = { subtotal, discount, taxable, tax, shipping, total }
    return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, amount(value, p)]))
  }

  function validDate(value) {
    if (typeof value !== 'string' || !/^[1-9]\d{3}-\d\d-\d\d$/.test(value)) return false
    const date = new Date(value + 'T00:00:00Z')
    return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === value
  }

  function formatDate(value) {
    if (!validDate(value)) return '—'
    return new Date(value + 'T00:00:00Z').toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
    })
  }

  function localDay(date = new Date()) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')].join('-')
  }

  function addDays(date, days) {
    if (!validDate(date)) return ''
    const value = new Date(date + 'T00:00:00Z')
    value.setUTCDate(value.getUTCDate() + days)
    return value.toISOString().slice(0, 10)
  }

  const prefix = type => type === 'quote' ? 'QUO' : 'INV'
  function documentNumber(type, date, serial = 1) {
    return prefix(type) + '-' + date.slice(0, 4) + '-' + String(serial).padStart(3, '0')
  }
  function nextNumber(type, date, used = []) {
    const start = documentNumber(type, date).slice(0, -3)
    const serials = used.filter(s => typeof s === 'string' && s.startsWith(start) &&
      /^\d{1,9}$/.test(s.slice(start.length))).map(s => Number(s.slice(start.length)))
    return documentNumber(type, date, Math.max(0, ...serials) + 1)
  }

  function switchType(number, type) {
    if (!number) return ''
    return prefix(type) + '-' + number.replace(/^(INV|QUO)-/i, '')
  }

  const emptyParty = () => ({ name: '', company: '', email: '', address: '' })
  const emptyItem = () => ({ description: '', quantity: 1, unit: '', price: 0 })
  function newDocument(date = localDay()) {
    return {
      version: 1, type: 'invoice', number: documentNumber('invoice', date), currency: 'USD',
      issueDate: date, dueDate: addDays(date, 30),
      from: emptyParty(), to: emptyParty(), logo: '', items: [emptyItem()],
      discountMode: 'percent', discount: 0, tax: 0, shipping: 0, notes: ''
    }
  }

  function sample(date = localDay()) {
    return {
      ...newDocument(date), number: documentNumber('invoice', date, 42), logo: 'forma',
      from: {
        name: 'Maya Chen', company: 'Forma Studio', email: 'maya@forma.example',
        address: '128 Valencia Street\nSan Francisco, CA 94103'
      },
      to: {
        name: 'Alex Morgan', company: 'Luma Labs', email: 'alex@luma.example',
        address: '85 Mercer Street\nNew York, NY 10012'
      },
      items: [
        { description: 'Brand identity design', quantity: 1, price: 1800, unit: 'set' },
        { description: 'Website design', quantity: 5, price: 320, unit: 'pages' },
        { description: 'Design consultation', quantity: 4, price: 125, unit: 'hr' }
      ],
      discount: 10, tax: 8, shipping: 25,
      notes: 'Payment by bank transfer within 30 days.\nThank you for your business!'
    }
  }

  function partyErrors(party) {
    const errors = {}
    if (!party.company.trim() && !party.name.trim()) errors.company = 'Enter a company or a name.'
    if (party.email && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(party.email)) {
      errors.email = 'Use an email like alex@luma.example.'
    }
    return errors
  }

  function numericError(value, max, precision, positive = false) {
    if (value === '' || !Number.isFinite(Number(value))) return 'Enter a number.'
    if (Number(value) < 0 || (positive && !Number(value))) return positive ? 'Use a value above zero.' : 'Use zero or more.'
    if (Number(value) > max) return 'Maximum ' + max + '.'
    if (!new RegExp('^(?:[0-9]+|[0-9]*\\.[0-9]{1,' + Math.max(precision, 1) + '})$').test(String(value)) ||
      (precision === 0 && String(value).includes('.'))) {
      return precision ? 'Up to ' + precision + ' decimals.' : 'Whole numbers only.'
    }
    return ''
  }

  function validate(doc) {
    const errors = {}
    if (!doc.number.trim()) errors.number = 'Enter a document number.'
    if (!validDate(doc.issueDate)) errors.issueDate = 'Choose a valid date.'
    if (!validDate(doc.dueDate)) errors.dueDate = 'Choose a valid date.'
    else if (doc.dueDate < doc.issueDate) errors.dueDate = 'Use the issue date or later.'
    for (const key of ['from', 'to']) {
      const problem = Object.values(partyErrors(doc[key]))[0]
      if (problem) errors[key] = problem
    }
    if (!doc.items.length) errors.items = 'Add at least one item.'
    const p = digitsFor(doc.currency)
    const check = (key, ...args) => {
      const error = numericError(...args)
      if (error) errors[key] = error
    }
    doc.items.forEach((item, i) => {
      if (!item.description.trim()) errors['description' + i] = 'Enter a description.'
      check('quantity' + i, item.quantity, 9999.999, 3, true)
      check('price' + i, item.price, p ? MAX_MONEY : Math.floor(MAX_MONEY), p)
    })
    check('discount', doc.discount, doc.discountMode === 'fixed' ? (p ? MAX_MONEY : Math.floor(MAX_MONEY)) : 100, doc.discountMode === 'fixed' ? p : 2)
    check('shipping', doc.shipping, p ? MAX_MONEY : Math.floor(MAX_MONEY), p)
    check('tax', doc.tax, 100, 2)
    return errors
  }

  function validLogo(logo) {
    return logo === '' || logo === 'forma' || (isText(logo, MAX_LOGO) &&
      /^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/|webp;base64,UklGR|gif;base64,R0lGOD)[A-Za-z0-9+/]+=*$/.test(logo) &&
      logo.split(',')[1].length % 4 === 0)
  }

  function requireThat(condition, reason) {
    if (!condition) throw new Error(reason)
  }

  // Return only known properties. Imported JSON is data, never markup.
  function readDocument(raw) {
    requireThat(isObject(raw) && raw.version === 1, 'Choose an Invoice Studio version 1 document.')
    requireThat(['invoice', 'quote'].includes(raw.type), 'Choose an invoice or quote document.')
    requireThat(typeof raw.currency === 'string' && Object.hasOwn(currencies, raw.currency), 'Unsupported currency.')
    requireThat(isText(raw.number, 36) && isText(raw.notes, 1500), 'Check the number and notes fields.')
    requireThat(['fixed', 'percent'].includes(raw.discountMode), 'Unknown discount mode.')
    requireThat(validLogo(raw.logo), 'The logo format or size is invalid.')
    requireThat(Array.isArray(raw.items) && raw.items.length <= MAX_ITEMS, 'Supply up to 100 line items.')
    const doc = newDocument()
    for (const key of Object.keys(doc)) {
      if (!['items', 'from', 'to'].includes(key)) doc[key] = raw[key]
    }
    for (const side of ['from', 'to']) {
      for (const [key, limit] of Object.entries(limits)) {
        requireThat(isObject(raw[side]) && isText(raw[side][key], limit), 'Check the contact details.')
        doc[side][key] = raw[side][key]
      }
    }
    doc.items = raw.items.map(item => {
      requireThat(isObject(item) && isText(item.description, 300) && isText(item.unit, 12) &&
        typeof item.quantity === 'number' && typeof item.price === 'number', 'Check the line items and amounts.')
      const { description, quantity, price, unit } = item
      return { description, quantity, price, unit }
    })
    requireThat(['tax', 'discount', 'shipping'].every(key => typeof doc[key] === 'number'), 'Amounts must be numbers.')
    const first = Object.entries(validate(doc))[0]
    if (first) throw new Error('Check ' + first[0] + '. ' + first[1])
    return doc
  }

  function serialize(doc) {
    return JSON.stringify(readDocument(doc), null, 2)
  }
  function parse(text) {
    let data
    try { data = JSON.parse(text.replace(/^\uFEFF/, '')) }
    catch { throw new Error('Invalid JSON. Choose an intact Invoice Studio export.') }
    return readDocument(data)
  }

  function csv(doc) {
    const precision = digitsFor(doc.currency)
    const literal = value => /^[\s]*[=+@-]/.test(value) ? "'" + value : value
    const rows = [['Description', 'Quantity', 'Unit', 'Unit price', 'Amount', 'Currency'],
      ...doc.items.map(item => [literal(item.description), item.quantity, literal(item.unit),
        item.price.toFixed(precision), lineTotal(item, doc.currency).toFixed(precision), doc.currency])]
    const cell = value => '"' + String(value).replace(/"/g, '""') + '"'
    return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n'
  }

  function readDraft(input) {
    requireThat(isObject(input) && input.version === 1 && typeof input.id === 'string' &&
      /^[a-zA-Z0-9_-]{1,80}$/.test(input.id) && isText(input.name, 80) && input.name.trim() &&
      Number.isSafeInteger(input.updatedAt) && input.updatedAt > 0 && input.updatedAt <= 8640000000000000,
    'This saved draft is incomplete.')
    return { version: 1, id: input.id, name: input.name.trim(), updatedAt: input.updatedAt,
      document: readDocument(input.document) }
  }

  function readDrafts(text) {
    if (!text) return { drafts: [], skipped: 0 }
    let data
    try { data = JSON.parse(text) } catch { return { drafts: [], skipped: 1 } }
    if (!Array.isArray(data)) return { drafts: [], skipped: 1 }
    const drafts = []
    const ids = new Set()
    for (const raw of data) {
      try {
        const draft = readDraft(raw)
        if (ids.has(draft.id)) continue
        drafts.push(draft)
        ids.add(draft.id)
      } catch { /* Preserve the other valid records. */ }
    }
    drafts.sort((a, b) => b.updatedAt - a.updatedAt)
    return { drafts, skipped: data.length - drafts.length }
  }

  return { currencies, MAX_LOGO, MAX_ITEMS, round, formatMoney, lineTotal, calculate, validDate,
    formatDate, addDays, localDay, documentNumber, nextNumber, switchType, newDocument, sample, emptyItem,
    partyErrors, numericError, validate, validLogo, serialize, parse, csv, readDraft, readDrafts }
})
