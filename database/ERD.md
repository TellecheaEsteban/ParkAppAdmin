# Platform Admin — Entity-Relationship Design (V1)

Target engine: **PostgreSQL**. Scope: the entities Platform Admin needs to manage
(parkings, drivers, reservations, incidents, penalties, commissions,
settlements, audit, configuration) per
`Especificacion_Producto_Plataforma_Reservas_Estacionamientos_V1.pdf` and the
UX brief in `src/imports/pasted_text/platform-admin-uxui.md`. This is the
schema `src/ApiRequest/**/*.json` is standing in for until a real backend
exists — table shapes mirror those JSON fixtures closely on purpose, so
wiring a real API later is a data-source swap, not a UI rewrite.

Not in this diagram: **Driver App**'s and **Parking Admin**'s own
operational tables (`walk_ins`, `capacity_blocks`, live inventory
calculation) — those are written by those two apps, not Platform Admin. They're
referenced at the bottom since Platform Admin will eventually read aggregates
from them.

---

## Diagram

```mermaid
erDiagram
    ADMIN_USERS ||--o{ COMMISSION_CHANGES : "changed_by"
    ADMIN_USERS ||--o{ INCIDENT_NOTES : "authored_by"
    ADMIN_USERS ||--o{ INCIDENTS : "assigned_to"
    ADMIN_USERS ||--o{ AUDIT_LOG : "performed_by"
    ADMIN_USERS ||--o{ FINANCIAL_ADJUSTMENTS : "created_by"
    ADMIN_USERS ||--o{ SETTLEMENTS : "marked_paid_by"

    ZONES ||--o{ PARKINGS : "located_in"

    PARKINGS ||--o{ PARKING_SERVICES : "offers"
    SERVICES ||--o{ PARKING_SERVICES : "offered_by"
    PARKINGS ||--o{ COMMISSION_CHANGES : "has"
    PARKINGS ||--o{ RESERVATIONS : "hosts"
    PARKINGS ||--o{ INCIDENTS : "involved_in"
    PARKINGS ||--o{ SETTLEMENTS : "settled_for"
    PARKINGS ||--o{ FINANCIAL_ADJUSTMENTS : "adjusted_for"
    PARKINGS ||--o{ PENALTIES : "responsible_or_beneficiary"

    USERS ||--o{ VEHICLES : "owns"
    VEHICLE_TYPES ||--o{ VEHICLES : "classified_as"
    USERS ||--o{ RESERVATIONS : "books"
    USERS ||--o{ INCIDENTS : "involved_in"
    USERS ||--o{ PENALTIES : "responsible_or_beneficiary"

    VEHICLES ||--o{ RESERVATIONS : "used_in"

    RESERVATIONS ||--o{ RESERVATION_EVENTS : "timeline"
    RESERVATIONS ||--o{ INCIDENTS : "originates"
    RESERVATIONS ||--o{ PENALTIES : "originates"

    INCIDENTS ||--o{ INCIDENT_NOTES : "history"

    SETTLEMENTS ||--o{ FINANCIAL_ADJUSTMENTS : "line_items"

    ADMIN_USERS {
        uuid id PK
        text name
        text email UK
        enum role "SUPER_ADMIN | OPERATIONS | SUPPORT | FINANCE | ANALYST"
        enum status "ACTIVE | SUSPENDED"
        timestamptz created_at
    }

    ZONES {
        text id PK "Z001"
        text name
        text province
        enum status "ACTIVE | COMING_SOON | DISABLED"
    }

    PARKINGS {
        text id PK "PKG-001"
        text name
        text address
        text city
        text zone_id FK
        enum admin_status "DRAFT | PENDING_APPROVAL | ACTIVE | SUSPENDED | INACTIVE | REJECTED"
        enum operational_status "OPEN | CLOSED | TEMPORARILY_CLOSED | FULL"
        int capacity
        int marketplace_capacity
        numeric commission_amount
        numeric rating "nullable"
        int score "nullable, 0-100"
        int arrival_window_minutes "nullable override"
        int free_cancellation_minutes "nullable override"
        timestamptz created_at
    }

    SERVICES {
        serial id PK
        text name
        boolean enabled
    }

    PARKING_SERVICES {
        text parking_id PK,FK
        int service_id PK,FK
    }

    VEHICLE_TYPES {
        serial id PK
        text name
        boolean enabled
    }

    USERS {
        text id PK "USR-0091"
        text name
        text email UK
        text phone
        enum status "ACTIVE | SUSPENDED | BLOCKED | DELETED"
        timestamptz created_at
    }

    VEHICLES {
        uuid id PK
        text user_id FK
        text plate UK
        int vehicle_type_id FK
        text brand
        text model
    }

    RESERVATIONS {
        bigserial id PK
        text display_code UK "#82731"
        text parking_id FK
        text user_id FK
        uuid vehicle_id FK
        enum status "PENDING | CONFIRMED | CHECKED_IN | CHECKED_OUT | COMPLETED | CANCELLED | NO_SHOW | NOT_HONORED"
        timestamptz entrada_prevista
        timestamptz salida_prevista
        timestamptz entrada_real "nullable"
        timestamptz salida_real "nullable"
        int arrival_window_minutes "snapshot at booking"
        numeric price_estimated
        numeric price_final "nullable"
        numeric commission_amount
        enum billing_policy "RESERVED_TIME | ACTUAL_TIME | MINIMUM_RESERVED_TIME | CUSTOM_RULE"
        timestamptz created_at
    }

    RESERVATION_EVENTS {
        bigserial id PK
        bigint reservation_id FK
        text event_type "RESERVED | CHECKED_IN | EXTENSION_REQUESTED | ..."
        timestamptz occurred_at
        enum origin "DRIVER_APP | PARKING_ADMIN | PLATFORM_ADMIN | SYSTEM"
        jsonb metadata "nullable"
    }

    INCIDENTS {
        text id PK "INC-1084"
        enum type "RESERVATION_NOT_HONORED | NO_SHOW_DISPUTED | PRICE_DISPUTE | QR_PROBLEM | CHECKIN_ERROR | ..."
        enum priority "LOW | MEDIUM | HIGH"
        bigint reservation_id FK "nullable"
        text user_id FK "nullable"
        text parking_id FK "nullable"
        enum status "OPEN | IN_PROGRESS | WAITING_USER | WAITING_PARKING | RESOLVED | CLOSED"
        uuid assignee_admin_id FK "nullable"
        timestamptz created_at
    }

    INCIDENT_NOTES {
        bigserial id PK
        text incident_id FK
        uuid admin_user_id FK "nullable = system-generated"
        text note
        timestamptz created_at
    }

    PENALTIES {
        text id PK "PEN-0441"
        enum type "USER_NO_SHOW | USER_LATE_CANCELLATION | PARKING_RESERVATION_NOT_HONORED | MANUAL_ADJUSTMENT"
        text responsible_user_id FK "nullable, xor with parking"
        text responsible_parking_id FK "nullable, xor with user"
        text beneficiary_user_id FK "nullable, xor with parking"
        text beneficiary_parking_id FK "nullable, xor with user"
        bigint reservation_id FK "nullable"
        numeric amount
        enum status "PENDING | PAID | WAIVED | DISPUTED | CANCELLED"
        text waived_reason "nullable"
        timestamptz created_at
    }

    COMMISSION_CHANGES {
        bigserial id PK
        text parking_id FK
        numeric prev_amount
        numeric next_amount
        uuid changed_by_admin_id FK
        text reason
        timestamptz created_at
    }

    SETTLEMENTS {
        text id PK "LIQ-0089"
        text parking_id FK
        date period_start
        date period_end
        int reservations_count
        numeric commissions_amount
        numeric parking_penalties_amount
        numeric adjustments_amount
        numeric total_amount
        enum status "DRAFT | PENDING | PAID | DISPUTED | CANCELLED"
        timestamptz paid_at "nullable"
        text paid_method "nullable"
        text paid_reference "nullable"
        uuid paid_by_admin_id FK "nullable"
        timestamptz created_at
    }

    FINANCIAL_ADJUSTMENTS {
        bigserial id PK
        text settlement_id FK "nullable"
        text parking_id FK "nullable"
        enum type "BONIFICACION | CREDITO | DEBITO | CORRECCION | PENALIZACION"
        numeric amount
        text reason
        uuid created_by_admin_id FK
        timestamptz created_at
    }

    AUDIT_LOG {
        bigserial id PK
        uuid admin_user_id FK
        text action
        text entity_type
        text entity_id
        text prev_value "nullable"
        text next_value "nullable"
        text reason "nullable"
        inet ip_address "nullable"
        timestamptz created_at
    }

    FEATURE_FLAGS {
        text key PK "enable_reviews"
        text label
        text description
        boolean enabled
        timestamptz updated_at
    }

    PLATFORM_SETTINGS {
        boolean singleton PK "always true"
        int arrival_window_minutes
        int cancellation_window_minutes
        numeric default_commission_amount
        timestamptz updated_at
    }

    REASON_CATALOG {
        serial id PK
        enum category "CANCELLATION | SUSPENSION | PENALTY_WAIVER | ADJUSTMENT | INCIDENT"
        text label
        boolean active
    }
```

---

## Design notes

### Why two status dimensions on `parkings`
Spec §9.3: a parking can be administratively `ACTIVE` but operationally
`TEMPORARILY_CLOSED`. Collapsing these into one enum would make it impossible
to represent "approved and live on the platform, but the owner closed early
today" — a state the Operations dashboard specifically needs to show.

### Why `commission_changes` is a separate table, not just an `UPDATE`
Spec §34: *"Nunca sobrescribir silenciosamente"* (never silently overwrite).
`parkings.commission_amount` holds the current value; every change appends a
row here instead of just updating in place, so the history the
`ParkingDetailScreen` "Finanzas" tab shows is real, not reconstructed. Same
reasoning applies to `incident_notes` (append-only) and `audit_log`
(immutable, §49).

### Why `penalties` and `incidents` reference *both* a user and a parking column (nullable)
Spec §28/§11.3: `responsible` and `beneficiary` are each either `USER` or
`PARKING`, never both, never neither. Modeling this as two nullable FK
columns per role (rather than a single polymorphic `party_type` + `party_id`
pair) keeps foreign-key integrity enforceable by Postgres itself; a `CHECK`
constraint enforces "exactly one of the two is set":

```sql
ALTER TABLE penalties ADD CONSTRAINT responsible_xor CHECK (
  (responsible_user_id IS NOT NULL) <> (responsible_parking_id IS NOT NULL)
);
ALTER TABLE penalties ADD CONSTRAINT beneficiary_xor CHECK (
  (beneficiary_user_id IS NOT NULL) <> (beneficiary_parking_id IS NOT NULL)
);
```

### Why `reservations.display_code` is separate from the primary key
The UI and spec use human-facing IDs like `#82731`; internally, a `bigserial`
is cheaper to index and join on. Same pattern applies conceptually to
`parkings`/`users`/etc., except those keep their `PKG-xxx`/`USR-xxxx` style
IDs *as* the primary key since nothing in the spec treats them as
high-churn, high-volume rows the way reservations are.

### Why `reservation_events` exists separately from `reservations`
Spec §8.2 and §22 require a reconstructible timeline with `origin` (Driver
App / Parking Admin / Platform Admin / Sistema) per event — exactly what
`ApiRequest/reservations/timeline.json` fakes today, keyed by reservation.
This table is also where idempotency for QR scans (§15.1 transversal
requirement) gets enforced: a unique constraint on
`(reservation_id, event_type)` for the check-in/check-out events prevents a
double-scan from creating two `CHECKED_IN` rows.

### What's deliberately *not* modeled (V1 scope, PDF §17)
No `payments`/`wallet`/`refunds` tables — V1 doesn't process payment in-app
(§10.1). No `parking_spaces` table — V1 reserves generic capacity, not a
numbered spot (§2.4, §17.2). No fraud/anomaly tables — §48 explicitly says
"no implementar IA," anomalies are a manual-review UI concern, not stored
state, in V1.

### Tables owned by other apps (referenced, not defined here)
- **`walk_ins`** (Parking Admin) — every non-reserved vehicle that enters;
  consumes capacity until manually released (§5.3).
- **`capacity_blocks`** (Parking Admin) — manual capacity holds for
  maintenance etc. (§5.4).

Both feed into the *computed* availability figure (§5.1) — that figure is
never stored, it's derived at query time from physical capacity minus
walk-ins minus active/future reservations minus blocks minus buffer. Platform
Admin's dashboards read aggregates over these, but don't own the write path.

---

## Mapping to the current JSON fixtures

| Table | Current fixture |
|---|---|
| `parkings` (+ `parking_services`) | `ApiRequest/parkings/list.json` |
| `commission_changes` | `ApiRequest/parkings/commission-history.json` |
| `users` (+ `vehicles`) | `ApiRequest/users/list.json` |
| `reservations` | `ApiRequest/reservations/list.json` |
| `reservation_events` | `ApiRequest/reservations/timeline.json` |
| `incidents` | `ApiRequest/incidents/list.json` |
| `incident_notes` | `ApiRequest/incidents/history.json` |
| `penalties` | `ApiRequest/penalties/list.json` |
| — (rule descriptions are app-side copy, not DB rows) | `ApiRequest/penalties/rules.json` |
| `settlements` | `ApiRequest/settlements/list.json` |
| — (default commission + derived aggregates) | `ApiRequest/commissions/summary.json` |
| `audit_log` | `ApiRequest/audit/log.json` |
| `feature_flags` | `ApiRequest/configuration/feature-flags.json` |
| `zones` | `ApiRequest/configuration/zones.json` |
| `services` | `ApiRequest/configuration/services.json` |
| `vehicle_types` | `ApiRequest/configuration/vehicle-types.json` |
| `platform_settings` | `ApiRequest/configuration/general.json` |
| — (KPI/chart aggregates, no dedicated table — computed via `SELECT`) | `ApiRequest/dashboard/*.json`, `ApiRequest/reports/*.json`, `ApiRequest/audit/summary.json` |

Dashboard and report numbers aren't stored anywhere — they're aggregate
queries over the tables above (e.g. "reservations this month" is
`COUNT(*) FROM reservations WHERE created_at >= date_trunc('month', now())`).
The JSON fixtures for those hardcode the *result* of such a query for now.

See `schema.sql` in this same folder for the runnable Postgres DDL.
