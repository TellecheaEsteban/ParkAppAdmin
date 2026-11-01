// Centralized HTTP client. Every api/*.api.ts module goes through this file —
// no screen or component should call fetch() directly. This is the only
// place that knows about ENV.apiUrl, auth headers, timeouts and logging.
import { ENV } from '../config/env'
import { getAccessToken } from '../auth/session'
import { getDevIdentity } from '../auth/devIdentity'

export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'config'

export class ApiError extends Error {
  kind: ApiErrorKind
  status?: number
  code?: string

  constructor(message: string, kind: ApiErrorKind, status?: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.code = code
  }
}

const DEFAULT_TIMEOUT_MS = 12000

// Accepts any plain object of scalar/undefined values — domain modules pass
// their own param interfaces directly, so this is deliberately a loose
// `object` rather than a Record<string, ...> (TS requires an explicit index
// signature to assign a named interface to the latter, which would leak into
// every domain module's param types).
type Query = object

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Query
  /** Set false for endpoints that don't require a bearer token (e.g. login). */
  auth?: boolean
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(ENV.apiUrl + path)
  if (query) {
    for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function log(method: string, path: string, status: number | string, durationMs: number) {
  if (__DEV__) {
    console.log(`[API] ${method} ${path} -> ${status} (${durationMs}ms)`)
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true } = options

  if (!ENV.apiUrl) {
    throw new ApiError(
      `La app no tiene configurada la URL del servidor (EXPO_PUBLIC_API_URL_${ENV.apiTarget.toUpperCase()}). Revisá tu archivo .env.`,
      'config',
    )
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (auth) {
    const token = await getAccessToken()
    if (token) headers.Authorization = `Bearer ${token}`
    // Dev fallback: if SecureStore didn't persist the token, the backend still
    // gets the right identity from this header (it checks bearer first).
    if (ENV.authMode === 'dev') {
      const email = getDevIdentity()
      if (email) headers['x-admin-email'] = email
    }
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)
  const startedAt = Date.now()
  const url = buildUrl(path, query)

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (err) {
    clearTimeout(timeoutId)
    if (err instanceof Error && err.name === 'AbortError') {
      log(method, path, 'TIMEOUT', Date.now() - startedAt)
      throw new ApiError('El servidor no respondió a tiempo. Probá de nuevo en unos segundos.', 'timeout')
    }
    log(method, path, 'NETWORK_ERROR', Date.now() - startedAt)
    throw new ApiError(
      'No pudimos conectarnos con el servidor. Verificá tu conexión a internet.',
      'network',
    )
  }
  clearTimeout(timeoutId)
  log(method, path, response.status, Date.now() - startedAt)

  const text = await response.text()
  const data = text ? safeJsonParse(text) : null

  if (!response.ok) {
    const parsed = data as { message?: string; error?: string; code?: string } | null
    const message = parsed?.message ?? parsed?.error ?? `Ocurrió un error (${response.status}).`
    throw new ApiError(message, 'http', response.status, parsed?.code)
  }

  return data as T
}

export const apiClient = {
  get: <T>(path: string, query?: Query, auth = true) => request<T>(path, { method: 'GET', query, auth }),
  post: <T>(path: string, body?: unknown, auth = true) => request<T>(path, { method: 'POST', body, auth }),
  patch: <T>(path: string, body?: unknown, auth = true) => request<T>(path, { method: 'PATCH', body, auth }),
  delete: <T>(path: string, body?: unknown, auth = true) => request<T>(path, { method: 'DELETE', body, auth }),
}
