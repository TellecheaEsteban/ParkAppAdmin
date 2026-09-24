import { apiClient } from './client'

export const notificationsApi = {
  registerToken: (expoPushToken: string, platform: 'ios' | 'android') =>
    apiClient.post<{ ok: true }>('/admin/notifications/register-token', { expoPushToken, platform }),

  unregisterToken: (expoPushToken: string) =>
    apiClient.delete<{ ok: true }>('/admin/notifications/register-token', { expoPushToken }),
}
