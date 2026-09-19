import { apiClient } from './client'

export interface AdminPenalty {
  id: string
  type: string
  responsible: string
  beneficiary: string
  reservation: string | null
  amount: number
  status: 'PENDING' | 'DISPUTED' | 'PAID' | 'WAIVED'
  createdAt: string
}

export interface PenaltyRule {
  label: string
  description: string
}

export const penaltiesApi = {
  list: (params?: { search?: string; status?: string; parkingId?: string }) =>
    apiClient.get<AdminPenalty[]>('/admin/penalties', params),

  getById: (id: string) =>
    apiClient.get<AdminPenalty>(`/admin/penalties/${id}`),

  getRules: () =>
    apiClient.get<Record<string, PenaltyRule>>('/admin/penalties/rules'),

  waive: (id: string, reason: string) =>
    apiClient.patch<AdminPenalty>(`/admin/penalties/${id}/waive`, { reason }),

  markPaid: (id: string) =>
    apiClient.patch<AdminPenalty>(`/admin/penalties/${id}/pay`, {}),
}
