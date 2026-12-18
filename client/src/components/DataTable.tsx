import { useMemo, useState } from 'react'
import type { ColumnMeta, Row } from '../api/types'
import { useI18n } from '../i18n'

const PAGE_SIZE = 12

function fmt(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') return String(v)
  return String(v)
}

/** Fully editable data grid: cell editing, add/delete rows, pagination, save hook.
 *  Re-mount via `key` when the parent switches datasets. */
export default function DataTable({
  columns,
  rows,
  onSave,
  saving,
}: {
  columns: ColumnMeta[]
  rows: Row[]
  onSave?: (rows: Row[]) => Promise<void>
  saving?: boolean
}) {
  const { lang } = useI18n()
  const [data, setData] = useState<Row[]>(rows)
  const [dirty, setDirty] = useState(false)
  const [page, setPage] = useState(0)
  const [saved, setSaved] = useState(false)

  const pages = Math.max(1, Math.ceil(data.length / PAGE_SIZE))
  const current = data.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  const cols = useMemo(
    () => (columns.length ? columns : Object.keys(data[0] || {}).map((n) => ({ name: n, dtype: 'object' }))),
    [columns, data]
  )

  const updateCell = (rowIndex: number, col: string, value: string) => {
    const globalIndex = page * PAGE_SIZE + rowIndex
    const next = [...data]
    const dtype = cols.find((c) => c.name === col)?.dtype || ''
    let parsed: unknown = value
    if (value === '') parsed = null
    else if (dtype.startsWith('int') || dtype.startsWith('float')) {
      parsed = Number.isNaN(Number(value)) ? value : Number(value)
    }
    next[globalIndex] = { ...next[globalIndex], [col]: parsed }
    setData(next)
    setDirty(true)
    setSaved(false)
  }

  const addRow = () => {
    const blank: Row = {}
    cols.forEach((c) => (blank[c.name] = null))
    setData([...data, blank])
    setDirty(true)
    setSaved(false)
    setPage(Math.max(0, Math.floor(data.length / PAGE_SIZE)))
  }

  const removeRow = (rowIndex: number) => {
    const globalIndex = page * PAGE_SIZE + rowIndex
    setData(data.filter((_, i) => i !== globalIndex))
    setDirty(true)
    setSaved(false)
  }

  const save = async () => {
    if (!onSave) return
    await onSave(data)
    setDirty(false)
    setSaved(true)
  }

  if (!data.length) return <div className="empty">{lang === 'ar' ? 'لا توجد بيانات بعد' : 'No data yet'}</div>

  return (
    <div>
      {onSave && (
        <div className="row" style={{ marginBottom: 12 }}>
          <span className="small muted">
            {lang === 'ar' ? 'اضغط أي خلية للتعديل، أضف/احذف صفوف، ثم احفظ' : 'Click any cell to edit, add/remove rows, then save'}
          </span>
          <span className="spacer" />
          {dirty && <span className="badge gold">{lang === 'ar' ? 'تغييرات غير محفوظة' : 'Unsaved changes'}</span>}
          {saved && !dirty && <span className="badge ok">{lang === 'ar' ? 'تم الحفظ' : 'Saved'}</span>}
          <button className="btn sm" onClick={addRow}>
            + {lang === 'ar' ? 'صف' : 'Row'}
          </button>
          <button className="btn primary sm" onClick={save} disabled={!dirty || saving}>
            {saving ? (lang === 'ar' ? 'جارٍ الحفظ…' : 'Saving…') : lang === 'ar' ? 'حفظ' : 'Save'}
          </button>
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>#</th>
              {cols.map((c) => (
                <th key={c.name}>
                  {c.name}
                  <div className="sub">{c.dtype}</div>
                </th>
              ))}
              {onSave && <th />}
            </tr>
          </thead>
          <tbody>
            {current.map((row, i) => (
              <tr key={page * PAGE_SIZE + i}>
                <td className="sub">{page * PAGE_SIZE + i + 1}</td>
                {cols.map((c) => {
                  const raw = row[c.name]
                  const isNumeric = c.dtype && (c.dtype.startsWith('int') || c.dtype.startsWith('float'))
                  return (
                    <td key={c.name} className={isNumeric ? 'num' : ''}>
                      {onSave ? (
                        <input
                          className="cell-input"
                          value={fmt(raw)}
                          dir={isNumeric ? 'ltr' : undefined}
                          onChange={(e) => updateCell(i, c.name, e.target.value)}
                          style={isNumeric ? { textAlign: 'end' } : undefined}
                        />
                      ) : (
                        <span>{raw === null || raw === undefined ? '—' : String(raw)}</span>
                      )}
                    </td>
                  )
                })}
                {onSave && (
                  <td>
                    <button className="btn danger sm" onClick={() => removeRow(i)} title={lang === 'ar' ? 'حذف' : 'Delete'}>
                      ×
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
            ‹
          </button>
          <span className="small muted">
            {page + 1} / {pages}
          </span>
          <button className="btn sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
            ›
          </button>
        </div>
      )}
    </div>
  )
}
