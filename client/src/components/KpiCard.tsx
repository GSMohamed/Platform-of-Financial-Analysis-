import type { ReactNode } from 'react'

export default function KpiCard({
  label,
  value,
  suffix,
  tone = 'default',
  hint,
}: {
  label: string
  value: ReactNode
  suffix?: string
  tone?: 'default' | 'danger' | 'gold' | 'blue'
  hint?: string
}) {
  const fmt = (v: ReactNode): ReactNode => {
    if (typeof v === 'number') {
      return (
        <>
          {v.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          {suffix ? <small> {suffix}</small> : null}
        </>
      )
    }
    return v
  }
  return (
    <div className={`card kpi ${tone === 'default' ? '' : tone}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{fmt(value)}</div>
      {hint ? <div className="kpi-label" style={{ fontSize: 11 }}>{hint}</div> : null}
    </div>
  )
}
