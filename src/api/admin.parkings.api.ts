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
  reservasMonth: number
  rating: number | null
  createdAt: string
  score: number | null
  services: string[]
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

export const parkingsApi = {
  list: (params?: { search?: string; status?: string }) =>
    apiClient.get<AdminParking[]>('/admin/parkings', params),

  getById: (id: string) =>
    apiClient.get<AdminParking>(`/admin/parkings/${id}`),

  create: (payload: CreateParkingPayload) =>
    apiClient.post<AdminParking>('/admin/parkings', payload),

  updateStatus: (id: string, status: string, reason?: string) =>
    apiClient.patch<AdminParking>(`/admin/parkings/${id}/status`, { status, reason }),

  updateLocation: (id: string, location: GeoPoint) =>
    apiClient.patch<AdminParking>(`/admin/parkings/${id}/location`, { location }),

  // La baja real está deshabilitada por ahora: el backend solo registra la
  // solicitud y responde { ok, pending: true }. Ver parkings.service.ts.
  remove: (id: string) =>
    apiClient.delete<{ ok: true; pending?: boolean; id: string }>(`/admin/parkings/${id}`),
}
