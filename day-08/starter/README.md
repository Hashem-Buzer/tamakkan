# 360 Space: Day 8 starter

The booking form for 360 Space, in its starting state. Two things are wrong on purpose, and you fix both today:

1. The form saves each booking in `localStorage`, so only the subscriber's own browser can see it. Reception never sees it, and nothing stops two people taking the last seat.
2. The API in `server/routers/index.ts` answers `200` to every request and saves nothing.

Stack: Next.js, Hono inside Next.js for the REST API, Drizzle ORM on PostgreSQL, Zod.

## 1. Install PostgreSQL once

Pick the line for your laptop. PostgreSQL 18 or newer.

| Laptop | Install | Your `DATABASE_URL` in `.env` |
|---|---|---|
| macOS | [Postgres.app](https://postgresapp.com), open it, press Initialize | `postgres://YOUR_MAC_USERNAME@localhost:5432/tamakkan` |
| Windows | The installer from [postgresql.org/download/windows](https://www.postgresql.org/download/windows/). Note the password you set for `postgres` | `postgres://postgres:YOUR_PASSWORD@localhost:5432/tamakkan` |
| Linux (Ubuntu) | `sudo apt install postgresql`, then `sudo -u postgres psql -c "alter user postgres password 'postgres'"` | `postgres://postgres:postgres@localhost:5432/tamakkan` |
| Any, with Docker | `docker run --name tamakkan-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:18` | `postgres://postgres:postgres@localhost:5432/tamakkan` |

## 2. Copy the starter and check the database

```bash
git clone --depth 1 https://github.com/mosabsomaer/tamakkan
cp -r tamakkan/day-08/starter space-360
cd space-360
cp .env.example .env      # then set DATABASE_URL from the table above
npm install
npm run db:check
```

A pass looks like this (the first run also creates the database):

```
Created database "tamakkan"
Connected to PostgreSQL 18.x, database "tamakkan"
```

`Not connected: ECONNREFUSED` means PostgreSQL is not running. `password authentication failed` means the password in `.env` is wrong.

## 3. See the problem

```bash
npm run dev
```

Open http://localhost:3000, book a space, then look in DevTools, Application, Local Storage: the booking is there and nowhere else. Then call the API with an empty body:

```bash
curl -i -X POST localhost:3000/api/bookings -H "Content-Type: application/json" -d "{}"
```

Today it answers `HTTP/1.1 200 OK` and `{"ok":true}`. By the end of cycle 1 it answers `400` with the fields that are wrong.

## Where things go

```
app/                      pages (Next.js)
  api/[[...route]]/route.ts   hands /api/... to Hono. Do not write routes here
server/
  env.ts                  reads DATABASE_URL from .env
  db/
    index.ts              the db client: import { db, bookings } from '@/server/db'
    schema/
      index.ts            re-exports every table file
      _shared.ts          createdAt / updatedAt columns to reuse
      spaces.ts           one file per table (you write these)
    migrations/           SQL written by npm run db:generate
  routers/
    index.ts              the Hono app: mounts one router per domain
    bookings.ts           one file per domain (you write this)
  validation/
    bookings.ts           the Zod schemas for that domain (you write this)
lib/scripts/db-check.mjs  npm run db:check
```

To add a table: write `server/db/schema/<table>.ts`, add `export * from './<table>'` to `server/db/schema/index.ts`, then `npm run db:generate` and `npm run db:migrate`.

To add an endpoint: write `server/routers/<domain>.ts` with its own `new Hono()`, mount it in `server/routers/index.ts` with `.route('/<domain>', <domain>Router)`, and keep its Zod schemas in `server/validation/<domain>.ts`.

Health check: `curl localhost:3000/api/health` answers `{"ok":true}`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | The app on localhost:3000 |
| `npm run db:check` | Connects to PostgreSQL, creates the database if missing |
| `npm run db:generate` | Writes a SQL migration from the tables in `server/db/schema/` |
| `npm run db:migrate` | Runs the migrations on your database |
| `npm run db:studio` | Opens your tables in the browser |
| `npm run check` | Lint, format check and type check |

`.env` is git-ignored. Never commit it.
