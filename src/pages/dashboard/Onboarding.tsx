import { useState, useRef } from 'react'
import posthog from 'posthog-js'
import { useClerk } from "@clerk/react"
import { usePortalAuth } from '../../context/AuthContext'
import { useApi } from '../../lib/api'

interface OnboardingProps {
  onComplete: () => void
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const { signOut } = useClerk()
  const { setUser } = usePortalAuth()
  const { authFetch } = useApi()
  const [saving, setSaving] = useState(false)
  const [businessName, setBusinessName] = useState('')
  const [brandColor, setBrandColor] = useState('#1B4332')
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null)
  const [saveError, setSaveError] = useState('')
  const [businessNameError, setBusinessNameError] = useState('')
  const [agreedTerms, setAgreedTerms] = useState(false)
  const [agreedPrivacy, setAgreedPrivacy] = useState(false)
  const logoInputRef = useRef<HTMLInputElement>(null)

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setLogoDataUrl(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handleStep1 = async () => {
    if (!businessName.trim()) {
      setBusinessNameError('Please enter your business or studio name')
      return
    }
    setBusinessNameError('')
    setSaving(true)
    setSaveError('')
    try {
      const profileRes = await authFetch('/api/users/me', {
        method: 'put',
        data: {
          business_name: businessName.trim(),
          brand_color: brandColor,
          ...(logoDataUrl ? { logo_url: logoDataUrl } : {}),
          onboarding_completed: true,
        },
      })
      setUser(profileRes.data)
      posthog.capture('onboarding_step1_complete', { business_name: businessName.trim() })
      onComplete()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      setSaveError(msg)
      setSaving(false)
    }
  }

  return (
    <div style={{ background: 'white', borderRadius: 16, boxShadow: '0 24px 80px rgba(0,0,0,0.3)', maxWidth: 480, width: '100%', padding: 32, maxHeight: '90vh', overflowY: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button
          onClick={() => signOut(() => { window.location.href = '/' })}
          style={{ background: 'none', border: 'none', fontSize: 12, color: '#9CA3AF', cursor: 'pointer', padding: '4px 0', textDecoration: 'underline' }}
        >
          Sign out / use different account
        </button>
      </div>

        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 800, color: 'var(--green)', letterSpacing: '-0.04em', marginBottom: 6 }}>
            Portal<em style={{ fontStyle: 'normal', color: '#C9A84C' }}>Kit</em>
          </div>
          <p style={{ fontSize: 14, color: 'var(--text-dim)' }}>Let's set up your account</p>
        </div>

        <div style={{ padding: '8px 0' }}>

          <>
              <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800, color: 'var(--green)', marginBottom: 6 }}>Set up your studio</h1>
              <p style={{ fontSize: 14, color: 'var(--text-dim)', marginBottom: 28, lineHeight: 1.5 }}>This is what your clients see when they open their portal.</p>

              <div style={{ marginBottom: 18 }}>
                <label className="field-label">Business name <span style={{ color: 'var(--color-red)' }}>*</span></label>
                <input
                  className="input"
                  type="text"
                  placeholder="Your Photography Studio"
                  value={businessName}
                  onChange={e => { setBusinessName(e.target.value); if (e.target.value.trim()) setBusinessNameError('') }}
                  autoFocus
                />
                {businessNameError && (
                  <p style={{ color: '#A32D2D', fontSize: 12, marginTop: 4 }}>{businessNameError}</p>
                )}
              </div>

              <div style={{ marginBottom: 18 }}>
                <label className="field-label">Brand color</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input type="color" value={brandColor} onChange={e => setBrandColor(e.target.value)} style={{ width: 44, height: 44, padding: 2, border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer', background: 'transparent' }} />
                  <span style={{ fontSize: 13, color: 'var(--text-dim)', fontFamily: 'monospace' }}>{brandColor}</span>
                </div>
              </div>

              <div style={{ marginBottom: 28 }}>
                <label className="field-label">Logo <span style={{ fontSize: 11, color: 'var(--text-dim)', fontWeight: 400 }}>(optional)</span></label>
                <input ref={logoInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleLogoChange} style={{ display: 'none' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {logoDataUrl ? (
                    <img src={logoDataUrl} alt="Logo preview" style={{ height: 48, maxWidth: 120, objectFit: 'contain', borderRadius: 6, border: '1px solid var(--border)' }} />
                  ) : (
                    <div style={{ width: 48, height: 48, borderRadius: 6, border: '1px dashed var(--border)', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                      </svg>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <button type="button" onClick={() => logoInputRef.current?.click()} style={{ fontSize: 13, fontWeight: 600, padding: '6px 14px', borderRadius: 6, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer' }}>
                      {logoDataUrl ? 'Change' : 'Upload logo'}
                    </button>
                    {logoDataUrl && (
                      <button type="button" onClick={() => setLogoDataUrl(null)} style={{ fontSize: 12, color: 'var(--text-dim)', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left' }}>Remove</button>
                    )}
                  </div>
                </div>
              </div>

              {saveError && (
                <div role="alert" style={{ color: '#A32D2D', fontSize: 13, padding: '8px 12px', background: '#FCEBEB', borderRadius: 6, marginBottom: 12 }}>
                  {saveError}
                </div>
              )}

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer', marginBottom: 10, fontSize: 13, color: '#374151', lineHeight: 1.5 }}>
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={e => setAgreedTerms(e.target.checked)}
                    style={{ marginTop: 2, width: 16, height: 16, accentColor: '#1B4332', flexShrink: 0 }}
                  />
                  I agree to PortalKit's{' '}
                  <a href="/terms" target="_blank" rel="noopener noreferrer" style={{ color: '#1B4332', fontWeight: 600 }}>Terms of Service</a>
                </label>
                <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer', fontSize: 13, color: '#374151', lineHeight: 1.5 }}>
                  <input
                    type="checkbox"
                    checked={agreedPrivacy}
                    onChange={e => setAgreedPrivacy(e.target.checked)}
                    style={{ marginTop: 2, width: 16, height: 16, accentColor: '#1B4332', flexShrink: 0 }}
                  />
                  I have read and agree to the{' '}
                  <a href="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#1B4332', fontWeight: 600 }}>Privacy Policy</a>
                </label>
              </div>

              <p style={{ fontSize: 12, color: 'var(--text-dim)', textAlign: 'center', marginBottom: 12 }}>
                14 day free trial, no credit card required
              </p>

              <button onClick={handleStep1} disabled={saving || !businessName.trim() || !agreedTerms || !agreedPrivacy} className="btn btn-primary" style={{ width: '100%' }}>
                {saving ? 'Saving…' : 'Start my free trial →'}
              </button>
          </>

        </div>
    </div>
  )
}
