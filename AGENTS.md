# ParkAppAdmin (React Native / Expo)

Admin / back-office companion app for the ParkApp parking-reservation platform.
Expo + React Native + TypeScript, same stack and conventions as `ParkApp`.

Backend: **ParkAppManager** (`../ParkAppManager`, NestJS + Prisma + Postgres).
`ADMIN_API_ENDPOINTS.md` is the contract; `src/ApiRequest/*.json` are canonical
example payloads (and the Manager seed source).

## Project Structure

- `App.tsx` — root: `SafeAreaProvider` → `AuthProvider` → `NavProvider` → `Root`.
  `Root` shows `LoadingBlock` / `LoginScreen` / the app shell by auth status.
  In-memory screen-stack nav (no react-navigation), a drawer, global search.
- `src/nav.tsx` — `useNav()` screen stack. `src/theme.tsx` — `colors`/`alpha`.
- `src/components.tsx` — shared UI (`Screen`, `Card`, `Btn`, `Input`, `Badge`,
  `ListRow`, `ActionModal`, `LoadingBlock`, `ErrorBlock`, …). Named exports.
- `src/screens/*` — one file per domain, `<Name>Screen` + `<Name>DetailScreen`.
- `src/hooks/useAsync.ts` — the fetch-state hook every screen uses.
- `src/config/env.ts` — the ONLY reader of `process.env`. Exposes `apiUrl`,
  `authMode`, `devAdminEmail`, `mapProvider`, `maptilerApiKey`, `maptilerStyle`.
- `src/api/client.ts` — centralized HTTP client; sends `Authorization: Bearer`.
  No screen/component calls `fetch()` directly — go through `src/api/*.api.ts`.
- `src/auth/` — see below. `src/maps/` — see Maps below.

## Auth

`useAuth()` (`src/auth/context.tsx`) exposes `{ status, principal, signIn,
signOut }`; `principal` is `{ kind, id, name, email, scope, parkingIds? }`. No
role/tier on admin accounts and no "sees everything" principal — `scope` is
`"own"` (every admin, always — full access to their own parkings) or
`"employee"` (a parking employee, restricted to `parkingIds` and the Reservas
screen). Screens branch on `principal.scope`/`kind` and never touch tokens.

Behind it is a swappable `AuthProvider` (`src/auth/provider.ts`), chosen by
`ENV.authMode`:
- `dev` (`providers/dev.ts`) — `POST /admin/auth/login` with an email; auto
  signs-in as `EXPO_PUBLIC_DEV_ADMIN_EMAIL` on launch (blank it for the login
  screen).
- `auth0` (`providers/auth0.ts`) — `react-native-auth0` Universal Login
  ("Iniciar sesión" / "Crear cuenta" = `screen_hint: signup`), then
  `GET /admin/auth/me`; the backend links/registers by verified email on the
  first call. Config: `EXPO_PUBLIC_AUTH0_DOMAIN` / `_CLIENT_ID` / `_AUDIENCE`.
  `app.config.js` adds the SDK's config plugin only when a domain is set.
- `session.ts` — dev tokens in `expo-secure-store`; under auth0
  `getAccessToken()` reads the SDK's credentials manager (auto-refresh).

Keep `EXPO_PUBLIC_AUTH_MODE` in sync with the Manager's `AUTH_MODE`.

## Maps

Ported from ParkApp's stack (`@maplibre/maplibre-react-native` v11 + MapTiler +
`expo-location`), adapted to this app's dark-only static `colors`.
- `src/config/mapConfig.ts` — provider config + `fetchThemedMapStyle` (strips the
  MapTiler style to a minimal recolored layer set). `buildMapStyleUrl()` returns
  `''` when `EXPO_PUBLIC_MAP_PROVIDER !== "maptiler"` or no key → the picker shows
  a "not configured" state, never crashes.
- `src/maps/ParkingLocationPicker.tsx` — the **only** map seam screens import.
  Tap-to-place a pin (MapLibre v11 `<Marker>` has no drag). Handles
  not-configured / style-error+retry / loading / tiles-loading as distinct
  renders. `src/maps/geo.ts` = `GeoPoint` ↔ `Coords` converters.
- A parking's `location` is a GeoJSON Point, **required** at creation
  (`NewParkingModal`) and editable in `ParkingDetailScreen`'s "Ubicación" tab.
- **Native build required**: `@maplibre/…` isn't in Expo Go. Use
  `npx expo prebuild` + `npm run android` / `npm run ios` (not `npm start`).

## Code quality

- Double-quote strings containing apostrophes (or escape them).
- Keep JSX tags closed and braces balanced.
- Named exports for screens/components.
- New backend calls: add to the right `src/api/*.api.ts` and to
  `ADMIN_API_ENDPOINTS.md`.
