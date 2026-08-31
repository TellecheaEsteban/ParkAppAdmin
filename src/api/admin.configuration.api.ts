import { apiClient } from './client'

export interface ConfigToggle {
  label: string
  sub?: string
  enabled: boolean
}

export interface GeneralConfig {
  arrivalWindowMinutes: number
  cancellationWindowMinutes: number
  defaultCommission: number
  reservationToggles: ConfigToggle[]
  penaltyToggles: ConfigToggle[]
  notificationToggles: ConfigToggle[]
}

export interface FeatureFlag {
  key: string
  label: string
  sub: string
  enabled: boolean
}

export interface Zone {
  id: number
  name: string
  province: string
  status: 'ACTIVE' | 'COMING_SOON' | 'DISABLED'
}

export interface CatalogItem {
  id: number
  name: string
  enabled: boolean
}

export const configurationApi = {
  getGeneral: () => apiClient.get<GeneralConfig>('/admin/configuration/general'),
  patchGeneral: (payload: Partial<GeneralConfig>) =>
    apiClient.patch<GeneralConfig>('/admin/configuration/general', payload),

  getFeatureFlags: () => apiClient.get<FeatureFlag[]>('/admin/configuration/feature-flags'),
  patchFeatureFlag: (key: string, enabled: boolean) =>
    apiClient.patch<FeatureFlag>(`/admin/configuration/feature-flags/${key}`, { enabled }),

  getZones: () => apiClient.get<Zone[]>('/admin/configuration/zones'),
  getServices: () => apiClient.get<CatalogItem[]>('/admin/configuration/services'),
  getVehicleTypes: () => apiClient.get<CatalogItem[]>('/admin/configuration/vehicle-types'),
}
