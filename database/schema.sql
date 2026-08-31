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

create type admin_role as enum ('SUPER_ADMIN', 'OPERATIONS', 'SUPPORT', 'FINANCE', 'ANALYST');
create type admin_status as enum ('ACTIVE', 'SUSPENDED');

create type zone_status as enum ('ACTIVE', 'COMING_SOON', 'DISABLED');

create type parking_admin_status as enum ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'INACTIVE', 'REJECTED');
create type parking_operational_status as enum ('OPEN', 'CLOSED', 'TEMPORARILY_CLOSED', 'FULL');

create type user_status as enum ('ACTIVE', 'SUSPENDED', 'BLOCKED', 'DELETED');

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
-- Internal staff & platform-wide config
-- ---------------------------------------------------------------------------

create table admin_users (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text not null unique,
  role        admin_role not null,
  status      admin_status not null default 'ACTIVE',
  created_at  timestamptz not null default now()
);

create table feature_flags (
  key         text primary key,
  label       text not null,
  description text,
  enabled     boolean not null default false,
  updated_at  timestamptz not null default now()
);

create table platform_settings (
  singleton                   boolean primary key default true check (singleton),
  arrival_window_minutes      int not null default 30,
  cancellation_window_minutes int not null default 15,
  default_commission_amount   numeric(12, 2) not null default 500,
  updated_at                  timestamptz not null default now()
);
insert into platform_settings (singleton) values (true);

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
  admin_status                parking_admin_status not null default 'DRAFT',
  operational_status          parking_operational_status not null default 'CLOSED',
  capacity                    int not null check (capacity >= 0),
  marketplace_capacity        int not null check (marketplace_capacity >= 0 and marketplace_capacity <= capacity),
  commission_amount           numeric(12, 2) not null,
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

create table commission_changes (
  id                  bigserial primary key,
  parking_id          text not null references parkings(id) on delete cascade,
  prev_amount         numeric(12, 2) not null,
  next_amount         numeric(12, 2) not null,
  changed_by_admin_id uuid not null references admin_users(id),
  reason              text not null,
  created_at          timestamptz not null default now()
);
create index on commission_changes (parking_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Drivers & vehicles
-- ---------------------------------------------------------------------------

create table users (
  id         text primary key,
  name       text not null,
  email      text not null unique,
  phone      text not null,
  status     user_status not null default 'ACTIVE',
  created_at timestamptz not null default now()
);

create table vehicles (
  id              uuid primary key default gen_random_uuid(),
  user_id         text not null references users(id) on delete cascade,
  plate           text not null unique,
  vehicle_type_id int not null references vehicle_types(id),
  brand           text,
  model           text
);
create index on vehicles (user_id);

-- ---------------------------------------------------------------------------
-- Reservations & their timeline
-- ---------------------------------------------------------------------------

create table reservations (
  id                      bigserial primary key,
  display_code            text not null unique, -- e.g. '#82731'
  parking_id              text not null references parkings(id),
  user_id                 text not null references users(id),
  vehicle_id              uuid not null references vehicles(id),
  status                  reservation_status not null default 'PENDING',
  entrada_prevista        timestamptz not null,
  salida_prevista         timestamptz not null,
  entrada_real            timestamptz,
  salida_real             timestamptz,
  arrival_window_minutes  int not null, -- snapshot from parking/platform default at booking time
  price_estimated         numeric(12, 2) not null,
  price_final             numeric(12, 2),
  commission_amount       numeric(12, 2) not null default 0,
  billing_policy          billing_policy not null default 'RESERVED_TIME',
  created_at              timestamptz not null default now(),
  check (salida_prevista > entrada_prevista)
);
create index on reservations (parking_id, entrada_prevista);
create index on reservations (user_id);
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
  user_id            text references users(id),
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
  responsible_user_id      text references users(id),
  responsible_parking_id   text references parkings(id),
  beneficiary_user_id      text references users(id),
  beneficiary_parking_id   text references parkings(id),
  reservation_id           bigint references reservations(id),
  amount                   numeric(12, 2) not null check (amount >= 0),
  status                   penalty_status not null default 'PENDING',
  waived_reason            text,
  created_at               timestamptz not null default now(),
  constraint responsible_xor check (
    (responsible_user_id is not null) <> (responsible_parking_id is not null)
  ),
  constraint beneficiary_xor check (
    (beneficiary_user_id is not null) <> (beneficiary_parking_id is not null)
  )
);
create index on penalties (status);
create index on penalties (responsible_user_id);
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
