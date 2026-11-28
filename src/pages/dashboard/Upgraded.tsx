import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePortalAuth } from '../../context/AuthContext'
import { useApi } from '../../lib/api'

// Stripe's embedded Checkout returns here (return_url). The plan flips to active
// when the webhook lands, so poll /api/auth/me for up to 20s, then go to the dashboard.
export default function Upgraded() {
  const { authFetch } = useApi()
  const { setUser } = usePortalAuth()
  const navigate = useNavigate()
  const [active, setActive] = useState(false)

  useEffect(() => {
    let cancelled = false
    const until = Date.now() + 20_000
    const poll = async () => {
      while (!cancelled && Date.now() < until) {
        try {
          const res = await authFetch('/api/auth/me')
          if (res.data?.plan === 'active') {
            setUser(res.data)
            setActive(true)
            await new Promise(r => setTimeout(r, 1500))
            break
          }
        } catch { /* keep polling */ }
        await new Promise(r => setTimeout(r, 2000))
      }
      if (!cancelled) navigate('/dashboard', { replace: true })
    }
    poll()
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className="card" role="status" aria-live="polite" style={{ padding: '32px 28px', maxWidth: 420, width: '100%', textAlign: 'center' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800, color: 'var(--green)', marginBottom: 8 }}>You're all set</h1>
        <p style={{ fontSize: 15, color: 'var(--text-dim)', lineHeight: 1.5 }}>
          {active ? 'Your plan is active. Taking you to your dashboard…' : 'Finishing up your subscription…'}
        </p>
      </div>
    </div>
  )
}
