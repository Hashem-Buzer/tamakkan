# Day 9: Database, REST API and validation, part 2

Brain Thought: when you are stuck, shrink the problem. Big problems are many small problems you have not separated yet. Get the smallest piece working first (the table, then the endpoint, then the form, then the last seat), and hand the agent one piece at a time. Stuck for more than an hour or two? Ask, and bring what you expected, what happened and the smallest piece that fails.

Day 8 ran out of time, so Day 9 finishes it: same problem, same targets.

**Problem:** the 360 Space booking form has nowhere to send bookings. The agent suggests saving them in `localStorage`, and the mock API answers 200 to everything.

**Targets**

- I can design a table and run a migration. This means that the data has a shape I chose, and every change to it is tracked.
- I can build a REST endpoint that validates input and answers with the right status code. This means that bad data never reaches the database.
- I can call my own API from the front end with every state handled. This means that the subscriber always sees what happened.

**First:** push the starter and your `design.md` (in `docs/`) to a private `space-360` repo on your own GitHub account. `.env` stays out.

**Cycle 1: Database and endpoint**

| Exercise | Done when |
|---|---|
| 1. `spaces` and `bookings` tables as a Drizzle schema, migrated and seeded | The tables exist, the migration file is committed |
| 2. `POST /api/bookings` in Hono with Zod validation: 201, 400 with field errors, 409 when the space is full, 500 without details | The status table matches the design |
| Stretch: `GET /api/health` that checks the database | 200 when up, 503 when the database is down |

**Cycle 2: The booking form**

| Exercise | Done when |
|---|---|
| 1. The form with a TanStack Query mutation; server field errors show next to the right inputs | A real booking saved |
| 2. The last seat: a transaction that locks the space row before counting | Ten requests at once on a 3-seat space save exactly 3 rows; the rest get 409 |
| Stretch: a second migration adds a column | Both migrations in order, data kept |

**Cycle 3: Where state lives**

| Exercise | Done when |
|---|---|
| 1. The picked date lives in the link (nuqs, URL-state library) | Refresh keeps it, a shared link opens it |
| 2. My bookings list from the server (TanStack Query, server-data library) | A new booking shows without reload |
| Stretch: nothing about bookings left in `localStorage` | The Application tab shows no bookings key |

**Ship it:** in your own `space-360` repo, the booking form stores bookings through a validated REST endpoint, never past capacity. Push before you leave: Day 10 starts from this repo.

**Submit:** put your work in `day-09/<activity>/<your-github-username>/` and open a pull request. In Claude Code, ask: "submit my day 9 work".
