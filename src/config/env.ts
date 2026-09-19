// Centralized environment configuration. Every HTTP call in the app must go
// through src/api/client.ts, which reads ENV.apiUrl from here — no screen or
// component should read process.env or hardcode a host directly.

function normalizeBaseUrl(url: string | undefined): string {
  if (!url) return ''
  return url.replace(/\/+$/, '')
}

export type AuthMode = "dev" | "auth0"

export const ENV = {
  apiUrl: normalizeBaseUrl(process.env.EXPO_PUBLIC_API_URL),
  // Which AuthProvider backs useAuth(). "dev" talks to /admin/auth/login;
  // "auth0" uses the (stubbed) Auth0 provider. Keep in sync with the backend's
  // AUTH_MODE.
  authMode: (process.env.EXPO_PUBLIC_AUTH_MODE === "auth0" ? "auth0" : "dev") as AuthMode,
  // dev only: email the app auto-signs-in as on launch (skip to see the login
  // screen). Ignored when authMode is "auth0".
  devAdminEmail: process.env.EXPO_PUBLIC_DEV_ADMIN_EMAIL ?? "",

  // Map provider. "maptiler" enables the location picker; "none" (default) shows
  // a "map not configured" state instead of crashing. See src/config/mapConfig.ts.
  mapProvider: (process.env.EXPO_PUBLIC_MAP_PROVIDER === "maptiler" ? "maptiler" : "none") as
    | "maptiler"
    | "none",
  maptilerApiKey: process.env.EXPO_PUBLIC_MAPTILER_API_KEY ?? "",
  maptilerStyle: process.env.EXPO_PUBLIC_MAPTILER_STYLE ?? "streets-v2-dark",
}

if (__DEV__ && !ENV.apiUrl) {
  console.warn(
    '[env] EXPO_PUBLIC_API_URL no está definida. Configurala en tu archivo .env ' +
    '(ver .env.example) para poder consumir el backend/mock backend.',
  )
}
