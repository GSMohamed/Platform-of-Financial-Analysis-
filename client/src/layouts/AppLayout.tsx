import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { t as i18nT, useI18n } from '../i18n'

export default function AppLayout() {
  const { user, logout } = useAuth()
  const { lang, setLang } = useI18n()
  const t = (key: string) => i18nT(key, lang)

  const isManager = user?.role === 'manager'
  const isAnalyst = user?.role === 'manager' || user?.role === 'analyst'

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">FA</div>
          <div>
            <div className="brand-name">{t('appName')}</div>
            <div className="brand-sub">{t('appTagline')}</div>
          </div>
        </div>

        <div className="nav-section">{t('dashboard')}</div>
        {isManager && (
          <NavLink to="/executive" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            {t('executive')}
          </NavLink>
        )}

        {isAnalyst && (
          <>
            <div className="nav-section">{t('analysisPaths')}</div>
            <NavLink to="/data-lab" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {t('dataLab')}
            </NavLink>
            <NavLink to="/analysis-paths" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {t('analysisPaths')}
            </NavLink>
            <NavLink to="/financials" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {t('financials')}
            </NavLink>
            <NavLink to="/chart-studio" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {t('chartStudio')}
            </NavLink>
            <NavLink to="/tables" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {t('tableEditor')}
            </NavLink>
            <NavLink to="/reports" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {t('reports')}
            </NavLink>
          </>
        )}

        {!isAnalyst && (
          <NavLink to="/workspace" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            {t('myWorkspace')}
          </NavLink>
        )}

        {isManager && (
          <>
            <div className="nav-section">{t('users')}</div>
            <NavLink to="/admin/users" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {t('users')}
            </NavLink>
            <NavLink to="/admin/audit" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {t('auditLog')}
            </NavLink>
          </>
        )}

        <div className="nav-section">{t('profile')}</div>
        <NavLink to="/profile" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
          {t('profile')}
        </NavLink>

        <div className="spacer" />
        <button className="btn ghost sm" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
          {t('language')}
        </button>
        <button className="btn danger sm" onClick={logout} style={{ marginTop: 8 }}>
          {t('logout')}
        </button>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title">{t('appName')}</div>
          <div className="user-chip">
            <div style={{ textAlign: 'end' }}>
              <div className="user-name">{user?.full_name}</div>
              <div className="user-role">{user ? t(user.role) : ''}</div>
            </div>
            <div className="avatar">{initials}</div>
          </div>
        </header>
        <main className="page">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
