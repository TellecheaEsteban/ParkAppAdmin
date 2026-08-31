import { apiClient } from './client'

export interface GeneralReport {
  periodMetrics: { label: string; value: string; sub: string }[]
  reservasDiarias: { date: string; reservas: number }[]
  comisionesMensuales: { mes: string; comisiones: number }[]
  usuariosActivos: { mes: string; activos: number }[]
  reservasPorCiudad: { city: string; count: number; pct: number }[]
}

export interface FunnelStage {
  stage: string
  count: number
}

export interface RetentionReport {
  metrics: { label: string; value: string; sub: string }[]
  usuariosActivos: { mes: string; activos: number }[]
}

export interface RankingEntry {
  name: string
  reservas: number
  ingresos: number
  ocupacion: number
  noShow: number
  cancelacion: number
}

export const reportsApi = {
  general: () => apiClient.get<GeneralReport>('/admin/reports/general'),
  funnel: () => apiClient.get<FunnelStage[]>('/admin/reports/funnel'),
  retention: () => apiClient.get<RetentionReport>('/admin/reports/retention'),
  ranking: () => apiClient.get<RankingEntry[]>('/admin/reports/ranking'),
}
