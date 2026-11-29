import { WebAuthError, WebAuthErrorCodes } from 'react-native-auth0'
import { ENV } from '../../config/env'
import { authApi } from '../../api/admin.auth.api'
import { getAuth0 } from '../auth0Client'
import { AuthCancelledError, type AuthProvider } from '../provider'
import type { Principal } from '../principal'

// openid/profile/email let the backend read the verified email from /userinfo
// on the first login; offline_access gets a refresh token so the session
// survives the access token's expiry.
const SCOPE = 'openid profile email offline_access'

/**
 * Auth0 Universal Login. Tokens live in the SDK's credentials manager (see
 * session.ts); `authApi.me()` maps the token to an admin/employee — on the
 * very first login the backend links or creates the account by verified email.
 */
export const auth0AuthProvider: AuthProvider = {
  async restore(): Promise<Principal | null> {
    const auth0 = getAuth0()
    if (!(await auth0.credentialsManager.hasValidCredentials())) return null
    try {
      return await authApi.me()
    } catch {
      await auth0.credentialsManager.clearCredentials()
      return null
    }
  },

  async signIn(args): Promise<Principal> {
    const auth0 = getAuth0()
    try {
      const credentials = await auth0.webAuth.authorize({
        scope: SCOPE,
        audience: ENV.auth0Audience,
        // prompt=login: always show the form, even when the browser still has an
        // Auth0 session (otherwise it silently reuses the last account, e.g. a
        // Google one, and "Crear cuenta" can't register a different email).
        // screen_hint=signup opens it on the sign-up form.
        // ui_locales=es: Spanish regardless of the phone's browser language
        // (Spanish must be enabled in Auth0 > Settings > Languages).
        additionalParameters: {
          prompt: 'login',
          ui_locales: 'es',
          ...(args?.signup ? { screen_hint: 'signup' } : {}),
        },
      })
      await auth0.credentialsManager.saveCredentials(credentials)
    } catch (e) {
      if (e instanceof WebAuthError && e.type === WebAuthErrorCodes.USER_CANCELLED) {
        throw new AuthCancelledError()
      }
      throw e
    }

    try {
      return await authApi.me()
    } catch (e) {
      // e.g. email not verified yet: drop the local tokens so the next attempt
      // fetches fresh ones (and a fresh email_verified) from Auth0.
      await auth0.credentialsManager.clearCredentials()
      throw e
    }
  },

  async signOut(): Promise<void> {
    const auth0 = getAuth0()
    // Ends the Auth0 browser session too, so "Iniciar sesión" asks for the
    // credentials again instead of silently reusing the last account.
    try {
      await auth0.webAuth.clearSession()
    } catch {
      /* cancelled or offline — still clear the local session below */
    }
    await auth0.credentialsManager.clearCredentials()
  },

  async resetPassword(email: string): Promise<void> {
    // POST /dbconnections/change_password — Auth0 emails a reset link. It
    // succeeds for unknown emails too (no account enumeration), so the UI
    // must not claim the account exists.
    await getAuth0().auth.resetPassword({ email, connection: ENV.auth0DbConnection })
  },
}
