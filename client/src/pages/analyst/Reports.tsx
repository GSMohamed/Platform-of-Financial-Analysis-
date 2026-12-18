import { useEffect, useState } from 'react'
import { createReport, deleteReport, getChartData, listCharts, listReports } from '../../api/endpoints'
import type { ChartConfig, Report, ReportSection } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import Loader from '../../components/Loader'
import ChartCanvas from '../../components/ChartCanvas'
import { buildEChartsOption } from '../../components/chartOption'

interface DraftSection extends ReportSection {
  chart_ids: number[]
}

export default function Reports() {
  const { lang } = useI18n()
  const [reports, setReports] = useState<Report[]>([])
  const [charts, setCharts] = useState<ChartConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [sections, setSections] = useState<DraftSection[]>([{ heading: '', body: '', kpis: {}, chart_ids: [], table: [] }])
  const [viewing, setViewing] = useState<Report | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const [r, c] = await Promise.all([listReports(), listCharts()])
      setReports(r)
      setCharts(c)
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const addSection = () => setSections([...sections, { heading: '', body: '', kpis: {}, chart_ids: [], table: [] }])

  const updateSection = (i: number, patch: Partial<DraftSection>) => {
    const next = [...sections]
    next[i] = { ...next[i], ...patch }
    setSections(next)
  }

  const toggleChart = (i: number, chartId: number) => {
    const current = sections[i].chart_ids
    updateSection(i, { chart_ids: current.includes(chartId) ? current.filter((c) => c !== chartId) : [...current, chartId] })
  }

  const save = async () => {
    if (!title.trim() || sections.some((s) => !s.heading.trim())) {
      setError(lang === 'ar' ? 'أدخل عنوان التقرير وعنوان كل قسم' : 'Enter the report title and a heading for each section')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await createReport({ title, sections })
      setTitle('')
      setSections([{ heading: '', body: '', kpis: {}, chart_ids: [], table: [] }])
      await load()
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (r: Report) => {
    if (!window.confirm(lang === 'ar' ? `حذف "${r.title}"؟` : `Delete "${r.title}"?`)) return
    try {
      await deleteReport(r.id)
      await load()
    } catch (e) {
      setError(fileErrorMessage(e))
    }
  }

  if (viewing) {
    return (
      <div>
        <div className="row no-print" style={{ marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 21 }}>{viewing.title}</h2>
          <span className="spacer" />
          <button className="btn sm" onClick={() => setViewing(null)}>
            {lang === 'ar' ? 'رجوع' : 'Back'}
          </button>
          <button className="btn primary sm" onClick={() => window.print()}>
            {lang === 'ar' ? 'طباعة / PDF' : 'Print / PDF'}
          </button>
        </div>
        {viewing.sections.map((s, i) => (
          <div key={i} className="card" style={{ marginBottom: 14 }}>
            <div className="card-title">{s.heading}</div>
            {s.body && <p style={{ margin: '0 0 10px' }}>{s.body}</p>}
            {s.chart_ids.map((cid) => (
              <ReportChart key={cid} chartId={cid} charts={charts} />
            ))}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: 21 }}>{lang === 'ar' ? 'التقارير' : 'Reports'}</h2>
      {error && <div className="alert-error" style={{ marginBottom: 12 }}>{error}</div>}

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">{lang === 'ar' ? 'إنشاء تقرير' : 'New report'}</div>
          <div className="field">
            <label>{lang === 'ar' ? 'العنوان' : 'Title'}</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          {sections.map((s, i) => (
            <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, marginBottom: 12 }}>
              <div className="field">
                <label>{lang === 'ar' ? `عنوان القسم ${i + 1}` : `Section ${i + 1} heading`}</label>
                <input className="input" value={s.heading} onChange={(e) => updateSection(i, { heading: e.target.value })} />
              </div>
              <div className="field">
                <label>{lang === 'ar' ? 'النص' : 'Body'}</label>
                <textarea className="input" value={s.body} onChange={(e) => updateSection(i, { body: e.target.value })} />
              </div>
              {charts.length > 0 && (
                <div className="field">
                  <label>{lang === 'ar' ? 'أرفق رسومًا' : 'Attach charts'}</label>
                  <div className="row">
                    {charts.map((c) => (
                      <button
                        key={c.id}
                        className={`btn sm ${s.chart_ids.includes(c.id!) ? 'primary' : ''}`}
                        onClick={() => toggleChart(i, c.id!)}
                      >
                        {c.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
          <div className="row">
            <button className="btn sm" onClick={addSection}>
              + {lang === 'ar' ? 'قسم' : 'Section'}
            </button>
            <span className="spacer" />
            <button className="btn primary" onClick={() => void save()} disabled={saving}>
              {saving ? '…' : lang === 'ar' ? 'حفظ التقرير' : 'Save report'}
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            {lang === 'ar' ? `التقارير المحفوظة (${reports.length})` : `Saved reports (${reports.length})`}
          </div>
          {loading ? (
            <Loader />
          ) : reports.length ? (
            <table className="tbl">
              <thead>
                <tr>
                  <th>{lang === 'ar' ? 'العنوان' : 'Title'}</th>
                  <th className="num">{lang === 'ar' ? 'الأقسام' : 'Sections'}</th>
                  <th>{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id}>
                    <td className="strong">{r.title}</td>
                    <td className="num">{r.sections.length}</td>
                    <td className="sub" dir="ltr">{new Date(r.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        <button className="btn sm" onClick={() => setViewing(r)}>
                          {lang === 'ar' ? 'عرض' : 'View'}
                        </button>
                        <button className="btn danger sm" onClick={() => void remove(r)}>
                          ×
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty">{lang === 'ar' ? 'لا تقارير بعد' : 'No reports yet'}</div>
          )}
        </div>
      </div>
    </div>
  )
}

function ReportChart({ chartId, charts }: { chartId: number; charts: ChartConfig[] }) {
  const [data, setData] = useState<import('../../api/types').ChartData | null>(null)
  const chart = charts.find((c) => c.id === chartId)

  useEffect(() => {
    const load = async () => {
      try {
        setData(await getChartData(chartId))
      } catch {
        setData(null)
      }
    }
    void load()
  }, [chartId])

  if (!chart || !data) return null
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="small muted" style={{ marginBottom: 4 }}>{chart.title}</div>
      <ChartCanvas option={buildEChartsOption(chart, data)} />
    </div>
  )
}
