import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SignUp } from "@clerk/react"
import { AgeCheckbox } from '../components/AgeConfirm'

export default function SignUpPage() {
  const [ageOk, setAgeOk] = useState(false)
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
        <div style={{ width: '100%', maxWidth: '480px' }}>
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
        <div style={{ marginBottom: 16 }}>
          <AgeCheckbox checked={ageOk} onChange={setAgeOk} />
        </div>
        {/* The signup form only appears once the box is ticked; the confirmation
            rides along as Clerk unsafeMetadata and the server refuses to create
            an account without it. */}
        {!ageOk ? (
          <p style={{ textAlign: 'center', fontSize: 'var(--text-sm)', color: 'var(--text-dim)', padding: '24px 0' }}>
            Tick the box above to create your account.
          </p>
        ) : (
        <SignUp
          unsafeMetadata={{ age_confirmed_at: new Date().toISOString() }}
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
              rootBox: { width: '100%' },
              card: {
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
        )}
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
