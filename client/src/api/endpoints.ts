import { api } from './client'
import type {
  AnalysisRun,
  AuditEntry,
  ChartConfig,
  ChartData,
  CleaningReport,
  DatasetDetail,
  DatasetSummary,
  ForecastResponse,
  KpiResponse,
  PathDefinition,
  ProfileReport,
  Report,
  ScenarioResponse,
  StatementsResponse,
  TokenResponse,
  UserAdminRow,
  VarianceResponse,
} from './types'

// ---------- auth ----------
export async function login(email: string, password: string): Promise<TokenResponse> {
  const { data } = await api.post<TokenResponse>('/auth/login', { email, password })
  return data
}

export async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  await api.put('/auth/password', { old_password: oldPassword, new_password: newPassword })
}

// ---------- users ----------
export async function listUsers(): Promise<UserAdminRow[]> {
  const { data } = await api.get<UserAdminRow[]>('/users')
  return data
}

export async function createUser(payload: { email: string; full_name: string; password: string; role: string }): Promise<UserAdminRow> {
  const { data } = await api.post<UserAdminRow>('/users', payload)
  return data
}

export async function updateUser(id: number, payload: Record<string, unknown>): Promise<UserAdminRow> {
  const { data } = await api.patch<UserAdminRow>(`/users/${id}`, payload)
  return data
}

export async function deleteUser(id: number): Promise<void> {
  await api.delete(`/users/${id}`)
}

export async function listAudit(): Promise<AuditEntry[]> {
  const { data } = await api.get<AuditEntry[]>('/audit')
  return data
}

// ---------- datasets ----------
export async function listDatasets(): Promise<DatasetSummary[]> {
  const { data } = await api.get<DatasetSummary[]>('/datasets')
  return data
}

export async function getDataset(id: number): Promise<DatasetDetail> {
  const { data } = await api.get<DatasetDetail>(`/datasets/${id}`)
  return data
}

export async function uploadDataset(file: File, name: string, description: string): Promise<DatasetSummary> {
  const form = new FormData()
  form.append('file', file)
  form.append('name', name)
  form.append('description', description)
  const { data } = await api.post<DatasetSummary>('/datasets/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function saveRows(id: number, rows: Record<string, unknown>[]): Promise<void> {
  await api.put(`/datasets/${id}/rows`, { rows })
}

export async function cleanDataset(id: number): Promise<CleaningReport> {
  const { data } = await api.post<CleaningReport>(`/datasets/${id}/clean`)
  return data
}

export async function profileDataset(id: number): Promise<ProfileReport> {
  const { data } = await api.get<ProfileReport>(`/datasets/${id}/profile`)
  return data
}

export async function deleteDataset(id: number): Promise<void> {
  await api.delete(`/datasets/${id}`)
}

// ---------- charts ----------
export async function listCharts(): Promise<ChartConfig[]> {
  const { data } = await api.get<ChartConfig[]>('/charts')
  return data
}

export async function createChart(payload: ChartConfig): Promise<ChartConfig> {
  const { data } = await api.post<ChartConfig>('/charts', payload)
  return data
}

export async function updateChart(id: number, payload: ChartConfig): Promise<ChartConfig> {
  const { data } = await api.put<ChartConfig>(`/charts/${id}`, payload)
  return data
}

export async function deleteChart(id: number): Promise<void> {
  await api.delete(`/charts/${id}`)
}

export async function getChartData(id: number): Promise<ChartData> {
  const { data } = await api.get<ChartData>(`/charts/${id}/data`)
  return data
}

// ---------- analysis paths ----------
export async function listPaths(): Promise<PathDefinition[]> {
  const { data } = await api.get<PathDefinition[]>('/analysis/paths')
  return data
}

export async function runAnalysis(pathType: string, datasetId: number, params: Record<string, unknown> = {}): Promise<AnalysisRun> {
  const { data } = await api.post<AnalysisRun>('/analysis/runs', { path_type: pathType, dataset_id: datasetId, params })
  return data
}

export async function listRuns(): Promise<AnalysisRun[]> {
  const { data } = await api.get<AnalysisRun[]>('/analysis/runs')
  return data
}

// ---------- financial ----------
export async function computeKpis(datasetIds: number[], mapping: Record<string, string> = {}): Promise<KpiResponse> {
  const { data } = await api.post<KpiResponse>('/financial/kpis', { dataset_ids: datasetIds, mapping })
  return data
}

export async function buildStatements(datasetId: number): Promise<StatementsResponse> {
  const { data } = await api.post<StatementsResponse>('/financial/statements', { dataset_id: datasetId })
  return data
}

export async function computeVariance(datasetId: number, groupBy: 'item' | 'period' = 'item'): Promise<VarianceResponse> {
  const { data } = await api.post<VarianceResponse>('/financial/variance', { dataset_id: datasetId, group_by: groupBy })
  return data
}

export interface ForecastPayload {
  dataset_id: number
  date_column: string
  value_column: string
  category?: string
  periods?: number
  method?: 'linear' | 'holt' | 'moving_average'
}

export async function forecastFinancials(payload: ForecastPayload): Promise<ForecastResponse> {
  const { data } = await api.post<ForecastResponse>('/financial/forecast', payload)
  return data
}

// ---------- what-if scenarios ----------
export async function runScenario(
  datasetId: number,
  pct: Record<string, number>,
  absDelta: Record<string, number> = {},
): Promise<ScenarioResponse> {
  const { data } = await api.post<ScenarioResponse>('/financial/scenarios', {
    dataset_id: datasetId,
    pct,
    abs_delta: absDelta,
  })
  return data
}

// ---------- reports ----------
export async function listReports(): Promise<Report[]> {
  const { data } = await api.get<Report[]>('/reports')
  return data
}

export async function createReport(payload: { title: string; sections: Report['sections'] }): Promise<Report> {
  const { data } = await api.post<Report>('/reports', payload)
  return data
}

export async function deleteReport(id: number): Promise<void> {
  await api.delete(`/reports/${id}`)
}
