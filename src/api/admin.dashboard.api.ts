import { apiClient } from './client'

export interface DashboardKpi {
  label: string
  value: string
  sub?: string
  trend?: number
  color: string
}

export interface DashboardAlert {
  type: 'error' | 'warning' | 'info'
  icon: string
  text: string
  time: string
}

export interface ExecutiveDashboard {
  kpis: DashboardKpi[]
  reservasDiarias: { date: string; reservas: number; completadas?: number }[]
  comisionesMensuales: { mes: string; comisiones: number }[]
  usuariosNuevos: { mes: string; nuevos: number }[]
  usuariosActivos: number
  retentionMoM: string
  alerts: DashboardAlert[]
}

export interface ActiveReservationSummary {
  id: string
  user: string
  parking: string
  desde: string
  hasta: string
}

export interface ParkingState {
  label: string
  count: number
  color: string
}

export interface OpenIncidentSummary {
  id: string
  label: string
  parking: string
  time: string
  priority: string
}

export interface OperationalDashboard {
  kpis: DashboardKpi[]
  activeReservations: ActiveReservationSummary[]
  moreActiveCount: number
  parkingStates: ParkingState[]
  openIncidents: OpenIncidentSummary[]
  systemServices: string[]
}

export const dashboardApi = {
  executive: () => apiClient.get<ExecutiveDashboard>('/admin/dashboard/executive'),
  operational: () => apiClient.get<OperationalDashboard>('/admin/dashboard/operational'),
}
