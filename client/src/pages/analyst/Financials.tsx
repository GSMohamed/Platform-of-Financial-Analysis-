import { useEffect, useState } from 'react'
import { buildStatements, computeVariance, forecastFinancials, listDatasets, runScenario } from '../../api/endpoints'
import type { DatasetSummary, ForecastResponse, ScenarioResponse, StatementsResponse, VarianceResponse } from '../../api/types'
import { fileErrorMessage } from '../../api/client'
import { useI18n } from '../../i18n'
import Loader from '../../components/Loader'
import { VarianceBadge } from '../../components/Badges'
import ChartCanvas from '../../components/ChartCanvas'
import { exportCsv } from '../../utils/export'
import * as echarts from 'echarts'
import { DEFAULT_PALETTE, money } from '../../components/chartOption'

type Tab = 'statements' | 'variance' | 'forecast' | 'scenarios'

const SCENARIO_LEVERS: { key: string; ar: string; en: string }[] = [
  { key: 'revenue', ar: 'الإيرادات', en: 'Revenue' },
  { key: 'cogs', ar: 'تكلفة المبيعات', en: 'COGS' },
  { key: 'opex', ar: 'المصروفات التشغيلية', en: 'OPEX' },
  { key: 'other_income', ar: 'إيرادات أخرى', en: 'Other income' },
  { key: 'tax', ar: 'الضرائب', en: 'Taxes' },
]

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
  const [scenario, setScenario] = useState<ScenarioResponse | null>(null)
  const [forecastMethod, setForecastMethod] = useState<'linear' | 'holt' | 'moving_average'>('linear')

  // What-if levers: percentage changes per lever (abs not needed in the first UI pass)
  const [levers, setLevers] = useState<Record<string, number>>({ revenue: 0, cogs: 0, opex: 0, other_income: 0, tax: 0 })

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
      if (target === 'scenarios') setScenario(await runScenario(datasetId, pctPayload()))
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
            method: forecastMethod,
          }),
        )
      }
    } catch (e) {
      setError(fileErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  const pctPayload = () => {
    const out: Record<string, number> = {}
    for (const [k, v] of Object.entries(levers)) if (v !== 0) out[k] = v
    return out
  }

  const rerunScenario = async () => {
    if (!datasetId) return
    setLoading(true)
    setError(null)
    try {
      setScenario(await runScenario(datasetId, pctPayload()))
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
    { key: 'scenarios', label: lang === 'ar' ? 'سيناريوهات ماذا لو' : 'What-if scenarios' },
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
            <button className="btn ghost small" onClick={() => exportCsv('variance', variance.rows)}>
              CSV
            </button>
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
            <select
              className="input"
              style={{ width: 170, marginInlineStart: 12 }}
              value={forecastMethod}
              onChange={(e) => setForecastMethod(e.target.value as 'linear' | 'holt' | 'moving_average')}
            >
              <option value="linear">{lang === 'ar' ? 'انحدار خطي' : 'Linear'}</option>
              <option value="holt">{lang === 'ar' ? 'هولت (اتجاه سلس)' : 'Holt trend'}</option>
              <option value="moving_average">{lang === 'ar' ? 'متوسط متحرك' : 'Moving average'}</option>
            </select>
            <button className="btn ghost small" onClick={() => void reload('forecast')}>
              {lang === 'ar' ? 'تحديث' : 'Rerun'}
            </button>
            <span className="badge blue">
              {forecast.method === 'linear'
                ? lang === 'ar' ? 'انحدار خطي' : 'Linear'
                : forecast.method === 'holt'
                  ? lang === 'ar' ? 'هولت' : 'Holt'
                  : lang === 'ar' ? 'متوسط متحرك' : 'Moving average'}{' '}
              · {forecast.next_periods} {lang === 'ar' ? 'فترات' : 'periods'}
            </span>
            <button
              className="btn ghost small"
              onClick={() => exportCsv('forecast', [...forecast.history, ...forecast.forecast])}
            >
              CSV
            </button>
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

      {tab === 'scenarios' && !loading && (
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-title">{lang === 'ar' ? 'فرضيات السيناريو (٪)' : 'Scenario assumptions (%)'}</div>
            <div className="grid grid-2" style={{ rowGap: 10 }}>
              {SCENARIO_LEVERS.map((l) => (
                <div key={l.key} className="row" style={{ gap: 10 }}>
                  <span style={{ minWidth: 170 }} className="sub">
                    {lang === 'ar' ? l.ar : l.en}
                  </span>
                  <input
                    className="input"
                    type="number"
                    step={5}
                    value={levers[l.key] ?? 0}
                    onChange={(e) => setLevers({ ...levers, [l.key]: Number(e.target.value) })}
                    style={{ width: 110 }}
                  />
                  <span className="small muted">
                    {levers[l.key] > 0 ? '+' : ''}
                    {levers[l.key]}%
                  </span>
                </div>
              ))}
            </div>
            <div className="row" style={{ marginTop: 14, gap: 10 }}>
              <button className="btn primary" onClick={() => void rerunScenario()}>
                {lang === 'ar' ? 'احسب السيناريو' : 'Run scenario'}
              </button>
              <button
                className="btn ghost"
                onClick={() => {
                  setLevers({ revenue: 0, cogs: 0, opex: 0, other_income: 0, tax: 0 })
                  void rerunScenario()
                }}
              >
                {lang === 'ar' ? 'تصفير' : 'Reset'}
              </button>
            </div>
          </div>

          {error && <div className="alert-error" style={{ marginBottom: 12 }}>{error}</div>}

          {scenario && (
            <div className="grid grid-2">
              <div className="card">
                <div className="card-title">
                  {lang === 'ar' ? 'الأثر على صافي الربح' : 'Net profit impact'}
                  <button className="btn ghost small" onClick={() => exportCsv('scenario', scenario.bridge)}>
                    CSV
                  </button>
                </div>
                <div style={{ fontSize: 26, fontWeight: 700, color: (scenario.impact.net_profit ?? 0) >= 0 ? 'var(--ok)' : 'var(--danger)' }}>
                  {(scenario.impact.net_profit ?? 0) > 0 ? '+' : ''}
                  {money(scenario.impact.net_profit ?? 0)}
                </div>
                <div className="small muted" style={{ marginBottom: 12 }}>
                  {money(scenario.baseline.net_profit)} → {money(scenario.scenario.net_profit)}
                </div>
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{lang === 'ar' ? 'الرافعة' : 'Lever'}</th>
                      <th className="num">%</th>
                      <th className="num">{lang === 'ar' ? 'أثر الربح' : 'Net profit effect'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scenario.bridge.map((b) => (
                      <tr key={b.lever}>
                        <td className="strong">{SCENARIO_LEVERS.find((l) => l.key === b.lever)?.[lang === 'ar' ? 'ar' : 'en'] ?? b.lever}</td>
                        <td className="num">{b.change_pct > 0 ? '+' : ''}{b.change_pct}%</td>
                        <td className="num" style={{ color: b.net_profit_effect >= 0 ? 'var(--ok)' : 'var(--danger)' }}>
                          {b.net_profit_effect > 0 ? '+' : ''}
                          {money(b.net_profit_effect)}
                        </td>
                      </tr>
                    ))}
                    {!scenario.bridge.length && (
                      <tr>
                        <td colSpan={3} className="sub">
                          {lang === 'ar' ? 'عدّل الفرضيات بالأعلى ثم اضغط احسب' : 'Adjust the assumptions above and run'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="card">
                <div className="card-title">{lang === 'ar' ? 'قبل vs بعد (KPIs)' : 'Baseline vs scenario'}</div>
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{lang === 'ar' ? 'المؤشر' : 'Metric'}</th>
                      <th className="num">{lang === 'ar' ? 'الأساس' : 'Baseline'}</th>
                      <th className="num">{lang === 'ar' ? 'السيناريو' : 'Scenario'}</th>
                      <th className="num">{lang === 'ar' ? 'التغير' : 'Δ'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(['revenue', 'gross_profit', 'operating_profit', 'net_profit', 'gross_margin_pct', 'net_margin_pct'] as const).map((k) => (
                      <tr key={k}>
                        <td className="strong">
                          {{
                            revenue: lang === 'ar' ? 'الإيرادات' : 'Revenue',
                            gross_profit: lang === 'ar' ? 'الربح الإجمالي' : 'Gross profit',
                            operating_profit: lang === 'ar' ? 'الربح التشغيلي' : 'Operating profit',
                            net_profit: lang === 'ar' ? 'صافي الربح' : 'Net profit',
                            gross_margin_pct: lang === 'ar' ? 'الهامش الإجمالي %' : 'Gross margin %',
                            net_margin_pct: lang === 'ar' ? 'صافي الهامش %' : 'Net margin %',
                          }[k]}
                        </td>
                        <td className="num">{money(scenario.baseline[k] ?? 0)}</td>
                        <td className="num">{money(scenario.scenario[k] ?? 0)}</td>
                        <td className="num" style={{ color: (scenario.impact[k] ?? 0) >= 0 ? 'var(--ok)' : 'var(--danger)' }}>
                          {(scenario.impact[k] ?? 0) > 0 ? '+' : ''}
                          {money(scenario.impact[k] ?? 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
