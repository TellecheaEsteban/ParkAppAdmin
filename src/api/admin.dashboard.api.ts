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
  /** The rest is only sent by Manager builds with monthly Métricas. */
  month?: string
  previousMonth?: string
  parkingCount?: number
  occupancy?: {
    capacity: number
    avgPct: number
    previousAvgPct: number
    peakPct: number
    peakAt: string | null
    elapsedHours: number
  }
  /** Bookings by weekday (Monday first) × hour (0–23) of the booked entry. */
  demand?: { weekdays: string[]; matrix: number[][]; total: number }
  revenueByRate?: { key: 'hour' | 'halfDay' | 'fullDay' | 'week' | 'month'; label: string; count: number; revenue: number }[]
}

export interface Overstay {
  id: string
  user: string
  vehicle: string
  parking: string
  salidaPrevista: string | null
  overdueHours: number
}

export interface Overstays {
  count: number
  items: Overstay[]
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
  executive: (parkingId?: string, month?: string) =>
    apiClient.get<ExecutiveDashboard>('/admin/dashboard/executive', { parkingId, month }),
  overstays: (parkingId?: string) =>
    apiClient.get<Overstays>('/admin/dashboard/overstays', { parkingId }),
  operational: (parkingId?: string) =>
    apiClient.get<OperationalDashboard>('/admin/dashboard/operational', { parkingId }),
}
