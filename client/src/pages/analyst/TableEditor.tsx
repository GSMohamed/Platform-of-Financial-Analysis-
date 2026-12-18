import { useEffect, useState } from 'react'
import { getDataset, listDatasets, saveRows } from '../../api/endpoints'
import type { DatasetDetail, DatasetSummary } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import DataTable from '../../components/DataTable'
import Loader from '../../components/Loader'

export default function TableEditor() {
  const { lang } = useI18n()
  const [datasets, setDatasets] = useState<DatasetSummary[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [detail, setDetail] = useState<DatasetDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const list = await listDatasets()
        setDatasets(list)
        if (list.length) setSelectedId(list[0].id)
        setError(null)
      } catch (e) {
        setError(fileErrorMessage(e))
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  useEffect(() => {
    const loadDetail = async () => {
      if (!selectedId) return
      setLoading(true)
      try {
        setDetail(await getDataset(selectedId))
        setError(null)
      } catch (e) {
        setError(fileErrorMessage(e))
      } finally {
        setLoading(false)
      }
    }
    void loadDetail()
  }, [selectedId])

  const save = async (rows: Record<string, unknown>[]) => {
    if (!selectedId) return
    setSaving(true)
    try {
      await saveRows(selectedId, rows)
      setDetail(await getDataset(selectedId))
      setError(null)
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: 21 }}>{lang === 'ar' ? 'محرر الجداول (قابل للتعديل)' : 'Table Editor (editable)'}</h2>

      <div className="row" style={{ marginBottom: 16 }}>
        <select className="input" style={{ width: 320 }} value={selectedId ?? ''} onChange={(e) => setSelectedId(Number(e.target.value))}>
          {datasets.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.row_count})
            </option>
          ))}
        </select>
        {detail && <span className="badge blue">{detail.status}</span>}
      </div>

      {error && <div className="alert-error" style={{ marginBottom: 12 }}>{error}</div>}

      <div className="card">
        {loading ? (
          <Loader />
        ) : detail ? (
          <DataTable
            key={detail.id + '-' + detail.updated_at}
            columns={detail.columns_meta}
            rows={detail.rows}
            onSave={save}
            saving={saving}
          />
        ) : (
          <div className="empty">{lang === 'ar' ? 'لا توجد بيانات بعد' : 'No data yet'}</div>
        )}
      </div>
    </div>
  )
}
