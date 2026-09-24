---
name: parkapp-db-migrate
description: Use when changing ParkAppManager's Prisma schema (prisma/schema.prisma — adding/removing a model or field) and applying it to the local Postgres dev database, or when reseeding ParkAppManager's demo data (prisma/seed.ts) after editing it. Covers safely stopping the user's own dev server on Windows before a schema push (frees the query-engine DLL lock), running db push + generate + seed, and what to tell the user afterward. Trigger phrases: "apply this migration", "push the schema", "reseed the db", "update the seed data", "add demo reservations/parkings/employees".
---

# ParkApp DB schema change / reseed

Applies to **ParkAppManager** (`../ParkAppManager` relative to ParkAppAdmin, or
wherever it's checked out) — NestJS + Prisma 6 + local Postgres via Docker
(host port 5442; see the `parkapp-manager-local-db` memory for connection
details).

## Hard rule: never background the dev server yourself

The user runs `npm run start:dev` (`nest start --watch`) themselves, in their
own terminal. **Do not start it in the background to "test something."**
`nest start --watch` spawns a long-lived compiler supervisor that keeps
re-listening on `:3001`; killing only the port holder leaves the supervisor,
which respawns a listener and breaks the user's next launch with
`EADDRINUSE :::3001`. See the `dont-background-manager-server` memory.

## When you only need to reseed (no schema change)

`npm run seed` talks to Postgres directly — it does **not** touch the
running API's Prisma client, so it's safe to run **without** stopping the
user's dev server:

```bash
cd ParkAppManager
npx tsc --noEmit -p tsconfig.seed.json   # sanity-check seed.ts compiles
npm run seed
```

Reseeding wipes and rebuilds ALL data from `src/ApiRequest/*.json` in
ParkAppAdmin plus whatever's hardcoded in `seed.ts` (demo owners, employees,
active/pending reservations, etc.) — mention that if the user has been
poking at data manually (e.g. via DBeaver), it'll be reset.

## When you're changing `prisma/schema.prisma`

1. **Check nothing is already running**, and if it is, stop it — the running
   API holds a lock on the query-engine DLL on Windows, so `prisma generate`
   fails with `EPERM` until you free it:

   ```bash
   powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { \$_.CommandLine -match 'ParkAppManager' -and \$_.Name -eq 'node.exe' } | ForEach-Object { taskkill /PID \$_.ProcessId /T /F }"
   ```

2. **Push + regenerate** (this is a dev-only project — no formal migration
   history, just `db push`):

   ```bash
   cd ParkAppManager
   npx prisma db push --accept-data-loss
   ```

   `prisma generate` runs automatically as part of `db push` unless
   `--skip-generate` is passed. Read the data-loss warnings it prints before
   proceeding — they tell you exactly which columns/tables are being dropped;
   make sure that matches what you intended.

3. **Typecheck, then reseed**:

   ```bash
   npx tsc --noEmit
   npx tsc --noEmit -p tsconfig.seed.json
   npm run seed
   ```

4. **Verify** with a direct read-only query if the change is non-trivial
   (e.g. confirm a column/table is actually gone, or new demo rows landed
   where expected):

   ```bash
   PGPASSWORD=parkapp_manager_dev_pw psql -h localhost -p 5442 -U parkapp_manager -d parkapp_manager -c "\d <table>"
   ```

5. **Tell the user to restart their server** — you stopped it in step 1, so
   they need to run `npm run start:dev` again (not `npm run start`, which
   lacks `--watch` and won't pick up future code edits either — this has
   bitten this project before: check the running process's command line
   with the PowerShell snippet above if a code change doesn't seem to be
   taking effect, since `nest start` without `--watch` is a common silent
   cause).

## Adding demo data to `seed.ts` without a schema change

For "add more demo reservations/employees/etc." asks, prefer **generating**
a batch programmatically (loop + a small pool of names/plates/car models)
over hand-typing dozens of literal objects — see the `activeNowSeed` /
`BAHIA_BLANCA_COUNT` pattern already in `prisma/seed.ts` for the house style:
deterministic (not `Math.random()`, so reseeding is reproducible), plate/name
pools that don't collide with existing fixture data, and times computed
relative to `Date.now()` (via `new Date(Date.now() + minutes*60000)`) rather
than a fixed calendar date, so the demo still makes sense whenever it's
reseeded. No schema change needed here — skip straight to "reseed" above.
