import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api'
import toast from 'react-hot-toast'

export default function Auth() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const googleBtnRef = useRef(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isAuthenticated) navigate('/')
  }, [isAuthenticated, navigate])

  // ── Google One-Tap ──────────────────────────────────────────────────────────
  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!clientId || !window.google) return

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async (response) => {
        try {
          setLoading(true)
          await login(response.credential)
          navigate('/')
        } catch {
          /* errors handled in AuthContext */
        } finally {
          setLoading(false)
        }
      },
    })

    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      width: 380,
    })
  }, [login, navigate])

  // ── Email / password (demo — swap for real logic) ──────────────────────────
  const handleEmailLogin = async (e) => {
    e.preventDefault()
    if (!email || !password) { toast.error('Please fill in all fields'); return }
    toast.error('Email login not yet configured — use Google OAuth above.')
  }

  return (
    <div className="auth-shell">
      {/* Left panel */}
      <div className="auth-left">
        <div className="auth-tagline">Ministry of Tribal Affairs · Digital India</div>
        <h1 className="auth-heading">
          FRA <span>Atlas</span><br />& WebGIS DSS
        </h1>
        <p className="auth-desc">
          AI-powered Decision Support System for integrated monitoring of Forest
          Rights Act implementation across tribal regions of India. Real-time
          geospatial tracking, OCR-based document processing, and secure claim
          management.
        </p>
        <div className="auth-state-chips">
          {['🌿 Madhya Pradesh', '🌿 Odisha', '🌿 Tripura', '🌿 Telangana'].map(s => (
            <div key={s} className="auth-state-chip">{s}</div>
          ))}
        </div>
        <div style={{ position: 'absolute', bottom: 36, left: 60, right: 60 }}>
          <div className="security-banner" style={{ background: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.45)' }}>
            🔒 TLS 1.3 · JWT HS256 · AES-256 at rest · SHA-256 integrity
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="auth-right">
        <div className="auth-form-wrap">
          <div className="auth-form-title">Secure Access</div>
          <p className="auth-form-sub">
            Sign in to the FRA Atlas monitoring platform
          </p>

          {/* Google OAuth button (rendered by GSI SDK) */}
          <div ref={googleBtnRef} style={{ marginBottom: 20 }} />

          {/* Fallback if GSI hasn't loaded */}
          {!import.meta.env.VITE_GOOGLE_CLIENT_ID && (
            <div style={{ marginBottom: 20, padding: '12px', background: 'var(--parchment)', borderRadius: 10, fontSize: '0.78rem', color: 'var(--muted)', fontFamily: "'DM Mono', monospace" }}>
              ⚠ Set VITE_GOOGLE_CLIENT_ID in frontend/.env to enable Google OAuth
            </div>
          )}

          <div className="auth-divider">or sign in with email</div>

          <form onSubmit={handleEmailLogin}>
            <div className="form-group" style={{ marginBottom: 14 }}>
              <label className="form-label">Email Address</label>
              <input
                className="form-input"
                type="email"
                placeholder="officer@forest.gov.in"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 18 }}>
              <label className="form-label">Password</label>
              <input
                className="form-input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>
            <button
              className="auth-submit-btn"
              type="submit"
              disabled={loading}
            >
              {loading ? 'Authenticating…' : 'Sign In Securely →'}
            </button>
          </form>

          <div className="security-banner" style={{ marginTop: 20 }}>
            🔒 This session is end-to-end encrypted with TLS 1.3
          </div>
        </div>
      </div>
    </div>
  )
}
