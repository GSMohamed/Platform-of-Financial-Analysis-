export type Role = 'manager' | 'analyst' | 'employee'

export interface User {
  id: number
  email: string
  full_name: string
  role: Role
  is_active: boolean
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}

export type Row = Record<string, unknown>

export interface ColumnMeta {
  name: string
  dtype: string
}

export interface DatasetSummary {
  id: number
  name: string
  description: string
  filename: string
  columns_meta: ColumnMeta[]
  row_count: number
  status: string
  owner_id: number
  created_at: string
  updated_at: string
}

export interface DatasetDetail extends DatasetSummary {
  rows: Row[]
}

export interface CleaningAction {
  rule: string
  column: string | null
  affected: number
  detail: string
}

export interface CleaningReport {
  rows_before: number
  rows_after: number
  nulls_before: number
  nulls_after: number
  actions: CleaningAction[]
}

export interface TopValue {
  value: string
  count: number
}

export interface ColumnStat {
  name: string
  dtype: string
  nulls: number
  unique: number
  min?: number | null
  max?: number | null
  mean?: number | null
  median?: number | null
  std?: number | null
  top_values: TopValue[]
}

export interface ProfileReport {
  rows: number
  columns: number
  stats: ColumnStat[]
}

export type ChartType = 'line' | 'bar' | 'area' | 'pie' | 'scatter'
export type AggFn = 'sum' | 'avg' | 'count' | 'min' | 'max'

export interface ChartConfig {
  id?: number
  title: string
  type: ChartType
  dataset_id: number | null
  x_column: string
  y_columns: string[]
  agg: AggFn
  category: string
  colors: string[]
  options: Record<string, unknown>
  owner_id?: number
  created_at?: string
  updated_at?: string
}

export interface ChartData {
  x: unknown[]
  series: { name: string; type: string; data: unknown[] }[]
  pie: { name: string; value: number }[]
}

export interface StepOut {
  step: string
  status: string
  summary: string
  output?: Record<string, unknown> | null
}

export interface AnalysisRun {
  id: number
  path_type: string
  dataset_id: number
  params: Record<string, unknown>
  steps: StepOut[]
  result: Record<string, unknown>
  status: string
  created_at: string
}

export interface PathDefinition {
  key: string
  label: string
  description: string
  steps: string[]
}

export interface KpiResponse {
  metrics: Record<string, number | null>
  source: string
}

export interface StatementLine {
  line: string
  amount: number
}

export interface StatementsResponse {
  income_statement: { lines: StatementLine[]; totals: Record<string, number> }
  balance_sheet: {
    assets: StatementLine[]
    liabilities: StatementLine[]
    equity: StatementLine[]
    totals: Record<string, number>
  }
  cash_flow: { sections: { section: string; amount: number }[]; totals: Record<string, number> }
  balanced: boolean | null
}

export interface VarianceRow {
  key: string
  category: string | null
  budget: number
  actual: number
  variance: number
  variance_pct: number | null
  status: 'favorable' | 'unfavorable' | 'neutral'
}

export interface VarianceResponse {
  rows: VarianceRow[]
  totals: Record<string, number>
}

export interface ForecastResponse {
  history: { period: string; value: number }[]
  forecast: { period: string; value: number }[]
  method: string
  next_periods: number
}

export interface ScenarioBridgeItem {
  lever: string
  change_pct: number
  change_abs: number
  net_profit_effect: number
}

export interface ScenarioResponse {
  baseline: Record<string, number | null>
  scenario: Record<string, number | null>
  impact: Record<string, number | null>
  bridge: ScenarioBridgeItem[]
  assumptions: { pct: Record<string, number>; abs: Record<string, number> }
}

export interface ReportSection {
  heading: string
  body: string
  kpis: Record<string, unknown>
  chart_ids: number[]
  table: Record<string, unknown>[]
}

export interface Report {
  id: number
  title: string
  sections: ReportSection[]
  owner_id: number
  created_at: string
  updated_at: string
}

export interface AuditEntry {
  id: number
  user_id: number | null
  user_email: string
  action: string
  entity: string
  entity_id: string
  detail: Record<string, unknown>
  created_at: string
}

export interface UserAdminRow {
  id: number
  email: string
  full_name: string
  role: Role
  is_active: boolean
  created_at?: string
}
