/**
 * AuthContext — Authentication State Management
 * ================================================
 * Provides:
 *   - user object (name, email, role, picture)
 *   - isAuthenticated boolean
 *   - login(googleToken) → calls /auth/google, stores JWT in api.js memory
 *   - logout() → clears token, redirects to /auth
 *
 * The JWT is NEVER stored in localStorage or sessionStorage.
 * It lives only in the api.js module scope for the lifetime of the tab.
 */

import { createContext, useCallback, useContext, useState } from 'react'
import toast from 'react-hot-toast'
import api, { clearToken, setToken } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)

  const login = useCallback(async (googleCredential) => {
    try {
      const { data } = await api.post('/auth/google', { token: googleCredential })
      // data = { jwt, name, email, role, picture }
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
      const msg = err.response?.data?.detail || 'Authentication failed'
      toast.error(msg)
      throw err
    }
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
    toast('Signed out securely.', { icon: '🔒' })
  }, [])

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
