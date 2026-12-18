import { useEffect, useState } from 'react'
import { listDatasets, listPaths, runAnalysis } from '../../api/endpoints'
import type { AnalysisRun, DatasetSummary, PathDefinition } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import Loader from '../../components/Loader'
import Stepper from '../../components/Stepper'
import { VarianceBadge } from '../../components/Badges'
import { money } from '../../components/chartOption'
import KpiCard from '../../components/KpiCard'

export default function AnalysisPaths() {
  const { lang } = useI18n()
  const [paths, setPaths] = useState<PathDefinition[]>([])
  const [datasets, setDatasets] = useState<DatasetSummary[]>([])
  const [datasetId, setDatasetId] = useState<number | null>(null)
  const [activePath, setActivePath] = useState<string | null>(null)
  const [run, setRun] = useState<AnalysisRun | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const [p, d] = await Promise.all([listPaths(), listDatasets()])
        setPaths(p)
        setDatasets(d)
        if (d.length) setDatasetId(d[0].id)
      } catch (e) {
        setError(fileErrorMessage(e))
      }
    }
    void load()
  }, [])

  const go = async (key: string) => {
    if (!datasetId) return
    setRunning(true)
    setError(null)
    setRun(null)
    setActivePath(key)
    try {
      setRun(await runAnalysis(key, datasetId, {}))
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setRunning(false)
    }
  }

  const renderResult = (r: AnalysisRun) => {
    const res = r.result || {}
    if (r.path_type === 'financial_statements') {
      const kpis = (res.kpis || {}) as Record<string, number | null>
      return (
        <div className="grid grid-4" style={{ marginTop: 14 }}>
          <KpiCard label={lang === 'ar' ? 'الإيرادات' : 'Revenue'} value={kpis.revenue ?? '—'} />
          <KpiCard label={lang === 'ar' ? 'الربح الإجمالي' : 'Gross profit'} value={kpis.gross_profit ?? '—'} tone="gold" />
          <KpiCard label={lang === 'ar' ? 'صافي الربح' : 'Net profit'} value={kpis.net_profit ?? '—'} />
          <KpiCard label={lang === 'ar' ? 'الهامش الصافي' : 'Net margin'} value={kpis.net_margin_pct} suffix="%" tone="blue" />
        </div>
      )
    }
    if (r.path_type === 'budget_variance') {
      const variance = (res.variance || {}) as { rows?: { key: string; budget: number; actual: number; variance: number; status: string }[]; totals?: Record<string, number> }
      return variance.rows ? (
        <table className="tbl" style={{ marginTop: 14 }}>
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
            {variance.rows.slice(0, 10).map((v) => (
              <tr key={v.key}>
                <td className="strong">{v.key}</td>
                <td className="num">{money(v.budget)}</td>
                <td className="num">{money(v.actual)}</td>
                <td className="num" style={{ color: v.variance < 0 ? 'var(--ok)' : 'var(--danger)' }}>
                  {v.variance > 0 ? '+' : ''}
                  {money(v.variance)}
                </td>
                <td>
                  <VarianceBadge status={v.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null
    }
    if (r.path_type === 'forecast') {
      const f = (res.forecast || {}) as { history?: { period: string; value: number }[]; forecast?: { period: string; value: number }[]; method?: string }
      return f.history ? (
        <table className="tbl" style={{ marginTop: 14 }}>
          <thead>
            <tr>
              <th>{lang === 'ar' ? 'الفترة' : 'Period'}</th>
              <th className="num">{lang === 'ar' ? 'القيمة' : 'Value'}</th>
              <th>{lang === 'ar' ? 'النوع' : 'Kind'}</th>
            </tr>
          </thead>
          <tbody>
            {f.history!.map((h) => (
              <tr key={`h-${h.period}`}>
                <td>{h.period}</td>
                <td className="num">{money(h.value)}</td>
                <td className="sub">{lang === 'ar' ? 'تاريخي' : 'History'}</td>
              </tr>
            ))}
            {f.forecast!.map((h) => (
              <tr key={`f-${h.period}`} style={{ color: 'var(--accent)' }}>
                <td className="strong">{h.period}</td>
                <td className="num strong">{money(h.value)}</td>
                <td>
                  <span className="badge ok">{lang === 'ar' ? 'تنبؤ' : 'Forecast'}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null
    }
    if (r.path_type === 'data_lab') {
      const cleaning = (res.cleaning || {}) as { rows_before?: number; rows_after?: number; nulls_before?: number; nulls_after?: number; actions?: unknown[] }
      const profile = (res.profile || {}) as { rows?: number; columns?: number }
      return (
        <div className="grid grid-3" style={{ marginTop: 14 }}>
          <KpiCard label={lang === 'ar' ? 'صفوف بعد التنظيف' : 'Rows after clean'} value={cleaning.rows_after ?? '—'} />
          <KpiCard label={lang === 'ar' ? 'قيم فارغة متبقية' : 'Nulls remaining'} value={cleaning.nulls_after ?? '—'} tone="gold" />
          <KpiCard label={lang === 'ar' ? 'أعمدة مُحلَّلة' : 'Profiled columns'} value={profile.columns ?? '—'} tone="blue" />
        </div>
      )
    }
    return null
  }

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: 21 }}>{lang === 'ar' ? 'مسارات التحليل' : 'Analysis paths'}</h2>
      <p className="muted small" style={{ marginTop: -6 }}>
        {lang === 'ar' ? 'اختر مجموعة بيانات ثم شغّل أي مسار موجّه — كل خطوة تُسجَّل مع نتائجها.' : 'Pick a dataset, then run any guided path — every step is recorded with its output.'}
      </p>

      <div className="row" style={{ marginBottom: 16 }}>
        <select className="input" style={{ width: 300 }} value={datasetId ?? ''} onChange={(e) => setDatasetId(Number(e.target.value))}>
          {datasets.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.row_count})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-2">
        {paths.map((p) => (
          <div key={p.key} className={`card ${activePath === p.key ? 'hint' : ''}`} style={{ border: activePath === p.key ? '1px solid var(--accent)' : undefined }}>
            <div className="card-title">{p.label}</div>
            <div className="small muted" style={{ marginBottom: 10 }}>{p.description}</div>
            <div className="small muted" style={{ marginBottom: 14 }}>
              {p.steps.map((s, i) => (
                <span key={s}>
                  {i + 1}. {s}
                  {i < p.steps.length - 1 ? ' → ' : ''}
                </span>
              ))}
            </div>
            <button className="btn primary sm" onClick={() => void go(p.key)} disabled={running || !datasetId}>
              {running && activePath === p.key ? (lang === 'ar' ? 'جارٍ التشغيل…' : 'Running…') : lang === 'ar' ? 'تشغيل' : 'Run'}
            </button>
          </div>
        ))}
      </div>

      {error && <div className="alert-error" style={{ marginTop: 16 }}>{error}</div>}

      {running && <Loader text={lang === 'ar' ? 'جارٍ تنفيذ المسار…' : 'Executing path…'} />}

      {run && (
        <div className="card" style={{ marginTop: 18 }}>
          <div className="card-title">
            {lang === 'ar' ? 'النتيجة' : 'Result'}
            <span className={`badge ${run.status === 'done' ? 'ok' : 'bad'}`}>{run.status}</span>
          </div>
          <Stepper steps={run.steps} />
          {renderResult(run)}
        </div>
      )}
    </div>
  )
}
