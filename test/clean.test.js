const test = require('node:test')
const assert = require('node:assert/strict')
const { clean } = require('../src/clean')
const input = require('../data/service-usage.json')
const { rows, issues } = clean(input)

test('two missing latencies and one negative cost leave other metrics intact', () => {
  assert.deepEqual(issues.filter(i => i.action === 'cleaned').map(i => i.row), [38, 67, 114])
  assert.deepEqual(rows.filter(r => r.p95_ms === null).map(r => r.service), ['media-resize', 'auth-api'])
  const missing = rows.filter(r => r.cost_usd === null)
  assert.deepEqual(missing, [{ ...input[66], cost_usd: null }])
  assert.equal(input[66].cost_usd, -130.28)
})

test('discard one exact duplicate and the conflicting Payments-API, preserving the gap', () => {
  assert.equal(rows.length, 239)
  assert.deepEqual(issues.filter(i => i.action === 'dropped').map(i => i.row), [91, 152])
  const payments = rows.filter(r => r.service === 'payments-api')
  assert.equal(payments.length, 30)
  assert.equal(payments.find(r => r.date === '2026-10-19').requests, 95398)
  assert.deepEqual(clean([input[151], input[146]]).rows, [input[146]])
  assert.deepEqual(issues.filter(i => i.action === 'gap').map(i => [i.service, i.date]),
    [['web-gateway', '2026-10-19']])
})

test('sort the late ledger row and account for every issue', () => {
  assert.equal(issues.length, 7)
  assert.equal(issues.find(i => i.action === 'sorted').row, 204)
  const dates = rows.map(r => r.date)
  assert.deepEqual(dates, [...dates].sort())
})

test('normalize a unique name and report invalid dates, missing fields, wrong types and impossible counts', () => {
  const row = { ...input[0], service: ' Auth-API ' }
  const invalid = [{ date: '2026-02-30' }, { region: undefined }, { requests: '10' },
    { errors: -1 }, { requests: 1, errors: 2 }]
  const result = clean([row, ...invalid.map(fields => ({ ...row, ...fields }))])
  assert.deepEqual(result.rows, [input[0]])
  assert.equal(result.issues.filter(i => i.action === 'dropped').length, invalid.length)
})
