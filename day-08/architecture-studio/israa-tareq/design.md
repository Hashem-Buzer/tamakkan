# 360 Space: israa-tareq

## 0. What my PRD adds

These are the features in my PRD that go beyond the brief, and where each one lives in the design. The PRD was updated after interviewing the receptionist and reading the signed subscription contract. Each requirement there is labelled CONFIRMED, PROPOSED or NEEDS CLARIFICATION.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| F1 Sign in by email, phone or Google | Better Auth with email + password, the `phoneNumber` plugin (phone + password, no SMS in v1) and Google. The admin plugin's `defaultRole` is `user`, and `role` is never accepted from the client. `user.phoneVerified` is set by a receptionist at the first visit |
| F2 Compare plans | `plans` rows, entered by the admin and never written in code. `subscriptions.priceAtSale` copies the price when the request is made |
| F3 Subscription request + regulations | `POST /api/subscriptions` (Zod: plan, contract fields, `termsVersionId`, method). In one transaction it writes `member_profiles`, `terms_acceptances (userId, termsVersionId)` UK with `acceptedAt`, a `pending_payment` subscription and a `pending` payment. It refuses if the user already has a pending one (409) or if `termsVersionId` isn't the latest version (400) |
| F4, F5 Cash; PDF receipt reviewed | `payments.method`, `status`, `reviewedBy`, `reviewedAt`, `rejectReason`. The subscription becomes `active` only inside `POST /api/payments/:id/approve`, which a receptionist or admin calls. The upload route only stores the file. `receiptSha256` UK blocks the same PDF twice |
| F6 Lifecycle | Daily pg-boss job: `active` → `grace` after `endsOn`, then `grace` → `expired` after 3 working days counted from `settings.workingWeekdays` minus `holidays`. `subscription_extensions` moves `endsOn` (admin only). Termination sets `terminated` + reason |
| F7 Coworking live capacity, no seats | No seat table exists. A coworking check-in runs in one transaction: `SELECT … FROM settings WHERE id = 1 FOR UPDATE`, count open coworking visits, insert only if below `coworkingCapacity`, otherwise **409 "Coworking is full"**. `GET /api/availability` returns capacity / inside / free and no names |
| F8 Entrance QR, in/out from state | `/my-code` shows `HMAC(secret, userId + day + floor(now / 15s))`. `POST /api/scans` (scanner role only) checks the current and previous window, refuses a window ≤ `user.lastCodeWindow`, and ignores a scan within 60 s of `lastScanAt`. An open visit means check-out; no open visit means check-in. Entry needs an active subscription, a room reservation starting within 30 min, or an event registration today |
| F9 Purpose | `attendance.purpose`, chosen on check-in in the order room reservation → event → coworking. Only coworking visits count against capacity |
| F10 Emergency exit (to confirm) | `emergencyOutAt` / `emergencyBackAt` on the open visit, with a partial UK index `(userId, day) WHERE emergencyOutAt IS NOT NULL`, so it can happen once a day |
| F11 Manual attendance, audited | `attendance.source` = `manual` / `late_entry` and `createdBy`. Every correction is written to `attendance_changes` (field, old, new, reason, by, at) in the same transaction. Rows are never deleted |
| F12 Rooms, no overlap | `room_reservations` with `EXCLUDE USING gist (roomId WITH =, tstzrange(startsAt, endsAt) WITH &&) WHERE status IN ('pending_payment','confirmed')`. Postgres itself refuses a clash, and the API maps it to 409 |
| F13 Halls, equipment, rentals | `halls`, `hall_equipment (hallId, item)` UK, and `hall_rentals` with the same exclusion constraint for `approved`. `attendees ≤ halls.capacity` is checked on approval |
| F14 Events, guests without accounts | `events.capacity`; `event_registrations (eventId, phone)` UK. The event QR is a random 128-bit token; only `tokenHash` (UK) is stored. Registrations insert under a `FOR UPDATE` lock on the `events` row, so capacity holds for walk-ins too. `source` = online / desk / group / walk_in |
| F15 Receptionist is not admin | Hono middleware `requireRole('receptionist','admin')` on the desk, payment and attendance routes; admin-only routes for plans, terms, spaces, settings, refunds and extensions. Desk queries return `idNumber` masked to its last 4 digits |
| Receipt PDFs | Stored on a private Docker volume as `<uuid>.pdf` with a 5 MB limit. The first bytes must be `%PDF-`. `GET /api/payments/:id/receipt` checks owner or staff and sends `Content-Disposition: attachment` and `nosniff`. Included in the nightly encrypted backup |

**Why check-in works this way.** The organization has a QR scanner at the entrance and asked for a code valid for 15 seconds, with in or out decided by the system. The code on the phone is an HMAC, so no code table exists to leak. A screenshot is dead within 15 seconds, and a used window can't be replayed. The scanner is a browser page signed in with a `scanner` account that can call `POST /api/scans` and nothing else, so a stolen scanner reads no data. Event guests have no app to refresh a code, so they get a static per-event token instead. It is accepted at one event, once in and once out, and the scanner shows the name so reception can catch a forwarded code.

## 1. Diagram

```mermaid
%%{init: {'theme':'base','themeVariables':{'fontFamily':'Arial','background':'#FFFFFF','primaryColor':'#FFFFFF','primaryTextColor':'#000000','primaryBorderColor':'#000000','lineColor':'#000000','clusterBkg':'#FFFFFF','clusterBorder':'#000000','edgeLabelBackground':'#FFFFFF'},'themeCSS':'svg { background-color:#FFFFFF !important; } .cluster-label, .cluster-label span, .cluster-label p, .cluster text { color:#ED1C24 !important; fill:#ED1C24 !important; font-weight:bold; }'}}%%
flowchart TB
    subgraph USERS["Who uses it: a website, nothing to install"]
        direction LR
        U["User - phone
compare plans, subscribe
upload PDF receipt
my code, reserve a room"]
        R["Receptionist x2 - laptop
confirm cash, review PDFs
attendance, manual entries
event desk - not admin"]
        A["Admin - the manager
accounts, plans, regulations
rooms, halls, equipment
events, settings, reports"]
        GUEST["Event attendee
no account
registers online or at desk
gets an event QR"]
        ORG["Hall renter
individual or organization
rental request form"]
    end

    GATE["Entrance QR scanner
client's device at the door
browser on /scanner
device account: can only scan"]

    GOOGLE["Google sign-in"]
    EMAIL["Resend - free tier
confirm email, reset password
payment result, event QR"]

    subgraph VPS["Libyan Spider VPS Araneae - 2 vCPU, 4 GB - Tripoli, Libya - Docker Compose"]
        direction TB
        CADDY["Caddy
HTTPS for 360space.ly"]
        subgraph APP["Next.js website - TypeScript - Node.js"]
            direction LR
            PAGES["Pages - shadcn + TanStack Query
/plans /subscribe /my-code /rooms
/events /desk /attendance /admin /scanner"]
            AUTH["Better Auth
email, phone + password, Google
sign-ups are always role user
rate limited"]
            API["Hono API + Zod
400 bad input, 401/403 role
409 full, overlap, replayed code
201 created"]
            JOB["pg-boss jobs
03:00 encrypted backup to R2
closing time: close open visits
grace and expiry by working days"]
        end
        FILES["Receipt PDFs - private volume
5 MB, checked as real PDF
random names, served via API only"]
        subgraph PG["PostgreSQL 18 - Drizzle ORM + migrations"]
            direction LR
            T1["user, session, account
member_profiles - ID masked for reception"]
            T2["plans, terms_versions
terms_acceptances"]
            T3["subscriptions, extensions
payments, refunds, deposits"]
            T4["settings, holidays
coworking capacity ~28"]
            T5["rooms, room_reservations
halls, equipment, hall_rentals
EXCLUDE: no overlap"]
            T6["events
event_registrations"]
            T7["attendance
attendance_changes - audit"]
        end
    end

    R2["Cloudflare R2
encrypted dump + receipts
kept 14 days - free tier"]

    U -->|HTTPS| CADDY
    R -->|HTTPS| CADDY
    A -->|HTTPS| CADDY
    GUEST -->|HTTPS, no login| CADDY
    ORG -->|HTTPS, no login| CADDY
    U -.->|shows 15s code| GATE
    GUEST -.->|shows event QR| GATE
    GATE -->|HTTPS, scanned code| CADDY
    CADDY --> PAGES
    PAGES --> AUTH
    PAGES --> API
    AUTH <-->|OAuth| GOOGLE
    AUTH -->|emails| EMAIL
    API -->|payment result, event QR| EMAIL
    API -->|session and role| AUTH
    AUTH --> T1
    API --> T2
    API -->|approve or reject, reviewer logged| T3
    API -->|upload, view by owner and staff| FILES
    API -->|lock settings row, count, 409 if full| T4
    API -->|database refuses overlaps| T5
    API --> T6
    API -->|HMAC of user + day + 15s window, in or out from state| T7
    JOB -->|reads, closes, expires| PG
    JOB -->|age-encrypted upload| R2
    FILES -.->|in nightly backup| JOB

    classDef box fill:#FFFFFF,stroke:#000000,color:#000000,stroke-width:1.5px
    class U,R,A,GUEST,ORG,GATE,GOOGLE,EMAIL,CADDY,PAGES,AUTH,API,JOB,FILES,T1,T2,T3,T4,T5,T6,T7,R2 box
    style USERS fill:#FFFFFF,stroke:#000000,stroke-width:2px,color:#ED1C24
    style VPS fill:#FFFFFF,stroke:#000000,stroke-width:2px,color:#ED1C24
    style APP fill:#FAFAFA,stroke:#000000,stroke-width:1.5px,color:#ED1C24
    style PG fill:#FAFAFA,stroke:#000000,stroke-width:1.5px,color:#ED1C24
```

Group names are in Tanmia 360 red, and every box has a black border on a light background. Every request arrives over HTTPS through Caddy. Better Auth identifies the user and role, Hono + Zod checks the body and the role, and only then does Drizzle touch Postgres. Receipt PDFs sit on a private volume beside the database and are reached only through the API.

Three things leave the VPS:
- the Google sign-in handshake
- emails through Resend
- an encrypted backup file to R2.

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Next.js + TypeScript on Node.js (npm), shadcn on Base UI + TanStack Query | Libyan Spider VPS, Docker Compose | The organization asked for a website. One codebase serves users, reception, admin, event guests and the scanner page, mobile-first |
| Hono API + Zod | Same container | Every body and query is parsed by Zod first. The status codes are 400 bad input, 401/403 wrong role, 409 for full / overlap / replayed code / duplicate receipt, and 201 created |
| Better Auth (email, phone number, Google, admin plugin) | Same container | scrypt hashes, httpOnly cookie sessions and a built-in rate limiter. Roles are `user`, `receptionist`, `admin` and `scanner`. Phone uses phone + password; SMS codes are a later, paid option |
| Resend | Outside service | Sign-up confirmation, password reset, payment result and the event QR copy. The free tier is 100 emails a day, so the event QR page is the main channel and email is a copy |
| PostgreSQL 18 + Drizzle ORM | Same VPS, own container, port not exposed | `FOR UPDATE` row locks keep coworking under capacity. `EXCLUDE USING gist` (with `btree_gist`) makes room and hall clashes impossible at the database level. Drizzle migrations keep every schema change in git |
| pg-boss | Inside Postgres, no Redis | Jobs: the 03:00 backup, closing open visits at closing time, grace and expiry by working days, expiring unpaid cash requests after 7 days |
| Private file volume | Same VPS | Receipt PDFs stay in Libya with the rest of the data, and the nightly backup includes them |
| Caddy | Same VPS | Automatic HTTPS for `360space.ly`. Only ports 80 and 443 are open |
| Cloudflare R2 | Off the VPS | The off-site copy, encrypted with `age` before upload. The private key stays offline with the manager |

**Id type.** App tables use `uuid` (`gen_random_uuid()`), because reservation, payment and receipt ids appear in URLs and must not be guessable. The Better Auth tables use `text` ids, so foreign keys to `user.id` are `text`.

## 3. Data

```mermaid
%%{init: {'theme':'base','themeVariables':{'fontFamily':'Arial','background':'#FFFFFF','primaryColor':'#ED1C24','primaryTextColor':'#000000','primaryBorderColor':'#000000','lineColor':'#000000','secondaryColor':'#FFFFFF','tertiaryColor':'#FFFFFF','attributeBackgroundColorOdd':'#FFFFFF','attributeBackgroundColorEven':'#FFFFFF','edgeLabelBackground':'#FFFFFF'},'themeCSS':'svg { background-color:#FFFFFF !important; } .row-rect-odd path, .row-rect-even path, .row-rect-odd rect, .row-rect-even rect, .row-rect-odd, .row-rect-even { fill:#FFFFFF !important; stroke:#000000 !important; } .er.attributeBoxOdd, .er.attributeBoxEven { fill:#FFFFFF !important; stroke:#000000 !important; } .row-rect-odd span, .row-rect-even span, .row-rect-odd p, .row-rect-even p { color:#000000 !important; } .entityLabel, .er.entityLabel, .label.name, .label.name span, .label.name p, .label.name div { fill:#FFFFFF !important; color:#FFFFFF !important; font-weight:bold; }'}}%%
erDiagram
    user ||--o{ session : "has"
    user ||--o{ account : "signs in with"
    user ||--o| member_profiles : "contract details"
    terms_versions ||--o{ terms_acceptances : "accepted as"
    user ||--o{ terms_acceptances : "accepts"
    user ||--o{ subscriptions : "holds"
    plans ||--o{ subscriptions : "sold as"
    subscriptions ||--o{ subscription_extensions : "extended by"
    subscriptions ||--o{ payments : "paid by"
    room_reservations ||--o{ payments : "paid by"
    payments ||--o{ refunds : "refunded by"
    user ||--o{ deposits : "pays"
    rooms ||--o{ room_reservations : "reserved as"
    user ||--o{ room_reservations : "owns"
    halls ||--o{ hall_equipment : "has"
    halls ||--o{ hall_rentals : "rented as"
    halls ||--o{ events : "hosts"
    events ||--o{ event_registrations : "registers"
    user ||--o{ attendance : "visits"
    attendance ||--o{ attendance_changes : "corrected by"

    user {
        text id PK "Better Auth id"
        text email UK
        text phoneNumber UK "phone sign-in"
        boolean emailVerified
        boolean phoneVerified "checked at the desk"
        text name
        text role "user, receptionist, admin, scanner"
        boolean banned "deactivated, never deleted"
        bigint lastCodeWindow "used QR can't be replayed"
        timestamptz lastScanAt "60s double-scan guard"
    }
    session {
        text id PK
        text token UK
        text userId FK
        timestamptz expiresAt
    }
    account {
        text id PK
        text userId FK
        text providerId UK "credential or google"
        text accountId UK "unique with providerId"
        text password "scrypt hash"
    }
    verification {
        text id PK
        text identifier
        text value "hashed token"
        timestamptz expiresAt
    }
    member_profiles {
        text userId PK,FK
        text fullName
        text nationality
        text idNumber UK "receptionist sees last 4"
        date birthDate
        text guardianName "minors only"
        text guardianPhone
        text guardianIdNumber
    }
    terms_versions {
        uuid id PK
        integer version UK
        text body "regulations text"
        timestamptz publishedAt
    }
    terms_acceptances {
        uuid id PK
        text userId FK,UK "unique with termsVersionId"
        uuid termsVersionId FK,UK
        timestamptz acceptedAt
    }
    plans {
        uuid id PK
        text name UK "set by admin"
        text period "month or day"
        numeric price "LYD, 0 or more"
        boolean internet
        integer meetingMinutes
        integer printingPages
        boolean lockerIncluded
        boolean depositRequired
        boolean active
    }
    subscriptions {
        uuid id PK
        text userId FK
        uuid planId FK
        uuid termsVersionId FK "accepted for this request"
        numeric priceAtSale
        date startsOn "set on activation"
        date endsOn
        text status "pending_payment, active, grace, expired, cancelled, terminated"
        boolean paperSigned
        text activatedBy FK "receptionist"
        text terminationReason
    }
    subscription_extensions {
        uuid id PK
        uuid subscriptionId FK
        integer days "above 0"
        text reason "closure or force majeure"
        text createdBy FK "admin"
    }
    payments {
        uuid id PK
        uuid subscriptionId FK "or reservation, exactly one"
        uuid roomReservationId FK
        numeric amount "above 0"
        text method "cash, bank_transfer"
        text status "pending, approved, rejected, expired, cancelled"
        text receiptFileKey "private PDF, transfer only"
        text receiptSha256 UK "same PDF can't be reused"
        text reviewedBy FK "receptionist or admin"
        timestamptz reviewedAt
        text rejectReason "required if rejected"
    }
    refunds {
        uuid id PK
        uuid paymentId FK
        numeric amount "total at most the payment"
        text reason
        text issuedBy FK "admin"
    }
    deposits {
        uuid id PK
        text userId FK
        numeric amount
        text lockerNumber
        text cards
        timestamptz returnedAt
        text recordedBy FK
    }
    settings {
        integer id PK "single row"
        integer coworkingCapacity "about 28"
        time opensAt
        time closesAt
        text workingWeekdays
    }
    holidays {
        date day PK
        text name
    }
    rooms {
        uuid id PK
        text name UK
        integer capacity
        text details
        boolean active
    }
    room_reservations {
        uuid id PK
        uuid roomId FK "no overlap: EXCLUDE gist"
        text userId FK "owner"
        timestamptz startsAt
        timestamptz endsAt "after startsAt"
        text status "pending_payment, confirmed, cancelled, no_show, completed"
        text createdBy FK
    }
    halls {
        uuid id PK
        text name UK
        integer capacity
        text facilities
        boolean active
    }
    hall_equipment {
        uuid id PK
        uuid hallId FK,UK "unique with item"
        text item UK "TV, projector"
        integer quantity
    }
    hall_rentals {
        uuid id PK
        uuid hallId FK "approved: no overlap, EXCLUDE"
        text renterType "individual or organization"
        text renterName
        text contactPhone
        timestamptz startsAt
        timestamptz endsAt
        integer attendees "at most hall capacity"
        text status "pending, approved, rejected, cancelled"
        text decidedBy FK
    }
    events {
        uuid id PK
        uuid hallId FK "nullable"
        text title
        timestamptz startsAt
        timestamptz endsAt
        integer capacity
        boolean trackCheckout
    }
    event_registrations {
        uuid id PK
        uuid eventId FK,UK "unique with phone"
        text phone UK
        text name
        text email "optional, QR copy"
        text organization "group lists"
        text userId FK "if signed in"
        text tokenHash UK "event QR, hashed"
        text source "online, desk, group, walk_in"
        timestamptz checkedInAt
        timestamptz checkedOutAt
        text createdBy FK
    }
    attendance {
        uuid id PK
        text userId FK,UK "one open visit per person"
        date day
        text purpose "coworking, private_room, event, other"
        timestamptz checkedInAt
        timestamptz checkedOutAt "NULL = inside"
        timestamptz emergencyOutAt "once a day"
        timestamptz emergencyBackAt
        text source "qr, manual, late_entry"
        text createdBy FK "receptionist if manual"
        boolean closedBySystem
    }
    attendance_changes {
        uuid id PK
        uuid attendanceId FK
        text field
        text oldValue
        text newValue
        text reason "required"
        text changedBy FK
        timestamptz changedAt
    }
```

PK is the primary key, UK a UNIQUE constraint, and FK a foreign key. Several UKs span two columns:
- `account (providerId, accountId)`
- `terms_acceptances (userId, termsVersionId)`
- `hall_equipment (hallId, item)`
- `event_registrations (eventId, phone)`.

`attendance.userId` is a *partial* UK (`WHERE checkedOutAt IS NULL`), so each person has at most one open visit.

| Table | Who writes it | The rule it holds |
|---|---|---|
| `user` / `session` / `account` / `verification` | Better Auth; the admin creates staff and scanner accounts | `email` UK, `phoneNumber` UK. `role` is never accepted from the client. Accounts are banned, never deleted |
| `member_profiles` | User (request form); admin edits | `idNumber` UK. Full value on admin routes only. Guardian fields are required by Zod when `birthDate` makes the person under 18 |
| `terms_versions` / `terms_acceptances` | Admin publishes; user accepts | A published version is never edited; a change is a new version. An acceptance stores the version and `acceptedAt` |
| `plans` | Admin | `name` UK; price and allowances CHECK ≥ 0. Turned off with `active`, never deleted |
| `subscriptions` / `subscription_extensions` | User requests; receptionist activates; admin extends or terminates | `active` only through payment approval. `endsOn ≥ startsOn`. An extension has `days > 0` and a reason |
| `payments` / `refunds` | User (pending), receptionist or admin (approve/reject), admin (refund) | Exactly one of `subscriptionId` / `roomReservationId` (CHECK). `rejectReason` is required when rejected. `reviewedBy` is set exactly when approved or rejected. Total refunds ≤ the payment |
| `deposits` | Receptionist or admin | `amount > 0`; `returnedAt` is set once |
| `settings` / `holidays` | Admin | One settings row (`id = 1`), `coworkingCapacity > 0`, locked during coworking check-in |
| `rooms` / `room_reservations` | User, receptionist | `endsAt > startsAt`; EXCLUDE no overlap for active statuses |
| `halls` / `hall_equipment` / `hall_rentals` | Admin; public request form | EXCLUDE no overlap for `approved`; attendees ≤ capacity |
| `events` / `event_registrations` | Admin; guests (form), receptionist (desk, group, walk-in) | `(eventId, phone)` UK; count < capacity under the event row lock; `checkedInAt` and `checkedOutAt` written once (`WHERE … IS NULL`) |
| `attendance` / `attendance_changes` | Scanner, receptionist, closing job | One open visit per person. `checkedOutAt ≥ checkedInAt`. Emergency once a day. Every manual change is logged with old and new values |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Libyan Spider Linux VPS "Araneae" (2 vCPU, 4 GB RAM, 40 GB SSD), 245 LYD per quarter | 1 | 245 (first quarter) | 82 | https://libyanspider.com/virtual-private-servers/ |
| Domain `360space.ly` | 1 | 0 | 0 | Already registered for the client at https://360space.ly; renewal is their existing bill |
| Resend email | 1 | 0 | 0 | Free plan: 3,000 a month, 100 a day: https://resend.com/pricing |
| Cloudflare R2: 14 encrypted dumps plus receipts, well under 10 GB | 1 | 0 | 0 | Free tier, 10 GB-month: https://developers.cloudflare.com/r2/pricing/ |
| Google sign-in | 1 | 0 | 0 | No fee: https://developers.google.com/identity/gsi/web/guides/overview |
| Entrance QR scanner | 1 | 0 | 0 | The organization's own device |
| SMS one-time codes | 0 | 0 | 0 | Not in v1. If the organization chooses SMS, it is a new monthly cost to quote |
| **Total** | | **245** | **82** | |

This is inside the 5,000 LYD build and 200 LYD per month budgets. Receipt PDFs (at most 5 MB, usually under 1 MB) fit easily on the 40 GB disk for years. I picked Araneae (4 GB) over Opiliones+ (2 GB, about 57 LYD a month), because Next.js, Postgres and the nightly dump together are tight in 2 GB.

## 5. When it fails

The internet at the entrance drops during the morning rush:
- **Scans can't reach the server,** so the scanner shows "No connection". There is no offline scanning: a code checked offline can't be protected against replay.
- **Reception takes over.** On a phone with mobile data they open `/attendance` and check people in by hand. That uses the same capacity lock and the same one-open-visit rule, with `source = 'manual'` and their name in `createdBy`.
- **If the whole system is down,** reception writes a paper sheet. Later the entries are typed in with `source = 'late_entry'`, each with a reason in `attendance_changes`.
- **No bookings or payments are touched.** The manager loses only the proof that those people stood at the scanner.

If the nightly backup fails, pg-boss retries it twice, and `/admin` shows a red "Last good backup: <date>" banner until it succeeds.

## 6. Not built

**Postgres row-level security (`CREATE POLICY` per role).** I considered it because ID numbers, minors' guardian details and attendance times are stored. I left it out:
- The app reaches Postgres with one service login.
- The database port is closed to the internet.
- Every query already passes Hono's role check.

RLS defends against people connecting to the database directly with their own logins, which nobody does here. It would be a second permission system to keep in step. The real exposures are the receipt files, the backups and the receptionist screens. Private storage, encryption, masked ID numbers and the audit log cover those.

## 7. Overruled

My agent first modelled coworking as a `spaces` table with one row per desk, and check-in tied to a desk booking, because the first brief mentioned booking desks. I removed it:
- The organization said users must **not** choose a seat.
- The contract grants use "without allocating a specific place".

A seat table would have invited seat maps, no-shows and cancellation rules nobody asked for. Coworking is now one number, `settings.coworkingCapacity`, and a count of open coworking visits under a row lock. That is simpler, and it still guarantees capacity is never exceeded. Private rooms and halls, which *are* booked by time, got their own tables with database-level overlap constraints.
