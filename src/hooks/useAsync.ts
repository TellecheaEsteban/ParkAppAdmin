import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client'

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'success'; data: T }

export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.kind === 'network') return 'No pudimos conectarnos con el servidor. Revisá tu conexión.'
    if (err.kind === 'timeout') return 'El servidor tardó demasiado en responder.'
    if (err.kind === 'config') return err.message
    if (err.status === 401) return 'Tu sesión expiró. Iniciá sesión nuevamente.'
    return err.message
  }
  return 'Ocurrió un error inesperado.'
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' })
  const fnRef = useRef(fn)
  fnRef.current = fn

  const load = useCallback(() => {
    let cancelled = false
    setState({ status: 'loading' })
    fnRef.current()
      .then(data => { if (!cancelled) setState({ status: 'success', data }) })
      .catch(err => { if (!cancelled) setState({ status: 'error', error: describeError(err) }) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => load(), [load])

  return { ...state, reload: load }
}
