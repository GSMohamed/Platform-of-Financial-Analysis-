import { useEffect, useState } from 'react'
import { createUser, deleteUser, listUsers, updateUser } from '../../api/endpoints'
import type { Role, UserAdminRow } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import Loader from '../../components/Loader'
import { StatusBadge } from '../../components/Badges'

const ROLES: Role[] = ['manager', 'analyst', 'employee']

export default function UsersAdmin() {
  const { lang } = useI18n()
  const [users, setUsers] = useState<UserAdminRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('employee')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      setUsers(await listUsers())
      setError(null)
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    setError(null)
    try {
      await createUser({ email, full_name: fullName, password, role })
      setMsg(lang === 'ar' ? 'تم إنشاء المستخدم' : 'User created')
      setEmail('')
      setFullName('')
      setPassword('')
      await load()
    } catch (err) {
      setError(fileErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const changeRole = async (u: UserAdminRow, next: Role) => {
    try {
      await updateUser(u.id, { role: next })
      await load()
    } catch (err) {
      setError(fileErrorMessage(err))
    }
  }

  const toggleActive = async (u: UserAdminRow) => {
    try {
      await updateUser(u.id, { is_active: !u.is_active })
      await load()
    } catch (err) {
      setError(fileErrorMessage(err))
    }
  }

  const remove = async (u: UserAdminRow) => {
    if (!window.confirm(lang === 'ar' ? `حذف ${u.email}؟` : `Delete ${u.email}?`)) return
    try {
      await deleteUser(u.id)
      await load()
    } catch (err) {
      setError(fileErrorMessage(err))
    }
  }

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: 21 }}>{lang === 'ar' ? 'إدارة المستخدمين' : 'User management'}</h2>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">{lang === 'ar' ? 'إضافة مستخدم' : 'Add user'}</div>
          <form onSubmit={add}>
            <div className="field">
              <label>{lang === 'ar' ? 'الاسم الكامل' : 'Full name'}</label>
              <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />
            </div>
            <div className="field">
              <label>{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</label>
              <input className="input" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label>{lang === 'ar' ? 'كلمة المرور' : 'Password'}</label>
              <input className="input" type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </div>
            <div className="field">
              <label>{lang === 'ar' ? 'الدور' : 'Role'}</label>
              <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {lang === 'ar' ? (r === 'manager' ? 'مدير' : r === 'analyst' ? 'محلل بيانات' : 'موظف') : r}
                  </option>
                ))}
              </select>
            </div>
            {error && <div className="alert-error" style={{ marginBottom: 10 }}>{error}</div>}
            {msg && <div className="hint" style={{ marginBottom: 10 }}>{msg}</div>}
            <button className="btn primary" disabled={busy}>
              {busy ? '…' : lang === 'ar' ? 'إضافة' : 'Add'}
            </button>
          </form>
        </div>

        <div className="card">
          <div className="card-title">
            {lang === 'ar' ? `المستخدمون (${users.length})` : `Users (${users.length})`}
          </div>
          {loading ? (
            <Loader />
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>{lang === 'ar' ? 'المستخدم' : 'User'}</th>
                  <th>{lang === 'ar' ? 'الدور' : 'Role'}</th>
                  <th>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="strong">{u.full_name}</div>
                      <div className="sub" dir="ltr">{u.email}</div>
                    </td>
                    <td>
                      <select
                        className="input"
                        style={{ padding: '4px 8px', fontSize: 12.5 }}
                        value={u.role}
                        onChange={(e) => void changeRole(u, e.target.value as Role)}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <StatusBadge ok={u.is_active} />
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        <button className="btn sm" onClick={() => void toggleActive(u)}>
{u.is_active ? (lang === 'ar' ? 'تعطيل' : 'Disable') : (lang === 'ar' ? 'تفعيل' : 'Enable')}
                        </button>
                        <button className="btn danger sm" onClick={() => void remove(u)}>
                          ×
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
