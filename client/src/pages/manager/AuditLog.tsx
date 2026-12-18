import { useEffect, useState } from 'react'
import { listAudit } from '../../api/endpoints'
import type { AuditEntry } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import Loader from '../../components/Loader'

export default function AuditLog() {
  const { lang } = useI18n()
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        setEntries(await listAudit())
        setError(null)
      } catch (e) {
        setError(fileErrorMessage(e))
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const filtered = entries.filter((e) =>
    !q ? true : `${e.user_email} ${e.action} ${e.entity}`.toLowerCase().includes(q.toLowerCase())
  )

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 21 }}>{lang === 'ar' ? 'سجل التدقيق' : 'Audit log'}</h2>
        <span className="spacer" />
        <input className="input" style={{ width: 260 }} placeholder={lang === 'ar' ? 'بحث…' : 'Search…'} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="card">
        {loading ? (
          <Loader />
        ) : error ? (
          <div className="alert-error">{error}</div>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>{lang === 'ar' ? 'المستخدم' : 'User'}</th>
                <th>{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
                <th>{lang === 'ar' ? 'الكيان' : 'Entity'}</th>
                <th>{lang === 'ar' ? 'التفاصيل' : 'Detail'}</th>
                <th>{lang === 'ar' ? 'الوقت' : 'Time'}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id}>
                  <td dir="ltr">{e.user_email}</td>
                  <td>
                    <span className="badge blue">{e.action}</span>
                  </td>
                  <td className="sub">
                    {e.entity} {e.entity_id ? `#${e.entity_id}` : ''}
                  </td>
                  <td className="sub" dir="ltr" style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {Object.keys(e.detail || {}).length ? JSON.stringify(e.detail) : '—'}
                  </td>
                  <td className="sub" dir="ltr">{new Date(e.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
