import { apiClient } from './client'

export interface CommissionSummary {
  defaultCommission: number
  monthlyGenerated: number
  monthlyReservations: number
  month: string
  overrideParkingIds: string[]
}

export const commissionsApi = {
  summary: () => apiClient.get<CommissionSummary>('/admin/commissions/summary'),

  updateDefault: (amount: number, reason: string) =>
    apiClient.patch<CommissionSummary>('/admin/commissions/default', { amount, reason }),
}
