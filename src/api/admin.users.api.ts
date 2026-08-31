import { apiClient } from './client'

export interface AdminVehicle {
  plate: string
  type: string
  brand: string
  model: string
}

export interface AdminUser {
  id: string
  name: string
  email: string
  phone: string
  vehicles: AdminVehicle[]
  reservas: number
  noShows: number
  penalties: number
  status: 'ACTIVE' | 'SUSPENDED' | 'BLOCKED'
  createdAt: string
}

export interface AdminUserReservation {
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

export const usersApi = {
  list: (params?: { search?: string; status?: string }) =>
    apiClient.get<AdminUser[]>('/admin/users', params),

  getById: (id: string) =>
    apiClient.get<AdminUser>(`/admin/users/${id}`),

  getReservations: (id: string) =>
    apiClient.get<AdminUserReservation[]>(`/admin/users/${id}/reservations`),

  updateStatus: (id: string, status: string, reason?: string) =>
    apiClient.patch<AdminUser>(`/admin/users/${id}/status`, { status, reason }),
}
