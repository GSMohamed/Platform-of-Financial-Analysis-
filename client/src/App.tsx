import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './store/auth'
import { useI18n } from './i18n'
import AppLayout from './layouts/AppLayout'
import AuthLayout from './layouts/AuthLayout'
import RoleGuard from './components/RoleGuard'
import Login from './pages/Login'
import Profile from './pages/Profile'
import ExecutiveDashboard from './pages/manager/ExecutiveDashboard'
import UsersAdmin from './pages/manager/Users'
import AuditLog from './pages/manager/AuditLog'
import DataLab from './pages/analyst/DataLab'
import AnalysisPaths from './pages/analyst/AnalysisPaths'
import ChartStudio from './pages/analyst/ChartStudio'
import TableEditor from './pages/analyst/TableEditor'
import Financials from './pages/analyst/Financials'
import Reports from './pages/analyst/Reports'
import EmployeeWorkspace from './pages/employee/EmployeeWorkspace'

export default function App() {
  const user = useAuth((s) => s.user)
  const lang = useI18n((s) => s.lang)

  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'

  if (!user) {
    return (
      <Routes>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  const home = user.role === 'manager' ? '/executive' : user.role === 'analyst' ? '/data-lab' : '/workspace'

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Navigate to={home} replace />} />
        <Route path="/profile" element={<Profile />} />
        <Route
          path="/executive"
          element={
            <RoleGuard allow={['manager']}>
              <ExecutiveDashboard />
            </RoleGuard>
          }
        />
        <Route
          path="/admin/users"
          element={
            <RoleGuard allow={['manager']}>
              <UsersAdmin />
            </RoleGuard>
          }
        />
        <Route
          path="/admin/audit"
          element={
            <RoleGuard allow={['manager']}>
              <AuditLog />
            </RoleGuard>
          }
        />
        <Route
          path="/data-lab"
          element={
            <RoleGuard allow={['manager', 'analyst']}>
              <DataLab />
            </RoleGuard>
          }
        />
        <Route
          path="/analysis-paths"
          element={
            <RoleGuard allow={['manager', 'analyst']}>
              <AnalysisPaths />
            </RoleGuard>
          }
        />
        <Route
          path="/chart-studio"
          element={
            <RoleGuard allow={['manager', 'analyst']}>
              <ChartStudio />
            </RoleGuard>
          }
        />
        <Route
          path="/tables"
          element={
            <RoleGuard allow={['manager', 'analyst']}>
              <TableEditor />
            </RoleGuard>
          }
        />
        <Route
          path="/financials"
          element={
            <RoleGuard allow={['manager', 'analyst']}>
              <Financials />
            </RoleGuard>
          }
        />
        <Route
          path="/reports"
          element={
            <RoleGuard allow={['manager', 'analyst']}>
              <Reports />
            </RoleGuard>
          }
        />
        <Route
          path="/workspace"
          element={
            <RoleGuard allow={['manager', 'analyst', 'employee']}>
              <EmployeeWorkspace />
            </RoleGuard>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  )
}
