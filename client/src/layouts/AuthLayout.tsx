import { Outlet } from 'react-router-dom'
import { t as i18nT, useI18n } from '../i18n'

export default function AuthLayout() {
  const { lang } = useI18n()
  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <div className="auth-logo">
          <div className="brand-logo" style={{ width: 44, height: 44, fontSize: 17 }}>
            FA
          </div>
          <div>
            <div className="brand-name">{i18nT('appName', lang)}</div>
            <div className="brand-sub">{i18nT('appTagline', lang)}</div>
          </div>
        </div>
        <Outlet />
      </div>
    </div>
  )
}
