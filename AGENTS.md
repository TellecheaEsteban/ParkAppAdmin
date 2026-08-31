# ParkAppAdmin (React Native / Expo)

Admin/back-office companion app for the ParkApp parking-reservation platform.
Same technology stack as `ParkApp` (Expo + React Native + TypeScript), scaffolded
the same way, but currently **setup only** — no design has been provided yet,
so there are no screens, navigation, or theming beyond a placeholder `App.tsx`.

## Status

This is a bare project skeleton. Do not add screens, business logic, or UI
components until a design is provided — see `App.tsx` for the current
placeholder root.

## Project Structure

- `App.tsx` — placeholder root (`SafeAreaProvider` + a status message). Replace
  with real navigation/theme providers once a design exists — see ParkApp's
  `App.tsx`/`src/nav.tsx`/`src/theme.tsx` for the pattern this project is
  expected to follow (in-memory screen-stack nav, no react-navigation;
  dark/light `ThemeProvider`).
- `index.ts` — Expo entry point, registers `App` as the root component.
- `src/config/env.ts` — reads `EXPO_PUBLIC_API_URL` from `.env`. Every screen/
  component must go through this instead of reading `process.env` directly.
- `src/auth/session.ts` — access/refresh token storage via `expo-secure-store`
  (encrypted, not AsyncStorage).
- `src/api/client.ts` — centralized HTTP client (`apiClient.get/post/patch/delete`).
  All backend calls should go through domain modules built on top of this
  (e.g. `src/api/*.api.ts`, mirroring ParkApp's `src/api/auth.api.ts` etc.) —
  no screen or component should call `fetch()` directly.

Not yet present, to be added alongside the design: `src/screens/`,
`src/components.tsx`, `src/theme.tsx`, `src/nav.tsx`, `src/types/models.ts`,
domain `*.api.ts` modules, and an `ADMIN_API_ENDPOINTS.md` contract doc
(mirroring ParkApp's `API_ENDPOINTS.md`).

## Relationship to ParkApp

- Same Expo SDK / React Native / TypeScript versions (see `package.json`).
- Same env-driven API client pattern (`EXPO_PUBLIC_API_URL` → `apiClient` →
  domain `*.api.ts` modules → screens via a fetch-state hook).
- Same Docker-based dev workflow (see `docker/`).
- Points at the same backend as ParkApp (admin-facing endpoints), not a
  separate service — confirm the actual base URL/contract with whoever owns
  the backend before wiring up real API calls.

## Code quality

- Use double quotes for strings containing apostrophes, or escape them in
  single-quoted strings.
- Ensure JSX tags are closed and braces are balanced.
- Export screen/components as named exports once they exist (matching
  ParkApp's convention).
