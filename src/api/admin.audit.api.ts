import { apiClient } from './client'

export interface AuditLogEntry {
  id: number
  timestamp: string
  user: string
  action: string
  entity: string
  entityId: string
  prev: string
  next: string
  reason: string
  ip: string
}

export interface AuditSummary {
  actionsToday: number
  actionsThisMonth: number
  activeAdminUsers: number
  criticalActions: number
}

export const auditApi = {
  log: (params?: { search?: string; action?: string }) =>
    apiClient.get<AuditLogEntry[]>('/admin/audit/log', params),

  summary: () => apiClient.get<AuditSummary>('/admin/audit/summary'),
}
