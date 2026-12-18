import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { login as apiLogin } from '../api/endpoints'
import { clearSession, setSession } from '../api/client'
import type { Role, User } from '../api/types'

interface AuthState {
  user: User | null
  token: string | null
  loading: boolean
  error: string | null
  login: (email: string, password: string) => Promise<boolean>
  logout: () => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      loading: false,
      error: null,
      login: async (email, password) => {
        set({ loading: true, error: null })
        try {
          const resp = await apiLogin(email, password)
          setSession(resp.access_token, resp.user)
          set({ user: resp.user, token: resp.access_token, loading: false })
          return true
        } catch (err) {
          const e = err as { response?: { data?: { error?: { message?: string } } } }
          set({ error: e?.response?.data?.error?.message || 'Login failed — check server connection', loading: false })
          return false
        }
      },
      logout: () => {
        clearSession()
        set({ user: null, token: null })
      },
    }),
    {
      name: 'fa_auth',
      partialize: (state) => ({ user: state.user, token: state.token }),
    }
  )
)

export function isManager(user: User | null): boolean {
  return user?.role === ('manager' satisfies Role)
}

export function isAnalystOrManager(user: User | null): boolean {
  return user?.role === 'manager' || user?.role === 'analyst'
}
