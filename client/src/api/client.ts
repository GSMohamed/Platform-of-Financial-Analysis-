import axios from 'axios'

const TOKEN_KEY = 'fa_token'
const USER_KEY = 'fa_user'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setSession(token: string, user: unknown) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '/api/v1'

export const api = axios.create({ baseURL })

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      clearSession()
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  }
)

export interface ApiErrorShape {
  code: string
  message: string
}

export function apiError(error: unknown): ApiErrorShape {
  const e = error as { response?: { data?: { error?: ApiErrorShape } }; message?: string }
  if (e?.response?.data?.error) return e.response.data.error
  return { code: 'network_error', message: e?.message || 'Network error — is the server running?' }
}

export function fileErrorMessage(error: unknown): string {
  return apiError(error).message
}
