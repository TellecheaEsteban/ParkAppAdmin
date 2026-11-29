import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { ENV } from '../config/env'
import { devAuthProvider } from './providers/dev'
import { auth0AuthProvider } from './providers/auth0'
import { setDevIdentity } from './devIdentity'
import { AuthCancelledError, type AuthProvider, type SignInArgs } from './provider'
import type { Principal } from './principal'

const provider: AuthProvider = ENV.authMode === 'auth0' ? auth0AuthProvider : devAuthProvider

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

interface AuthValue {
  status: AuthStatus
  principal: Principal | null
  error: string | null
  signIn: (args?: SignInArgs) => Promise<void>
  signOut: () => Promise<void>
  /** Present only when the provider supports it (auth0). */
  resetPassword?: (email: string) => Promise<void>
}

const resetPassword = provider.resetPassword?.bind(provider)

const Ctx = createContext<AuthValue>({} as AuthValue)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [principal, setPrincipal] = useState<Principal | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Keep the dev-mode identity header in sync with the signed-in principal.
  useEffect(() => {
    setDevIdentity(ENV.authMode === 'dev' ? (principal?.email ?? null) : null)
  }, [principal])

  useEffect(() => {
    let cancelled = false
    provider
      .restore()
      .then((p) => {
        if (cancelled) return
        setPrincipal(p)
        setStatus(p ? 'authenticated' : 'unauthenticated')
      })
      .catch(() => {
        if (cancelled) return
        setStatus('unauthenticated')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const signIn = useCallback(async (args?: SignInArgs) => {
    setError(null)
    try {
      const p = await provider.signIn(args)
      setPrincipal(p)
      setStatus('authenticated')
    } catch (e) {
      if (e instanceof AuthCancelledError) return
      setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión')
      throw e
    }
  }, [])

  const signOut = useCallback(async () => {
    await provider.signOut()
    setPrincipal(null)
    setStatus('unauthenticated')
  }, [])

  return (
    <Ctx.Provider value={{ status, principal, error, signIn, signOut, resetPassword }}>
      {children}
    </Ctx.Provider>
  )
}

/** Inside the authed tree `principal` is always set. */
export function useAuth(): AuthValue & { principal: Principal } {
  const v = useContext(Ctx)
  return v as AuthValue & { principal: Principal }
}

/** Safe variant for components that render outside the authed tree (login screen). */
export function useAuthOptional(): AuthValue {
  return useContext(Ctx)
}
