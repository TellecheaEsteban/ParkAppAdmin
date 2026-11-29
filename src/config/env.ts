// Centralized environment configuration. Every HTTP call in the app must go
// through src/api/client.ts, which reads ENV.apiUrl from here — no screen or
// component should read process.env or hardcode a host directly.

function normalizeBaseUrl(url: string | undefined): string {
  if (!url) return ''
  return url.replace(/\/+$/, '')
}

export type AuthMode = "dev" | "auth0"
export type ApiTarget = "local" | "prod"

// Each EXPO_PUBLIC_* must be read by its full literal name — Expo inlines them
// at build time and can't resolve a computed key.
const apiTarget: ApiTarget = process.env.EXPO_PUBLIC_API_TARGET === "prod" ? "prod" : "local"

export const ENV = {
  apiTarget,
  // EXPO_PUBLIC_API_URL is the pre-target single URL, kept as a fallback for
  // older .env files.
  apiUrl: normalizeBaseUrl(
    (apiTarget === "prod"
      ? process.env.EXPO_PUBLIC_API_URL_PROD
      : process.env.EXPO_PUBLIC_API_URL_LOCAL) || process.env.EXPO_PUBLIC_API_URL,
  ),
  // Which AuthProvider backs useAuth(). "dev" talks to /admin/auth/login;
  // "auth0" uses Auth0 Universal Login (src/auth/providers/auth0.ts). Keep in
  // sync with the backend's AUTH_MODE.
  authMode: (process.env.EXPO_PUBLIC_AUTH_MODE === "auth0" ? "auth0" : "dev") as AuthMode,
  // auth0 only. Domain = tenant host without https:// (also read by
  // app.config.js at prebuild); audience = the API Identifier, which must match
  // the backend's AUTH0_AUDIENCE.
  auth0Domain: (process.env.EXPO_PUBLIC_AUTH0_DOMAIN ?? "").trim(),
  auth0ClientId: (process.env.EXPO_PUBLIC_AUTH0_CLIENT_ID ?? "").trim(),
  auth0Audience: (process.env.EXPO_PUBLIC_AUTH0_AUDIENCE ?? "").trim(),
  // auth0 only: the database connection whose users can reset their password
  // (Auth0 > Authentication > Database). Auth0's default name below.
  auth0DbConnection: (process.env.EXPO_PUBLIC_AUTH0_DB_CONNECTION ?? "").trim() || "Username-Password-Authentication",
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
    `[env] EXPO_PUBLIC_API_URL_${apiTarget.toUpperCase()} no está definida ` +
    `(EXPO_PUBLIC_API_TARGET=${apiTarget}). Configurala en tu archivo .env ` +
    '(ver .env.example) para poder consumir el backend/mock backend.',
  )
}
