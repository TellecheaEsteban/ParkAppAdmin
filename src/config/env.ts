// Centralized environment configuration. Every HTTP call in the app must go
// through src/api/client.ts, which reads ENV.apiUrl from here — no screen or
// component should read process.env or hardcode a host directly.

function normalizeBaseUrl(url: string | undefined): string {
  if (!url) return ''
  return url.replace(/\/+$/, '')
}

export const ENV = {
  apiUrl: normalizeBaseUrl(process.env.EXPO_PUBLIC_API_URL),
}

if (__DEV__ && !ENV.apiUrl) {
  console.warn(
    '[env] EXPO_PUBLIC_API_URL no está definida. Configurala en tu archivo .env ' +
    '(ver .env.example) para poder consumir el backend/mock backend.',
  )
}
