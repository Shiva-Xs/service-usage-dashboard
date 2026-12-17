const { DAY, shift } = require('./clean')

function median(values) {
  if (!values.length) return null
  values.sort((a, b) => a - b)
  const mid = Math.floor(values.length / 2)
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2
}

function metrics(rows) {
  let requests = 0, errors = 0, cents = 0, costDays = 0
  const latencies = []
  for (const row of rows) {
    requests += row.requests
    errors += row.errors
    if (row.p95_ms !== null) latencies.push(row.p95_ms)
    if (row.cost_usd !== null) {
      cents += Math.round(row.cost_usd * 100)
      costDays++
    }
  }
  return {
    requests, errors, days: rows.length, costDays, p95Days: latencies.length,
    errorRate: requests ? errors / requests : null,
    p95: median(latencies),
    dailyCost: costDays ? cents / costDays / 100 : null
  }
}

function period(rows, services, from, to) {
  const selected = rows.filter(row => services.includes(row.service) && row.date >= from && row.date <= to)
  const days = (Date.parse(to) - Date.parse(from)) / DAY + 1
  const breakdown = services.map(service => {
    const records = selected.filter(row => row.service === service)
    return { service, region: records[0]?.region, ...metrics(records) }
  })
  // Each service has its own denominator, including when one service missed a day.
  const { errorRate, p95 } = metrics(selected)
  const dailyCost = breakdown.some(item => item.dailyCost === null)
    ? null : breakdown.reduce((sum, item) => sum + item.dailyCost, 0)
  return { from, to, days, errorRate, p95, dailyCost, breakdown }
}

function worse(now, before) {
  const reasons = []
  if (Math.min(now.days, before.days) >= 5 && before.errorRate !== null &&
      now.errorRate >= before.errorRate * 1.5 && now.errorRate >= before.errorRate + 0.001) {
    reasons.push('errorRate')
  }
  if (Math.min(now.p95Days, before.p95Days) >= 5 &&
      now.p95 > before.p95 && now.p95 >= before.p95 * 1.25) {
    reasons.push('p95')
  }
  return reasons
}

function attention(rows, services, to, first) {
  const start = shift(to, -13)
  if (start < first) return null
  const before = period(rows, services, start, shift(to, -7))
  const now = period(rows, services, shift(to, -6), to)
  const alerts = []
  for (const [i, item] of now.breakdown.entries()) {
    const previous = before.breakdown[i]
    const reasons = worse(item, previous)
    if (reasons.length) alerts.push({ service: item.service, reasons, now: item, previous })
  }
  return { from: now.from, to, previousFrom: start, previousTo: before.to, alerts }
}

function summary(rows, services, from, to) {
  const first = rows[0].date
  const last = rows.at(-1).date
  const current = period(rows, services, from, to)
  const start = shift(from, -current.days)
  const previous = start < first ? null : period(rows, services, start, shift(from, -1))
  return { first, last, current, previous, attention: attention(rows, services, to, first) }
}

module.exports = { summary, worse }
