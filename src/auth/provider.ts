import type { Principal } from './principal'

/**
 * The seam between the app and whatever proves identity. `context.tsx` picks an
 * implementation from ENV.authMode; screens only ever see the resulting
 * `Principal` through `useAuth()`.
 *
 *  - dev   -> providers/dev.ts     (POST /admin/auth/login)
 *  - auth0 -> providers/auth0.ts   (Auth0 Universal Login — stubbed)
 */
export interface AuthProvider {
  /** Called once on app start. Return the session if one can be restored, else null. */
  restore(): Promise<Principal | null>

  /**
   * Interactive sign-in. `dev` uses `args.email` (+ `args.password` for
   * employees); `auth0` opens the browser and ignores args. Persists the token
   * (src/auth/session.ts) as a side effect.
   */
  signIn(args?: { email?: string; password?: string }): Promise<Principal>

  /** Clear the stored session (and, for Auth0, the IdP session). */
  signOut(): Promise<void>
}
