import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const SESSION_KEY = 'fra_jwt'

export function setToken(token) {
  sessionStorage.setItem(SESSION_KEY, token)
}

export function clearToken() {
  sessionStorage.removeItem(SESSION_KEY)
}

export function getToken() {
  return sessionStorage.getItem(SESSION_KEY)
}

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearToken()
      window.location.href = '/'
    }
    return Promise.reject(error)
  }
)

export default api