-- Platform Admin — PostgreSQL schema (V1)
--
-- Companion to ERD.md — see that file for the diagram and the reasoning
-- behind each design decision (status dimensions, append-only history
-- tables, xor-constrained penalty parties, etc.).
--
-- Draft schema: written directly from the product spec and the current
-- src/ApiRequest/*.json fixtures, not yet run against a live database.
-- Review before applying to any environment.

create extension if not exists "pgcrypto"; -- gen_random_uuid()

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type admin_status as enum ('ACTIVE', 'SUSPENDED');

create type zone_status as enum ('ACTIVE', 'COMING_SOON', 'DISABLED');

create type parking_admin_status as enum ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'INACTIVE', 'REJECTED');
create type parking_operational_status as enum ('OPEN', 'CLOSED', 'TEMPORARILY_CLOSED', 'FULL');

create type user_status as enum ('ACTIVE', 'SUSPENDED', 'BLOCKED', 'DELETED');
create type employee_role as enum ('MANAGER', 'ATTENDANT');

create type reservation_status as enum (
  'PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED',
  'CANCELLED', 'NO_SHOW', 'NOT_HONORED'
);
create type billing_policy as enum ('RESERVED_TIME', 'ACTUAL_TIME', 'MINIMUM_RESERVED_TIME', 'CUSTOM_RULE');
create type reservation_event_origin as enum ('DRIVER_APP', 'PARKING_ADMIN', 'PLATFORM_ADMIN', 'SYSTEM');

create type incident_type as enum (
  'RESERVATION_NOT_HONORED', 'NO_SHOW_DISPUTED', 'PRICE_DISPUTE', 'QR_PROBLEM',
  'CHECKIN_ERROR', 'CHECKOUT_ERROR', 'CAPACITY_ERROR', 'PARKING_PROBLEM',
  'USER_PROBLEM', 'OTHER'
);
create type incident_priority as enum ('LOW', 'MEDIUM', 'HIGH');
create type incident_status as enum ('OPEN', 'IN_PROGRESS', 'WAITING_USER', 'WAITING_PARKING', 'RESOLVED', 'CLOSED');

create type penalty_type as enum ('USER_NO_SHOW', 'USER_LATE_CANCELLATION', 'PARKING_RESERVATION_NOT_HONORED', 'MANUAL_ADJUSTMENT');
create type penalty_status as enum ('PENDING', 'PAID', 'WAIVED', 'DISPUTED', 'CANCELLED');

create type settlement_status as enum ('DRAFT', 'PENDING', 'PAID', 'DISPUTED', 'CANCELLED');
create type adjustment_type as enum ('BONIFICACION', 'CREDITO', 'DEBITO', 'CORRECCION', 'PENALIZACION');

create type reason_category as enum ('CANCELLATION', 'SUSPENSION', 'PENALTY_WAIVER', 'ADJUSTMENT', 'INCIDENT');

-- ---------------------------------------------------------------------------
-- Admin accounts. Every admin_users row is the same kind of account — an
-- admin who owns zero or more parkings (parkings.owner_admin_id) and has full
-- access to their own parkings' features. No role/tier distinction.
-- ---------------------------------------------------------------------------

create table admin_users (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text not null unique,
  auth0_sub   text unique, -- Auth0 `sub`, linked on first login (AUTH_MODE=auth0)
  status      admin_status not null default 'ACTIVE',
  created_at  timestamptz not null default now()
);

create table reason_catalog (
  id       serial primary key,
  category reason_category not null,
  label    text not null,
  active   boolean not null default true
);

-- ---------------------------------------------------------------------------
-- Geography & catalogs
-- ---------------------------------------------------------------------------

create table zones (
  id       text primary key,
  name     text not null,
  province text not null,
  status   zone_status not null default 'COMING_SOON'
);

create table services (
  id      serial primary key,
  name    text not null,
  enabled boolean not null default true
);

create table vehicle_types (
  id      serial primary key,
  name    text not null,
  enabled boolean not null default true
);

-- ---------------------------------------------------------------------------
-- Parkings
-- ---------------------------------------------------------------------------

create table parkings (
  id                          text primary key,
  name                        text not null,
  address                     text not null,
  city                        text not null,
  zone_id                     text references zones(id),
  owner_admin_id              uuid references admin_users(id), -- the admin who created this parking; set at creation
  location                    jsonb, -- GeoJSON Point { type:"Point", coordinates:[lng,lat] }; required at creation
  admin_status                parking_admin_status not null default 'DRAFT',
  operational_status          parking_operational_status not null default 'CLOSED',
  capacity                    int not null check (capacity >= 0),
  marketplace_capacity        int not null check (marketplace_capacity >= 0 and marketplace_capacity <= capacity),
  rating                      numeric(2, 1) check (rating between 0 and 5),
  score                       int check (score between 0 and 100),
  arrival_window_minutes      int,
  free_cancellation_minutes   int,
  created_at                  timestamptz not null default now()
);

create table parking_services (
  parking_id text not null references parkings(id) on delete cascade,
  service_id int not null references services(id) on delete restrict,
  primary key (parking_id, service_id)
);

create index on parkings (owner_admin_id);

-- ---------------------------------------------------------------------------
-- Parking employees (staff). Many-to-many with parkings: an employee works at
-- one or more parkings and, through them, belongs to those parkings' owners.
-- ---------------------------------------------------------------------------

create table employees (
  id            text primary key,
  first_name    text not null,
  last_name     text not null,
  email         text not null unique,
  phone         text,
  password_hash text, -- scrypt (see ParkAppManager/src/common/password.ts); dev logins only, null under Auth0
  auth0_sub     text unique, -- Auth0 `sub`, linked the first time the employee signs in
  role          employee_role not null default 'ATTENDANT',
  status        user_status not null default 'ACTIVE',
  created_at    timestamptz not null default now()
);

create table employee_parkings (
  employee_id text not null references employees(id) on delete cascade,
  parking_id  text not null references parkings(id) on delete cascade,
  primary key (employee_id, parking_id)
);
-- (Prisma models this as an implicit relation table `_EmployeeToParking`.)

-- ---------------------------------------------------------------------------
-- Drivers & vehicles (the reservation customer, from the driver app)
-- ---------------------------------------------------------------------------

create table drivers (
  id         text primary key,
  name       text not null,
  email      text not null unique,
  phone      text not null,
  status     user_status not null default 'ACTIVE',
  created_at timestamptz not null default now()
);

create table vehicles (
  id              uuid primary key default gen_random_uuid(),
  driver_id       text not null references drivers(id) on delete cascade,
  plate           text not null unique,
  vehicle_type_id int not null references vehicle_types(id),
  brand           text,
  model           text
);
create index on vehicles (driver_id);

-- ---------------------------------------------------------------------------
-- Reservations & their timeline
-- ---------------------------------------------------------------------------

create table reservations (
  id                      bigserial primary key,
  display_code            text not null unique, -- e.g. '#82731'
  parking_id              text not null references parkings(id),
  driver_id               text not null references drivers(id),
  vehicle_id              uuid not null references vehicles(id),
  status                  reservation_status not null default 'PENDING',
  entrada_prevista        timestamptz not null,
  salida_prevista         timestamptz not null,
  entrada_real            timestamptz,
  salida_real             timestamptz,
  arrival_window_minutes  int not null, -- snapshot from parking/platform default at booking time
  price_estimated         numeric(12, 2) not null,
  price_final             numeric(12, 2),
  billing_policy          billing_policy not null default 'RESERVED_TIME',
  created_at              timestamptz not null default now(),
  check (salida_prevista > entrada_prevista)
);
create index on reservations (parking_id, entrada_prevista);
create index on reservations (driver_id);
create index on reservations (status);

create table reservation_events (
  id              bigserial primary key,
  reservation_id  bigint not null references reservations(id) on delete cascade,
  event_type      text not null,
  occurred_at     timestamptz not null default now(),
  origin          reservation_event_origin not null,
  metadata        jsonb
);
create index on reservation_events (reservation_id, occurred_at);
-- Idempotency for QR scans (spec section 15 transversal requirement): a given
-- reservation can only produce one CHECKED_IN and one CHECKED_OUT event.
create unique index reservation_events_single_checkin
  on reservation_events (reservation_id) where event_type = 'CHECKED_IN';
create unique index reservation_events_single_checkout
  on reservation_events (reservation_id) where event_type = 'CHECKED_OUT';

-- ---------------------------------------------------------------------------
-- Incidents
-- ---------------------------------------------------------------------------

create table incidents (
  id                 text primary key,
  type               incident_type not null,
  priority           incident_priority not null default 'MEDIUM',
  reservation_id     bigint references reservations(id),
  driver_id          text references drivers(id),
  parking_id         text references parkings(id),
  status             incident_status not null default 'OPEN',
  assignee_admin_id  uuid references admin_users(id),
  created_at         timestamptz not null default now()
);
create index on incidents (status, priority);
create index on incidents (assignee_admin_id);

create table incident_notes (
  id              bigserial primary key,
  incident_id     text not null references incidents(id) on delete cascade,
  admin_user_id   uuid references admin_users(id), -- null = system-generated
  note            text not null,
  created_at      timestamptz not null default now()
);
create index on incident_notes (incident_id, created_at);

-- ---------------------------------------------------------------------------
-- Penalties
-- ---------------------------------------------------------------------------

create table penalties (
  id                       text primary key,
  type                     penalty_type not null,
  responsible_driver_id    text references drivers(id),
  responsible_parking_id   text references parkings(id),
  beneficiary_driver_id    text references drivers(id),
  beneficiary_parking_id   text references parkings(id),
  reservation_id           bigint references reservations(id),
  amount                   numeric(12, 2) not null check (amount >= 0),
  status                   penalty_status not null default 'PENDING',
  waived_reason            text,
  created_at               timestamptz not null default now(),
  constraint responsible_xor check (
    (responsible_driver_id is not null) <> (responsible_parking_id is not null)
  ),
  constraint beneficiary_xor check (
    (beneficiary_driver_id is not null) <> (beneficiary_parking_id is not null)
  )
);
create index on penalties (status);
create index on penalties (responsible_driver_id);
create index on penalties (responsible_parking_id);

-- ---------------------------------------------------------------------------
-- Settlements & financial adjustments
-- ---------------------------------------------------------------------------

create table settlements (
  id                        text primary key,
  parking_id                text not null references parkings(id),
  period_start              date not null,
  period_end                date not null,
  reservations_count        int not null default 0,
  commissions_amount        numeric(12, 2) not null default 0,
  parking_penalties_amount  numeric(12, 2) not null default 0,
  adjustments_amount        numeric(12, 2) not null default 0,
  total_amount              numeric(12, 2) not null default 0,
  status                    settlement_status not null default 'DRAFT',
  paid_at                   timestamptz,
  paid_method               text,
  paid_reference            text,
  paid_by_admin_id          uuid references admin_users(id),
  created_at                timestamptz not null default now(),
  check (period_end >= period_start)
);
create index on settlements (parking_id, period_start desc);
create index on settlements (status);

create table financial_adjustments (
  id                    bigserial primary key,
  settlement_id         text references settlements(id),
  parking_id            text references parkings(id),
  type                  adjustment_type not null,
  amount                numeric(12, 2) not null,
  reason                text not null,
  created_by_admin_id   uuid not null references admin_users(id),
  created_at            timestamptz not null default now()
);
create index on financial_adjustments (settlement_id);
create index on financial_adjustments (parking_id);

-- ---------------------------------------------------------------------------
-- Audit log (immutable — never UPDATE or DELETE rows here)
-- ---------------------------------------------------------------------------

create table audit_log (
  id              bigserial primary key,
  admin_user_id   uuid not null references admin_users(id),
  action          text not null,
  entity_type     text not null,
  entity_id       text not null,
  prev_value      text,
  next_value      text,
  reason          text,
  ip_address      inet,
  created_at      timestamptz not null default now()
);
create index on audit_log (entity_type, entity_id);
create index on audit_log (admin_user_id, created_at desc);
create index on audit_log (created_at desc);

-- Belt-and-suspenders: block UPDATE/DELETE at the database level so the
-- "immutable" guarantee in spec section 49 doesn't rely only on app discipline.
create rule audit_log_no_update as on update to audit_log do instead nothing;
create rule audit_log_no_delete as on delete to audit_log do instead nothing;
