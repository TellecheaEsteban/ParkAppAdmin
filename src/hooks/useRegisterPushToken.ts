import { useCallback, useEffect, useState } from 'react'
import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { notificationsApi } from '../api/admin.notifications.api'

export type PushPermissionStatus = 'unknown' | 'granted' | 'denied' | 'unsupported'

// Fully defensive: a simulator, a missing EAS project, a denied permission, or
// a failed token fetch all resolve to a non-crashing status instead of
// throwing — push notifications are an enhancement, never a hard requirement
// to use the app.
async function requestAndRegisterPushToken(): Promise<PushPermissionStatus> {
  if (!Device.isDevice) return 'unsupported' // simulators can't get a real push token

  const projectId = Constants.expoConfig?.extra?.eas?.projectId
  if (!projectId) return 'unsupported' // no `eas init` run yet

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.DEFAULT,
    })
  }

  const existing = await Notifications.getPermissionsAsync()
  let finalStatus = existing.status
  if (finalStatus !== 'granted') {
    finalStatus = (await Notifications.requestPermissionsAsync()).status
  }
  if (finalStatus !== 'granted') return 'denied'

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
    await notificationsApi.registerToken(token, Platform.OS === 'ios' ? 'ios' : 'android')
    return 'granted'
  } catch (e) {
    if (__DEV__) console.warn('[push] could not obtain/register push token', e)
    return 'unsupported'
  }
}

/** Fire-and-forget: call once per signed-in identity (admin or employee). */
export function useRegisterPushToken(identityKey: string | null): void {
  useEffect(() => {
    if (identityKey) void requestAndRegisterPushToken()
  }, [identityKey])
}

/** For a UI surface (ProfileScreen) that shows permission status + a retry. */
export function usePushPermission() {
  const [status, setStatus] = useState<PushPermissionStatus>('unknown')

  useEffect(() => {
    Notifications.getPermissionsAsync()
      .then((r) => setStatus(r.status === 'granted' ? 'granted' : 'denied'))
      .catch(() => setStatus('unsupported'))
  }, [])

  const retry = useCallback(async () => {
    setStatus(await requestAndRegisterPushToken())
  }, [])

  return { status, retry }
}
