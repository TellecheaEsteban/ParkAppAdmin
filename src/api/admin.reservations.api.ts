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
  list: (params?: { search?: string; status?: string; parkingId?: string }) =>
    apiClient.get<AdminReservation[]>('/admin/reservations', params),

  getById: (id: string) =>
    apiClient.get<AdminReservationDetail>(`/admin/reservations/${encodeURIComponent(id)}`),

  /** PENDING -> CONFIRMED. Allowed for employees / owners on their parkings. */
  approve: (id: string) =>
    apiClient.patch<AdminReservation>(`/admin/reservations/${encodeURIComponent(id)}/approve`, {}),

  reject: (id: string, reason?: string) =>
    apiClient.patch<AdminReservation>(`/admin/reservations/${encodeURIComponent(id)}/reject`, { reason }),

  /** ACTIVE -> COMPLETED. `salidaReal` is an ISO datetime; omitted = now. */
  complete: (id: string, salidaReal?: string) =>
    apiClient.patch<AdminReservation>(`/admin/reservations/${encodeURIComponent(id)}/complete`, { salidaReal }),
}
