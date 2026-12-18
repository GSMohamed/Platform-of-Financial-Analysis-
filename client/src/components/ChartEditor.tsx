import { useEffect, useMemo, useState } from 'react'
import type { ChartConfig, ChartData, DatasetSummary } from '../api/types'
import { createChart, updateChart } from '../api/endpoints'
import { fileErrorMessage } from '../api/client'
import { useI18n } from '../i18n'
import ChartCanvas from './ChartCanvas'
import { DEFAULT_PALETTE, buildEChartsOption } from './chartOption'
import Loader from './Loader'

const CHART_TYPES: { value: ChartConfig['type']; label: [string, string] }[] = [
  { value: 'line', label: ['خطي', 'Line'] },
  { value: 'bar', label: ['أعمدة', 'Bar'] },
  { value: 'area', label: ['مساحي', 'Area'] },
  { value: 'pie', label: ['دائري', 'Pie'] },
  { value: 'scatter', label: ['انتشار', 'Scatter'] },
]

const AGGS: { value: ChartConfig['agg']; label: [string, string] }[] = [
  { value: 'sum', label: ['مجموع', 'Sum'] },
  { value: 'avg', label: ['متوسط', 'Average'] },
  { value: 'count', label: ['عدد', 'Count'] },
  { value: 'min', label: ['أدنى', 'Min'] },
  { value: 'max', label: ['أعلى', 'Max'] },
]

/** Full interactive chart editor: type, axes, series, aggregation, category filter,
 *  colors, legend/labels toggles — with live preview and save/update. */
export default function ChartEditor({
  datasets,
  initial,
  onSaved,
}: {
  datasets: DatasetSummary[]
  initial?: ChartConfig | null
  onSaved?: (chart: ChartConfig) => void
}) {
  const { lang } = useI18n()
  const L = (pair: [string, string]) => pair[lang === 'ar' ? 0 : 1]

  const blank: ChartConfig = {
    title: '',
    type: 'bar',
    dataset_id: datasets[0]?.id ?? null,
    x_column: '',
    y_columns: [],
    agg: 'sum',
    category: '',
    colors: [],
    options: { legend: true, smooth: true },
  }

  const [cfg, setCfg] = useState<ChartConfig>(initial ? { ...initial } : blank)
  const [data, setData] = useState<ChartData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const dataset = useMemo(() => datasets.find((d) => d.id === cfg.dataset_id) || null, [datasets, cfg.dataset_id])
  const columnNames = dataset?.columns_meta.map((c) => c.name) || []
  const categoryValues = useMemo(() => {
    // Sensible defaults for the ledger format: category column values from the dataset summary is not
    // available, so we offer the common financial categories.
    return ['', 'revenue', 'cogs', 'opex', 'other_income', 'tax', 'cash', 'inventory', 'current_asset', 'non_current_asset', 'current_liability', 'non_current_liability', 'equity', 'cash_inflow_operating', 'cash_outflow_operating', 'cash_inflow_investing', 'cash_outflow_investing', 'cash_inflow_financing', 'cash_outflow_financing']
  }, [])

  // Default x/y when dataset changes
  useEffect(() => {
    if (!dataset) return
    setCfg((c) => {
      const x = columnNames.includes('period') ? 'period' : columnNames[0] || ''
      const y = columnNames.includes('actual') ? ['actual'] : columnNames.filter((n) => n !== x).slice(0, 1)
      return { ...c, x_column: c.x_column && columnNames.includes(c.x_column) ? c.x_column : x, y_columns: c.y_columns.filter((n) => columnNames.includes(n)).length ? c.y_columns : y }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset?.id])

  // Live preview: recompute aggregated data whenever config changes
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!cfg.dataset_id || !cfg.x_column) {
        if (!cancelled) setData(null)
        return
      }
      setLoading(true)
      setError(null)
      try {
        const { api } = await import('../api/client')
        const payload = {
          dataset_id: cfg.dataset_id,
          x_column: cfg.x_column,
          y_columns: cfg.y_columns,
          agg: cfg.agg,
          type: cfg.type,
          category: cfg.category,
        }
        const { data: agg } = await api.post<ChartData>('/charts/preview', payload)
        if (!cancelled) setData(agg)
      } catch {
        if (!cancelled) setData(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.dataset_id, cfg.x_column, cfg.y_columns.join(','), cfg.agg, cfg.type, cfg.category])

  const option = data ? buildEChartsOption(cfg, data) : null

  const saveChart = async () => {
    if (!cfg.title.trim()) {
      setError(lang === 'ar' ? 'أدخل عنوانًا للرسم' : 'Enter a chart title')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const payload: ChartConfig = { ...cfg, colors: cfg.colors.length ? cfg.colors : DEFAULT_PALETTE, options: { ...cfg.options, legend: Boolean(cfg.options?.legend) } }
      const saved = cfg.id ? await updateChart(cfg.id, payload) : await createChart(payload)
      setCfg({ ...saved })
      setSavedMsg(lang === 'ar' ? 'تم الحفظ بنجاح' : 'Saved successfully')
      onSaved?.(saved)
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="card-title">{lang === 'ar' ? 'إعدادات الرسم' : 'Chart settings'}</div>

        <div className="field">
          <label>{lang === 'ar' ? 'العنوان' : 'Title'}</label>
          <input className="input" value={cfg.title} onChange={(e) => setCfg({ ...cfg, title: e.target.value })} />
        </div>

        <div className="field">
          <label>{lang === 'ar' ? 'مجموعة البيانات' : 'Dataset'}</label>
          <select
            className="input"
            value={cfg.dataset_id ?? ''}
            onChange={(e) => setCfg({ ...cfg, dataset_id: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">—</option>
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.row_count})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-2" style={{ gap: 10 }}>
          <div className="field">
            <label>{lang === 'ar' ? 'نوع الرسم' : 'Chart type'}</label>
            <select className="input" value={cfg.type} onChange={(e) => setCfg({ ...cfg, type: e.target.value as ChartConfig['type'] })}>
              {CHART_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {L(t.label)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>{lang === 'ar' ? 'التجميع' : 'Aggregation'}</label>
            <select className="input" value={cfg.agg} onChange={(e) => setCfg({ ...cfg, agg: e.target.value as ChartConfig['agg'] })}>
              {AGGS.map((a) => (
                <option key={a.value} value={a.value}>
                  {L(a.label)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label>{lang === 'ar' ? 'المحور السيني' : 'X axis'}</label>
          <select className="input" value={cfg.x_column} onChange={(e) => setCfg({ ...cfg, x_column: e.target.value })}>
            {columnNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>{lang === 'ar' ? 'أعمدة القيم (اختر متعدد)' : 'Value columns (multi-select)'}</label>
          <select
            className="input"
            multiple
            value={cfg.y_columns}
            onChange={(e) => setCfg({ ...cfg, y_columns: Array.from(e.target.selectedOptions).map((o) => o.value) })}
            style={{ height: 92 }}
          >
            {columnNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>{lang === 'ar' ? 'فلتر الفئة' : 'Category filter'}</label>
          <select className="input" value={cfg.category} onChange={(e) => setCfg({ ...cfg, category: e.target.value })}>
            {categoryValues.map((c) => (
              <option key={c} value={c}>
                {c === '' ? (lang === 'ar' ? 'كل الفئات' : 'All categories') : c}
              </option>
            ))}
          </select>
        </div>

        <div className="row" style={{ gap: 16 }}>
          <label className="row small">
            <input
              type="checkbox"
              checked={Boolean(cfg.options?.legend)}
              onChange={(e) => setCfg({ ...cfg, options: { ...cfg.options, legend: e.target.checked } })}
            />
            {lang === 'ar' ? 'المفتاح' : 'Legend'}
          </label>
          {cfg.type !== 'pie' && (
            <label className="row small">
              <input
                type="checkbox"
                checked={Boolean(cfg.options?.smooth)}
                onChange={(e) => setCfg({ ...cfg, options: { ...cfg.options, smooth: e.target.checked } })}
              />
              {lang === 'ar' ? 'تنعيم' : 'Smooth'}
            </label>
          )}
          {(cfg.type === 'bar' || cfg.type === 'area') && (
            <label className="row small">
              <input
                type="checkbox"
                checked={Boolean(cfg.options?.stacking)}
                onChange={(e) => setCfg({ ...cfg, options: { ...cfg.options, stacking: e.target.checked } })}
              />
              {lang === 'ar' ? 'تكديس' : 'Stacking'}
            </label>
          )}
        </div>

        <div className="row" style={{ marginTop: 16 }}>
          {cfg.colors.map((c, i) => (
            <input
              key={i}
              type="color"
              value={c}
              onChange={(e) => {
                const next = [...cfg.colors]
                next[i] = e.target.value
                setCfg({ ...cfg, colors: next })
              }}
              style={{ width: 34, height: 30, border: 'none', borderRadius: 6, background: 'none', cursor: 'pointer' }}
            />
          ))}
          <button
            className="btn sm"
            onClick={() => setCfg({ ...cfg, colors: [...cfg.colors, DEFAULT_PALETTE[cfg.colors.length % DEFAULT_PALETTE.length]] })}
          >
            + {lang === 'ar' ? 'لون' : 'Color'}
          </button>
          {cfg.colors.length > 0 && (
            <button className="btn ghost sm" onClick={() => setCfg({ ...cfg, colors: [] })}>
              {lang === 'ar' ? 'افتراضي' : 'Default'}
            </button>
          )}
        </div>

        {error && <div className="alert-error" style={{ marginTop: 12 }}>{error}</div>}
        {savedMsg && <div className="hint" style={{ marginTop: 12 }}>{savedMsg}</div>}

        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn primary" onClick={saveChart} disabled={saving}>
            {saving ? (lang === 'ar' ? 'جارٍ الحفظ…' : 'Saving…') : cfg.id ? (lang === 'ar' ? 'تحديث الرسم' : 'Update chart') : lang === 'ar' ? 'حفظ الرسم' : 'Save chart'}
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          {lang === 'ar' ? 'معاينة حية' : 'Live preview'}
          {cfg.title ? <span className="muted small">— {cfg.title}</span> : null}
        </div>
        {loading ? <Loader /> : option ? <ChartCanvas option={option} /> : <div className="empty">{lang === 'ar' ? 'اختر البيانات والأعمدة لعرض المعاينة' : 'Pick a dataset and columns to preview'}</div>}
      </div>
    </div>
  )
}

