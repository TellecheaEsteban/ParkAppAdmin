import { apiClient } from './client'

export interface DashboardKpi {
  label: string
  value: string
  sub?: string
  trend?: number
  color: string
}

export interface ExecutiveDashboard {
  scope: 'own'
  kpis: DashboardKpi[]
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
  scope: 'own'
  kpis: DashboardKpi[]
  activeReservations: ActiveReservationSummary[]
  moreActiveCount: number
  parkingStates: ParkingState[]
  openIncidents: OpenIncidentSummary[]
  systemServices: string[]
}

export const dashboardApi = {
  executive: (parkingId?: string) =>
    apiClient.get<ExecutiveDashboard>('/admin/dashboard/executive', { parkingId }),
  operational: (parkingId?: string) =>
    apiClient.get<OperationalDashboard>('/admin/dashboard/operational', { parkingId }),
}
