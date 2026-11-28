// Request-body schemas for every POST/PUT/PATCH route, keyed by 'METHOD /path'.
// Top-level objects are strict: unknown fields are rejected. Nested records that
// round-trip through the database (timeline items, shots, form fields, proposal
// packages) are loose objects with typed known keys and size caps, so saving
// them never silently drops data.
// tests/validation.test.js fails if a route in server/index.js has no entry here.
import { z } from 'zod'

// ── Building blocks ──────────────────────────────────────────────
const s = (max) => z.string().max(max)
const req = (max) => z.string().trim().min(1).max(max)
const opt = (schema) => schema.nullable().optional()
const short = s(200), title = s(300), text = s(10_000), long = s(200_000)
const email = z.string().trim().max(254).email()
const emailOrEmpty = z.union([z.literal(''), email])
const id = z.union([z.number().int().positive().max(2_147_483_647), z.string().regex(/^\d{1,10}$/)])
const idOrEmpty = z.union([id, z.literal('')])
const cents = z.union([z.number().int().min(0).max(99_999_999), z.string().regex(/^\d{1,8}$/)])
const date = z.union([z.literal(''), z.string().max(40).regex(/^\d{4}-\d{2}-\d{2}([T ][\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/)])
const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/)
const url = z.union([z.literal(''), z.string().max(2000).regex(/^https?:\/\/\S+$/i)])
const hex = z.union([z.literal(''), z.string().regex(/^#[0-9a-fA-F]{6}$/)])
const phone = s(40)
const bool = z.boolean()
const piId = z.string().regex(/^pi_[A-Za-z0-9]{8,64}$/)
const STAGES = ['inquiry', 'consultation', 'booked', 'in_progress', 'delivered', 'archived']
const loose = (shape = {}) => z.looseObject(shape)
const list = (item, max) => z.array(item).max(max)
const toolField = z.union([s(500), z.number(), z.boolean()])
const empty = z.strictObject({})
const obj = (shape) => z.strictObject(shape)

// ── Shared shapes ────────────────────────────────────────────────
const clientFields = {
  name: req(200), email: opt(emailOrEmpty), phone: opt(phone), event_type: opt(short), event_date: opt(date),
  notes: opt(text), gallery_url: opt(url), secondary_name: opt(short), secondary_email: opt(emailOrEmpty), secondary_phone: opt(phone),
}
const eventFields = { event_name: opt(title), event_type: opt(short), event_date: opt(date), notes: opt(text) }
const sessionType = { name: req(200), description: opt(text), duration_minutes: z.number().int().min(5).max(1440), price_cents: opt(cents), color: opt(hex) }
const paymentLink = {
  title: req(300), description: opt(text), amount_cents: opt(cents), allow_custom_amount: opt(bool),
  min_amount_cents: opt(cents), link_type: opt(z.enum(['fixed', 'tip', 'custom'])),
}
const vendor = {
  category: req(100), name: req(200), contact_name: opt(short), email: opt(emailOrEmpty), phone: opt(phone),
  website: opt(url), notes: opt(text),
}
const pkg = { name: req(200), description: opt(text), price_cents: cents, deposit_cents: opt(cents), features: opt(list(s(500), 50)) }
const proposal = {
  title: req(300), message: opt(text), client_id: opt(idOrEmpty), expires_at: opt(date),
  packages: opt(list(loose({ name: opt(s(200)), price_cents: opt(cents), deposit_cents: opt(cents) }), 20)),
}
const question = loose({
  id: z.union([s(100), z.number()]), type: z.enum(['text', 'textarea', 'select', 'radio', 'date']),
  label: req(1000), required: opt(bool), options: opt(list(s(500), 50)),
})
const answer = z.union([s(10_000), z.number(), z.boolean(), list(s(1000), 50), z.null()])
const shots = list(loose({ text: opt(s(1000)) }), 500)
const timelineItems = list(loose({ time: opt(s(40)), title: opt(s(500)), notes: opt(s(2000)) }), 200)
const leadFormFields = list(z.enum(['name', 'email', 'phone', 'event_type', 'event_date', 'message']), 6)
const slot = loose({ day_of_week: z.number().int().min(0).max(6), start_time: time, end_time: time, active: bool })
const workflow = {
  send_welcome_on_client_create: opt(bool), send_contract_reminder_3_days: opt(bool), send_balance_reminder_7_days: opt(bool),
  send_questionnaire_on_booking: opt(bool), send_thank_you_on_delivery: opt(bool), send_review_request_on_delivery: opt(bool),
  welcome_message: opt(text), thank_you_message: opt(text),
  google_review_url: opt(url), wedding_wire_url: opt(url), the_knot_url: opt(url), facebook_review_url: opt(url),
}
const billingCycle = z.enum(['monthly', 'annual'])

// ── Routes ───────────────────────────────────────────────────────
// Raw-body webhook routes are verified by signature and run before JSON parsing.
export const EXEMPT = new Set(['POST /api/stripe/webhook', 'POST /api/webhooks/clerk'])
// Multipart routes: validated after multer parses the form (see index.js).
export const MULTIPART = new Set(['POST /api/files/upload', 'POST /api/import/analyze', 'POST /api/import/confirm'])

export const schemas = {
  // Public
  'POST /api/unsubscribe': obj({ 'List-Unsubscribe': z.literal('One-Click').optional() }),
  'POST /api/portals/:token/gallery/favorite/:fileId': empty,
  'POST /api/portals/:token/gallery/download-request': empty,
  'POST /api/portals/:token/contracts/:contractId/sign': obj({ signer_name: req(200) }),
  'POST /api/portals/:token/messages': obj({ content: req(5000), sender_name: opt(short) }),
  'POST /api/portals/:token/invoices/:invoiceId/pay': empty,
  'POST /api/portals/:token/invoices/:invoiceId/confirm': obj({ payment_intent_id: piId }),
  'POST /api/portals/:token/questionnaires/:id/respond': obj({ responses: z.record(s(100), answer) }),
  'POST /api/book/:username/book': obj({
    session_type_id: opt(id), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), start_time: time,
    client_name: req(200), client_email: email, client_phone: opt(phone), notes: opt(s(5000)),
  }),
  'POST /api/tools/capture-lead': obj({ email, tool: opt(s(100)), source: opt(s(100)) }),
  'POST /api/tools/shot-list': obj({ venue: opt(toolField), style: opt(toolField), family: opt(toolField), special: opt(toolField) }),
  'POST /api/tools/timeline': obj({
    ceremony_time: opt(toolField), ceremony_duration: opt(toolField), distance: opt(toolField),
    golden_hour: opt(toolField), reception_end: opt(toolField), notes: opt(toolField),
  }),
  'POST /api/tools/questionnaire': obj({ wedding_type: opt(toolField), style: opt(toolField), events: opt(toolField), focus: opt(toolField) }),
  'POST /api/tools/pricing-guide': obj({
    city: opt(toolField), experience: opt(toolField), packages: opt(toolField), hours: opt(toolField), differentiator: opt(toolField),
  }),
  'POST /api/contact': obj({ name: req(200), email, message: req(5000) }),
  'POST /api/lead/:username/submit': obj({
    name: req(200), email: opt(emailOrEmpty), phone: opt(phone), event_type: opt(short), event_date: opt(date), message: opt(s(5000)),
  }),
  'POST /api/pay/:token/charge': obj({ amount_cents: opt(z.number().int().min(0).max(99_999_999)), payer_name: opt(short), payer_email: opt(emailOrEmpty) }),
  'POST /api/pay/:token/confirm': obj({ payment_intent_id: piId }),
  'POST /api/portals/:token/shot-list': obj({ shots, client_notes: opt(text) }),
  'POST /api/portals/:token/timeline/approve': empty,
  'POST /api/proposals/:token/accept': obj({ selected_package_id: z.union([s(100), z.number()]) }),

  // Account, billing, onboarding
  'PUT /api/users/me': obj({
    full_name: opt(short), business_name: opt(short), brand_color: opt(hex), onboarding_completed: opt(bool),
    // A hosted URL, or the onboarding logo as a data URL (capped ~2 MB).
    logo_url: opt(z.union([z.literal(''), z.string().max(2000).regex(/^https?:\/\//i), z.string().max(2_800_000).regex(/^data:image\/(png|jpeg|webp);base64,/)])),
  }),
  'POST /api/auth/me': obj({ ref: opt(s(20)), affiliate_code: opt(s(50)) }),
  'POST /api/feedback': obj({ sentiment: z.enum(['loving_it', 'its_okay', 'having_issues']), feedback_text: opt(s(5000)) }),
  'POST /api/feedback/dismiss': empty,
  'POST /api/stripe/create-checkout': obj({ billingCycle: opt(billingCycle) }),
  'POST /api/stripe/create-portal': empty,
  'POST /api/stripe/cancel-subscription': empty,
  'POST /api/stripe/connect/disconnect': empty,
  'POST /api/stripe/connect/account-session': empty,
  'POST /api/stripe/create-setup-intent': obj({ billingCycle: opt(billingCycle) }),
  'POST /api/stripe/confirm-setup': obj({ paymentMethodId: z.string().regex(/^pm_[A-Za-z0-9]{8,64}$/), immediate: opt(bool), billingCycle: opt(billingCycle) }),
  'POST /api/stripe/switch-to-annual': empty,
  'POST /api/stripe/switch-to-monthly': empty,
  'POST /api/onboarding/checklist-dismiss': empty,
  'POST /api/notifications/:id/read': empty,
  'POST /api/notifications/mark-all-read': empty,
  'POST /api/chat': empty,

  // Clients, events, pipeline
  'POST /api/clients': obj(clientFields),
  'PUT /api/clients/:id': obj(clientFields),
  'POST /api/clients/:id/send-portal-email': empty,
  'PATCH /api/clients/:id/stage': obj({ stage: z.enum(STAGES) }),
  'POST /api/clients/:id/events': obj(eventFields),
  'PUT /api/clients/:id/events/:eventId': obj(eventFields),

  // Contracts, invoices
  'POST /api/contracts': obj({ title: req(300), content: opt(long), client_id: opt(idOrEmpty) }),
  'PUT /api/contracts/:id': obj({ title: req(300), content: opt(long), client_id: opt(idOrEmpty), status: opt(z.enum(['draft', 'sent', 'signed', 'fully_signed'])) }),
  'POST /api/contracts/:id/send': empty,
  'POST /api/contracts/:id/photographer-sign': obj({ signature_name: req(200) }),
  'POST /api/contract-templates': obj({ name: req(200), content: req(200_000) }),
  'POST /api/invoices': obj({ amount_cents: cents, client_id: opt(idOrEmpty), due_date: opt(date), invoice_number: opt(s(100)), notes: opt(text) }),
  'PUT /api/invoices/:id': obj({
    amount_cents: opt(cents), due_date: opt(date), invoice_number: opt(s(100)), notes: opt(text), notify_client: opt(bool),
    status: opt(z.enum(['draft', 'sent', 'paid', 'overdue'])), paid_at: opt(date),
  }),
  'POST /api/invoices/:id/send': empty,

  // Files, galleries
  'POST /api/files/upload': obj({ client_id: opt(idOrEmpty), gallery_id: opt(idOrEmpty) }),
  'POST /api/import/analyze': empty,
  'POST /api/import/confirm': obj({ mapping: s(20_000) }),
  'PATCH /api/files/:id/assign': obj({ client_id: opt(idOrEmpty) }),
  'PATCH /api/files/:id/gallery-order': obj({ display_order: z.number().int().min(0).max(100_000) }),
  'POST /api/galleries': obj({
    name: req(200), description: opt(text), client_id: id, allow_downloads: opt(bool), allow_favorites: opt(bool),
    password_protected: opt(bool), password: opt(s(200)),
  }),
  'PUT /api/galleries/:id': obj({
    name: opt(req(200)), description: opt(text), status: opt(z.enum(['hidden', 'preview', 'delivered'])),
    allow_downloads: opt(bool), allow_favorites: opt(bool), password_protected: opt(bool), password: opt(s(200)),
    cover_file_id: opt(id), force_email: opt(bool),
  }),
  'POST /api/galleries/:id/add-files': obj({ file_ids: list(id, 1000) }),

  // Messages, AI
  'POST /api/messages': obj({ client_id: id, content: req(5000) }),
  'PUT /api/messages/:id': obj({ content: req(5000) }),
  'POST /api/ai/suggest-message': obj({ client_id: opt(idOrEmpty), context: opt(s(5000)) }),
  'POST /api/ai/generate-contract': obj({ client_id: opt(idOrEmpty), template_type: opt(s(200)), custom_instructions: opt(s(5000)) }),
  'POST /api/ai/generate-proposal': obj({ client_id: opt(idOrEmpty), notes: opt(s(5000)) }),

  // Questionnaires, workflows, booking
  'POST /api/questionnaire-templates': obj({ name: req(200), questions: list(question, 100) }),
  'PUT /api/questionnaire-templates/:id': obj({ name: req(200), questions: list(question, 100) }),
  'POST /api/questionnaires': obj({ client_id: id, template_id: id, title: opt(title) }),
  'PUT /api/workflow-settings': obj(workflow),
  'POST /api/session-types': obj(sessionType),
  'PUT /api/session-types/:id': obj({ ...sessionType, active: opt(bool) }),
  'PUT /api/availability': obj({ slots: list(slot, 50) }),
  'PATCH /api/bookings/:id/status': obj({ status: z.enum(['pending', 'confirmed', 'cancelled']) }),

  // Leads, payment links
  'PUT /api/lead-form': obj({ headline: opt(title), subheadline: opt(s(1000)), fields: opt(leadFormFields), brand_color: opt(hex), active: opt(bool) }),
  'PATCH /api/lead-submissions/:id/stage': obj({ stage: z.enum(STAGES) }),
  'POST /api/payment-links': obj(paymentLink),
  'PUT /api/payment-links/:id': obj({ ...paymentLink, active: opt(bool) }),

  // Shot list, vendors, timeline
  'PUT /api/clients/:id/shot-list': obj({ shots, photographer_notes: opt(text) }),
  'POST /api/clients/:id/shot-list/confirm': empty,
  'POST /api/clients/:id/vendors': obj(vendor),
  'PUT /api/clients/:id/vendors/:vendorId': obj(vendor),
  'PUT /api/clients/:id/timeline': obj({ title: opt(title), items: timelineItems }),
  'POST /api/clients/:id/timeline/send': empty,

  // Packages, proposals
  'POST /api/packages': obj(pkg),
  'PUT /api/packages/:id': obj(pkg),
  'POST /api/proposals': obj(proposal),
  'PUT /api/proposals/:id': obj(proposal),
  'POST /api/proposals/:id/duplicate': empty,
  'POST /api/proposals/:id/send': empty,

  // Admin
  'POST /api/admin/test-reminders': empty,
  'POST /api/admin/activate-account': obj({ email }),
  'POST /api/admin/reset-account': obj({ email }),
  'POST /api/admin/affiliates': obj({ name: req(200), email, affiliate_code: req(50), commission_percent: opt(z.number().min(0).max(100)) }),
  'PATCH /api/admin/affiliates/:id': obj({ status: z.enum(['pending', 'active', 'paused']) }),
  'POST /api/admin/generate-content': empty,
  'POST /api/admin/blog/generate': obj({ topic: opt(s(500)) }),
  'POST /api/admin/generate-reddit-content': empty,
  'POST /api/admin/reddit-content': empty,
  'PATCH /api/admin/generated-content/:id': obj({ status: z.enum(['pending', 'posted', 'skipped']) }),
  'POST /api/admin/cold-contacts/import': obj({ contacts: list(loose({ email: opt(s(254)) }), 5000) }),
  'POST /api/admin/cold-suppression': obj({ email, reason: opt(s(500)) }),
  'POST /api/admin/cold-send-test': obj({ email }),
  'POST /api/admin/find-emails': obj({ city: req(100), state: opt(s(100)) }),
  'POST /api/admin/generate-video': loose({}),
  'POST /api/admin/generate-explainer-video': loose({}),
  'POST /api/admin/generate-tour-video': loose({}),
  'POST /api/admin/generate-manim-video': loose({}),
  'POST /api/admin/generate-captions': obj({ script: req(20_000), videoId: opt(id) }),
  'POST /api/admin/ip-bans': obj({ ip: z.string().regex(/^[0-9a-fA-F:.]{3,45}$/), reason: opt(s(500)), expires_at: opt(date) }),
}

// Route patterns → regexes, most specific (fewest params) first.
const compiled = Object.entries(schemas).map(([key, schema]) => {
  const [method, path] = key.split(' ')
  const params = (path.match(/:/g) || []).length
  return { key, method, params, schema, re: new RegExp('^' + path.replace(/:[A-Za-z]+/g, '[^/]+') + '/?$') }
}).sort((a, b) => a.params - b.params)

export function findSchema(method, path) {
  return compiled.find(c => c.method === method && c.re.test(path)) || null
}

// Validate a body against the route's schema. Returns { ok, data } or { ok:false, issues }.
export function validateBody(key, body) {
  const schema = schemas[key]
  const result = schema.safeParse(body ?? {})
  if (result.success) return { ok: true, data: result.data }
  return {
    ok: false,
    issues: result.error.issues.slice(0, 10).map(i => ({
      field: i.path.join('.') || (i.keys ? i.keys.join(', ') : '(body)'),
      problem: i.code === 'unrecognized_keys' ? 'unknown field' : i.message,
    })),
  }
}
