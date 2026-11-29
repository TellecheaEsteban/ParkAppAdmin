import type { Principal } from './principal'

/**
 * The seam between the app and whatever proves identity. `context.tsx` picks an
 * implementation from ENV.authMode; screens only ever see the resulting
 * `Principal` through `useAuth()`.
 *
 *  - dev   -> providers/dev.ts     (POST /admin/auth/login)
 *  - auth0 -> providers/auth0.ts   (Auth0 Universal Login)
 */
export interface AuthProvider {
  /** Called once on app start. Return the session if one can be restored, else null. */
  restore(): Promise<Principal | null>

  /**
   * Interactive sign-in. `dev` uses `args.email` (+ `args.password` for
   * employees); `auth0` opens the browser — on the sign-up form when
   * `args.signup` — and ignores the rest. Persists the token as a side effect.
   */
  signIn(args?: SignInArgs): Promise<Principal>

  /** Clear the stored session (and, for Auth0, the IdP session). */
  signOut(): Promise<void>

  /**
   * Sends a password-reset email. Only providers with real passwords
   * implement it (auth0); the login screen hides the option otherwise.
   */
  resetPassword?(email: string): Promise<void>
}

export interface SignInArgs {
  email?: string
  password?: string
  signup?: boolean
}

/** The user closed the login browser — not an error worth showing. */
export class AuthCancelledError extends Error {
  constructor() {
    super('Inicio de sesión cancelado')
    this.name = 'AuthCancelledError'
  }
}
