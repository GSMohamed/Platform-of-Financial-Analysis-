import { useEffect, useState } from 'react'
import { computeKpis, computeVariance, listAudit, listDatasets, buildStatements } from '../../api/endpoints'
import type { AuditEntry, KpiResponse, StatementsResponse, VarianceResponse } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import KpiCard from '../../components/KpiCard'
import Loader from '../../components/Loader'
import { VarianceBadge } from '../../components/Badges'
import { money } from '../../components/chartOption'

export default function ExecutiveDashboard() {
  const { lang } = useI18n()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [kpis, setKpis] = useState<KpiResponse | null>(null)
  const [statements, setStatements] = useState<StatementsResponse | null>(null)
  const [variance, setVariance] = useState<VarianceResponse | null>(null)
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [datasetIds, setDatasetIds] = useState<number[]>([])

  useEffect(() => {
    const load = async () => {
      try {
        const datasets = await listDatasets()
        const ids = datasets.map((d) => d.id)
        setDatasetIds(ids)
        if (ids.length) {
          const [k, v] = await Promise.all([computeKpis(ids), computeVariance(ids[0])])
          setKpis(k)
          setVariance(v)
          const financial = datasets.find((d) => d.name.toLowerCase().includes('position')) || datasets[0]
          setStatements(await buildStatements(financial.id))
        }
        setAudit((await listAudit()).slice(0, 6))
      } catch (e) {
        setError(fileErrorMessage(e))
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  if (loading) return <Loader text={lang === 'ar' ? 'جارٍ تحميل اللوحة التنفيذية…' : 'Loading executive dashboard…'} />
  if (error) return <div className="alert-error">{error}</div>

  const m = kpis?.metrics || {}
  const topVariance = (variance?.rows || []).slice(0, 6)
  const pl = statements?.income_statement

  return (
    <div>
      <div className="row" style={{ marginBottom: 18 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 21 }}>{lang === 'ar' ? 'اللوحة التنفيذية' : 'Executive Dashboard'}</h2>
          <span className="muted small">
            {lang === 'ar' ? `ملخص شامل عبر ${datasetIds.length} مجموعة بيانات` : `Consolidated view across ${datasetIds.length} datasets`}
          </span>
        </div>
        <span className="spacer" />
        <span className="badge blue">{lang === 'ar' ? 'المدير — صلاحيات كاملة' : 'Manager — full access'}</span>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <KpiCard label={lang === 'ar' ? 'الإيرادات' : 'Revenue'} value={m.revenue ?? '—'} />
        <KpiCard label={lang === 'ar' ? 'صافي الربح' : 'Net profit'} value={m.net_profit ?? '—'} tone={((m.net_profit ?? 0) > 0) ? 'default' : 'danger'} />
        <KpiCard label={lang === 'ar' ? 'الهامش الإجمالي' : 'Gross margin'} value={m.gross_margin_pct} suffix="%" tone="gold" />
        <KpiCard label={lang === 'ar' ? 'العائد على الاستثمار' : 'ROI'} value={m.roi_pct} suffix="%" tone="blue" />
        <KpiCard label={lang === 'ar' ? 'المصروفات' : 'Expenses'} value={m.total_expenses ?? '—'} tone="danger" />
        <KpiCard label={lang === 'ar' ? 'نسبة التداول' : 'Current ratio'} value={m.current_ratio ?? '—'} hint={m.current_ratio ? (m.current_ratio >= 2 ? (lang === 'ar' ? 'قوية' : 'Strong') : lang === 'ar' ? 'رصد' : 'Watch') : undefined} />
        <KpiCard label={lang === 'ar' ? 'النسبة السريعة' : 'Quick ratio'} value={m.quick_ratio ?? '—'} />
        <KpiCard label={lang === 'ar' ? 'مدة النقد (شهور)' : 'Cash runway (months)'} value={m.cash_runway_months ?? '—'} tone="gold" />
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">
            {lang === 'ar' ? 'أبرز الانحرافات (الموازنة vs الفعلي)' : 'Top variances (budget vs actual)'}
          </div>
          {topVariance.length ? (
            <table className="tbl">
              <thead>
                <tr>
                  <th>{lang === 'ar' ? 'البند' : 'Line'}</th>
                  <th className="num">{lang === 'ar' ? 'الموازنة' : 'Budget'}</th>
                  <th className="num">{lang === 'ar' ? 'الفعلي' : 'Actual'}</th>
                  <th className="num">{lang === 'ar' ? 'الانحراف' : 'Variance'}</th>
                  <th>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {topVariance.map((r) => (
                  <tr key={r.key}>
                    <td className="strong">{r.key}</td>
                    <td className="num">{money(r.budget)}</td>
                    <td className="num">{money(r.actual)}</td>
                    <td className="num" style={{ color: r.variance < 0 ? 'var(--ok)' : 'var(--danger)' }}>
                      {r.variance > 0 ? '+' : ''}
                      {money(r.variance)}
                    </td>
                    <td>
                      <VarianceBadge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty">{lang === 'ar' ? 'لا توجد بيانات موازنة' : 'No budget data available'}</div>
          )}
        </div>

        <div className="card">
          <div className="card-title">{lang === 'ar' ? 'ملخص الأرباح والخسائر' : 'P&L summary'}</div>
          {pl ? (
            <table className="tbl">
              <tbody>
                {pl.lines.map((l) => (
                  <tr key={l.line}>
                    <td className={l.line.startsWith('Total') || l.line.startsWith('Net') || l.line.startsWith('Gross') || l.line.startsWith('Operating') ? 'strong' : ''}>{l.line}</td>
                    <td className="num" style={{ color: l.amount < 0 ? 'var(--danger)' : undefined }}>
                      {money(l.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty">{lang === 'ar' ? 'لا توجد قوائم بعد' : 'No statements yet'}</div>
          )}
          {statements?.balanced !== null && statements?.balanced !== undefined && (
            <div style={{ marginTop: 12 }}>
              <span className={`badge ${statements.balanced ? 'ok' : 'bad'}`}>
                {statements.balanced ? (lang === 'ar' ? 'الميزانية متوازنة' : 'Balance sheet balanced') : lang === 'ar' ? 'الميزانية غير متوازنة' : 'Out of balance'}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-title">{lang === 'ar' ? 'سجل التدقيق الأخير' : 'Recent audit trail'}</div>
        {audit.length ? (
          <table className="tbl">
            <thead>
              <tr>
                <th>{lang === 'ar' ? 'المستخدم' : 'User'}</th>
                <th>{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
                <th>{lang === 'ar' ? 'الكيان' : 'Entity'}</th>
                <th>{lang === 'ar' ? 'الوقت' : 'Time'}</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((a) => (
                <tr key={a.id}>
                  <td>{a.user_email}</td>
                  <td>
                    <span className="badge blue">{a.action}</span>
                  </td>
                  <td className="sub">
                    {a.entity} {a.entity_id ? `#${a.entity_id}` : ''}
                  </td>
                  <td className="sub" dir="ltr">{new Date(a.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty">{lang === 'ar' ? 'لا توجد أحداث' : 'No events'}</div>
        )}
      </div>
    </div>
  )
}

