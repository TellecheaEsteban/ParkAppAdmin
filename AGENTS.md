# ParkAppAdmin (React Native / Expo)

Admin / back-office companion app for the ParkApp parking-reservation platform.
Expo + React Native + TypeScript, same stack and conventions as `ParkApp`.

Backend: **ParkAppManager** (`../ParkAppManager`, NestJS + Prisma + Postgres).
`ADMIN_API_ENDPOINTS.md` is the contract; `src/ApiRequest/*.json` are canonical
example payloads (and the Manager seed source).

## Project Structure

- `App.tsx` — root: `SafeAreaProvider` → `ThemeProvider` → `AuthProvider` →
  `NavProvider` → `Root`. `Root` shows the Lugo intro, `LoginScreen` or the shell.
  The shell is a top bar + a **bottom tab bar** (no drawer). Owners get 5 tabs:
  Inicio (`home`, the dashboard), Reservas, Cocheras (or "Mi cochera" →
  `parking-detail` when they own one), Reportes (Métricas, Ingresos + CSV export),
  Cuenta (`profile`: appearance, Empleados, notifications, sign out).
  Employees get Reservas + Cuenta. A round QR button floats above the middle
  tab and opens `scan` (camera or typed code → `POST /admin/reservations/scan`). Incidencias / Penalizaciones / Liquidaciones
  and the old Métricas screen are out of the menu but still registered.
- `src/nav.tsx` — `useNav()` screen stack; `root` (bottom of the stack) is the
  active tab, tabs call `reset(root)`, details are `navigate()`d on top.
- `src/theme.tsx` — Lugo "Índigo noche" palettes (light + dark, same tokens as
  lugo-web), `ThemeProvider`/`useTheme()` with Automático / Claro / Oscuro
  (saved in SecureStore). `colors` is a live view of the active palette and
  style sheets are written `themedStyles(() => StyleSheet.create({...}))`.
  **Never read `colors.x` in a module-level constant** (it freezes the value);
  read it inside a component or a function. Brand: see the `lugo-brand` skill.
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
  "¿Olvidaste tu contraseña?" calls the optional `provider.resetPassword`
  (auth0 only → `auth.resetPassword` on `EXPO_PUBLIC_AUTH0_DB_CONNECTION`,
  default `Username-Password-Authentication`); hidden in dev mode.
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
