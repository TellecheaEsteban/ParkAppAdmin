import { apiClient } from './client'

export interface AdminSettlement {
  id: string
  parking: string
  period: string
  reservations: number
  commissions: number
  parkingPenalties: number
  adjustments: number
  total: number
  status: 'PENDING' | 'PAID' | 'DISPUTED'
}

export const settlementsApi = {
  list: (params?: { search?: string; status?: string; parkingId?: string }) =>
    apiClient.get<AdminSettlement[]>('/admin/settlements', params),

  getById: (id: string) =>
    apiClient.get<AdminSettlement>(`/admin/settlements/${id}`),

  markPaid: (id: string, paymentMethod: string) =>
    apiClient.patch<AdminSettlement>(`/admin/settlements/${id}/pay`, { paymentMethod }),
}
