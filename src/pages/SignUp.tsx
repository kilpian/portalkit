import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { SignUp } from "@clerk/react"
import { AgeCheckbox } from '../components/AgeConfirm'

// The tick survives Clerk's own sub-routes (/signup/verify-email-address, ...)
// and reloads within the tab.
const AGE_KEY = 'pk_signup_age_confirmed_at'
const readAge = () => { try { return sessionStorage.getItem(AGE_KEY) } catch { return null } }

// Clerk buttons that start an account: the primary Continue button and the
// Google/other social buttons. Plain links (Sign in) and inputs stay usable.
const STARTS_SIGNUP = 'button[type="submit"], .cl-formButtonPrimary, [class*="cl-socialButtons"] button, button[class*="cl-socialButtons"]'

export default function SignUpPage() {
  const [ageAt, setAgeAt] = useState<string | null>(readAge)
  const [nudge, setNudge] = useState(false)
  const formRef = useRef<HTMLDivElement>(null)
  // Only the first step needs the tick; verification and later steps never get blocked.
  const onFirstStep = /^\/signup\/?$/.test(useLocation().pathname)

  const setAgeOk = (ok: boolean) => {
    const at = ok ? new Date().toISOString() : null
    try { if (at) sessionStorage.setItem(AGE_KEY, at); else sessionStorage.removeItem(AGE_KEY) } catch { /* storage blocked: state still works */ }
    setAgeAt(at)
    if (ok) setNudge(false)
  }

  // Clerk renders its own form, so block from outside: a capture-phase listener
  // on the wrapper runs before Clerk's handlers and stops the submit/click.
  // The server still refuses to create an account without the confirmation.
  useEffect(() => {
    const el = formRef.current
    if (!el || !onFirstStep || ageAt) return
    const block = (e: Event) => {
      const t = e.target as Element | null
      if (e.type === 'click' && !t?.closest?.(STARTS_SIGNUP)) return
      e.preventDefault()
      e.stopPropagation()
      setNudge(true)
    }
    el.addEventListener('click', block, true)
    el.addEventListener('submit', block, true)
    return () => {
      el.removeEventListener('click', block, true)
      el.removeEventListener('submit', block, true)
    }
  }, [onFirstStep, ageAt])
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const ref = params.get('ref')
    if (ref) localStorage.setItem('portalkit_ref', ref)
    const aff = params.get('aff')
    if (aff) localStorage.setItem('pk_affiliate', aff)
  }, [])

  return (
    <div className="auth-page" style={{ background: '#FDFAF5', minHeight: '100vh' }}>
      <header className="auth-header">
        {/* Real browser navigation, not a router Link — "/" is the static
            marketing homepage (public/index.html), not an SPA route. A
            client-side Link renders the SPA's blank Landing stub instead. */}
        <a href="/" className="auth-logo">
          Portal<em>Kit</em>
        </a>
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-dim)' }}>
          Have an account?{' '}
          <Link to="/signin" style={{ color: 'var(--green)', fontWeight: 600 }}>
            Sign in →
          </Link>
        </span>
      </header>

      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 24px', background: '#FDFAF5', minHeight: 'calc(100vh - 70px)' }}>
        <div style={{ width: '100%', maxWidth: '480px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {/*
          MANUAL CLERK SETUP REQUIRED:
          1. Go to clerk.com → your app → User & Authentication → Email, Phone, Username
          2. Set "Email address" verification to "Email code" (not "None")
          3. Enable "Require email address"
          This ensures users verify their email before accessing the dashboard.
        */}
        <p style={{ textAlign: 'center', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--green)', marginBottom: 16 }}>
          14 day free trial, no credit card required
        </p>
        {onFirstStep && (
          <div style={{ marginBottom: 16, width: '100%' }}>
            <AgeCheckbox centered checked={!!ageAt} onChange={setAgeOk} />
            {nudge && (
              <p role="alert" style={{ textAlign: 'center', color: '#A32D2D', fontSize: 'var(--text-sm)', fontWeight: 600, marginTop: 8 }}>
                Please confirm you are 18 or older to continue.
              </p>
            )}
          </div>
        )}
        {/* Always rendered. The confirmation rides along as Clerk unsafeMetadata
            (only once ticked); the server refuses to create an account without it. */}
        <div ref={formRef} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
        <SignUp
          unsafeMetadata={ageAt ? { age_confirmed_at: ageAt } : undefined}
          routing="path"
          path="/signup"
          forceRedirectUrl="/dashboard"
          appearance={{
            variables: {
              colorPrimary: '#1B4332',
              colorBackground: '#FDFAF5',
              colorInput: '#FFFFFF',
              colorInputForeground: '#374151',
              colorForeground: '#374151',
              colorMutedForeground: '#6B7280',
              colorNeutral: '#1B4332',
              fontFamily: 'Inter, sans-serif',
              borderRadius: '8px',
            },
            elements: {
              // Clerk's card has a fixed width; center it inside the full-width root.
              rootBox: { width: '100%', display: 'flex', justifyContent: 'center' },
              cardBox: { margin: '0 auto' },
              card: {
                margin: '0 auto',
                backgroundColor: '#FDFAF5',
                boxShadow: 'none',
                border: '1px solid #E8E0D0',
                borderRadius: '12px',
              },
              headerTitle: {
                color: '#1B4332',
                fontFamily: "'Bricolage Grotesque', sans-serif",
              },
              headerSubtitle: { color: '#6B7280' },
              socialButtonsBlockButton: {
                backgroundColor: '#FFFFFF',
                border: '1px solid #D4C9B4',
                color: '#374151',
                fontWeight: '500',
              },
              socialButtonsBlockButtonText: { color: '#374151', fontWeight: '500' },
              formButtonPrimary: { backgroundColor: '#1B4332', color: '#FDFAF5' },
              footerActionLink: { color: '#1B4332' },
              identityPreviewEditButton: { color: '#1B4332' },
            },
          }}
        />
        </div>
        </div>
      </main>

      <footer style={{ textAlign: 'center', padding: '20px 24px', borderTop: '1px solid var(--border-subtle)' }}>
        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-faint)' }}>
          © {new Date().getFullYear()} Kilpian LLC dba PortalKit ·{' '}
          <Link to="/privacy" style={{ color: 'var(--text-dim)' }}>Privacy</Link> ·{' '}
          <Link to="/terms" style={{ color: 'var(--text-dim)' }}>Terms</Link>
        </p>
      </footer>
    </div>
  );
}
