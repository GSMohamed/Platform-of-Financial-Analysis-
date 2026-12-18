import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../store/auth'

export default function RoleGuard({ allow, children }: { allow: string[]; children: ReactNode }) {
  const user = useAuth((s) => s.user)
  if (!user) return <Navigate to="/login" replace />
  if (!allow.includes(user.role)) {
    const home = user.role === 'manager' ? '/executive' : user.role === 'analyst' ? '/data-lab' : '/workspace'
    return <Navigate to={home} replace />
  }
  return <>{children}</>
}
