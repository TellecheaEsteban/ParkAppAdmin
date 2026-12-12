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

/**
 * What scanning did. CHECKED_IN: confirmed and the entry registered;
 * CONFIRMED: it was pending and its time is still far off, so only confirmed;
 * ALREADY_*: nothing to change.
 */
export interface ScanResponse {
  result: 'CHECKED_IN' | 'CONFIRMED' | 'ALREADY_CHECKED_IN' | 'ALREADY_CONFIRMED'
  reservation: AdminReservation
}

export const reservationsApi = {
  list: (params?: { search?: string; status?: string; parkingId?: string }) =>
    apiClient.get<AdminReservation[]>('/admin/reservations', params),

  getById: (id: string) =>
    apiClient.get<AdminReservationDetail>(`/admin/reservations/${encodeURIComponent(id)}`),

  /** The driver's QR, or its code typed by hand ("12"). */
  scan: (code: string) =>
    apiClient.post<ScanResponse>('/admin/reservations/scan', { code }),

  /** PENDING -> CONFIRMED. Allowed for employees / owners on their parkings. */
  approve: (id: string) =>
    apiClient.patch<AdminReservation>(`/admin/reservations/${encodeURIComponent(id)}/approve`, {}),

  reject: (id: string, reason?: string) =>
    apiClient.patch<AdminReservation>(`/admin/reservations/${encodeURIComponent(id)}/reject`, { reason }),

  /** ACTIVE -> COMPLETED. `salidaReal` is an ISO datetime; omitted = now. */
  complete: (id: string, salidaReal?: string) =>
    apiClient.patch<AdminReservation>(`/admin/reservations/${encodeURIComponent(id)}/complete`, { salidaReal }),
}
