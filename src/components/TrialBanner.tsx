import { useState, useEffect, useRef, type ButtonHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { loadStripe, type Stripe } from '@stripe/stripe-js'
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from '@stripe/react-stripe-js'
import { useSearchParams } from 'react-router-dom'
import { usePortalAuth } from '../context/AuthContext'
import { useApi, UPGRADE_TO_ADD } from '../lib/api'
import { trialDaysLeft, isCardlessTrial, isTrialReadOnly, freeUntil } from '../lib/plan'

// Opens the plan picker from anywhere (Settings, nudge, emails via ?upgrade=1).
export const openCheckout = () => window.dispatchEvent(new Event('pk:open-checkout'))
// Fired after a first portal send / first invoice when the server says so.
export const maybeNudge = (data: { upgrade_nudge?: boolean } | undefined) => {
  if (data?.upgrade_nudge) window.dispatchEvent(new Event('pk:upgrade-nudge'))
}

// Read-only trial: open the picker explaining why, instead of letting a form fail.
export const upgradeToAdd = () => window.dispatchEvent(new CustomEvent('pk:upgrade-required', { detail: { code: 'trial_expired' } }))

// Primary "create" button. In a read-only (ended) trial it becomes "Upgrade to add"
// and opens the picker, so nobody fills in a form that can't be saved.
export function CreateButton({ onClick, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { user } = usePortalAuth()
  if (isTrialReadOnly(user)) return <button {...rest} onClick={upgradeToAdd}>Upgrade to add</button>
  return <button {...rest} onClick={onClick}>{children}</button>
}

const PLANS = {
  monthly: { label: 'Monthly', price: '$39/month', amount: '$39', period: 'month' },
  annual: { label: 'Annual', price: '$348/year ($29/mo)', amount: '$348', period: 'year' },
} as const

// Dialog basics: focus first control, trap Tab, Escape closes, focus returns on unmount.
// Dialogs render into document.body so no layout ancestor can clip or out-stack the
// fixed full-screen backdrop.
function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const items = () => Array.from(ref.current?.querySelectorAll<HTMLElement>('button, a[href], input, iframe, [tabindex]:not([tabindex="-1"])') ?? []).filter(el => !el.hasAttribute('disabled'))
    items()[0]?.focus()
    // Keystrokes inside Stripe's iframe never reach this document, so Tab can leave
    // the dialog from there; pull focus back in whenever it lands outside.
    const onFocusIn = (e: FocusEvent) => {
      if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) items()[0]?.focus()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (e.key !== 'Tab') return
      const els = items()
      if (!els.length) return
      const first = els[0], last = els[els.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusin', onFocusIn)
      prev?.focus?.()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return ref
}

// Mirrors the server: an early upgrade with 49h+ left is billed at trial_ends_at.
function chargeDate(trialEndsAt?: string) {
  if (!trialEndsAt) return null
  const t = new Date(trialEndsAt).getTime()
  if (t <= Date.now() + 49 * 3600e3) return null
  return freeUntil(trialEndsAt)
}

type PickerMode = 'upgrade' | 'nudge' | 'write'

// Stripe.js loads only when someone actually opens Checkout.
let stripePromise: Promise<Stripe | null> | null = null
const getStripe = () => (stripePromise ??= loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string))

function CheckoutPicker({ onClose, mode, trialEndsAt }: { onClose: () => void; mode: PickerMode; trialEndsAt?: string }) {
  const nudge = mode === 'nudge'
  const { authFetch } = useApi()
  const ref = useDialog(onClose)
  const later = chargeDate(trialEndsAt)
  const [cycle, setCycle] = useState<'monthly' | 'annual'>('annual')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Set once the plan is chosen: Stripe's embedded Checkout replaces the plan list.
  const [clientSecret, setClientSecret] = useState<string | null>(null)

  const go = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await authFetch('/api/stripe/create-checkout', { method: 'post', data: { billingCycle: cycle } })
      setClientSecret(res.data.clientSecret)
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setError(e.response?.data?.error || 'Could not start checkout. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  // The focused Continue button unmounts when Checkout appears (and vice versa),
  // so put focus on the first control of the new step.
  useEffect(() => { ref.current?.querySelector<HTMLElement>('button')?.focus() }, [clientSecret, ref])

  const closeBtn = <button onClick={onClose} aria-label="Close" style={{ position: 'absolute', top: 12, right: 14, background: 'none', border: 'none', fontSize: 22, color: 'var(--text-dim)', cursor: 'pointer' }}>×</button>

  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="pk-checkout-title" style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      {clientSecret ? (
      <div className="card" style={{ padding: '48px 12px 12px', maxWidth: 560, width: '100%', position: 'relative', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto' }}>
        <button onClick={() => setClientSecret(null)} style={{ position: 'absolute', top: 12, left: 14, background: 'none', border: 'none', fontSize: 14, fontWeight: 600, color: 'var(--green)', cursor: 'pointer' }}>
          ← Change plan
        </button>
        {closeBtn}
        <h2 id="pk-checkout-title" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          Upgrade PortalKit: {PLANS[cycle].label} plan
        </h2>
        <EmbeddedCheckoutProvider key={clientSecret} stripe={getStripe()} options={{ clientSecret }}>
          <EmbeddedCheckout />
        </EmbeddedCheckoutProvider>
      </div>
      ) : (
      <div className="card" style={{ padding: '32px 28px', maxWidth: 420, width: '100%', position: 'relative' }}>
        {closeBtn}
        <h2 id="pk-checkout-title" style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, color: 'var(--green)', marginBottom: 6 }}>
          {nudge ? 'Nice, your first one is out' : 'Upgrade PortalKit'}
        </h2>
        <p style={{ fontSize: 14, color: 'var(--text-dim)', marginBottom: 18, lineHeight: 1.5 }}>
          {nudge ? 'Keep it running after your trial. Upgrade whenever you\'re ready, no rush.'
            : mode === 'write' ? UPGRADE_TO_ADD : 'Keep every portal, contract and invoice running.'}
        </p>
        <div role="radiogroup" style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
          {(Object.keys(PLANS) as Array<keyof typeof PLANS>).map(k => (
            <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 8, cursor: 'pointer', border: `1.5px solid ${cycle === k ? '#1B4332' : 'var(--border)'}` }}>
              <input type="radio" name="pk-cycle" checked={cycle === k} onChange={() => setCycle(k)} style={{ accentColor: '#1B4332' }} />
              <span style={{ fontWeight: 700, fontSize: 14 }}>{PLANS[k].label}</span>
              <span style={{ marginLeft: 'auto', fontSize: 14, color: 'var(--text-dim)' }}>{PLANS[k].price}</span>
            </label>
          ))}
        </div>
        <button onClick={go} disabled={busy} className="btn btn-primary" style={{ width: '100%' }}>
          {busy ? 'Loading secure checkout…' : 'Continue to checkout →'}
        </button>
        <p style={{ marginTop: 10, fontSize: 12, color: 'var(--text-dim)', textAlign: 'center', lineHeight: 1.5 }}>
          {later
            ? `Free until ${later}. Then ${PLANS[cycle].amount} every ${PLANS[cycle].period} until you cancel.`
            : `${PLANS[cycle].amount} today, then ${PLANS[cycle].amount} every ${PLANS[cycle].period} until you cancel.`} Renews automatically. Cancel anytime. See our{' '}
          <a href="/terms" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--green)' }}>Terms</a>.
        </p>
        {error && <p role="alert" style={{ color: '#A32D2D', fontSize: 13, marginTop: 8, textAlign: 'center' }}>{error}</p>}
      </div>
      )}
    </div>
  , document.body)
}

// Shown once per browser session when a card-less trial has ended. The dashboard
// stays visible behind it, dimmed (no blur), since the data is real and read-only.
function ExpiryModal({ onClose, onUpgrade }: { onClose: () => void; onUpgrade: () => void }) {
  const ref = useDialog(onClose)
  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="pk-expiry-title" aria-describedby="pk-expiry-desc" style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="card" style={{ padding: '32px 28px', maxWidth: 420, width: '100%', textAlign: 'center' }}>
        <h2 id="pk-expiry-title" style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800, color: 'var(--green)', marginBottom: 8 }}>Your trial ended</h2>
        <p id="pk-expiry-desc" style={{ fontSize: 15, color: 'var(--text-dim)', marginBottom: 16, lineHeight: 1.5 }}>Your clients and files are safe.</p>
        <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 20 }}>$39/month or $348/year ($29/mo)</p>
        <button onClick={onUpgrade} className="btn btn-primary" style={{ width: '100%', marginBottom: 10 }}>Upgrade</button>
        <button onClick={onClose} className="btn btn-ghost" style={{ width: '100%' }}>View read only</button>
      </div>
    </div>
  , document.body)
}

export default function TrialBanner() {
  const { user } = usePortalAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [picker, setPicker] = useState<null | PickerMode>(null)
  const [expiryOpen, setExpiryOpen] = useState(false)

  useEffect(() => {
    const open = () => setPicker('upgrade')
    const nudge = () => setPicker('nudge')
    // Any write refused because the trial ended (402 trial_expired, from authFetch
    // on any page, or a read-only CreateButton) opens the picker with the reason.
    const write = (e: Event) => { if ((e as CustomEvent).detail?.code === 'trial_expired') setPicker('write') }
    window.addEventListener('pk:open-checkout', open)
    window.addEventListener('pk:upgrade-nudge', nudge)
    window.addEventListener('pk:upgrade-required', write)
    return () => {
      window.removeEventListener('pk:open-checkout', open)
      window.removeEventListener('pk:upgrade-nudge', nudge)
      window.removeEventListener('pk:upgrade-required', write)
    }
  }, [])

  // Email upgrade links land on /dashboard?upgrade=1.
  useEffect(() => {
    if (searchParams.get('upgrade') === '1' && isCardlessTrial(user)) {
      setPicker('upgrade')
      searchParams.delete('upgrade')
      setSearchParams(searchParams, { replace: true })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const cardless = isCardlessTrial(user)
  const expired = cardless && trialDaysLeft(user) === 0

  useEffect(() => {
    if (!expired) return
    try {
      if (sessionStorage.getItem('pk_expiry_modal')) return
      sessionStorage.setItem('pk_expiry_modal', '1')
    } catch { /* storage blocked: show every load */ }
    setExpiryOpen(true)
  }, [expired])

  if (!cardless) return null
  const days = trialDaysLeft(user)
  const strong = expired || days <= 3

  return (
    <>
      <div role="status" style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
        padding: strong ? '10px 20px' : '6px 20px', fontSize: 13,
        background: strong ? '#FCEBEB' : 'var(--bg-secondary)',
        color: strong ? '#A32D2D' : 'var(--text-dim)',
        borderBottom: `1px solid ${strong ? '#FCA5A5' : 'var(--border)'}`,
        fontWeight: strong ? 600 : 500,
      }}>
        <span>
          {expired
            ? 'Your free trial has ended. Your data is safe and read-only. You can still view and export it.'
            : user?.trial_ends_at ? `Free until ${freeUntil(user.trial_ends_at)}.` : 'Your free trial is active.'}
        </span>
        <button onClick={() => setPicker('upgrade')} style={{
          fontSize: 12, fontWeight: 700, padding: strong ? '6px 14px' : '4px 12px', borderRadius: 6, cursor: 'pointer', whiteSpace: 'nowrap',
          border: strong ? 'none' : '1px solid var(--border)',
          background: strong ? '#1B4332' : 'transparent',
          color: strong ? '#FDFAF5' : 'var(--text-primary)',
        }}>
          Upgrade
        </button>
      </div>
      {expiryOpen && !picker && <ExpiryModal onClose={() => setExpiryOpen(false)} onUpgrade={() => { setExpiryOpen(false); setPicker('upgrade') }} />}
      {picker && <CheckoutPicker mode={picker} trialEndsAt={user?.trial_ends_at} onClose={() => setPicker(null)} />}
    </>
  )
}
