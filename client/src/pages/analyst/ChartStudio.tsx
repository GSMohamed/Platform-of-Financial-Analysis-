import { useEffect, useState } from 'react'
import { deleteChart, getChartData, listCharts, listDatasets } from '../../api/endpoints'
import type { ChartConfig, ChartData, DatasetSummary } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import ChartEditor from '../../components/ChartEditor'
import ChartCanvas from '../../components/ChartCanvas'
import Loader from '../../components/Loader'
import { buildEChartsOption } from '../../components/chartOption'

export default function ChartStudio() {
  const { lang } = useI18n()
  const [datasets, setDatasets] = useState<DatasetSummary[]>([])
  const [charts, setCharts] = useState<ChartConfig[]>([])
  const [editing, setEditing] = useState<ChartConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const [d, c] = await Promise.all([listDatasets(), listCharts()])
      setDatasets(d)
      setCharts(c)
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

  const [previews, setPreviews] = useState<Record<number, ChartData>>({})
  useEffect(() => {
    const loadPreviews = async () => {
      const acc: Record<number, ChartData> = {}
      for (const c of charts.filter((ch) => ch.id).slice(0, 6)) {
        try {
          acc[c.id!] = await getChartData(c.id!)
        } catch {
          /* skip broken charts */
        }
      }
      setPreviews(acc)
    }
    void loadPreviews()
  }, [charts])

  const remove = async (c: ChartConfig) => {
    if (!window.confirm(lang === 'ar' ? `حذف "${c.title}"؟` : `Delete "${c.title}"?`)) return
    try {
      await deleteChart(c.id!)
      await load()
    } catch (e) {
      setError(fileErrorMessage(e))
    }
  }

  return (
    <div>
      <div className="row" style={{ marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: 21 }}>{lang === 'ar' ? 'استوديو الرسوم البيانية' : 'Chart Studio'}</h2>
        <span className="spacer" />
        {editing && (
          <button className="btn sm" onClick={() => setEditing(null)}>
            {lang === 'ar' ? 'رسم جديد' : 'New chart'}
          </button>
        )}
      </div>

      {error && <div className="alert-error" style={{ marginBottom: 12 }}>{error}</div>}

      {loading ? (
        <Loader />
      ) : datasets.length ? (
        <ChartEditor
          key={editing?.id ?? 'new'}
          datasets={datasets}
          initial={editing}
          onSaved={() => void load()}
        />
      ) : (
        <div className="empty">{lang === 'ar' ? 'ارفع بيانات أولًا من مختبر البيانات' : 'Upload data in the Data Lab first'}</div>
      )}

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-title">
          {lang === 'ar' ? `رسومي المحفوظة (${charts.length})` : `Saved charts (${charts.length})`}
        </div>
        {charts.length ? (
          <div className="grid grid-3">
            {charts.map((c) => (
              <div key={c.id} className="card" style={{ padding: 14 }}>
                <div className="row" style={{ marginBottom: 8 }}>
                  <span className="badge blue">{c.type}</span>
                  <span className="spacer" />
                  <button className="btn sm" onClick={() => setEditing(c)}>
                    {lang === 'ar' ? 'تحرير' : 'Edit'}
                  </button>
                  <button className="btn danger sm" onClick={() => void remove(c)}>
                    ×
                  </button>
                </div>
                <div className="strong small" style={{ marginBottom: 6 }}>{c.title}</div>
                {previews[c.id!] ? (
                  <ChartCanvas option={buildEChartsOption(c, previews[c.id!])} className="chart-box" />
                ) : (
                  <div className="empty">…</div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">{lang === 'ar' ? 'لم تحفظ أي رسم بعد' : 'No saved charts yet'}</div>
        )}
      </div>
    </div>
  )
}
