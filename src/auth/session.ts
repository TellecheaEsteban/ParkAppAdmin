// Session/token storage. Uses expo-secure-store (encrypted, not AsyncStorage)
// because access/refresh tokens are sensitive — never kept in a global JS
// variable or persisted as plain preferences.
import * as SecureStore from 'expo-secure-store'

const ACCESS_TOKEN_KEY = 'parkappadmin_access_token'
const REFRESH_TOKEN_KEY = 'parkappadmin_refresh_token'

export async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY)
}

export async function setSession(accessToken: string, refreshToken?: string): Promise<void> {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken)
  if (refreshToken) await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken)
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY)
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY)
}

export async function hasSession(): Promise<boolean> {
  return (await getAccessToken()) !== null
}
