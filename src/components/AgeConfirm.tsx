import { useState } from 'react'

// Required 18+ / Terms checkbox. Used on the signup page and as a fallback gate
// for accounts that reached the app without confirming (e.g. OAuth from sign-in).
export function AgeCheckbox({ checked, onChange, centered = false }: { checked: boolean; onChange: (v: boolean) => void; centered?: boolean }) {
  return (
    <label style={{ display: 'flex', alignItems: 'flex-start', justifyContent: centered ? 'center' : 'flex-start', gap: 10, fontSize: 'var(--text-sm)', color: '#374151', lineHeight: 1.5, cursor: 'pointer' }}>
      <input type="checkbox" required checked={checked} onChange={e => onChange(e.target.checked)}
        style={{ marginTop: 3, accentColor: '#1B4332', width: 16, height: 16, flexShrink: 0 }} />
      <span>
        I am 18 or older and agree to the{' '}
        <a href="/terms" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--green)', fontWeight: 600 }}>Terms</a>
        {' '}and{' '}
        <a href="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--green)', fontWeight: 600 }}>Privacy Policy</a>
      </span>
    </label>
  )
}

export function AgeGate({ onConfirm, onSignOut }: { onConfirm: () => Promise<void>; onSignOut: () => void }) {
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!checked) return
    setBusy(true)
    setError('')
    try {
      await onConfirm()
    } catch {
      setError('Could not save your confirmation. Please try again.')
      setBusy(false)
    }
  }
  return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: '#FDFAF5' }}>
      <form onSubmit={submit} className="card" style={{ maxWidth: 420, width: '100%', padding: '32px 28px', display: 'grid', gap: 16 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, color: 'var(--green)' }}>One last step</h1>
        <AgeCheckbox checked={checked} onChange={setChecked} />
        <button type="submit" className="btn btn-primary" disabled={!checked || busy}>{busy ? 'Saving…' : 'Continue'}</button>
        <button type="button" className="btn btn-ghost" onClick={onSignOut}>Sign out</button>
        {error && <p role="alert" style={{ color: '#A32D2D', fontSize: 13 }}>{error}</p>}
      </form>
    </main>
  )
}
