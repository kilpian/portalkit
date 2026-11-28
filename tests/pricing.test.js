// Charge amounts come from the database/server, never the request body.
// Run: npm run test:unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { payLinkChargeAmount, invoicePaidInFull, MAX_CHARGE_CENTS } from '../server/pricing.js'

test('fixed payment link ignores the client amount', () => {
  const link = { link_type: 'fixed', amount_cents: 15000 }
  assert.deepEqual(payLinkChargeAmount(link, 1), { amount: 15000 })
  assert.deepEqual(payLinkChargeAmount(link, 99999999), { amount: 15000 })
  assert.deepEqual(payLinkChargeAmount(link, undefined), { amount: 15000 })
  assert.ok(payLinkChargeAmount({ link_type: 'fixed', amount_cents: null }, 15000).error)
  assert.ok(payLinkChargeAmount({ link_type: 'fixed', amount_cents: 10 }, 15000).error)
})

test('tip/custom payment link is bounded', () => {
  const link = { link_type: 'tip', min_amount_cents: 500 }
  assert.deepEqual(payLinkChargeAmount(link, 2500), { amount: 2500 })
  assert.ok(payLinkChargeAmount(link, 499).error, 'below the link minimum')
  assert.ok(payLinkChargeAmount({ link_type: 'custom' }, 49).error, 'below Stripe 50c floor')
  assert.ok(payLinkChargeAmount(link, MAX_CHARGE_CENTS + 1).error, 'above the cap')
  for (const bad of ['2500', 25.5, -100, NaN, null, {}]) assert.ok(payLinkChargeAmount(link, bad).error, `rejects ${JSON.stringify(bad)}`)
})

test('invoice is paid only when the payment covers its current amount', () => {
  assert.equal(invoicePaidInFull(39000, 39000), true)
  assert.equal(invoicePaidInFull(39000, 39001), true)
  assert.equal(invoicePaidInFull(45000, 39000), false, 'invoice raised after the form opened')
  assert.equal(invoicePaidInFull(null, 39000), false)
  assert.equal(invoicePaidInFull(39000, undefined), false)
})
