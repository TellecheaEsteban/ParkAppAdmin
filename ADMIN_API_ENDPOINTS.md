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
- Auth: the app sends `Authorization: Bearer <token>` on every call. Backend
  `AUTH_MODE=dev` (default) treats the token as base64(`dev:<email>`) issued by
  `POST /admin/auth/login`; `AUTH_MODE=auth0` validates a real Auth0 access
  token (same header, same `/admin/auth/me` contract). Every non-auth endpoint
  requires a resolvable identity.

The response shape of each endpoint is the corresponding TypeScript interface in
`src/api/admin.<domain>.api.ts`. Canonical example payloads are the JSON files in
`src/ApiRequest/<domain>/`.

---

## Auth — `src/api/admin.auth.api.ts`

| Method | Path | Body | Response | Notes |
|---|---|---|---|---|
| POST | `/admin/auth/login` | `{ email, password? }` | `{ token, principal }` | dev mode; admins by email, **employees require `password`** (401 on mismatch) |
| GET | `/admin/auth/me` | — | `Principal` | resolves the bearer token |
| GET | `/admin/auth/dev/admins` | — | `Principal[]` | dev mode only (`[]` under auth0); the login screen's quick-pick list (admins only) |

**Sign-up under `AUTH_MODE=auth0`** — there is no register endpoint. The app
opens Auth0 Universal Login (sign-up form for "Crear cuenta") and calls
`GET /admin/auth/me`. On the first request from an unknown Auth0 `sub` the
backend reads the profile from Auth0 `/userinfo` and requires a **verified**
email (403 "Verificá tu email…" otherwise), then links the `sub` to an existing
admin with that email, else to an employee an owner registered with that
email, else creates a new admin with no parkings. 403 too if that email is
already linked to a different Auth0 account.

`Principal = { kind: "admin"|"employee", id, name, email, scope, parkingIds? }`.
There is no role/tier on admin accounts and no "sees everything" principal —
`scope` is `"own"` (every admin, always — full access to their own parkings'
features) or `"employee"`: `parkingIds` are the parkings they're authorised
for, and they can only reach `/admin/auth/me` and `/admin/reservations*`
(everything else → 403). The app resolves a `Principal` once at startup via
`useAuth()` and shows employees a stripped shell (Reservas only).

### Scoping

Every list is automatically restricted to rows tied to the caller's own
parkings — no extra params needed. This covers: `parkings`, `dashboard/*`,
`reservations`, `penalties` (responsible **or** beneficiary parking),
`settlements`, `incidents`, `reports/*` (`funnel`/`retention` always come back
empty — they can't be sliced per parking; `general`/`ranking` recompute live
from the caller's own parkings).
Detail-by-id 404s when out of scope. `?parkingId=<id>` narrows any of these to
one parking (still confined to parkings the caller owns).

Not yet scoped: most write endpoints (e.g. incident notes/resolve, penalty
waive/pay) — pre-existing gap, unrelated to the scope model above.

### People: employees vs drivers

Two distinct actors:

- **Employee** (`/admin/users`, `AdminEmployee`) — parking staff. Works at **one
  or more parkings** (`parkings` / `parkingIds` arrays), `role` is `MANAGER` |
  `ATTENDANT`. This is the "Empleados" screen. Every admin only sees employees
  at parkings they **personally own** (`owner_admin_id`); each row's `parkings`
  is likewise filtered to those. An admin who owns no parkings sees an empty
  list.
- **Driver** — the customer on a reservation (comes from the driver app). No
  screen of its own; surfaces only as a name string (`reservation.user`,
  `incident.user`, `penalty.responsible/beneficiary`).

## Dashboard — `src/api/admin.dashboard.api.ts`

| Method | Path | Response | Notes |
|---|---|---|---|
| GET | `/admin/dashboard/executive?month=YYYY-MM` | `ExecutiveDashboard` | Reportes → Métricas for one month |
| GET | `/admin/dashboard/operational` | `OperationalDashboard` | live ops snapshot |
| GET | `/admin/dashboard/overstays` | `Overstays` | active stays past their exit |

Both carry `scope: "own"` and are always restricted to the caller's own
parkings — there's no platform-wide view.
All three take an optional `?parkingId=` to narrow to one of them.

**`executive`** — `month` is a calendar month in parking local time (UTC-3),
default the current one; an invalid value → 400. Reservations count in the
month of their booked entry (`entradaPrevista`); income, like
`/admin/parkings/finance`, in the month of the real exit of COMPLETED ones.

```jsonc
{
  "scope": "own",
  "month": "2026-12", "previousMonth": "2026-11",
  "parkingCount": 1,
  // "Estacionamientos activos" (only with 2+ parkings), "Reservas del mes",
  // "Completadas", "Canceladas", "No-shows". `trend` = % change vs the
  // previous month (absent when that month had none).
  "kpis": [{ "label": "Completadas", "value": "42", "sub": "70.0% del total", "trend": 12, "color": "green" }],
  "occupancy": {
    "capacity": 20,          // app spots (marketplaceCapacity; capacity if 0)
    "avgPct": 37.5,          // average % in use over the elapsed hours of the month
    "previousAvgPct": 31.2,
    "peakPct": 95,           // busiest hour's average %
    "peakAt": "2026-12-12 18:00",
    "elapsedHours": 627
  },
  "demand": {               // bookings by weekday × hour of the booked entry
    "weekdays": ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"],
    "matrix": [[0, 0, 1 /* … 24 per day */]],
    "total": 60
  },
  "revenueByRate": [        // COMPLETED in the month, tier by each parking's current rates
    { "key": "hour", "label": "Por hora", "count": 30, "revenue": 90000 }
  ]
}
```

Occupancy uses ACTIVE and COMPLETED stays (real entry/exit when recorded,
otherwise the booked ones). An ACTIVE stay past its booked exit only counts
up to that exit — it is usually a missed check-out (see `overstays`).
Older Manager builds return only `scope` + `kpis` (lifetime totals); the app
treats every other field as optional.

**`overstays`** — ACTIVE reservations whose `salidaPrevista` is already past,
oldest first. Not tied to a month.

```jsonc
{ "count": 1, "items": [{ "id": "RES-0042", "user": "Ana Pérez", "vehicle": "AB123CD",
  "parking": "Cochera Centro", "salidaPrevista": "2026-12-14 18:00", "overdueHours": 306 }] }
```

## Parkings — `src/api/admin.parkings.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/parkings` | — (`?search&status`) | `AdminParking[]` |
| POST | `/admin/parkings` | `CreateParkingPayload` | `AdminParking` |
| GET | `/admin/parkings/:id` | — | `AdminParkingDetail` (adds `activeReservations`) |
| PATCH | `/admin/parkings/:id/status` | `{ status, reason? }` | `AdminParking` |
| PATCH | `/admin/parkings/:id/location` | `{ location: GeoJSON Point }` | `AdminParking` |
| PATCH | `/admin/parkings/:id/capacity` | `{ capacity?, marketplaceCapacity? }` | `AdminParking` |
| PATCH | `/admin/parkings/:id/hours` | `{ openingHours: OpeningHours }` | `AdminParking` |
| PATCH | `/admin/parkings/:id/price` | `{ pricePerHour, halfDayHours?, halfDayPrice?, fullDayHours?, fullDayPrice?, weekPrice?, monthPrice? }` | `AdminParking` |
| GET | `/admin/parkings/finance` | — (`?month=YYYY-MM&parkingId=`) | `FinanceReport` |
| GET | `/admin/parkings/:id/finance` | — (`?month=YYYY-MM`) | `FinanceReport` + rates (older builds) |
| DELETE | `/admin/parkings/:id` | — | `{ ok: true, pending: true, id }` |

`DELETE` currently **does not remove anything** — it only records a
`PARKING_DELETE_REQUESTED` audit entry and the app shows a "will be deleted
shortly" popup. The real hard-cascade delete (reservations + events, incidents +
notes, penalties, settlements + adjustments, services, employees) is commented
out in `parkings.service.ts` — re-enable there. An admin may only target their
own parking (403 else, 404 on `GET/:id`).

`POST` validation (enforced server-side, mirrored in the app form): `name`
2–80 chars, `city` 2–60, `address` 5–120, `capacity` integer 1–99999,
`marketplaceCapacity` integer 0–`capacity`, and **`location` is required** — a
GeoJSON Point `{ "type": "Point", "coordinates":
[lng, lat] }` (lng ∈ [-180,180], lat ∈ [-90,90]). `AdminParking` echoes
`location` (or `null` for rows created before this field). `PATCH /:id/location`
moves it; an admin may only move their own parking's (403 otherwise).
`PATCH /:id/capacity` changes the spots with the same limits (omitted = keep);
owner only. It only limits new bookings: existing reservations are kept.

`AdminParking.marketplaceReserved` = count of that parking's reservations
currently `status: "ACTIVE"` (checked-in / in progress right now) — paired
with `marketplaceCapacity` for the "5 de 70" occupancy figure in the list.
`AdminParkingDetail.activeReservations` (detail only) = one entry per
currently-`ACTIVE` reservation, `{ id, minutesRemaining, plate, brand, model }`
(`brand`/`model` nullable — the vehicle catalog allows either) — soonest-to-leave
first; `minutesRemaining` can go negative (overdue). Feeds the color-coded
occupancy squares on the "Resumen" tab (green > 30 min, amber 10–30 min, red
≤ 10 min including overdue), each showing the car's plate/brand/model; the
legend above the grid shows a live count per color, not just a swatch.
New parkings start `PENDING_APPROVAL`. **Approval is handled outside this
platform** — `PATCH /:id/status` only ever toggles `ACTIVE`↔`SUSPENDED` on an
already-approved parking, for its owner; any other transition (approve,
reject, …) → 403.

Ownership: a parking is **always registered to the admin who created it** — the
`owner` is taken from the authenticated caller, never sent in the payload
(`CreateParkingPayload` has no `ownerId`). `AdminParking` echoes
`ownerId` / `ownerName` (`null` only for legacy rows). Every admin is
automatically scoped to their own parkings — there is no cross-admin listing
and no reassignment endpoint; existing rows are back-filled directly in the DB.

## Users (parking employees) — `src/api/admin.users.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/users` | — (`?search&status&parkingId`) | `AdminEmployee[]` |
| POST | `/admin/users` | `EmployeePayload` | `AdminEmployee` |
| GET | `/admin/users/:id` | — | `AdminEmployee` |
| PATCH | `/admin/users/:id` | `Partial<EmployeePayload>` | `AdminEmployee` |
| PATCH | `/admin/users/:id/status` | `{ status, reason? }` | `AdminEmployee` |

`AdminEmployee = { id, firstName, lastName, name, email, phone, role:
"MANAGER"|"ATTENDANT", status, parkings: string[], parkingIds: string[], createdAt }`
(no password). `EmployeePayload = { firstName, lastName, email, password, role,
parkingIds }` — `password` required on `POST`, omit on `PATCH` to keep it.
Scoped to the caller's **owned** parkings: the list, and `parkings`/
`parkingIds` on every row, only include parkings the caller owns. On
create/edit, `parkingIds` is intersected with the caller's owned set — you
can't assign a parking you don't own, and edits preserve other owners'
assignments. `?parkingId` narrows the list to one.

## Reservations — `src/api/admin.reservations.api.ts`

| Method | Path | Response |
|---|---|---|
| GET | `/admin/reservations` (`?search&status&parkingId`) | `AdminReservation[]` |
| GET | `/admin/reservations/:id` | `AdminReservationDetail` (adds `timeline`) |
| POST | `/admin/reservations/scan` (body `{ code }`) | `{ result, reservation: AdminReservation }` |
| PATCH | `/admin/reservations/:id/approve` | `AdminReservation` |
| PATCH | `/admin/reservations/:id/reject` (body `{ reason? }`) | `AdminReservation` |
| PATCH | `/admin/reservations/:id/complete` (body `{ salidaReal? }`) | `AdminReservation` |

`:id` is the display code (`#82731`); the app sends it URL-encoded. `approve`
moves a `PENDING` reservation to `CONFIRMED` (400 if not pending); allowed for
**employees and admins** on parkings they're authorised for; 404 when the
reservation's parking is out of scope. `complete` moves an `ACTIVE`
reservation to `COMPLETED` and sets `salidaReal` (ISO datetime, defaults to now;
400 if not active or not after the entry), same scope rules as `approve`.
`reject` moves a `PENDING` reservation to `REJECTED` (400 if not pending), same
scope rules; the optional `reason` (max 500 chars) is kept in the audit log. A
rejected reservation no longer holds a spot (availability only counts
`PENDING`/`CONFIRMED`/`ACTIVE`).
`POST /scan` takes the driver's QR (`PARKAPP:RES:12`) or its code (`12`, `#12`).
It confirms a PENDING reservation and, from one hour before its entry time on,
registers the entry (ACTIVE + `entradaReal` = now). `result`: `CHECKED_IN`,
`CONFIRMED` (too early, only confirmed), `ALREADY_CHECKED_IN` or
`ALREADY_CONFIRMED` (nothing changed). 400 not a reservation code, 404 not at
the caller's parkings, 409 cancelled / rejected / finished.

These are the only reservations writes, and the only endpoints (besides
`auth/me`) an `employee` principal may use.

Lifecycle: `PENDING` → (reject) `REJECTED`, or `PENDING` → (approve) `CONFIRMED` → (automatic once `entradaPrevista`
has passed) `ACTIVE` → (complete) `COMPLETED`. There's no scheduler: the
CONFIRMED → ACTIVE sweep runs at the start of every reservations read and of the
dashboard / parking reads that count `ACTIVE`, logging an `ACTIVE` event with
origin `Sistema`.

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
| GET | `/admin/reports/export` | `{ filename, content }` |

`export` takes `?period=day|week|month&date=YYYY-MM-DD[&parkingId]` and returns a
CSV report (`content`, `;`-separated, UTF-8 with BOM, `filename` ends in `.csv`) for the day / Monday–Sunday week / month containing
`date` (UTC), scoped to the caller's parkings. The app saves it as `filename` and
opens the share sheet.

`openingHours` (`AdminParking.openingHours`, required in `POST`, set with
`PATCH /hours`) is `{ is24h, days }`: `days[0]` = Sunday … `days[6]` = Saturday,
each `null` (closed) or `{ open: "HH:MM", close: "HH:MM" }`; `close` may be
`"24:00"` or earlier than `open` (closes after midnight). Argentina time
(UTC-3). At least one open day unless `is24h`; open ≠ close. Drivers can't book
an entry while it's closed, nor an exit (the exit may be exactly at closing
time); the car may stay in while it's closed. `null` on parkings created before
this field = bookable at any time (the detail screen asks the owner to set it).
Manager `src/common/opening-hours.ts`.

`PATCH /price` sets the hourly rate (ARS, > 0) and four optional tiers, each
turned on or off on its own: `halfDayPrice` and `fullDayPrice` (with
`halfDayHours` / `fullDayHours`, whole hours from 1 to 24, full > half),
`weekPrice` and `monthPrice`. Omitted = keep, `null` / `""` = off. An enabled
tier can't cost less than the enabled one below it. How a stay is charged:
Manager `src/common/pricing.ts`. It only affects
reservations created afterwards. Edited in Mi cochera → Configuración.
`GET /admin/parkings/finance` (Reportes → Ingresos) returns income for one
month over the caller's parkings (`?parkingId=` narrows to one): only
`COMPLETED` reservations, each worth `priceEstimated`, on the day of `salidaReal`
(UTC), plus the previous month's totals, a per-day series and the reservation list.

## Notifications — `src/api/admin.notifications.api.ts`

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/admin/notifications/register-token` | `{ expoPushToken, platform }` | `{ ok: true }` |
| DELETE | `/admin/notifications/register-token` | `{ expoPushToken }` | `{ ok: true }` |

Registers/unregisters this device's Expo push token against the signed-in
principal (admin or employee — `@EmployeeAllowed()`). Re-registering the same
token upserts (no duplicates). Called automatically after sign-in by
`useRegisterPushToken`; call `DELETE` on sign-out to stop receiving pushes on
that device. When a new reservation is created, the parking's owner admin and
every employee assigned to that parking with a registered token get a real
Expo push notification ("Nueva reserva").

## Driver booking (test/demo entry point — not part of the ParkAppAdmin contract)

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/reservations` | `{ parkingId, driverEmail, driverName?, driverPhone?, vehiclePlate, vehicleBrand?, vehicleModel?, vehicleTypeId?, entradaPrevista, salidaPrevista, arrivalWindowMinutes? }` | minimal reservation summary |

Unauthenticated, driver-identified-by-email only (no JWT, no password) — a
deliberately minimal stand-in until ParkApp's real driver-auth + full
`PENDING→CONFIRMED→ARRIVED→ACTIVE→COMPLETED` contract (see
`../ParkApp/API_ENDPOINTS.md`) is built. `driverName`/`driverPhone` are only
required the first time a given `driverEmail` books. Exists so reservation
creation — and the push notification it triggers — can be exercised
end-to-end today. Requires the target parking to be `ACTIVE` and to have
`pricePerHour` configured; 400s if the requested window has no free
`marketplaceCapacity`.

