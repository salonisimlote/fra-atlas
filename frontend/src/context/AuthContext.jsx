import { createContext, useCallback, useContext, useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import { setToken, clearToken, getToken } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Restore session on page reload
  useEffect(() => {
    const token = getToken()
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]))
        // Check not expired
        if (payload.exp * 1000 > Date.now()) {
          setUser({
            name: payload.name,
            email: payload.email,
            role: payload.role,
            picture: payload.picture,
          })
        } else {
          clearToken()
        }
      } catch {
        clearToken()
      }
    }
    setLoading(false)
  }, [])

  const login = useCallback(async (googleCredential) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: googleCredential })
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.detail || 'Auth failed')
      }

      const data = await response.json()
      setToken(data.jwt)
      setUser({
        name: data.name,
        email: data.email,
        role: data.role,
        picture: data.picture,
      })
      toast.success(`Welcome, ${data.name}!`)
      return data
    } catch (err) {
      console.error('Login error:', err)
      toast.error(err.message || 'Authentication failed')
      throw err
    }
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
    toast('Signed out.', { icon: '🔒' })
  }, [])

  if (loading) return null

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
