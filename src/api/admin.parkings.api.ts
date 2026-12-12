import { apiClient } from './client'
import type { GeoPoint } from '../maps/geo'

/**
 * Opening hours (Manager src/common/opening-hours.ts). days[0] = domingo …
 * days[6] = sábado; null = cerrado. close may be "24:00", or earlier than
 * open (closes after midnight). Argentina time.
 */
export interface DayHours {
  open: string
  close: string
}

export interface OpeningHours {
  is24h: boolean
  days: (DayHours | null)[]
}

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
  /** Optional long-stay prices; null = not offered. */
  weekPrice: number | null
  monthPrice: number | null
  /** null until the owner sets them (drivers can then book at any time). */
  openingHours: OpeningHours | null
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
  // Required for a new parking.
  openingHours: OpeningHours
}

export interface FinanceTotals {
  revenue: number
  completed: number
  avgTicket: number
  hours: number
}

/**
 * A parking's rates (ARS), see Manager src/common/pricing.ts. Over
 * halfDayHours (1–24) billed hours a stay costs halfDayPrice, up to
 * fullDayHours (1–24); past that fullDayPrice per full block. From 7 days on
 * weekPrice per week, from 30 days on monthPrice per month. Every tier is
 * optional: a null price = turned off; omitted hours = keep the stored ones.
 */
export interface ParkingRates {
  pricePerHour: number
  halfDayHours?: number
  halfDayPrice: number | null
  fullDayHours?: number
  fullDayPrice: number | null
  weekPrice: number | null
  monthPrice: number | null
}

/** Income of one month over the caller's parkings (or one of them). */
export interface FinanceReport {
  month: string // YYYY-MM
  totals: FinanceTotals
  previous: FinanceTotals
  daily: { day: number; revenue: number }[]
  reservations: { id: string; parking: string; user: string; vehicle: string; endedAt: string | null; hours: number; amount: number }[]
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

  /** Total spots and how many of them can be booked from the app. */
  updateCapacity: (id: string, spots: { capacity: number; marketplaceCapacity: number }) =>
    apiClient.patch<AdminParking>(`/admin/parkings/${id}/capacity`, spots),

  updateHours: (id: string, openingHours: OpeningHours) =>
    apiClient.patch<AdminParking>(`/admin/parkings/${id}/hours`, { openingHours }),

  /** Reportes → Ingresos. No parkingId = all the caller's parkings. */
  finance: (month: string, parkingId?: string) =>
    apiClient.get<FinanceReport>('/admin/parkings/finance', { month, parkingId }),

  updatePrice: (id: string, rates: ParkingRates) =>
    apiClient.patch<AdminParking>(`/admin/parkings/${id}/price`, rates),

  // La baja real está deshabilitada por ahora: el backend solo registra la
  // solicitud y responde { ok, pending: true }. Ver parkings.service.ts.
  remove: (id: string) =>
    apiClient.delete<{ ok: true; pending?: boolean; id: string }>(`/admin/parkings/${id}`),
}
