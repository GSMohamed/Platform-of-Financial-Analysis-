import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { useI18n } from '../i18n'

export default function Login() {
  const { lang } = useI18n()
  const { login, loading, error, user } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  if (user) {
    const home = user.role === 'manager' ? '/executive' : user.role === 'analyst' ? '/data-lab' : '/workspace'
    return <Navigate to={home} replace />
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    await login(email.trim(), password)
  }

  return (
    <form onSubmit={submit}>
      <div style={{ fontWeight: 700, fontSize: 17, marginBottom: 16 }}>
        {lang === 'ar' ? 'الدخول إلى منصة التحليل المالي' : 'Sign in to Finance Analyzer'}
      </div>
      <div className="field">
        <label>{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</label>
        <input
          className="input"
          type="email"
          dir="ltr"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="manager@demo.com"
          required
        />
      </div>
      <div className="field">
        <label>{lang === 'ar' ? 'كلمة المرور' : 'Password'}</label>
        <input
          className="input"
          type="password"
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          required
        />
      </div>
      {error && <div className="alert-error" style={{ marginBottom: 12 }}>{error}</div>}
      <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
        {loading ? (lang === 'ar' ? 'جارٍ الدخول…' : 'Signing in…') : lang === 'ar' ? 'تسجيل الدخول' : 'Sign in'}
      </button>
      <div className="hint" style={{ marginTop: 16 }}>
        {lang === 'ar'
          ? 'حسابات تجريبية — manager@demo.com / analyst@demo.com / employee@demo.com — كلمة المرور: Demo@1234'
          : 'Demo accounts — manager@demo.com / analyst@demo.com / employee@demo.com — password: Demo@1234'}
      </div>
    </form>
  )
}
