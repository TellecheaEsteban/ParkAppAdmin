import { ENV } from '../../config/env'
import { authApi } from '../../api/admin.auth.api'
import { getAccessToken, setSession, clearSession } from '../session'
import type { AuthProvider } from '../provider'
import type { Principal } from '../principal'

/**
 * Dev auth: a base64 token from `POST /admin/auth/login`, stored the same way an
 * Auth0 access token would be. On launch it auto-signs-in as
 * `EXPO_PUBLIC_DEV_ADMIN_EMAIL` so there is no login wall during development —
 * blank that var to get the login screen instead.
 */
export const devAuthProvider: AuthProvider = {
  async restore(): Promise<Principal | null> {
    const token = await getAccessToken()
    if (token) {
      try {
        return await authApi.me()
      } catch {
        await clearSession()
      }
    }
    if (ENV.devAdminEmail) {
      try {
        return await devSignIn(ENV.devAdminEmail)
      } catch {
        return null
      }
    }
    return null
  },

  async signIn(args): Promise<Principal> {
    return devSignIn(args?.email ?? ENV.devAdminEmail, args?.password)
  },

  async signOut(): Promise<void> {
    await clearSession()
  },
}

async function devSignIn(email: string, password?: string): Promise<Principal> {
  if (!email) throw new Error('No email to sign in with')
  const { token, principal } = await authApi.devLogin(email, password)
  await setSession(token)
  return principal
}
