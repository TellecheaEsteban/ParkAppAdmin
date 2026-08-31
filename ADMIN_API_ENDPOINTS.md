# Admin API Endpoints — ParkAppAdmin

Base URL:

```
EXPO_PUBLIC_API_URL
```

(e.g. `http://192.168.1.38:3001/api/v1` — see `.env.example`.) Every path below
is relative to that base URL. This document lists **every** HTTP call the app
makes (`src/api/admin.*.api.ts`) — it is the contract the admin backend must
implement.

A reference implementation lives in [`../ParkAppManager`](../ParkAppManager)
(NestJS + Prisma + Postgres, seeded from `src/ApiRequest/*.json`).

Conventions:

- All request/response bodies are JSON. `Content-Type: application/json`.
- Responses are returned **raw** — no `{ data }` envelope (`src/api/client.ts`
  uses the parsed body directly).
- Timestamps are strings; the app renders them verbatim. Fixtures use both
  `"2026-08-14 14:00"` and `"2026-08-14"` forms.
- Money fields are plain numbers (ARS); the app formats for display.
- `search` / `status` query params on list endpoints are optional filters.
- No authentication yet. When added, the app will send
  `Authorization: Bearer <token>` and needs a login screen + `/admin/auth/*`.

The response shape of each endpoint is the corresponding TypeScript interface in
`src/api/admin.<domain>.api.ts`. Canonical example payloads are the JSON files in
`src/ApiRequest/<domain>/`.

---

## Dashboard — `src/api/admin.dashboard.api.ts`

| Method | Path | Response | Notes |
|---|---|---|---|
| GET | `/admin/dashboard/executive` | `ExecutiveDashboard` | KPI tiles + curated charts + alerts |
| GET | `/admin/dashboard/operational` | `OperationalDashboard` | live ops snapshot |

## Parkings — `src/api/admin.parkings.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/parkings` | — (`?search&status`) | `AdminParking[]` |
| POST | `/admin/parkings` | `CreateParkingPayload` | `AdminParking` |
| GET | `/admin/parkings/:id` | — | `AdminParkingDetail` (adds `commissionHistory`) |
| PATCH | `/admin/parkings/:id/status` | `{ status, reason? }` | `AdminParking` |
| PATCH | `/admin/parkings/:id/commission` | `{ commission, reason }` | `AdminParking` |

## Users — `src/api/admin.users.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/users` | — (`?search&status`) | `AdminUser[]` |
| GET | `/admin/users/:id` | — | `AdminUser` |
| GET | `/admin/users/:id/reservations` | — | `AdminUserReservation[]` |
| PATCH | `/admin/users/:id/status` | `{ status, reason? }` | `AdminUser` |

## Reservations — `src/api/admin.reservations.api.ts`

| Method | Path | Response |
|---|---|---|
| GET | `/admin/reservations` (`?search&status`) | `AdminReservation[]` |
| GET | `/admin/reservations/:id` | `AdminReservationDetail` (adds `timeline`) |

`:id` is the display code (`#82731`); the app sends it URL-encoded.

## Incidents — `src/api/admin.incidents.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/incidents` | — (`?search&status`) | `AdminIncident[]` |
| GET | `/admin/incidents/:id` | — | `AdminIncidentDetail` (adds `history`) |
| POST | `/admin/incidents/:id/notes` | `{ note }` | — |
| PATCH | `/admin/incidents/:id/resolve` | — | `AdminIncident` |

## Penalties — `src/api/admin.penalties.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/penalties` | — (`?search&status`) | `AdminPenalty[]` |
| GET | `/admin/penalties/rules` | — | `Record<string, PenaltyRule>` |
| GET | `/admin/penalties/:id` | — | `AdminPenalty` |
| PATCH | `/admin/penalties/:id/waive` | `{ reason }` | `AdminPenalty` |
| PATCH | `/admin/penalties/:id/pay` | `{}` | `AdminPenalty` |

## Commissions — `src/api/admin.commissions.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/commissions/summary` | — | `CommissionSummary` |
| PATCH | `/admin/commissions/default` | `{ amount, reason }` | `CommissionSummary` |

## Settlements — `src/api/admin.settlements.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/settlements` | — (`?search&status`) | `AdminSettlement[]` |
| GET | `/admin/settlements/:id` | — | `AdminSettlement` |
| PATCH | `/admin/settlements/:id/pay` | `{ paymentMethod }` | `AdminSettlement` |

## Reports — `src/api/admin.reports.api.ts`

| Method | Path | Response |
|---|---|---|
| GET | `/admin/reports/general` | `GeneralReport` |
| GET | `/admin/reports/funnel` | `FunnelStage[]` |
| GET | `/admin/reports/retention` | `RetentionReport` |
| GET | `/admin/reports/ranking` | `RankingEntry[]` |

## Audit — `src/api/admin.audit.api.ts`

| Method | Path | Response |
|---|---|---|
| GET | `/admin/audit/log` (`?search&action`) | `AuditLogEntry[]` |
| GET | `/admin/audit/summary` | `AuditSummary` |

## Configuration — `src/api/admin.configuration.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/configuration/general` | — | `GeneralConfig` |
| PATCH | `/admin/configuration/general` | `Partial<GeneralConfig>` | `GeneralConfig` |
| GET | `/admin/configuration/feature-flags` | — | `FeatureFlag[]` |
| PATCH | `/admin/configuration/feature-flags/:key` | `{ enabled }` | `FeatureFlag` |
| GET | `/admin/configuration/zones` | — | `Zone[]` |
| GET | `/admin/configuration/services` | — | `CatalogItem[]` |
| GET | `/admin/configuration/vehicle-types` | — | `CatalogItem[]` |
