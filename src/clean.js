const DAY = 86400000

function validDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) return false
  return new Date(date).toISOString().slice(0, 10) === date
}

function shift(date, days) {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10)
}

function clean(input) {
  const issues = []
  const byDay = new Map()
  const originalKeys = new Set(input.map(row => row.date + '/' + row.service))
  let lastDate = ''

  for (const [i, raw] of input.entries()) {
    const { date, service, region, requests, errors } = raw
    const source = { row: i + 1, date, service }
    function record(action, reason) {
      issues.push({ ...source, action, reason })
    }

    if (!validDate(date) || typeof service !== 'string' || !service.trim() ||
        typeof region !== 'string' || !region.trim()) {
      record('dropped', 'Invalid date, service or region')
      continue
    }
    if (!Number.isSafeInteger(requests) || !Number.isSafeInteger(errors) ||
        requests < 0 || errors < 0 || errors > requests) {
      record('dropped', 'Invalid counts or more errors than requests')
      continue
    }
    if (date < lastDate) record('sorted', 'Out of date order, sorted chronologically')
    lastDate = date

    const name = service.trim().toLowerCase()
    const key = date + '/' + name
    // Prefer the canonical spelling when both appear, regardless of file order.
    if (name !== service && originalKeys.has(key)) {
      record('dropped', 'Name conflicts with ' + name + ' on this date, identity uncertain')
      continue
    }
    const existing = byDay.get(key)
    if (existing) {
      const identical = Object.keys(raw).length === Object.keys(existing).length &&
        Object.keys(raw).every(field => raw[field] === existing[field])
      record('dropped', identical ? 'Exact duplicate' : 'Conflicting record for ' + name)
      continue
    }

    const row = { ...raw, service: name }
    const changes = []
    if (service !== name) changes.push('Normalized name to ' + name)
    for (const field of ['p95_ms', 'cost_usd']) {
      if (!Number.isFinite(row[field]) || row[field] < 0) {
        changes.push(field + ' unavailable (' + row[field] + ')')
        row[field] = null
      }
    }
    if (changes.length) record('cleaned', changes.join(', '))
    byDay.set(key, row)
  }

  const rows = [...byDay.values()].sort((a, b) =>
    a.date.localeCompare(b.date) || a.service.localeCompare(b.service))
  const services = new Set(rows.map(row => row.service))
  for (const service of services) {
    for (let date = rows[0].date; date <= rows.at(-1).date; date = shift(date, 1)) {
      if (!byDay.has(date + '/' + service)) {
        issues.push({ action: 'gap', date, service, reason: 'Missing service-day' })
      }
    }
  }
  return { rows, issues }
}

module.exports = { clean, validDate, shift, DAY }
