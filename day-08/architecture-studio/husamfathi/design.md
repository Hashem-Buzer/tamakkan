# 360 Space: husamfathi

## 0. What my PRD adds

Every feature in my Day 3 PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| F1 Arabic registration: right to left with an English toggle, consent required, mobile saved as `+2189XXXXXXXX`, same mobile + same name reuses the person | `/register` page · `profiles` (unique on `phone` + `normalized_name`) · `consents` (`text_version`, `channel`) |
| F2 Coordinator approval, on or off per session | `sessions.approval_required` · `registrations.status` (pending / approved / rejected) · `/admin` |
| F3 Import an `.xlsx` or `.csv` list; rows with a bad mobile are listed as errors | ExcelJS reads the file in the browser · `import_list` database function · same matching rule as F1 |
| F4 QR pass: random token (128 bits or more) and a 6-character code with no 0/O or 1/I; the QR holds only the token | `passes` (`token_hash`, `short_code`, `revoked_at`) · `/pass` page · `send-pass-email` Edge Function |
| F6 Manual lookup that ignores Arabic spelling variants (ة/ه, ى/ي, أ/إ/آ/ا, ال, diacritics, tatweel); a name search needs a second proof | `search_attendees` database function with the Arabic normalizer · `check_ins.proof` (phone / code / id) |
| F7 Walk-ins: allowed, needs approval or blocked, and always blocked when the session is full | `sessions.walk_in_rule` · `registrations.source = walk_in` · `add_walk_in` checks capacity in the same transaction |
| F10 Attendance export to `.xlsx` and `.pdf` with gender, age group and city breakdowns; mobile masked unless an admin exports | ExcelJS for Excel · print page (Save as PDF) · `/reports` |
| F11 Audit log of every check-in, edit, approval, rejection and deletion; no role can change it | `audit_log` · trigger rejects UPDATE and DELETE |
| F12 Roles admin, coordinator, receptionist, M&E; a receptionist reaches only the desk pages; admins need a 2-step login | Supabase Auth with TOTP · `profiles.team_role` · Row Level Security on every table |
| F13 Identity check per session: basic, photo or ID; photos 50 KB or less, never exported, deleted 30 days after the program | `sessions.identity_level` · `photos.delete_after` · pg_cron nightly purge |
| F14 Self check-in: the attendee scans a door QR from their own account; the QR changes every 30 seconds; every accepted and rejected try is saved | `sessions.check_in_mode` (desk_scan / self_scan) · `/door/:session` screen · `door-code` and `door-check-in` Edge Functions · `check_in_attempts` |

## 1. Diagram

```mermaid
flowchart TB
    subgraph USERS["Who uses it: a browser, nothing to install"]
        direction LR
        ATT["<b>Attendee / subscriber</b> · phone<br/>sign up · QR pass<br/>book a seat, desk or room"]
        REC["<b>Receptionist</b> · desk tablet<br/>scan the pass · identity check<br/>walk-ins"]
        ADM["<b>Coordinator / admin</b> · laptop<br/>spaces, prices, sessions<br/>approvals · live dashboard"]
        ME["<b>M&E officer</b> · laptop<br/>attendance reports<br/>Excel and PDF"]
    end

    subgraph HOST["Vercel or Firebase Hosting · static files"]
        WEB["<b>React app</b> · Vite · TypeScript · Arabic RTL<br/>/register · /pass · /book · /my-bookings<br/>/desk · /door · /admin · /reports"]
    end

    subgraph SUPA["Supabase"]
        direction TB
        AUTH["<b>Supabase Auth</b><br/>sign up · login<br/>2-step login (TOTP) for admins"]
        subgraph API["API"]
            direction LR
            REST["<b>Auto REST API</b><br/>read lists · admins edit<br/>spaces, prices, programs, sessions<br/>Row Level Security on every table"]
            RPC["<b>Database functions</b> · supabase.rpc<br/>create_booking · approve_booking<br/>register · approve_registration<br/>check_in · search_attendees<br/>add_walk_in · import_list"]
            EDGE["<b>Edge Functions</b> · supabase.functions.invoke<br/>send-pass-email · payment-webhook<br/>door-code · door-check-in"]
        end
        CRON["<b>pg_cron</b><br/>every 5 min: release unpaid holds<br/>every night: delete old photos"]
        DB[("<b>PostgreSQL</b><br/>tables in section 3<br/>audit_log written by triggers")]
    end

    MAIL["<b>Email provider</b><br/>sends the pass link"]
    PAY["<b>Payment gateway</b><br/>online payment"]

    USERS -->|"HTTPS"| WEB
    WEB -->|"login, session"| AUTH
    WEB -->|"simple reads and edits"| REST
    WEB -->|"rules that must not break"| RPC
    WEB -->|"start online payment"| PAY
    REST -->|"each role sees only its rows"| DB
    RPC -->|"one transaction: lock the space,<br/>check, insert · full → error"| DB
    AUTH --> DB
    PAY -->|"payment confirmed"| EDGE
    EDGE -->|"booking approved"| DB
    EDGE --> MAIL
    CRON --> DB
    DOOR["<b>Door screen</b> · tablet or TV at the entrance<br/>/door/:session · QR changes every 30 s"]
    DOOR -->|"new code every 30 s"| EDGE
    WEB -->|"door-check-in: accepted or rejected"| EDGE
    ATT -.->|"self check-in: scans the door QR<br/>from own account"| DOOR
```

| Endpoint | Kind | Who calls it | What it does |
|---|---|---|---|
| Sign up, log in, 2-step login | Supabase Auth | Everyone; 2-step for admins | Creates the account and session |
| `spaces`, `space_prices`, `programs`, `sessions` | Auto REST | Admins write, everyone reads | Data the admin enters, nothing fixed in the code |
| `create_booking` | Database function | Subscriber | Locks the space, checks the time is free, saves the booking. Online → `pending_payment`, cash or free → `pending_approval` |
| `approve_booking` | Database function | Admin | Approves cash and free bookings |
| `register` | Database function | Attendee | Registers for a session; approved at once or `pending` if the session needs approval |
| `approve_registration` | Database function | Coordinator | Approves or rejects, then the pass email is sent |
| `check_in` | Database function | Receptionist | Checks the pass, the session and the identity level; refuses a second check-in with the time of the first |
| `search_attendees` | Database function | Receptionist | Name search that ignores Arabic spelling variants, or by the last 4 digits, or by the 6-character code |
| `add_walk_in` | Database function | Receptionist | Follows the session's walk-in rule and blocks it when the session is full |
| `import_list` | Database function | Coordinator | Saves the rows read from Excel in the browser; bad mobile numbers come back as errors |
| `send-pass-email` | Edge Function | Called after approval | Sends the pass link by email |
| `payment-webhook` | Edge Function | The payment gateway | Marks the payment paid and approves the booking |
| `door-code` | Edge Function | The door screen, every 30 seconds | Makes a signed code for the session, valid for 60 seconds |
| `door-check-in` | Edge Function | Attendee, after scanning the door QR | Checks the code is fresh, the session is open, the registration is approved and not checked in yet. Saves the try in `check_in_attempts`; if accepted, adds `check_ins` with `self_scan` |

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| React + TypeScript + Vite | Vercel or Firebase Hosting (static files) | One website for attendees, reception and admins. Vite builds plain files into `dist`, so any host can serve it, with no server to run |
| Supabase Postgres | Supabase | The database. Constraints and transactions keep the rules: no double booking, one check-in per pass, an audit log nobody can edit |
| Supabase Auth | Supabase | Sign-up and login for every user. Admins add a 2-step login (TOTP) |
| Row Level Security | Supabase Postgres | Each role (admin, coordinator, receptionist, M&E) sees only its own rows and columns, enforced in the database, not only in the screens |
| Database functions and triggers | Supabase Postgres | The rules that must not break run inside the database: lock the space before booking the last seat, refuse a second check-in, write the audit log |
| Edge Functions | Supabase | Custom code that needs a secret or an outside service: send the pass email, receive the payment gateway's confirmation |
| pg_cron | Supabase Postgres | Scheduled jobs: delete photos 30 days after a program ends |
| Tailwind CSS + shadcn/ui (RTL on) | The browser | Arabic first, right to left, ready-made accessible components |
| i18next | The browser | The screens in Arabic and English, with a language toggle. Data is saved once, as the user entered it: no `_ar` and `_en` columns |
| TanStack Query | The browser | Loads and saves data with loading, error and success states, and refreshes the live dashboard every few seconds |
| React Router | The browser | Pages: `/register`, `/pass`, `/book`, `/desk`, `/admin`, `/reports` |
| React Hook Form + Zod | The browser | Forms check every field and show the error next to it, before anything is sent |
| `barcode-detector` | The desk tablet's browser | Reads the QR pass with the tablet camera, no app to install |
| ExcelJS | The browser | Imports lists from `.xlsx` and `.csv`, and exports attendance to Excel, right to left |
| Print page (browser "Save as PDF") | The browser | The attendance report as an Arabic PDF, with the logo and totals; the browser joins Arabic letters correctly |
| Email provider | Called from an Edge Function | Sends the pass link |
| Payment gateway | Called from an Edge Function | An online payment confirms a booking automatically; cash and free bookings go to an admin |

**Tools that help build it**

| Tool | Why |
|---|---|
| Claude Code | Writes and checks the code with me |
| Context7 | Gives Claude the current docs for Supabase, Vite and the rest |
| Supabase CLI | Runs Supabase on my laptop and keeps every database change as a migration file in Git |
| Biome | Lint and format, the same rules as the course |
| Vitest | Tests the rules that matter: Arabic name search, phone format, booking and check-in decisions |
| Playwright | Tests the real pages in a browser: register, book, check in |
| GitHub | Code, pull requests, and automatic deploys to Vercel or Firebase |

## 3. Data

```mermaid
erDiagram
    auth_users ||--|| profiles : "one profile"
    profiles ||--o{ consents : gives
    profiles ||--o{ org_members : "member of"
    organizations ||--o{ org_members : has
    spaces |o--o{ spaces : "seat inside a room"
    spaces ||--o{ space_prices : "priced by"
    spaces ||--o{ bookings : "booked as"
    profiles ||--o{ bookings : books
    organizations |o--o{ bookings : "booked for"
    bookings ||--o{ payments : "paid by"
    organizations |o--o{ programs : runs
    programs ||--o{ sessions : has
    bookings |o--o{ sessions : "room for"
    profiles ||--o{ registrations : registers
    sessions ||--o{ registrations : has
    registrations ||--o| passes : gets
    registrations ||--o| check_ins : "checked in once"
    profiles ||--o{ check_in_attempts : "tries"
    sessions ||--o{ check_in_attempts : "tried at"
    profiles ||--o{ photos : "photo of"
    profiles ||--o{ audit_log : "acted"

    auth_users {
        uuid id PK "Supabase Auth makes this table"
        text email
        text phone
    }
    profiles {
        uuid id PK, FK "same id as auth.users"
        text full_name "as the user typed it, Arabic or English"
        text normalized_name "for Arabic search"
        text phone "+2189XXXXXXXX"
        text gender
        text age_group
        text city
        boolean is_team_member
        text team_role "admin, coordinator, receptionist, me"
    }
    consents {
        uuid id PK
        uuid profile_id FK
        text text_version
        text channel "web, desk, import"
        timestamptz given_at
    }
    organizations {
        uuid id PK
        text name "as entered, Arabic or English"
        text status "pending, verified, rejected"
        uuid created_by FK
        uuid verified_by FK
    }
    org_members {
        uuid org_id PK, FK
        uuid profile_id PK, FK
        text role "owner, member"
        text status "invited, active"
    }
    spaces {
        uuid id PK
        uuid parent_id FK "the room a seat is in"
        text kind "room, meeting_room, desk, seat"
        text name "as entered, Arabic or English"
        integer capacity "above 0"
        text rentable_to "org_only, individual, both"
        boolean active
    }
    space_prices {
        uuid id PK
        uuid space_id FK
        text period "hour, day, month"
        numeric amount "LYD, 3 decimals"
        date valid_from
        date valid_to
    }
    bookings {
        uuid id PK
        uuid space_id FK
        uuid booked_by FK
        uuid org_id FK "required for org_only spaces"
        timestamptz starts_at
        timestamptz ends_at
        numeric total_amount
        text payment_method "online, cash, free"
        text status "pending_payment, pending_approval, approved, rejected, cancelled"
        timestamptz hold_expires_at
        boolean is_event
    }
    payments {
        uuid id PK
        uuid booking_id FK
        text method "online, cash"
        numeric amount
        text provider_ref UK
        text status "pending, paid, failed, refunded"
        uuid received_by FK "staff, for cash"
    }
    programs {
        uuid id PK
        uuid org_id FK "empty = Tanmia360 program"
        text name "as entered, Arabic or English"
        date start_date
        date end_date
    }
    sessions {
        uuid id PK
        uuid program_id FK
        uuid booking_id FK
        timestamptz starts_at
        timestamptz ends_at
        integer capacity
        boolean approval_required
        text walk_in_rule "allowed, needs_approval, blocked"
        text identity_level "basic, photo, id"
        text check_in_mode "desk_scan, self_scan"
    }
    registrations {
        uuid id PK
        uuid profile_id FK
        uuid session_id FK
        text status "invited, pending, approved, rejected, cancelled"
        text source "online, import, walk_in, invite"
    }
    passes {
        uuid id PK
        uuid registration_id FK, UK
        text token_hash UK "the QR holds only the token"
        text short_code UK "6 characters"
        timestamptz revoked_at
    }
    check_ins {
        uuid id PK
        uuid registration_id FK, UK "one check-in per registration"
        timestamptz checked_in_at
        text method "scan, manual, self_scan"
        text proof "pass, phone, code, id"
        uuid staff_id FK
    }
    photos {
        uuid id PK
        uuid profile_id FK
        uuid program_id FK
        bytea image "50 KB max, never exported"
        timestamptz delete_after
    }
    check_in_attempts {
        uuid id PK
        uuid profile_id FK
        uuid session_id FK
        timestamptz attempted_at
        text result "accepted, rejected"
        text reason "not_registered, not_approved, wrong_session, already_checked_in, code_expired, session_not_open"
    }
    audit_log {
        bigint id PK
        uuid actor_id FK
        text action
        text entity
        uuid entity_id
        jsonb before
        jsonb after
        timestamptz at
    }
```

| Table | Who writes it | The rule it holds |
|---|---|---|
| `profiles` | The user at sign-up; admins set `team_role` | One profile per login; a user can't give themselves a team role |
| `consents` | The sign-up form | No sign-up without consent; the text version is kept |
| `organizations`, `org_members` | Any user creates an org; a team member verifies it | Only a `verified` org can book an org-only space |
| `spaces`, `space_prices` | Admin | Capacity above 0; prices are rows, never in the code |
| `bookings` | `create_booking`, `approve_booking`, `payment-webhook` | No two active bookings overlap on the same space; a room booking blocks its seats |
| `payments` | `payment-webhook`; reception for cash | One row per gateway payment (`provider_ref` unique) |
| `programs`, `sessions` | Coordinator | Capacity, walk-in rule and identity level set per session |
| `registrations` | `register`, `add_walk_in`, `import_list` | One registration per person per session |
| `passes` | `approve_registration` | Token and short code unique; a revoked pass is refused |
| `check_ins` | `check_in`, `door-check-in` | One check-in per registration (`registration_id` unique) |
| `check_in_attempts` | `door-check-in` only | Every self check-in try is kept, accepted or rejected, with the reason |
| `photos` | `check_in` at Photo level | Seen only by the desk and admins; deleted by pg_cron after `delete_after` |
| `audit_log` | Database triggers only | Nobody can edit or delete a row |

**Decisions behind the tables**

| # | Decision |
|---|---|
| D1 | One account for everyone: attendees, org members and Tanmia360 staff. The registration form is the sign-up form. Supabase Auth keeps the login in `auth.users`; everything else about the person is in `profiles`, with the same id |
| D2 | Staff are users with `is_team_member = true` and a `team_role`. There is no separate staff table |
| D3 | Families share phones (PRD F1), so a phone number alone is not unique. A person is unique on (`phone`, `normalized_name`); email is unique when it is given |
| D4 | Names are saved once, as the user typed them, in Arabic or English. The screens switch language; the data does not need `_ar` and `_en` columns |
| D5 | Rooms, meeting rooms, desks and seats are all rows in `spaces`. A seat or desk can sit inside a room through `parent_id` |
| D6 | The admin sets prices per space and per period (hour, day, month) in `space_prices`. Money is `numeric(12,3)` in LYD, because a dinar has 1,000 dirhams |
| D7 | A booking covers one period. A monthly desk is one booking per month; renewing makes the next booking |
| D8 | An org event is a booking with `is_event = true`, and its session points to that booking |
| D9 | An invitation to an event is a registration with `source = invite` and `status = invited`, not a separate table |
| D10 | Organizations start `pending`. Only a `verified` org can book an org-only space |

**How a booking gets approved**

| Payment method | Starts as | Becomes `approved` when |
|---|---|---|
| `online` | `pending_payment` | the payment gateway confirms the payment (`payment-webhook`). If `hold_expires_at` passes first, pg_cron cancels it and frees the space |
| `cash` | `pending_approval` | an admin approves it; reception records the cash in `payments` |
| `free` (the org covers the cost, or it is waived) | `pending_approval` | an admin approves it |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Supabase Free plan: database, Auth, Edge Functions, pg_cron | 1 project | 0 | 0 | [Supabase billing docs](https://supabase.com/docs/guides/platform/billing-on-supabase) |
| Firebase Hosting, Spark plan (10 GB storage, 10 GB transfer a month) | 1 site | 0 | 0 | [Firebase Hosting pricing](https://firebase.google.com/docs/hosting/usage-quotas-pricing) |
| Resend Free plan, custom SMTP for Supabase Auth and the pass email (100 a day, 3,000 a month) | 1 account | 0 | 0 | [Resend pricing](https://resend.com/pricing) |
| Domain 360space.ly, per year | 1 | 40 | about 3.3 | Brief: local registrar, 40 LYD a year |
| Payment gateway | per payment | 0 | fee per online payment | Libyan gateway contract, to confirm with the provider |
| **Total** | | **40** | **about 3.3 + gateway fees** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD.

When it grows: Supabase Pro is $25 a month (282.5 LYD), more than the 200 LYD budget, so the design starts on the Free plan. Supabase may pause a Free project after 7 days of low activity; about 60 bookings a day keep it active. Resend Free allows 100 emails a day, enough for about 60 bookings a day; above that, Resend Pro is $20 a month (226 LYD).

## 5. When it fails

The one failure I planned for, and what the user sees:

The internet or the power cuts out at 360 Space during check-in. The check-in page shows "No connection: use the printed list" in red, instead of failing silently. Before every session the receptionist prints the day's list (names, last 3 digits of the mobile, and the 6-character code) from `/desk`. The receptionist ticks names on paper, and when the connection returns, enters those check-ins from the list as manual check-ins, which the audit log records. A phone hotspot on mobile data is the first thing to try before paper.

## 6. Not built

One thing I chose not to build or buy, and why:

Offline check-in. It needs a service worker, a copy of the list on the tablet and a sync that never loses or doubles a check-in: the hardest part of the whole system. With about 60 bookings a day, a printed list and a phone hotspot cover an outage for much less work. If cuts turn out to be frequent in the pilot, offline check-in is the first feature to add.

## 7. Overruled

One thing my agent proposed that I changed, and why:

The agent proposed Next.js with a Hono API, Drizzle and Better Auth on a VPS, with offline check-in. I chose React + Vite on Firebase Hosting with Supabase instead: Vite builds plain files that any host serves, Supabase gives me the database, login, login emails and custom code (Edge Functions and database functions) without a server to manage, and the whole system works online only.
