// Every POST/PUT/PATCH route in server/index.js must have a body schema, and the
// schemas must reject unknown fields, bad formats, bad enums and out-of-range values.
// Run: npm run test:unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { schemas, EXEMPT, MULTIPART, findSchema, validateBody } from '../server/schemas.js'

const source = fs.readFileSync(new URL('../server/index.js', import.meta.url), 'utf8')
const routes = [...source.matchAll(/app\.(post|put|patch)\(\s*'([^']+)'/g)].map(m => `${m[1].toUpperCase()} ${m[2]}`)

test('every POST/PUT/PATCH route has a schema (or is a signed webhook)', () => {
  const missing = routes.filter(r => !schemas[r] && !EXEMPT.has(r))
  assert.deepEqual(missing, [], `routes without a schema: ${missing.join(', ')}`)
  const stale = Object.keys(schemas).filter(k => !routes.includes(k))
  assert.deepEqual(stale, [], `schemas for routes that no longer exist: ${stale.join(', ')}`)
  for (const k of MULTIPART) assert.ok(source.includes(`validateMultipart('${k}')`), `${k} must call validateMultipart`)
})

test('paths resolve to the right schema', () => {
  assert.equal(findSchema('POST', '/api/portals/abc123/invoices/42/confirm').key, 'POST /api/portals/:token/invoices/:invoiceId/confirm')
  assert.equal(findSchema('PUT', '/api/clients/7').key, 'PUT /api/clients/:id')
  assert.equal(findSchema('POST', '/api/clients/7/events').key, 'POST /api/clients/:id/events')
  assert.equal(findSchema('POST', '/api/nope'), null)
})

const ok = (key, body) => assert.equal(validateBody(key, body).ok, true, `${key} should accept ${JSON.stringify(body)}: ${JSON.stringify(validateBody(key, body).issues)}`)
const bad = (key, body, field) => {
  const r = validateBody(key, body)
  assert.equal(r.ok, false, `${key} should reject ${JSON.stringify(body)}`)
  if (field) assert.ok(r.issues.some(i => i.field.includes(field)), `expected an issue on ${field}: ${JSON.stringify(r.issues)}`)
}

test('public routes', () => {
  const book = 'POST /api/book/:username/book'
  const goodBooking = { session_type_id: 3, date: '2026-12-01', start_time: '14:00', client_name: 'Ana', client_email: 'ana@example.com', client_phone: null }
  ok(book, goodBooking)
  bad(book, { ...goodBooking, is_admin: true }, 'is_admin')               // unknown field
  bad(book, { ...goodBooking, client_email: 'not-an-email' }, 'client_email')
  bad(book, { ...goodBooking, start_time: '2pm' }, 'start_time')
  bad(book, { ...goodBooking, client_name: 'x'.repeat(201) }, 'client_name')
  const lead = 'POST /api/lead/:username/submit'
  ok(lead, { name: 'Ana', email: undefined, message: 'Hi' })
  bad(lead, { email: 'a@b.co' }, 'name')                                   // required
  const charge = 'POST /api/pay/:token/charge'
  ok(charge, { amount_cents: 2500, payer_name: 'Ana', payer_email: 'a@b.co' })
  bad(charge, { amount_cents: '2500' }, 'amount_cents')
  bad(charge, { amount_cents: -1 }, 'amount_cents')
  bad(charge, { amount_cents: 1e9 }, 'amount_cents')
  bad('POST /api/pay/:token/confirm', { payment_intent_id: 'pi_123; DROP TABLE' }, 'payment_intent_id')
  ok('POST /api/portals/:token/invoices/:invoiceId/pay', undefined)        // no body is fine
  bad('POST /api/portals/:token/invoices/:invoiceId/pay', { amount_cents: 1 }, 'amount_cents')
  ok('POST /api/unsubscribe', { 'List-Unsubscribe': 'One-Click' })
  ok('POST /api/portals/:token/questionnaires/:id/respond', { responses: { q1: 'Yes', q2: ['a', 'b'], q3: 3 } })
  bad('POST /api/portals/:token/questionnaires/:id/respond', { responses: { q1: { nested: 'object' } } })
})

test('authenticated routes', () => {
  bad('PATCH /api/clients/:id/stage', { stage: 'hacked' }, 'stage')
  ok('PATCH /api/clients/:id/stage', { stage: 'booked' })
  bad('PUT /api/invoices/:id', { status: 'refunded' }, 'status')
  ok('PUT /api/invoices/:id', { status: 'paid', paid_at: '2026-11-28T10:00:00.000Z' })
  bad('POST /api/stripe/create-checkout', { billingCycle: 'weekly' }, 'billingCycle')
  bad('PUT /api/users/me', { brand_color: 'red;}' }, 'brand_color')
  bad('PUT /api/users/me', { plan: 'active' }, 'plan')                     // can't set your own plan
  ok('PUT /api/users/me', { onboarding_completed: true, business_name: 'Studio' })
  ok('PUT /api/session-types/:id', { name: 'Mini', duration_minutes: 30, price_cents: null, color: '#2563EB', active: true })
  bad('PUT /api/workflow-settings', { id: 1, user_id: 2, send_welcome_on_client_create: true }, 'id')
  ok('PUT /api/lead-form', { headline: 'Book', subheadline: null, fields: ['name', 'email', 'message'], brand_color: '#1B4332', active: true })
  bad('PUT /api/lead-form', { fields: ['name', 'ssn'] }, 'fields')
  bad('POST /api/admin/affiliates', { name: 'A', email: 'a@b.co', affiliate_code: 'X', commission_percent: 150 }, 'commission_percent')
})
