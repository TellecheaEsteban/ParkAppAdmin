import { apiClient } from './client'
import type { Principal } from '../auth/principal'

export interface DevLoginResponse {
  token: string
  principal: Principal
}

export const authApi = {
  /** dev mode — admins by email, employees by email + password. */
  devLogin: (email: string, password?: string) =>
    apiClient.post<DevLoginResponse>('/admin/auth/login', { email, password }, false),

  /** resolve the current caller from the stored token. */
  me: () => apiClient.get<Principal>('/admin/auth/me'),

  /** dev mode only — identities the switcher can impersonate. */
  devAdmins: () => apiClient.get<Principal[]>('/admin/auth/dev/admins', undefined, false),
}
