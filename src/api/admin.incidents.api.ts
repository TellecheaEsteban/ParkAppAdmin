import { apiClient } from './client'

export interface AdminIncident {
  id: string
  type: string
  priority: 'HIGH' | 'MEDIUM' | 'LOW'
  reservation: string
  user: string
  parking: string
  status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_USER' | 'RESOLVED' | 'CLOSED'
  assignee: string | null
  createdAt: string
}

export interface IncidentHistoryEntry {
  user: string
  time: string
  action: string
}

export interface AdminIncidentDetail extends AdminIncident {
  history: IncidentHistoryEntry[]
}

export const incidentsApi = {
  list: (params?: { search?: string; status?: string; parkingId?: string }) =>
    apiClient.get<AdminIncident[]>('/admin/incidents', params),

  getById: (id: string) =>
    apiClient.get<AdminIncidentDetail>(`/admin/incidents/${id}`),

  addNote: (id: string, note: string) =>
    apiClient.post<void>(`/admin/incidents/${id}/notes`, { note }),

  resolve: (id: string) =>
    apiClient.patch<AdminIncident>(`/admin/incidents/${id}/resolve`, {}),
}
