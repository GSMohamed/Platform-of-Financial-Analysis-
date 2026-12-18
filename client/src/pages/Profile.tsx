import { useState } from 'react'
import { useAuth } from '../store/auth'
import { changePassword } from '../api/endpoints'
import { fileErrorMessage } from '../api/client'
import { useI18n } from '../i18n'
import { RoleBadge } from '../components/Badges'

export default function Profile() {
  const { user } = useAuth()
  const { lang } = useI18n()
  const [oldPassword, setOld] = useState('')
  const [newPassword, setNew] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    setErr(null)
    try {
      await changePassword(oldPassword, newPassword)
      setMsg(lang === 'ar' ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated successfully')
      setOld('')
      setNew('')
    } catch (error) {
      setErr(fileErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  if (!user) return null

  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="card-title">{lang === 'ar' ? 'الملف الشخصي' : 'Profile'}</div>
        <div className="field">
          <label>{lang === 'ar' ? 'الاسم' : 'Name'}</label>
          <input className="input" value={user.full_name} readOnly />
        </div>
        <div className="field">
          <label>{lang === 'ar' ? 'البريد' : 'Email'}</label>
          <input className="input" value={user.email} readOnly dir="ltr" />
        </div>
        <div className="field">
          <label>{lang === 'ar' ? 'الدور' : 'Role'}</label>
          <div>
            <RoleBadge role={user.role} />
          </div>
        </div>
      </div>
      <div className="card">
        <div className="card-title">{lang === 'ar' ? 'تغيير كلمة المرور' : 'Change password'}</div>
        <form onSubmit={submit}>
          <div className="field">
            <label>{lang === 'ar' ? 'كلمة المرور الحالية' : 'Current password'}</label>
            <input className="input" type="password" dir="ltr" value={oldPassword} onChange={(e) => setOld(e.target.value)} required />
          </div>
          <div className="field">
            <label>{lang === 'ar' ? 'كلمة المرور الجديدة' : 'New password'}</label>
            <input className="input" type="password" dir="ltr" value={newPassword} onChange={(e) => setNew(e.target.value)} required minLength={8} />
          </div>
          {err && <div className="alert-error" style={{ marginBottom: 10 }}>{err}</div>}
          {msg && <div className="hint" style={{ marginBottom: 10 }}>{msg}</div>}
          <button className="btn primary" disabled={busy}>
            {busy ? '…' : lang === 'ar' ? 'تحديث' : 'Update'}
          </button>
        </form>
      </div>
    </div>
  )
}
