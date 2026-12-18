import { useEffect, useRef, useState } from 'react'
import { cleanDataset, deleteDataset, listDatasets, profileDataset, uploadDataset } from '../../api/endpoints'
import type { CleaningReport, DatasetSummary, ProfileReport } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import Loader from '../../components/Loader'

export default function DataLab() {
  const { lang } = useI18n()
  const fileRef = useRef<HTMLInputElement>(null)
  const [datasets, setDatasets] = useState<DatasetSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [selected, setSelected] = useState<DatasetSummary | null>(null)
  const [cleaning, setCleaning] = useState<CleaningReport | null>(null)
  const [profile, setProfile] = useState<ProfileReport | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async (selectId?: number) => {
    setLoading(true)
    try {
      const list = await listDatasets()
      setDatasets(list)
      const target = selectId ? list.find((d) => d.id === selectId) : null
      if (target) setSelected(target)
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

  const handleFile = async (file: File | undefined, name?: string) => {
    if (!file) return
    setUploading(true)
    setError(null)
    try {
      const ds = await uploadDataset(file, name || file.name.replace(/\.[^.]+$/, ''), '')
      await load(ds.id)
      setCleaning(null)
      setProfile(null)
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  const clean = async () => {
    if (!selected) return
    setBusy(true)
    setError(null)
    try {
      setCleaning(await cleanDataset(selected.id))
      setProfile(await profileDataset(selected.id))
      await load(selected.id)
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const showProfile = async (ds: DatasetSummary) => {
    setSelected(ds)
    setCleaning(null)
    setBusy(true)
    try {
      setProfile(await profileDataset(ds.id))
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (ds: DatasetSummary) => {
    if (!window.confirm(lang === 'ar' ? `حذف "${ds.name}"؟` : `Delete "${ds.name}"?`)) return
    try {
      await deleteDataset(ds.id)
      setSelected(null)
      setCleaning(null)
      setProfile(null)
      await load()
    } catch (e) {
      setError(fileErrorMessage(e))
    }
  }

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: 21 }}>{lang === 'ar' ? 'مختبر البيانات' : 'Data Lab'}</h2>

      <div
        className={`dropzone ${dragOver ? 'over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          void handleFile(e.dataTransfer.files?.[0])
        }}
        onClick={() => fileRef.current?.click()}
      >
        {uploading ? (
          <div className="loader" style={{ justifyContent: 'center' }}>
            <div className="spinner" />
            <span>{lang === 'ar' ? 'جارٍ الرفع…' : 'Uploading…'}</span>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>
              {lang === 'ar' ? 'اسحب ملف CSV / XLSX هنا أو اضغط للاختيار' : 'Drag a CSV / XLSX file here, or click to browse'}
            </div>
            <div className="small">CSV · XLSX — {lang === 'ar' ? 'يُفضَّل تنسيق دفتر: period, item, category, actual, budget' : 'ledger format recommended: period, item, category, actual, budget'}</div>
          </div>
        )}
        <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" hidden onChange={(e) => void handleFile(e.target.files?.[0])} />
      </div>

      {error && <div className="alert-error" style={{ marginTop: 14 }}>{error}</div>}

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="card-title">
            {lang === 'ar' ? `مجموعات البيانات (${datasets.length})` : `Datasets (${datasets.length})`}
          </div>
          {loading ? (
            <Loader />
          ) : datasets.length ? (
            <table className="tbl">
              <thead>
                <tr>
                  <th>{lang === 'ar' ? 'الاسم' : 'Name'}</th>
                  <th className="num">{lang === 'ar' ? 'الصفوف' : 'Rows'}</th>
                  <th>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {datasets.map((d) => (
                  <tr
                    key={d.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => void showProfile(d)}
                    className={selected?.id === d.id ? 'selected' : ''}
                  >
                    <td>
                      <div className="strong">{d.name}</div>
                      <div className="sub">{d.description}</div>
                    </td>
                    <td className="num">{d.row_count}</td>
                    <td>
                      <span className={`badge ${d.status === 'cleaned' ? 'ok' : 'neutral'}`}>{d.status}</span>
                    </td>
                    <td>
                      <button
                        className="btn danger sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          void remove(d)
                        }}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty">{lang === 'ar' ? 'لا توجد بيانات بعد — ابدأ بالرفع' : 'No datasets yet — upload to begin'}</div>
          )}
        </div>

        <div className="card">
          {selected ? (
            <>
              <div className="card-title">
                {selected.name}
                <button className="btn sm" onClick={() => void clean()} disabled={busy}>
                  {busy ? '…' : lang === 'ar' ? 'تنظيف تلقائي' : 'Auto-clean'}
                </button>
              </div>
              <div className="small muted" style={{ marginBottom: 12 }}>
                {selected.columns_meta.map((c) => c.name).join(' · ')}
              </div>

              {cleaning && (
                <div style={{ marginBottom: 14 }}>
                  <div className="card-title" style={{ fontSize: 13.5 }}>
                    {lang === 'ar' ? 'تقرير التنظيف' : 'Cleaning report'} — {cleaning.actions.length}{' '}
                    {lang === 'ar' ? 'قاعدة مطبقة' : 'rule(s) applied'}
                  </div>
                  <div className="small muted" style={{ marginBottom: 8 }}>
                    {lang === 'ar'
                      ? `صفوف: ${cleaning.rows_before} → ${cleaning.rows_after} · قيم فارغة: ${cleaning.nulls_before} → ${cleaning.nulls_after}`
                      : `Rows: ${cleaning.rows_before} → ${cleaning.rows_after} · nulls: ${cleaning.nulls_before} → ${cleaning.nulls_after}`}
                  </div>
                  <table className="tbl">
                    <tbody>
                      {cleaning.actions.map((a, i) => (
                        <tr key={i}>
                          <td>
                            <span className="badge blue">{a.rule}</span>
                          </td>
                          <td className="sub">{a.column || '—'}</td>
                          <td className="num">{a.affected}</td>
                          <td className="sub">{a.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {busy ? (
                <Loader />
              ) : profile ? (
                <div>
                  <div className="card-title" style={{ fontSize: 13.5 }}>
                    {lang === 'ar' ? 'إحصاءات الأعمدة' : 'Column statistics'} — {profile.rows} × {profile.columns}
                  </div>
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>{lang === 'ar' ? 'العمود' : 'Column'}</th>
                        <th>{lang === 'ar' ? 'النوع' : 'Type'}</th>
                        <th className="num">{lang === 'ar' ? 'فارغ' : 'Nulls'}</th>
                        <th className="num">{lang === 'ar' ? 'فريد' : 'Unique'}</th>
                        <th className="num">{lang === 'ar' ? 'المتوسط' : 'Mean'}</th>
                        <th className="num">{lang === 'ar' ? 'الوسيط' : 'Median'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile.stats.map((s) => (
                        <tr key={s.name}>
                          <td className="strong">{s.name}</td>
                          <td className="sub">{s.dtype}</td>
                          <td className="num">{s.nulls}</td>
                          <td className="num">{s.unique}</td>
                          <td className="num">{s.mean != null ? s.mean.toLocaleString() : '—'}</td>
                          <td className="num">{s.median != null ? s.median.toLocaleString() : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty">{lang === 'ar' ? 'اضغط "تنظيف تلقائي" أو راجع الإحصاءات' : 'Run "Auto-clean" or browse stats'}</div>
              )}
            </>
          ) : (
            <div className="empty">{lang === 'ar' ? 'اختر مجموعة بيانات لعرض تفاصيلها' : 'Select a dataset to inspect it'}</div>
          )}
        </div>
      </div>
    </div>
  )
}
