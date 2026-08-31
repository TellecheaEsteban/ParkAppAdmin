import { apiClient } from './client'

export interface AdminParking {
  id: string
  name: string
  address: string
  city: string
  status: 'ACTIVE' | 'PENDING_APPROVAL' | 'SUSPENDED'
  capacity: number
  marketplaceCapacity: number
  reservasMonth: number
  commission: number
  rating: number | null
  createdAt: string
  score: number | null
  services: string[]
}

export interface CommissionHistoryEntry {
  date: string
  user: string
  prev: string
  next: string
  reason: string
}

export interface AdminParkingDetail extends AdminParking {
  commissionHistory: CommissionHistoryEntry[]
}

export interface CreateParkingPayload {
  name: string
  city: string
  address: string
  capacity: number
  marketplaceCapacity: number
  commission: number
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

  updateCommission: (id: string, commission: number, reason: string) =>
    apiClient.patch<AdminParking>(`/admin/parkings/${id}/commission`, { commission, reason }),
}
