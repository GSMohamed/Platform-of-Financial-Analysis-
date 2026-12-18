/** Client-side CSV export helper (BOM + UTF-8 so Excel opens Arabic text correctly). */

export function exportCsv(filename: string, rows: object[]): void {
  if (!rows.length) return
  const headers = Object.keys(rows[0] as Record<string, unknown>)
  const escape = (v: unknown): string => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape((r as Record<string, unknown>)[h])).join(',')),
  ]
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

/** Export a key->value metrics dict (e.g. KPI maps) as a two-column CSV. */
export function exportMetricsCsv(filename: string, metrics: Record<string, number | null>, header: [string, string]): void {
  const rows = Object.entries(metrics).map(([k, v]) => ({ [header[0]]: k, [header[1]]: v ?? '' }))
  exportCsv(filename, rows)
}
