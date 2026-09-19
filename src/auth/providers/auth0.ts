import { authApi } from '../../api/admin.auth.api'
import { getAccessToken, setSession, clearSession } from '../session'
import type { AuthProvider } from '../provider'
import type { Principal } from '../principal'

/**
 * Auth0 provider — NOT wired yet. To finish it:
 *
 *  1. `npx expo install react-native-auth0` (or `expo-auth-session` for a
 *     config-plugin-free managed build).
 *  2. Add EXPO_PUBLIC_AUTH0_DOMAIN / EXPO_PUBLIC_AUTH0_CLIENT_ID to ENV.
 *  3. `signIn`: run Universal Login, take `credentials.accessToken`, call
 *     `setSession(accessToken, refreshToken)`, then `authApi.me()` to map the
 *     token to an admin_users row (backend: AuthService.resolveViaAuth0).
 *  4. `restore`: if a token is stored, `authApi.me()`; on 401 try the refresh
 *     token, else return null.
 *  5. `signOut`: clear the local session AND call Auth0's `/v2/logout`.
 *
 * The rest of the app already goes through `useAuth()` / `apiClient` (which
 * sends `Authorization: Bearer <token>`), so nothing else needs to change.
 */
export const auth0AuthProvider: AuthProvider = {
  async restore(): Promise<Principal | null> {
    const token = await getAccessToken()
    if (!token) return null
    try {
      return await authApi.me()
    } catch {
      await clearSession()
      return null
    }
  },

  async signIn(): Promise<Principal> {
    void setSession
    throw new Error(
      'Auth0 sign-in is not configured yet — see src/auth/providers/auth0.ts',
    )
  },

  async signOut(): Promise<void> {
    await clearSession()
  },
}
