/**
 * api.js — Centralised Axios instance
 * ======================================
 * - Base URL from VITE_API_URL env variable
 * - Automatically injects the JWT Authorization header on every request
 * - Redirects to /auth on 401 (token expired or invalid)
 *
 * Security note: The JWT is stored in module-level memory (this file).
 * It is never written to localStorage or sessionStorage, which would
 * make it accessible to XSS scripts.
 */

import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// In-memory token store — survives component re-renders but not page reloads
// (by design: forces re-auth on refresh, reducing token lifetime exposure)
let _token = null

export function setToken(token) {
  _token = token
}

export function clearToken() {
  _token = null
}

export function getToken() {
  return _token
}

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
})

// ── Request interceptor: attach JWT ───────────────────────────────────────────
api.interceptors.request.use((config) => {
  if (_token) {
    config.headers['Authorization'] = `Bearer ${_token}`
  }
  return config
})

// ── Response interceptor: handle auth errors ──────────────────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearToken()
      window.location.href = '/auth'
    }
    return Promise.reject(error)
  }
)

export default api
