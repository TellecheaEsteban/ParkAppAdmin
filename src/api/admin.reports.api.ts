import { apiClient } from './client'

export interface GeneralReport {
  scope: 'own'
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

export interface ReportExport {
  filename: string
  content: string
}

export const reportsApi = {
  export: (period: 'day' | 'week' | 'month', date: string, parkingId?: string) =>
    apiClient.get<ReportExport>('/admin/reports/export', { period, date, parkingId }),
  general: (parkingId?: string) => apiClient.get<GeneralReport>('/admin/reports/general', { parkingId }),
  funnel: () => apiClient.get<FunnelStage[]>('/admin/reports/funnel'),
  retention: () => apiClient.get<RetentionReport>('/admin/reports/retention'),
  ranking: (parkingId?: string) => apiClient.get<RankingEntry[]>('/admin/reports/ranking', { parkingId }),
}
