import { useEffect, useState } from 'react'
import { computeKpis, getDataset, listDatasets, saveRows } from '../../api/endpoints'
import type { DatasetDetail, DatasetSummary, KpiResponse } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import { useAuth } from '../../store/auth'
import DataTable from '../../components/DataTable'
import Loader from '../../components/Loader'
import KpiCard from '../../components/KpiCard'

export default function EmployeeWorkspace() {
  const { lang } = useI18n()
  const { user } = useAuth()
  const [datasets, setDatasets] = useState<DatasetSummary[]>([])
  const [selected, setSelected] = useState<DatasetDetail | null>(null)
  const [kpis, setKpis] = useState<KpiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const list = await listDatasets()
      setDatasets(list)
      if (list.length) {
        const detail = await getDataset(list[0].id)
        setSelected(detail)
        try {
          setKpis(await computeKpis([detail.id]))
        } catch {
          setKpis(null)
        }
      }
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

  const pick = async (id: number) => {
    setLoading(true)
    try {
      const detail = await getDataset(id)
      setSelected(detail)
      try {
        setKpis(await computeKpis([id]))
      } catch {
        setKpis(null)
      }
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  const save = async (rows: Record<string, unknown>[]) => {
    if (!selected) return
    setSaving(true)
    try {
      await saveRows(selected.id, rows)
      setSelected(await getDataset(selected.id))
      try {
        setKpis(await computeKpis([selected.id]))
      } catch {
        setKpis(null)
      }
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const m = kpis?.metrics || {}

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 21 }}>
            {lang === 'ar' ? 'مساحة عملي' : 'My workspace'}
          </h2>
          <span className="muted small">
            {lang === 'ar'
              ? `${user?.full_name} — أدخل بياناتك اليومية وتابع مؤشراتك`
              : `${user?.full_name} — enter your daily data and track your KPIs`}
          </span>
        </div>
      </div>

      {error && <div className="alert-error" style={{ marginBottom: 12 }}>{error}</div>}

      {kpis && (
        <div className="grid grid-4" style={{ marginBottom: 18 }}>
          <KpiCard label={lang === 'ar' ? 'إجمالي مدخلاتي (إيراد)' : 'My total (revenue)'} value={m.revenue ?? '—'} />
          <KpiCard label={lang === 'ar' ? 'مدخلاتي (تكلفة)' : 'My total (cost)'} value={m.cogs ?? '—'} tone="danger" />
          <KpiCard label={lang === 'ar' ? 'الربح' : 'Profit'} value={m.gross_profit ?? '—'} tone="gold" />
          <KpiCard label={lang === 'ar' ? 'النسبة' : 'Margin'} value={m.gross_margin_pct} suffix="%" tone="blue" />
        </div>
      )}

      <div className="card">
        <div className="card-title">
          {lang === 'ar' ? 'بياناتي (تعديل مباشر)' : 'My data (direct edit)'}
          {datasets.length > 1 && (
            <select className="input" style={{ width: 240, padding: '4px 8px' }} value={selected?.id ?? ''} onChange={(e) => void pick(Number(e.target.value))}>
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
        </div>
        {loading ? (
          <Loader />
        ) : selected ? (
          <DataTable key={selected.id + '-' + selected.updated_at} columns={selected.columns_meta} rows={selected.rows} onSave={save} saving={saving} />
        ) : (
          <div className="empty">
            {lang === 'ar' ? 'لا توجد بيانات مخصصة لك بعد — تواصل مع المحلل لإنشاء قالب إدخال' : 'No personal dataset yet — ask the analyst to create an entry template for you'}
          </div>
        )}
      </div>
    </div>
  )
}
