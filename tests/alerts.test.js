// Run: npm run test:unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { slidingCounter, createThrottle } from '../server/alerts.js'

test('sliding counter counts per key inside the window only', () => {
  const count = slidingCounter(10 * 60e3)
  const t0 = 1_000_000
  for (let i = 0; i < 9; i++) count('1.2.3.4', t0 + i * 1000)
  assert.equal(count('1.2.3.4', t0 + 9000), 10, '10th failure in the window')
  assert.equal(count('5.6.7.8', t0 + 9000), 1, 'other IPs are separate')
  assert.equal(count('1.2.3.4', t0 + 11 * 60e3), 1, 'old events age out')
})

test('throttle sends at most once per type per interval and reports held-back alerts', async () => {
  const sent = []
  const alert = createThrottle(15 * 60e3, async (subject, rows) => { sent.push({ subject, rows }) })
  const t0 = 5_000_000
  assert.equal(await alert('auto_ban', 'ban 1', { IP: 'a' }, '', t0), true)
  assert.equal(await alert('auto_ban', 'ban 2', { IP: 'b' }, '', t0 + 60e3), false)
  assert.equal(await alert('auto_ban', 'ban 3', { IP: 'c' }, '', t0 + 120e3), false)
  assert.equal(await alert('webhook_signature', 'sig', {}, '', t0 + 120e3), true, 'types are independent')
  assert.equal(await alert('auto_ban', 'ban 4', { IP: 'd' }, '', t0 + 15 * 60e3), true)
  assert.equal(sent.length, 3)
  assert.equal(sent[2].rows['Also since the last alert'], '2 more (throttled)')
})
