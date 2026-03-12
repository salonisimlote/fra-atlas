import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

export default function Auth() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const googleBtnRef = useRef(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isAuthenticated) navigate('/')
  }, [isAuthenticated, navigate])

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!clientId) {
      console.error('VITE_GOOGLE_CLIENT_ID is not set')
      return
    }

    const init = () => {
      if (!window.google?.accounts?.id) return

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          console.log('Google response received:', response)
          if (!response.credential) {
            toast.error('No credential received from Google')
            return
          }
          try {
            setLoading(true)
            await login(response.credential)
            navigate('/', { replace: true })
          } catch (err) {
            console.error('Login failed:', err)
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
    }

    if (window.google?.accounts?.id) {
      init()
    } else {
      const interval = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(interval)
          init()
        }
      }, 200)
      return () => clearInterval(interval)
    }
  }, [login, navigate])

  return (
    <div className="auth-shell">
      <div className="auth-left">
        <div className="auth-tagline">Ministry of Tribal Affairs · Digital India</div>
        <h1 className="auth-heading">
          FRA <span>Atlas</span><br />& WebGIS DSS
        </h1>
        <p className="auth-desc">
          AI-powered Decision Support System for integrated monitoring of Forest
          Rights Act implementation across tribal regions of India.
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

      <div className="auth-right">
        <div className="auth-form-wrap">
          <div className="auth-form-title">Secure Access</div>
          <p className="auth-form-sub">
            Sign in to the FRA Atlas monitoring platform
          </p>

          {loading && (
            <div style={{ textAlign: 'center', padding: '20px', color: 'var(--forest)', fontWeight: 600 }}>
              Authenticating…
            </div>
          )}

          <div ref={googleBtnRef} style={{ marginBottom: 20, minHeight: 44 }} />

          <div className="security-banner" style={{ marginTop: 20 }}>
            🔒 This session is end-to-end encrypted with TLS 1.3
          </div>
        </div>
      </div>
    </div>
  )
}