import { apiClient } from './client'

export interface AdminReservation {
  id: string
  parking: string
  user: string
  vehicle: string
  entradaPrevista: string
  salidaPrevista: string
  entradaReal: string | null
  salidaReal: string | null
  status: string
  price: number
  commission: number
}

export interface ReservationTimelineEvent {
  event: string
  time: string
  origin: string
}

export interface AdminReservationDetail extends AdminReservation {
  timeline: ReservationTimelineEvent[]
}

export const reservationsApi = {
  list: (params?: { search?: string; status?: string }) =>
    apiClient.get<AdminReservation[]>('/admin/reservations', params),

  getById: (id: string) =>
    apiClient.get<AdminReservationDetail>(`/admin/reservations/${encodeURIComponent(id)}`),
}
