const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const handle = require('../server')
const { summary, worse } = require('../src/summary')
const { clean } = require('../src/clean')
const { rows, issues } = clean(require('../data/service-usage.json'))
const services = [...new Set(rows.map(r => r.service))]
const latest = summary(rows, services, '2026-10-24', '2026-10-30')

test('search uses total errors / total requests for 17–23 and 24–30 October', () => {
  const { previous, current } = summary(rows, ['search'], '2026-10-24', '2026-10-30')
  assert.equal(previous.errorRate, 13495 / 1605568)
  assert.equal(current.errorRate, 42156 / 1564182)
  assert.equal((previous.errorRate * 100).toFixed(2), '0.84')
  assert.equal((current.errorRate * 100).toFixed(2), '2.70')
  assert.deepEqual([previous.p95, current.p95], [264, 1102])
})

test('cost uses available days per service, including gaps and invalid costs', () => {
  const gateway = latest.previous.breakdown.find(item => item.service === 'web-gateway')
  assert.equal(gateway.costDays, 6)
  assert.equal(gateway.dailyCost.toFixed(2), '129.29')
  assert.equal(gateway.p95, 44.5)
  assert.equal(latest.previous.dailyCost.toFixed(2), '558.00')
  const { current } = summary(rows, ['search'], '2026-10-08', '2026-10-09')
  assert.equal(current.dailyCost, 133.76)
  assert.equal(current.breakdown[0].costDays, 1)
})

test('only search triggers, even though the fleet error rate also crosses the threshold', () => {
  assert.ok(latest.current.errorRate > latest.previous.errorRate * 1.5)
  assert.deepEqual(latest.attention.alerts.map(a => [a.service, a.reasons]),
    [['search', ['errorRate', 'p95']]])
})

test('apply both error thresholds and require five p95 days in each week', () => {
  const before = { days: 7, errorRate: 0.01, p95: 100, p95Days: 5 }
  const now = { ...before, errorRate: 0.015, p95: 125 }
  assert.deepEqual(worse(now, before), ['errorRate', 'p95'])
  assert.deepEqual(worse({ ...now, p95Days: 4 }, before), ['errorRate'])
  assert.deepEqual(worse(now, { ...before, p95Days: 4 }), ['errorRate'])
  assert.deepEqual(worse({ ...now, errorRate: 0.014, p95: 124 }, before), [])
  assert.deepEqual(worse({ ...before, errorRate: 0.0009 }, { ...before, errorRate: 0 }), [])
})

test('custom periods compare equal adjacent windows, with no partial earlier window', () => {
  const result = summary(rows, services, '2026-10-16', '2026-10-18')
  assert.equal(result.previous.from, '2026-10-13')
  assert.equal(result.previous.to, '2026-10-15')
  assert.equal(result.attention.from, '2026-10-12')
  const early = summary(rows, services, '2026-10-03', '2026-10-05')
  assert.equal(early.previous, null)
  assert.equal(early.attention, null)
})

test('HTTP endpoints expose issues, services and inclusive filtered usage and summary', async t => {
  const server = http.createServer(handle)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port + '/api/'
  async function get(path) {
    const response = await fetch(base + path)
    assert.equal(response.status, 200)
    return response.json()
  }
  assert.deepEqual(await get('issues'), issues)
  assert.equal((await get('services')).length, 8)
  const query = '?service=search&from=2026-10-24&to=2026-10-30'
  const usage = await get('usage' + query)
  assert.equal(usage.length, 7)
  assert.ok(usage.every(row => row.service === 'search'))
  const data = await get('summary' + query)
  assert.equal(data.current.errorRate, 42156 / 1564182)
  assert.equal((await fetch(base + 'summary?from=2026-10-31')).status, 400)
})
