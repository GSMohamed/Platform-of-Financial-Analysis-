import { useEffect, useState } from 'react'
import { buildStatements, computeVariance, forecastFinancials, listDatasets } from '../../api/endpoints'
import type { DatasetSummary, ForecastResponse, StatementsResponse, VarianceResponse } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import Loader from '../../components/Loader'
import { VarianceBadge } from '../../components/Badges'
import ChartCanvas from '../../components/ChartCanvas'
import * as echarts from 'echarts'
import { DEFAULT_PALETTE, money } from '../../components/chartOption'

type Tab = 'statements' | 'variance' | 'forecast'

export default function Financials() {
  const { lang } = useI18n()
  const [tab, setTab] = useState<Tab>('statements')
  const [datasets, setDatasets] = useState<DatasetSummary[]>([])
  const [datasetId, setDatasetId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [statements, setStatements] = useState<StatementsResponse | null>(null)
  const [variance, setVariance] = useState<VarianceResponse | null>(null)
  const [forecast, setForecast] = useState<ForecastResponse | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const list = await listDatasets()
        setDatasets(list)
        if (list.length) setDatasetId(list[0].id)
      } catch (e) {
        setError(fileErrorMessage(e))
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const reload = async (target: Tab) => {
    if (!datasetId) return
    setLoading(true)
    setError(null)
    try {
      if (target === 'statements') setStatements(await buildStatements(datasetId))
      if (target === 'variance') setVariance(await computeVariance(datasetId))
      if (target === 'forecast') {
        const columns = datasets.find((d) => d.id === datasetId)?.columns_meta.map((c) => c.name) || []
        const dateCol = columns.includes('period') ? 'period' : columns[0]
        setForecast(
          await forecastFinancials({
            dataset_id: datasetId,
            date_column: dateCol,
            value_column: 'actual',
            category: 'revenue',
            periods: 6,
            method: 'linear',
          })
        )
      }
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload(tab)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, datasetId])

  const tabs: { key: Tab; label: string }[] = [
    { key: 'statements', label: lang === 'ar' ? 'القوائم الثلاث' : 'Statements' },
    { key: 'variance', label: lang === 'ar' ? 'الموازنة vs الفعلي' : 'Budget vs Actual' },
    { key: 'forecast', label: lang === 'ar' ? 'التنبؤ' : 'Forecast' },
  ]

  const forecastOption: echarts.EChartsOption | null = forecast
    ? {
        backgroundColor: 'transparent',
        textStyle: { color: '#9fb0d0' },
        tooltip: { trigger: 'axis' },
        legend: { top: 4, textStyle: { color: '#9fb0d0' } },
        xAxis: { type: 'category', data: [...forecast.history.map((h) => h.period), ...forecast.forecast.map((f) => f.period)] },
        yAxis: { type: 'value', axisLabel: { color: '#9fb0d0' }, splitLine: { lineStyle: { color: 'rgba(35,53,90,0.5)' } } },
        series: [
          {
            name: lang === 'ar' ? 'تاريخي' : 'History',
            type: 'line',
            smooth: true,
            data: forecast.history.map((h) => h.value),
            itemStyle: { color: DEFAULT_PALETTE[1] },
          },
          {
            name: lang === 'ar' ? 'تنبؤ' : 'Forecast',
            type: 'line',
            smooth: true,
            lineStyle: { type: 'dashed' },
            data: [...Array(forecast.history.length - 1).fill(null), forecast.history[forecast.history.length - 1]?.value, ...forecast.forecast.map((f) => f.value)],
            itemStyle: { color: DEFAULT_PALETTE[0] },
          },
        ],
      }
    : null

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 21 }}>{lang === 'ar' ? 'القوائم المالية' : 'Financial statements'}</h2>
        <span className="spacer" />
        <select className="input" style={{ width: 300 }} value={datasetId ?? ''} onChange={(e) => setDatasetId(Number(e.target.value))}>
          {datasets.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      <div className="tabs">
        {tabs.map((t) => (
          <div key={t.key} className={`tab ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
            {t.label}
          </div>
        ))}
      </div>

      {error && <div className="alert-error" style={{ marginBottom: 12 }}>{error}</div>}
      {loading && <Loader />}

      {tab === 'statements' && !loading && statements && (
        <div className="grid grid-2">
          <div className="card">
            <div className="card-title">{lang === 'ar' ? 'الأرباح والخسائر' : 'Income statement'}</div>
            <table className="tbl">
              <tbody>
                {statements.income_statement.lines.map((l) => (
                  <tr key={l.line}>
                    <td className={['Net', 'Gross', 'Operating'].some((p) => l.line.startsWith(p)) ? 'strong' : ''}>{l.line}</td>
                    <td className="num" style={{ color: l.amount < 0 ? 'var(--danger)' : undefined }}>{money(l.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-title">
                {lang === 'ar' ? 'الميزانية العمومية' : 'Balance sheet'}
                <span className={`badge ${statements.balanced ? 'ok' : 'bad'}`}>
                  {statements.balanced ? (lang === 'ar' ? 'متوازنة' : 'Balanced') : lang === 'ar' ? 'غير متوازنة' : 'Out of balance'}
                </span>
              </div>
              <table className="tbl">
                <tbody>
                  {[...statements.balance_sheet.assets, ...statements.balance_sheet.liabilities, ...statements.balance_sheet.equity].map((l) => (
                    <tr key={l.line}>
                      <td className={l.line.startsWith('Total') ? 'strong' : ''}>{l.line}</td>
                      <td className="num">{money(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card">
              <div className="card-title">{lang === 'ar' ? 'التدفقات النقدية' : 'Cash flow'}</div>
              <table className="tbl">
                <tbody>
                  {statements.cash_flow.sections.map((s) => (
                    <tr key={s.section}>
                      <td className={s.section.startsWith('Net') ? 'strong' : ''}>{s.section}</td>
                      <td className="num" style={{ color: s.amount < 0 ? 'var(--danger)' : 'var(--ok)' }}>{money(s.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'variance' && !loading && variance && (
        <div className="card">
          <div className="card-title">
            {lang === 'ar' ? 'تحليل الانحرافات' : 'Variance analysis'}
            <span className="small muted">
              {variance.totals.favorable} {lang === 'ar' ? 'ملائم /' : 'favorable /'} {variance.totals.unfavorable} {lang === 'ar' ? 'غير ملائم' : 'unfavorable'}
            </span>
          </div>
          <table className="tbl">
            <thead>
              <tr>
                <th>{lang === 'ar' ? 'البند' : 'Line'}</th>
                <th>{lang === 'ar' ? 'الفئة' : 'Category'}</th>
                <th className="num">{lang === 'ar' ? 'الموازنة' : 'Budget'}</th>
                <th className="num">{lang === 'ar' ? 'الفعلي' : 'Actual'}</th>
                <th className="num">{lang === 'ar' ? 'الانحراف' : 'Variance'}</th>
                <th className="num">%</th>
                <th>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {variance.rows.map((r) => (
                <tr key={r.key}>
                  <td className="strong">{r.key}</td>
                  <td className="sub">{r.category || '—'}</td>
                  <td className="num">{money(r.budget)}</td>
                  <td className="num">{money(r.actual)}</td>
                  <td className="num" style={{ color: r.variance < 0 ? 'var(--ok)' : 'var(--danger)' }}>
                    {r.variance > 0 ? '+' : ''}
                    {money(r.variance)}
                  </td>
                  <td className="num">{r.variance_pct != null ? `${r.variance_pct}%` : '—'}</td>
                  <td>
                    <VarianceBadge status={r.status} />
                  </td>
                </tr>
              ))}
              <tr>
                <td className="strong">{lang === 'ar' ? 'الإجمالي' : 'Total'}</td>
                <td />
                <td className="num strong">{money(variance.totals.budget)}</td>
                <td className="num strong">{money(variance.totals.actual)}</td>
                <td className="num strong" style={{ color: variance.totals.variance < 0 ? 'var(--ok)' : 'var(--danger)' }}>
                  {money(variance.totals.variance)}
                </td>
                <td className="num">{variance.totals.variance_pct != null ? `${variance.totals.variance_pct}%` : '—'}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {tab === 'forecast' && !loading && forecast && forecastOption && (
        <div className="card">
          <div className="card-title">
            {lang === 'ar' ? 'التنبؤ المالي' : 'Financial forecast'}
            <span className="badge blue">
              {forecast.method === 'linear' ? (lang === 'ar' ? 'انحدار خطي' : 'Linear') : lang === 'ar' ? 'متوسط متحرك' : 'Moving average'} · {forecast.next_periods}{' '}
              {lang === 'ar' ? 'فترات' : 'periods'}
            </span>
          </div>
          <ChartCanvas option={forecastOption} className="chart-box tall" />
          <table className="tbl" style={{ marginTop: 14 }}>
            <thead>
              <tr>
                <th>{lang === 'ar' ? 'الفترة' : 'Period'}</th>
                <th className="num">{lang === 'ar' ? 'القيمة المتوقعة' : 'Forecast value'}</th>
              </tr>
            </thead>
            <tbody>
              {forecast.forecast.map((f) => (
                <tr key={f.period}>
                  <td className="strong">{f.period}</td>
                  <td className="num">{money(f.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
