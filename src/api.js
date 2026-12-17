const { clean, shift, validDate } = require('./clean')
const { summary } = require('./summary')

const { rows, issues } = clean(require('../data/service-usage.json'))
const services = [...new Set(rows.map(row => row.service))].sort()
const first = rows[0].date
const last = rows.at(-1).date

function api({ pathname, searchParams }, method) {
  function json(data, status = 200) {
    return { data, status }
  }
  if (method !== 'GET') return json({ error: 'GET only' }, 405)
  if (pathname === '/api/issues') return json(issues)
  if (pathname === '/api/services') return json(services)
  if (pathname !== '/api/usage' && pathname !== '/api/summary') {
    return json({ error: 'Not found' }, 404)
  }

  const service = searchParams.get('service')
  if (service && !services.includes(service)) return json({ error: 'Unknown service' }, 400)
  const selected = service ? [service] : services
  const to = searchParams.get('to') || last
  if (!validDate(to) || to < first || to > last) return json({ error: 'Invalid end date' }, 400)
  const weekStart = shift(to, -6)
  const defaultFrom = pathname === '/api/summary' && weekStart > first ? weekStart : first
  const from = searchParams.get('from') || defaultFrom
  if (!validDate(from) || from < first || from > to) {
    return json({ error: 'Invalid date range' }, 400)
  }

  if (pathname === '/api/usage') {
    return json(rows.filter(row =>
      selected.includes(row.service) && row.date >= from && row.date <= to))
  }
  return json(summary(rows, selected, from, to))
}

module.exports = api
