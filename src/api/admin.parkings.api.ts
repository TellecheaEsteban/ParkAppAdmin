import { apiClient } from './client'
import type { GeoPoint } from '../maps/geo'

export interface AdminParking {
  id: string
  name: string
  address: string
  city: string
  status: 'ACTIVE' | 'PENDING_APPROVAL' | 'SUSPENDED'
  ownerId: string | null
  ownerName: string | null
  // GeoJSON Point [lng, lat]. null only for rows created before this field.
  location: GeoPoint | null
  capacity: number
  marketplaceCapacity: number
  marketplaceReserved: number
  /** ARS per hour; null until configured. */
  pricePerHour: number | null
  /** Day rates (see ParkingRates). */
  halfDayHours: number
  halfDayPrice: number | null
  fullDayHours: number
  fullDayPrice: number | null
  reservasMonth: number
  rating: number | null
  createdAt: string
  score: number | null
  services: string[]
}

/** One currently-ACTIVE reservation (a car parked right now) at this parking. */
export interface ActiveOccupant {
  id: string
  /** Minutes until expected departure — negative means already overdue. */
  minutesRemaining: number
  plate: string
  brand: string | null
  model: string | null
}

export interface AdminParkingDetail extends AdminParking {
  /** Soonest-to-leave first. Feeds the occupancy squares in "Resumen". */
  activeReservations: ActiveOccupant[]
}

export interface CreateParkingPayload {
  name: string
  city: string
  address: string
  capacity: number
  marketplaceCapacity: number
  // Required — the backend rejects a parking with no point. The owner is the
  // authenticated caller (set server-side), never sent from the form.
  location: GeoPoint
}

export interface FinanceTotals {
  revenue: number
  completed: number
  avgTicket: number
  hours: number
}

/**
 * A parking's rates (ARS). Over halfDayHours billed hours a stay costs
 * halfDayPrice, up to fullDayHours; past that fullDayPrice per full block.
 * Day prices are null for a parking configured before they existed.
 */
export interface ParkingRates {
  pricePerHour: number
  halfDayHours: number
  halfDayPrice: number
  fullDayHours: number
  fullDayPrice: number
}

export interface ParkingFinance {
  month: string // YYYY-MM
  pricePerHour: number | null
  halfDayHours: number
  halfDayPrice: number | null
  fullDayHours: number
  fullDayPrice: number | null
  totals: FinanceTotals
  previous: FinanceTotals
  daily: { day: number; revenue: number }[]
  reservations: { id: string; user: string; vehicle: string; endedAt: string | null; hours: number; amount: number }[]
}

export const parkingsApi = {
  list: (params?: { search?: string; status?: string }) =>
    apiClient.get<AdminParking[]>('/admin/parkings', params),

  getById: (id: string) =>
    apiClient.get<AdminParkingDetail>(`/admin/parkings/${id}`),

  create: (payload: CreateParkingPayload) =>
    apiClient.post<AdminParking>('/admin/parkings', payload),

  updateStatus: (id: string, status: string, reason?: string) =>
    apiClient.patch<AdminParking>(`/admin/parkings/${id}/status`, { status, reason }),

  updateLocation: (id: string, location: GeoPoint) =>
    apiClient.patch<AdminParking>(`/admin/parkings/${id}/location`, { location }),

  finance: (id: string, month?: string) =>
    apiClient.get<ParkingFinance>(`/admin/parkings/${id}/finance`, { month }),

  updatePrice: (id: string, rates: ParkingRates) =>
    apiClient.patch<AdminParking>(`/admin/parkings/${id}/price`, rates),

  // La baja real está deshabilitada por ahora: el backend solo registra la
  // solicitud y responde { ok, pending: true }. Ver parkings.service.ts.
  remove: (id: string) =>
    apiClient.delete<{ ok: true; pending?: boolean; id: string }>(`/admin/parkings/${id}`),
}
