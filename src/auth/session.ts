// Session/token storage. Uses expo-secure-store (encrypted, not AsyncStorage)
// because access/refresh tokens are sensitive — never kept in a global JS
// variable or persisted as plain preferences.
//
// Under Auth0 the SDK's credentials manager owns the tokens instead (it keeps
// them in the platform keystore and refreshes an expired access token with the
// refresh token), so `getAccessToken` reads from there.
import * as SecureStore from 'expo-secure-store'
import { ENV } from '../config/env'
import { getAuth0 } from './auth0Client'

const ACCESS_TOKEN_KEY = 'parkappadmin_access_token'
const REFRESH_TOKEN_KEY = 'parkappadmin_refresh_token'

export async function getAccessToken(): Promise<string | null> {
  if (ENV.authMode === 'auth0') {
    try {
      return (await getAuth0().credentialsManager.getCredentials()).accessToken
    } catch {
      return null
    }
  }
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
