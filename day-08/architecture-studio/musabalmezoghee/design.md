# 360 Space: musabalmezoghee

Built from my PRD for 360 Space booking and check-in (135 acceptance criteria). Criteria are quoted by their PRD numbers, as `F4.5`, `F6.14`, …
Every number marked ⚙️ is a row in `settings` that the admin edits, never a constant in the code.

**How this differs from the trainer's design.** The shared parts (Next.js, Hono, Drizzle, PostgreSQL, Better Auth, Caddy, pg-boss) are the course stack. What is mine: a different host; six check-in methods with signed NFC stickers and a 30-second QR; a `device` role for the entrance screen; per-booking `releaseAt` with no-show release; plan values copied into each subscription; room hours counted under a subscription lock; a database exclusion constraint against room overlaps; re-entry after check-out; and no ID number stored at all.

## 0. What my PRD adds

Every feature in my PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| **Plans** Pro 500 / Advanced 750 / Ultimate 900 / Daily 50 LYD, from the contract annex | `plans` rows the admin edits on `/admin/plans`. At payment the plan's values are **copied into the subscription** (`subscriptions.roomHours`, `priceLyd`, `printPages`, …) so changing a plan never changes a signed contract (F3.1, F3.2) |
| **Meeting-room hours**: who counts them, and when | The **server** counts them **at booking time, inside the booking transaction**: sum of the user's room hours in the subscription that covers the booking date + the new hours ≤ `subscriptions.roomHours`. The subscription row is locked (`FOR UPDATE`) so two requests from the same member cannot both spend the last hour (F5.3, F5.6, R4) |
| Hours do not roll over | The count window is the subscription's `startsOn..endsOn`; a new subscription starts at zero. No balance column exists to carry over (F5.5) |
| Max 3 room hours a day per member ⚙️ | Same transaction, one more `SUM` per day (F5.12) |
| Extra paid room hours | Reception only, `/reception/room-extra`. `bookings.isExtra = true`, `extraPaidLyd` computed as hours × `settings.extraHourLyd`; changing it needs a reason in `audit_log` (F5.10, F5.14, F5.15) |
| **Private data: the ID number** | **Not stored at all.** It stays on the signed paper contract in the manager's cabinet. No column exists, so no role can see it and no leak or backup can expose it. Identity at the desk is checked against the member's photo, taken with consent, deleted 6 months ⚙️ after the last subscription by a nightly job |
| Member photos | Files in a Docker volume on the droplet (`/data/photos`), never public: served only through `GET /api/photos/:id`, which answers reception and admin and returns 403 to everyone else. `user.image` holds the file name. The nightly job uploads new photos to B2 and deletes purged ones there too, so a restore brings photos back (F14.4) |
| **Check-in: my method** | Six methods, each the fallback for the one above it (section 2): NFC sticker, QR at the entrance (30 s), 4-digit code, reception search, paper sheet. All go through one server function `confirmPresence()` with the same six checks (F6.1–F6.7). Card + reader are phase 2 |
| NFC sticker that cannot be copied | NTAG 424 DNA with SUN: each tap gives a new URL with a counter and an AES-CMAC. `/tap` verifies the CMAC with the key in `nfc_tags.keyEncrypted` and requires `counter > nfc_tags.lastCounter` (F6.14–F6.17) |
| QR that changes every 30 s | `/entrance` shows `HMAC(deviceSecret, floor(now/30s))`. The server accepts the current window and the previous one for 5 s more (F6.8, F6.9). No table needed |
| Entrance screen can't leak the code | Role `device` on the tablet's account; any other role gets 403 on `/entrance` and `/api/entrance/code` (F1.11–F1.13) |
| No-show release | `bookings.releaseAt` is computed when the booking is made: the later of 11:00 ⚙️ that day and creation + 60 min ⚙️. `confirmPresence()` treats any booking whose `releaseAt` has passed as released **at that moment**, so a tap at 11:03 is refused even if the job has not run yet. A pg-boss job every 5 min then writes `status = 'released'` and frees the space in the counts (F8.1–F8.3) |
| Check-in and release never both win | Both lock the booking row; check-in only succeeds on `status = 'booked'`, release only on rows with no `check_ins` row (F8.6) |
| Double tap, check-out, coming back from lunch | `presence_events` (in/out). A tap within 10 min ⚙️ of the last *in* does nothing; later it asks "check out?"; a tap after an *out* is a return (F7.2–F7.6) |
| Desk + room on the same day | Partial unique index: one active seat/desk booking per user per date; rooms are excluded. The entrance tag confirms the desk booking, the room-door tag confirms the room (F4.6, F4.7, F6.6) |
| Rooms never overlap | Checked in the transaction **and** guarded by a Postgres exclusion constraint on `tstzrange(startsAt, endsAt)` per space (F5.1, F5.2) |
| Account activation without SMS | Reception shows a QR with a one-time link (`activation_tokens`, 15 min ⚙️); the member scans it and sets a password. Same flow for a forgotten password (F1.6–F1.10) |
| Day pass in one step | `/reception/day-pass`: user + subscription + booking + check-in in **one transaction**; 409 before any payment if nothing is free (F3.13–F3.16) |
| Closed days and holidays | `closures` table + `settings.closedWeekdays`; booking on them returns 400 (F0.3–F0.6). All times use `Africa/Tripoli` (F0.1) |
| Paper fallback | 07:00 job builds the day's PDF with `@react-pdf/renderer` (Arabic font, right to left); the reception laptop's service worker caches it so it opens with no internet. Entered later as `method = 'paper'` with a reason (F10.1–F10.3) |
| Live reception board | Server-Sent Events from Hono, fed by Postgres `LISTEN/NOTIFY` on every check-in (F9.1) |
| Audit | `audit_log`, insert-only: the app's database user has no `UPDATE`/`DELETE` grant on it (F11.5) |
| Nightly backup off the server | 03:00 `pg_dump` → Backblaze B2, 30 kept, failure shown to the admin (F14) |

## 1. Diagram

```mermaid
flowchart TB
    subgraph PEOPLE["Who uses it: a browser, nothing to install"]
        direction LR
        SUB["<b>Subscriber</b> · own phone (installed as PWA)<br/>book seat / desk / room · tap NFC or scan QR<br/>my bookings · room hours left"]
        TAB["<b>Entrance tablet</b> · role device<br/>QR + 4-digit code, new every 30 s"]
        REC["<b>Reception</b> · front-desk laptop<br/>live board · search by phone · day pass<br/>cash payments · extra room hours · paper sheet"]
        ADM["<b>Manager</b> · admin<br/>spaces · plans · members · NFC tags<br/>settings · attendance · audit"]
    end

    TAGS["<b>NFC stickers</b> NTAG 424 DNA<br/>entrance + each room door<br/>new signed URL on every tap"]

    subgraph DO["DigitalOcean Droplet · 2 GB · Frankfurt · Docker Compose"]
        direction TB
        CADDY["<b>Caddy</b> · HTTPS for 360space.com.ly"]
        subgraph APP["Next.js 16 · TypeScript · Bun"]
            direction LR
            PAGES["<b>Pages</b> (Arabic, RTL)<br/>/book · /checkin · /tap · /entrance<br/>/reception/* · /admin/*"]
            AUTH["<b>Better Auth</b><br/>phone + password · roles:<br/>subscriber · reception · admin · device"]
            API["<b>Hono API + Zod</b><br/>POST /api/bookings<br/>POST /api/presence (one function, 6 methods)<br/>GET /api/reception/stream (SSE)"]
            JOBS["<b>pg-boss jobs</b><br/>every 5 min: release no-shows<br/>07:00 paper PDF · 17:00 no check-out<br/>03:00 backup (DB + photos) · photo purge"]
            VOL["<b>Photo volume</b><br/>/data/photos · served only<br/>to reception and admin"]
        end
        subgraph PG["PostgreSQL 18 · Drizzle ORM"]
            direction LR
            T1["user · session · account<br/>activation_tokens · devices"]
            T2["plans · subscriptions<br/>(plan values copied in)"]
            T3["spaces · bookings<br/>closures · settings"]
            T4["check_ins · presence_events<br/>nfc_tags"]
            T5["audit_log<br/>(insert only)"]
        end
    end

    B2["<b>Backblaze B2</b><br/>30 nightly dumps + photos, off the server"]

    SUB -->|"tap"| TAGS -->|"URL with counter + CMAC"| CADDY
    SUB -->|"HTTPS"| CADDY
    TAB --> CADDY
    REC --> CADDY
    ADM --> CADDY
    CADDY --> PAGES --> API
    API -->|"role checked on every route"| AUTH --> T1
    API -->|"book: one transaction<br/>lock space row (+ subscription row for rooms)<br/>plan valid? capacity? overlap? hours left?<br/>201 · 400 · 403 · 409"| T3
    API -->|"hours come from the subscription,<br/>not the current plan"| T2
    API -->|"confirmPresence: proof valid?<br/>account · subscription · booking today<br/>time window · not twice → lock booking row"| T4
    API -->|"every manual change + reason"| T5
    T4 -.->|"LISTEN/NOTIFY → SSE"| REC
    API -->|"GET /api/photos/:id<br/>reception and admin only"| VOL
    JOBS --> T3
    JOBS -->|"03:00 pg_dump + new photos"| B2
    VOL --> JOBS
```

**Booking a desk** (the client's double-booking problem):

```mermaid
sequenceDiagram
    participant A as Ahmed
    participant S as Sara
    participant API as Hono API
    participant DB as PostgreSQL
    A->>API: POST /api/bookings (Desk 5, Sunday)
    S->>API: POST /api/bookings (Desk 5, Sunday)
    API->>DB: BEGIN · SELECT space FOR UPDATE (Ahmed)
    API->>DB: BEGIN · SELECT space FOR UPDATE (Sara) — waits
    API->>DB: count Sunday = 0 < 1 → INSERT · COMMIT
    API-->>A: 201 "Booked: Desk 5"
    API->>DB: Sara's lock granted · count = 1 → ROLLBACK
    API-->>S: 409 + free spaces + "notify me" (phase 2)
```

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Next.js 16 + React, TypeScript, Bun | Droplet, Docker | The Day 8 starter's stack: one codebase for the phone pages, the reception laptop and the entrance tablet. Installable as a PWA, so it feels like an app with no store |
| Hono + Zod inside Next.js | Droplet | Every request is validated before the database; the status codes are the ones the PRD tests (400 / 403 / 404 / 409) |
| Better Auth: phone + password, admin plugin | Droplet, tables in Postgres | Every member has a phone; no email needed. Four roles including `device` for the entrance tablet. No public sign-up |
| PostgreSQL 18 + Drizzle | Droplet, Docker volume | Row locks stop the double booking. An exclusion constraint stops room overlaps even if the code has a bug. A partial unique index enforces one desk per member per day. Migrations are tracked |
| pg-boss | Droplet, uses the same Postgres | Scheduled jobs (release, PDF, backup, purge) with no extra service to run or pay for |
| Server-Sent Events + `LISTEN/NOTIFY` | Droplet | Live reception board within 3 s (F9.1) with no WebSocket server and no paid realtime service |
| Caddy | Droplet | Automatic HTTPS |
| DigitalOcean Basic Droplet, 2 GB / 1 vCPU / 50 GB, Frankfurt | DigitalOcean | Fixed USD price on a public page. 120 members and ~60 bookings a day use a fraction of it. Since no ID number is stored, holding the data outside Libya exposes names, phones and photos only, all taken with consent. I skip DigitalOcean's paid backups: the nightly dump and photos on B2 plus the Compose file in git rebuild a new droplet (F14.4). **Paying from Libya (PRD risk R6):** DigitalOcean takes a USD card or PayPal, which the client must confirm they have before we start. If they cannot pay in dollars, the same Docker Compose file runs unchanged on a Libyan host paid in dinars; only the cost table changes |
| Secrets | `.env` on the droplet, outside git | Database password, B2 keys, the QR HMAC secret and the master key that encrypts `nfc_tags.keyEncrypted`. The master key is kept **out of the backups** and in the manager's password manager, so a stolen backup cannot sign check-ins |
| Backblaze B2 | Backblaze | Copy of every nightly dump off the server; the first 10 GB are free and a dump is a few MB |
| NFC stickers, NTAG 424 DNA | Entrance + 2 room doors | One second per check-in, no power, no network at the door, and a copied link is refused because the counter moves |
| Entrance tablet, Samsung Galaxy Tab A9, bought in Benghazi | Wall at the door, on a fixed charger | Shows the 30-second QR and code for phones without NFC. Locked to the `device` role. Plain Android with Chrome: the page is pinned in kiosk mode (screen pinning, screen always on), so nobody can leave it. Bought locally: no shipping, no customs, local warranty |
| **Why this check-in fits the front desk** | | The brief has two receptionists for ~60 arrivals, most of them in the morning. Members confirm themselves in a second (NFC) or three (QR), so reception is free for payments, day passes and the few who forgot their phone, and those are still served in 15 s by phone-number search with the photo on screen. A dead phone, a broken camera, a dark tablet or no internet each have a fallback, so the desk never has to send anyone away |

## 3. Data

```mermaid
erDiagram
    user ||--o{ session : "logs in"
    user ||--o{ account : "password hash"
    user ||--o{ activation_tokens : "one-time links"
    plans ||--o{ subscriptions : "copied into"
    user ||--o{ subscriptions : "pays for"
    spaces ||--o{ bookings : "is booked in"
    user ||--o{ bookings : "makes"
    bookings ||--o| check_ins : "checked in once"
    check_ins ||--o{ presence_events : "in / out / return"
    spaces ||--o| nfc_tags : "room-door tag"
    user ||--o{ audit_log : "actor"

    user {
        text id PK
        text name
        text phoneNumber UK
        text role "subscriber, reception, admin, device"
        text image "photo file name in the volume, purged 6 months after last subscription"
        boolean banned
    }
    activation_tokens {
        uuid id PK
        text userId FK
        text tokenHash UK
        timestamp expiresAt "15 min"
        timestamp usedAt
        text issuedBy FK
    }
    plans {
        uuid id PK
        text name
        integer priceLyd
        integer days "30 or 1"
        integer roomHours "0, 5, 20"
        integer printPages
        integer wifiMbps
        integer wifiDevices
        boolean hasLocker
        boolean active
    }
    subscriptions {
        uuid id PK
        text userId FK
        uuid planId FK
        date startsOn
        date endsOn
        integer priceLyd "copied at payment"
        integer roomHours "copied at payment"
        integer printPages "copied"
        text lockerLabel
        integer paidLyd
        text recordedBy FK
    }
    spaces {
        uuid id PK
        text name
        text kind "seat, desk, room"
        integer capacity "> 0"
        boolean active
    }
    bookings {
        uuid id PK
        uuid spaceId FK
        text userId FK
        text kind "copied from space, for the partial index"
        date date
        timestamp startsAt "rooms only"
        timestamp endsAt "rooms only"
        timestamp releaseAt "set at creation"
        text status "booked, checked_in, cancelled, released"
        boolean isExtra
        integer extraPaidLyd
        text createdBy FK "member or reception"
    }
    check_ins {
        uuid id PK
        uuid bookingId FK,UK
        text method "nfc_tag, entrance_qr, code, desk, paper"
        text staffId FK "manual only"
        timestamp firstInAt
        timestamp lastOutAt "null while inside"
        boolean needsReview
        text reason
    }
    presence_events {
        uuid id PK
        uuid checkInId FK
        text kind "in, out, return"
        text method
        timestamp at
    }
    nfc_tags {
        uuid id PK
        text uid UK
        text location "entrance, room 1, room 2"
        uuid spaceId FK "room-door tags"
        text keyEncrypted
        integer lastCounter
        boolean active
    }
    audit_log {
        uuid id PK
        text actorId FK
        text action
        text targetId
        jsonb before
        jsonb after
        text reason
        timestamp at
    }
```

Not drawn: `devices` (entrance tablet, secret for the QR HMAC), `closures` (holidays), `settings` (one row of ⚙️ values). Better Auth creates `session`, `account` and `verification` itself.

| Table | Who writes it | The rule it holds |
|---|---|---|
| `user`, `session`, `account` | Better Auth; reception and admin create members; admin changes roles | Phone unique; no public sign-up; role decides every route. **No ID-number column** |
| `activation_tokens` | Reception | One use, 15 min; only the hash is stored; every issue is audited |
| `plans` | Admin | Prices and quotas are rows; a plan in use is deactivated, never deleted |
| `subscriptions` | Reception (cash), admin | Plan values copied at payment. `endsOn ≥ startsOn`. A renewal starts the day after the old one ends, or today if it already ended. Payments are corrected with a reason, never deleted |
| `spaces` | Admin | `capacity > 0`; deactivate, never delete, so history keeps its space |
| `bookings` | Member (own), reception (anyone, extra hours, walk-in, day pass) | In one transaction with the space row locked: subscription covers the date, not closed, within 7 days ⚙️, count < capacity. Rooms: whole hours, inside opening hours, no overlap (**exclusion constraint**), hours left in the covering subscription (its row locked), ≤ 3 h a day. **Partial unique index** `(userId, date) WHERE kind <> 'room' AND status IN ('booked','checked_in')` |
| `check_ins` | `confirmPresence()` only | `bookingId` unique. Booking row locked; only `status = 'booked'` **and** `releaseAt` not yet passed can be checked in, and release only touches rows with no check-in |
| `presence_events` | `confirmPresence()` | A tap within 10 min ⚙️ of the last `in`/`return` writes nothing |
| `nfc_tags` | Admin | Factory key (all zeros) refused; `lastCounter` only grows, updated in the same transaction as the check-in |
| `audit_log` | The server only | Insert only: the app's DB role has no `UPDATE` or `DELETE` on it |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| DigitalOcean Basic Droplet, 2 GiB / 1 vCPU / 50 GiB SSD, $12.00/month | 1 | 0 | 135.60 | [digitalocean.com/pricing/droplets](https://www.digitalocean.com/pricing/droplets) |
| Backblaze B2, first 10 GB free ($6.95/TB after) | < 1 GB (30 dumps of a few MB) | 0 | 0 | [backblaze.com/cloud-storage/pricing](https://www.backblaze.com/cloud-storage/pricing) |
| Domain 360space.com.ly, 15 LYD a year | 1 | 15.00 | 1.25 | Brief, fixed numbers |
| NFC stickers, GoToTags FPC NTAG 424 DNA 24 mm, $1.28 each (10-pack price) | 10 (2 entrance, 2 room doors, 6 spare) | 144.64 | 0 | [store.gototags.com](https://store.gototags.com/fpc-nfc-tag-ntag-424-dna-24-mm-circle/) |
| Entrance tablet, Samsung Galaxy Tab A9, new, Libyan market price | 1 | 784.00 | 0 | [mob4g.com: Galaxy Tab A9, price in Libya](https://mob4g.com/specs/samsung-galaxy-tab-a9) |
| Next.js, Hono, Drizzle, PostgreSQL, Better Auth, pg-boss, Caddy | open source | 0 | 0 | Free licences |
| **Total** | | **943.64** | **136.85** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD.

- **Build** leaves 4,056.36 LYD spare. That covers shipping the stickers to Benghazi (not quoted by the seller, so not in the table) and phase 2 (NFC cards and the reception reader) after their prices are checked.
- **Monthly** leaves 63.15 LYD spare. Adding DigitalOcean's weekly backups (20 % = $2.40 = 27.12 LYD) would still fit at 163.97.
- **The tablet** is priced new from a public page in dinars. The page shows no update date, so the price is confirmed with a Benghazi shop before buying. A used tablet bought locally may cost less; anything saved goes back to the spare.

## 5. When it fails

The one failure I planned for, and what the user sees:

**Two members book the last desk at the same moment**, the problem the client had twice this month. The booking route opens a transaction and locks the space row with `SELECT … FOR UPDATE`. The second request waits, counts again, finds the desk taken and gets **409**.

- The first member sees "Booked: Desk 5, Sunday".
- The second sees "Desk 5 was just taken. Still free on Sunday:" with the free spaces listed and their date kept in the form.
- No row past capacity is ever saved. The test is F4.5: ten requests at once on a 3-seat space save exactly 3 rows; the other seven get 409.

The same idea protects the other races. Two room bookings that overlap are stopped by the lock and again by the exclusion constraint. Two requests spending the last room hour are stopped by locking the subscription row. A check-in at 10:59:59 against the release job at 11:00 is settled by locking the booking row, so the booking ends either checked in or released, never both (F8.6).

## 6. Not built

One thing I chose not to build or buy, and why:

**SmartDesk** (an ESP32, an occupancy sensor and a coloured LED on every desk). It was in my first ideas, but:

- Fitted to 40 desks, its hardware, wiring and fitting would take most or all of the 5,000 LYD build budget.
- Nobody has shown that a sensor can tell "went for coffee" from "left for the day". A wrong "free" would send a second member to an occupied desk, which is the exact problem we are solving.

It stays in the PRD as risk R8: a one-week proof of concept on a single desk, built only if it matches reality in more than 95 % of readings.

## 7. Overruled

One thing my agent proposed that I changed, and why:

My agent's first design **stored the national ID number** in a separate `subscriber_private` table that only the admin could read, with every read logged. I removed it completely. The contract already holds the number on paper, and the system never needs it to book, check in or report. A column that does not exist cannot leak, cannot end up in a backup on a foreign server, and needs no access rule. Identity at the desk is checked against the member's photo instead, taken with consent and deleted six months after their last subscription.
