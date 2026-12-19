import { useState, useEffect, useCallback, useRef } from 'react'
import { usePortalAuth } from '../../context/AuthContext'
import { useApi } from '../../lib/api'

const errMsg = (err: any, fallback: string) => err?.response?.data?.error || fallback

type ToastType = 'success' | 'error'
interface Toast { id: number; msg: string; type: ToastType }

export default function ContentEngine() {
  // ALL hooks first — no exceptions
  const { user } = usePortalAuth()
  const { authFetch } = useApi()
  const [posts, setPosts] = useState<any[]>([])
  const [leads, setLeads] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [activeTab, setActiveTab] = useState('posts')
  const [error, setError] = useState('')
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastId = useRef(0)

  // Blog generation state
  const [blogTopic, setBlogTopic] = useState('')
  const [blogGenerating, setBlogGenerating] = useState(false)
  const [blogResult, setBlogResult] = useState<{ title: string; url: string } | null>(null)

  const isAdmin = !!user?.is_admin

  const showToast = useCallback((msg: string, type: ToastType = 'success') => {
    const id = ++toastId.current
    setToasts(prev => [...prev, { id, msg, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }, [])

  const generateBlogPost = useCallback(async () => {
    setBlogGenerating(true)
    setBlogResult(null)
    try {
      const res = await authFetch('/api/admin/blog/generate', {
        method: 'POST',
        data: { topic: blogTopic.trim() || undefined },
      })
      setBlogResult({ title: res.data.title, url: res.data.url })
      setBlogTopic('')
      showToast('Blog post generated', 'success')
    } catch (err) {
      showToast(errMsg(err, 'Failed to generate blog post'), 'error')
    } finally {
      setBlogGenerating(false)
    }
  }, [blogTopic, showToast, authFetch])

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await authFetch('/api/admin/generated-content')
      setPosts(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      console.error('Fetch posts error:', err)
    } finally {
      setLoading(false)
    }
  }, [authFetch])

  const fetchLeads = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/tool-leads')
      setLeads(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      console.error('Fetch leads error:', err)
    }
  }, [authFetch])


  useEffect(() => {
    if (!isAdmin) return
    fetchPosts()
    fetchLeads()
  }, [isAdmin, fetchPosts, fetchLeads])


  const handleGenerate = async () => {
    setGenerating(true)
    setError('')
    try {
      const res = await authFetch('/api/admin/generate-content', { method: 'POST' })
      if (res.data.success) {
        await fetchPosts()
      } else {
        setError(res.data.error || 'Generation failed')
      }
    } catch (err) {
      setError(errMsg(err, 'Failed to connect. Is Railway running?'))
    } finally {
      setGenerating(false)
    }
  }


  const markStatus = async (id: number, status: 'posted' | 'skipped') => {
    try {
      await authFetch(`/api/admin/generated-content/${id}`, {
        method: 'PATCH',
        data: { status },
      })
      setPosts(prev => prev.map(p => p.id === id ? { ...p, status } : p))
    } catch {}
  }


  // Conditional returns — AFTER all hooks
  if (!user) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading...
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
        <p style={{ fontSize: 16 }}>Not authorized.</p>
        <p style={{ fontSize: 13, marginTop: 8 }}>Signed in as: {user?.email}</p>
      </div>
    )
  }

  return (
    <div style={{ padding: 24, maxWidth: 900 }}>
      {/* Toast notifications */}
      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {toasts.map(t => (
          <div key={t.id} style={{
            padding: '12px 18px',
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600,
            color: 'white',
            background: t.type === 'error' ? '#DC2626' : '#059669',
            boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
            animation: 'slideUp 0.25s ease',
            maxWidth: 320
          }}>
            {t.msg}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
          ⚡ Content Engine
        </h1>
            <button
              onClick={handleGenerate}
              disabled={generating}
              style={{
                background: '#1B4332', color: 'white', border: 'none',
                padding: '10px 20px', borderRadius: 8, fontSize: 14,
                fontWeight: 600, cursor: 'pointer', opacity: generating ? 0.7 : 1
              }}
            >
              {generating ? 'Generating...' : "✨ Generate This Week's Content"}
            </button>
      </div>

      {error && (
        <div style={{
          background: '#FEE2E2', border: '1px solid #FCA5A5',
          borderRadius: 8, padding: '12px 16px',
          color: '#991B1B', fontSize: 13, marginBottom: 16
        }}>
          {error}
        </div>
      )}

      {/* Tabs */}
      <div style={{
        display: 'flex', gap: 4, marginBottom: 20,
        borderBottom: '1px solid var(--border-subtle)', paddingBottom: 0
      }}>
        {['posts', 'leads'].map(t => (
          <button key={t}
            onClick={() => setActiveTab(t)}
            style={{
              padding: '8px 16px', border: 'none', background: 'none',
              cursor: 'pointer', fontSize: 14, fontWeight: 600,
              color: activeTab === t ? '#1B4332' : 'var(--text-muted)',
              borderBottom: activeTab === t ? '2px solid #1B4332' : '2px solid transparent',
              textTransform: 'capitalize' as const
            }}
          >
            {t === 'posts' ? `Posts (${posts.length})` : `Leads (${leads.length})`}
          </button>
        ))}
        <button
          onClick={() => {
            if (activeTab === 'posts') fetchPosts()
            else fetchLeads()
          }}
          style={{ marginLeft: 'auto', padding: '6px 14px', background: 'white', border: '1px solid #E5E7EB', borderRadius: 8, fontSize: 13, cursor: 'pointer' }}
        >
          Refresh
        </button>
      </div>

      {/* Posts tab */}
      {activeTab === 'posts' && (
        <div>
          <div style={{
            background: 'white', borderRadius: 10, padding: 16, marginBottom: 16,
            border: '1px solid var(--border-subtle)', boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
          }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px' }}>Generate Blog Post</h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 12px' }}>
              Writes a post with Claude Haiku and publishes it at <code>/blog/p/&lt;slug&gt;</code>. Leave the topic blank to let Claude pick one.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' as const }}>
              <input
                type="text"
                value={blogTopic}
                onChange={e => setBlogTopic(e.target.value)}
                placeholder="Optional topic (e.g. wedding day timeline tips)"
                style={{ flex: 1, minWidth: 200, padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border-subtle)', fontSize: 13, fontFamily: 'inherit' }}
              />
              <button
                onClick={generateBlogPost}
                disabled={blogGenerating}
                style={{
                  padding: '9px 18px', borderRadius: 8, fontSize: 13, fontWeight: 700,
                  color: '#1B4332', background: '#C9A84C', border: 'none',
                  cursor: blogGenerating ? 'not-allowed' : 'pointer', opacity: blogGenerating ? 0.6 : 1, whiteSpace: 'nowrap' as const,
                }}
              >
                {blogGenerating ? 'Generating…' : 'Generate Blog Post'}
              </button>
            </div>
            {blogResult && (
              <p style={{ fontSize: 13, color: 'var(--color-green, #1B4332)', margin: '12px 0 0' }}>
                ✓ Published: <strong>{blogResult.title}</strong>{' · '}
                <a href={blogResult.url} target="_blank" rel="noopener" style={{ color: '#1B4332', fontWeight: 600 }}>View post →</a>
              </p>
            )}
          </div>
          {loading ? (
            <p style={{ color: '#6B7280', fontSize: 14 }}>Loading...</p>
          ) : posts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
              <p style={{ fontSize: 15, marginBottom: 8 }}>No posts generated yet.</p>
              <p style={{ fontSize: 13 }}>Click "Generate This Week's Content" above.</p>
            </div>
          ) : (
            posts.map((post: any) => (
              <div key={post.id} style={{
                background: 'white', borderRadius: 10, padding: 16, marginBottom: 12,
                border: '1px solid var(--border-subtle)',
                borderLeft: `4px solid ${post.status === 'posted' ? '#059669' : post.status === 'skipped' ? '#9CA3AF' : '#C9A84C'}`,
                boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' as const }}>
                  <span style={{
                    fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
                    background: '#F0FDF4', color: '#14532D', textTransform: 'uppercase' as const
                  }}>
                    {post.angle || 'post'}
                  </span>
                  {post.postproxy_id?.startsWith('x:') ? (
                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
                      background: '#0F172A', color: 'white'
                    }}>
                      𝕏 Tweeted
                    </span>
                  ) : (
                    <span style={{
                      fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 99,
                      background: '#F1F5F9', color: '#64748B'
                    }}>
                      Not tweeted
                    </span>
                  )}
                  <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                    {post.scheduled_for
                      ? new Date(post.scheduled_for).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                      : 'Not scheduled'}
                  </span>
                  <span style={{
                    fontSize: 11, fontWeight: 600, marginLeft: 'auto',
                    color: post.status === 'posted' ? '#059669' : '#6B7280'
                  }}>
                    {post.status}
                  </span>
                </div>
                <p style={{
                  fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.6,
                  whiteSpace: 'pre-wrap', margin: '0 0 10px'
                }}>
                  {post.content}
                </p>
                {post.twitter_content && (
                  <div style={{
                    background: '#F8FAFC', borderRadius: 6, padding: '8px 12px',
                    marginBottom: 10, border: '1px solid #E2E8F0'
                  }}>
                    <p style={{ fontSize: 11, fontWeight: 700, color: '#64748B', margin: '0 0 4px' }}>
                      TWITTER/X VERSION:
                    </p>
                    <p style={{ fontSize: 12, color: '#374151', margin: 0, lineHeight: 1.5 }}>
                      {post.twitter_content}
                    </p>
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' as const }}>
                  <button
                    onClick={() => navigator.clipboard.writeText(post.content)}
                    style={{
                      fontSize: 12, padding: '5px 12px', background: 'none',
                      border: '1px solid var(--border)', borderRadius: 6,
                      cursor: 'pointer', color: 'var(--text-muted)', fontWeight: 600
                    }}
                  >
                    Copy
                  </button>
                  {post.twitter_content && (
                    <button
                      onClick={() => navigator.clipboard.writeText(post.twitter_content)}
                      style={{
                        fontSize: 12, padding: '5px 12px', background: 'none',
                        border: '1px solid var(--border)', borderRadius: 6,
                        cursor: 'pointer', color: 'var(--text-muted)', fontWeight: 600
                      }}
                    >
                      Copy X/Twitter
                    </button>
                  )}
                  {post.status !== 'posted' && (
                    <button
                      onClick={() => markStatus(post.id, 'posted')}
                      style={{
                        fontSize: 12, padding: '5px 12px', background: '#F0FDF4',
                        border: '1px solid #A7F3D0', borderRadius: 6,
                        cursor: 'pointer', color: '#059669', fontWeight: 600
                      }}
                    >
                      Mark Posted
                    </button>
                  )}
                  {post.status !== 'skipped' && post.status !== 'posted' && (
                    <button
                      onClick={() => markStatus(post.id, 'skipped')}
                      style={{
                        fontSize: 12, padding: '5px 12px', background: 'white',
                        border: '1px solid #E5E7EB', borderRadius: 6,
                        cursor: 'pointer', color: '#9CA3AF', fontWeight: 600
                      }}
                    >
                      Skip
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Leads tab */}
      {activeTab === 'leads' && (
        <div>
          {leads.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
              No leads captured yet.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Email', 'Tool', 'Source', 'Date'].map(h => (
                    <th key={h} style={{
                      textAlign: 'left', padding: '8px 12px', fontSize: 12,
                      fontWeight: 700, color: 'var(--text-muted)',
                      borderBottom: '1px solid var(--border)', textTransform: 'uppercase' as const
                    }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {leads.map((lead: any) => (
                  <tr key={lead.id}>
                    <td style={{ padding: '10px 12px', fontSize: 13, borderBottom: '1px solid var(--border-subtle)' }}>{lead.email}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>{lead.tool}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>{lead.source}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                      {new Date(lead.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

    </div>
  )
}
