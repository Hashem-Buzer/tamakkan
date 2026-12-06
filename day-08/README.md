# Day 8: Database, REST API and validation

Brain Thought: requirements will change. Build small modules from the smallest piece up, and keep code easy to throw away.

**Problem:** the 360 Space booking form has nowhere to send bookings. The agent suggests saving them in `localStorage`, and the mock API answers 200 to everything.

**Targets**

- I can design a table and run a migration. This means that the data has a shape I chose, and every change to it is tracked.
- I can build a REST endpoint that validates input and answers with the right status code. This means that bad data never reaches the database.
- I can call my own API from the front end with every state handled. This means that the subscriber always sees what happened.

**Cycle 1: Database and endpoint**

| Exercise | Done when |
|---|---|
| 1. Write the `spaces` and `bookings` tables as a Drizzle schema (the id type chosen and the reason written down), generate the migration, run it on the local database, seed three spaces | The tables exist, the migration file is committed |
| 2. `POST /api/bookings` in Hono with Zod validation: 201 on success, 400 with field errors, 409 when the space is full on that date, 500 without leaking details. The agent calls it with good input, a missing field, a bad date, an unknown space and a full space, and reports a table of status codes | The table matches the design |
| Stretch: `GET /api/health` that checks the database connection | 200 when up, 503 when the database is down |

**Cycle 2: The booking form**

| Exercise | Done when |
|---|---|
| 1. The form from shadcn components with a TanStack Query mutation; server field errors show next to the right inputs | A real booking saved from the form |
| 2. The last seat: a transaction that locks the space row before counting | Ten requests at once on a 3-seat space save exactly 3 rows; the other seven get 409 |
| Stretch: add a column with a second migration | Both migrations in order, data kept |

**AI in the workflow:** the agent writes the schema and endpoint; the trainee proves its storage choice, status codes and validation with requests, not by reading the code.

**Ship it:** the booking form stores bookings through a validated REST endpoint, never past capacity.

**Architecture studio (on your own):** give [the goal and limits](architecture-studio/README.md) to your agent with [the brief](architecture-studio/brief.md). Your `design.md` follows [the template](architecture-studio/template.md) and goes in `architecture-studio/<your-github-username>/`, in one pull request.

**Submit:** put your work in `day-08/<activity>/<your-github-username>/` and open a pull request. In Claude Code, ask: "submit my day 8 work".
