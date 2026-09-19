import { apiClient } from './client'

// "Usuarios" in the admin app = parking employees (staff). An employee works at
// one or more parkings (many-to-many). `parkings` / `parkingIds` are already
// filtered to the caller's scope — an owner only sees the parkings they own.
// Route stays /admin/users.
export interface AdminEmployee {
  id: string
  firstName: string
  lastName: string
  name: string
  email: string
  phone: string | null
  role: 'MANAGER' | 'ATTENDANT'
  status: 'ACTIVE' | 'SUSPENDED' | 'BLOCKED'
  parkings: string[]
  parkingIds: string[]
  createdAt: string
}

export interface EmployeePayload {
  firstName: string
  lastName: string
  email: string
  password?: string // required on create; omit on edit to keep it
  role: 'MANAGER' | 'ATTENDANT'
  parkingIds: string[]
}

export const usersApi = {
  list: (params?: { search?: string; status?: string; parkingId?: string }) =>
    apiClient.get<AdminEmployee[]>('/admin/users', params),

  getById: (id: string) =>
    apiClient.get<AdminEmployee>(`/admin/users/${id}`),

  create: (payload: EmployeePayload) =>
    apiClient.post<AdminEmployee>('/admin/users', payload),

  update: (id: string, payload: Partial<EmployeePayload>) =>
    apiClient.patch<AdminEmployee>(`/admin/users/${id}`, payload),

  updateStatus: (id: string, status: string, reason?: string) =>
    apiClient.patch<AdminEmployee>(`/admin/users/${id}/status`, { status, reason }),
}
