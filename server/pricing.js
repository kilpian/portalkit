// Charge-amount rules. Every amount charged comes from the database or server
// config; the only client-chosen amount is a tip/custom payment link, and that
// is bounded here. Pure functions so tests/pricing.test.js can cover them.

export const STRIPE_MIN_CENTS = 50
export const MAX_CHARGE_CENTS = 99999999

// Payment link charge. Fixed links: the stored amount, whatever the client sent.
// Tip/custom links: the payer's amount, between max(50c, link minimum) and the cap.
export function payLinkChargeAmount(link, requestedCents) {
  if (link.link_type === 'fixed') {
    const amount = link.amount_cents
    if (!Number.isInteger(amount) || amount < STRIPE_MIN_CENTS) return { error: 'Payment link has no valid amount' }
    return { amount }
  }
  const min = Math.max(STRIPE_MIN_CENTS, link.min_amount_cents || 0)
  if (!Number.isInteger(requestedCents) || requestedCents < min) {
    return { error: `Amount must be at least ${(min / 100).toFixed(2)} USD` }
  }
  if (requestedCents > MAX_CHARGE_CENTS) return { error: 'Amount too large' }
  return { amount: requestedCents }
}

// A client invoice counts as paid only when Stripe collected the invoice's
// current amount (it can change after the payment form was opened).
export function invoicePaidInFull(invoiceAmountCents, paidCents) {
  return Number.isInteger(invoiceAmountCents) && Number.isInteger(paidCents) && paidCents >= invoiceAmountCents
}
