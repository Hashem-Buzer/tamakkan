# 360 Space: daniaelsalmi-blip

## 0. What my PRD adds

Every feature in my Day 3 PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| Four plans from the client's contract: Pro 500, Advanced 750, Ultimate 900 LYD/month, Daily 50 LYD | `plans` table (price, quotas, locker flag), written by the manager on `/admin/plans`; never hard-coded. `subscriptions.planId` + price and quota snapshots, so a later price change never rewrites a paid month |
| Meeting-room hours per plan (Pro 0, Advanced 5 h, Ultimate 20 h), no rollover | `usage_ledger` rows (`grant`, `consume`, `refund`, `expire`). Server rule: hours are consumed when the room booking is confirmed, refunded if cancelled 2 h or more before the start, granted on `subscriptions.startsOn` (renewal date, not the 1st). The system counts them, never a person |
| Printing quota (15 / 45 / 80 pages) | Same `usage_ledger`, `resource = print_pages`; reception records pages on `/reception/print` |
| Meeting rooms booked by the hour | `bookings.startTime` / `endTime`; PostgreSQL exclusion constraint: no two active bookings of the same room overlap |
| Exit tracking ("who came each day" and when they left) | `check_ins.checkedOutAt`, `checkoutMethod`; nightly job closes open visits at closing time (`autoCheckedOut = true`) |
| No-show release | Scheduled job: desk booking not checked in 1 h after opening, or room booking 15 min after start → `bookings.status = no_show`, space freed |
| Rotating QR check-in for subscribers (the check-in method) | `user.qrSecret` (encrypted). The phone shows a new code every 15 seconds on `/my-bookings` (TOTP, works on weak internet); reception scans it with the laptop webcam on `/reception`. Server rule: accept the current 15-second step ±1 only, and each code once (`qr_nonces`). Fallback: search by name or phone |
| Staff clock-in on the face device 360 Space already owns | `staff_attendance` (method `face_device` or `pin`, `deviceEventId` unique). The device matches faces itself and sends clock events to `POST /api/staff-attendance/device`; no face data is stored in our database. PIN at reception if the device is down |
| 28 individual seats | 28 `spaces` rows with `kind = seat`, `capacity = 1`, entered by the manager; `unique(spaceId, date)` lets each seat be booked once a day |
| ID number, and who sees it | `user.idNumber` encrypted (AES-256-GCM, key outside the DB), `user.idLast4` for display, `user.idNumberHash` to catch duplicates. Server rule: subscriber sees own; reception sees last 4 digits only; floor supervisor never; manager sees full, and each reveal writes `audit_log` |
| Signing the two contract documents before the subscription starts (main contract + services annex) | `contract_versions.kind` (`main_contract` or `services_annex`); one `contracts` row per signed document with signature image, typed name, ID last 4, time and IP; manager countersigns for 360 Space (`countersignedBy`). Server rule: a subscription becomes `active` only when both documents are signed, countersigned and fully paid; until then `/book` refuses |
| Guardian signature for minors (contract, article 3) | `contracts.guardianName`, `guardianSignatureKey`; required when the subscriber is under 18 |
| Renewal: unpaid 3 working days after expiry ends the contract (article 2) | Nightly job sets `subscriptions.status = cancelled` 3 working days after `paidUntil` if no payment; working days come from `settings` |
| Outage over 5 working days, or force majeure over 7 (articles 2 and 7) | `outages` (cause, working days, action); the manager picks extend or pro-rated refund for an outage, extend only for force majeure; extensions add days to `paidUntil` |
| Refundable deposit for locker and cards (Advanced, Ultimate) | `deposits` (amount, paid, refunded after clearance by `clearedBy`) |
| Locker items after the contract ends: notice, 7 days, abandoned at 30 | Job sends notices on day 0, 7 and 30; `lockers.endsAt` |
| Visitors: the subscriber tells reception and answers for them (article 3) | `visitors` (host subscriber, name, arrival, recorded by reception) |
| Immediate termination with no refund for serious violations (article 6) | `incidents.category = serious` + manager approval ends the subscription with no refund |
| Lockers for Advanced and Ultimate | `lockers` (one per person, ends with the subscription); server rule refuses Pro and Daily |
| Payments recorded at reception, with receipts | `payments` (`method` cash or card_pos, sequential `receiptNumber`, `recordedBy`); only the manager can void |
| Floor supervisor: warnings, suspension, ban, one appeal | `incidents` (action, approvedBy, appeal fields); role `floor_supervisor` in `user.role`; only the manager approves a suspension or ban |
| Admin control over spaces | `spaces.active` (deactivate, never delete); server rule: deactivating a space with future bookings forces the manager to move or cancel each one; capacity can't drop below a future booking's attendees |
| In-app and email notifications, Arabic and English | `notifications` table + Resend email; `user.language` |
| Opening hours and other settings the manager can change | `settings` (key/value), never constants in code |

## 1. Diagram

```mermaid
flowchart TB
    subgraph PEOPLE["People: a browser on a phone or laptop, nothing to install"]
        direction LR
        SUB["Subscriber · phone<br/>signs contract + annex, books a seat or room<br/>shows a QR that changes every 15 s"]
        REC["Receptionist · front-desk laptop<br/>scans the QR to check in<br/>records payment · logs visitors"]
        FS["Floor supervisor · phone<br/>logs a noise incident<br/>gives a warning"]
        MGR["Manager · laptop<br/>adds spaces, plans, subscribers<br/>countersigns contracts · approves bans"]
    end

    FACE["Face-recognition attendance device<br/>already owned by 360 Space<br/>staff clock in and out · matches faces itself"]

    subgraph DO["DigitalOcean droplet · Basic 2 GB · Frankfurt"]
        direction TB
        CADDY["Caddy<br/>HTTPS certificate for 360space.ly"]
        subgraph APP["One Node.js app · TypeScript"]
            direction LR
            UI["Pages · Arabic RTL and English<br/>/book · /my-bookings<br/>/reception · /admin"]
            API["REST API + Zod checks<br/>bookings · check-ins<br/>payments · spaces"]
            AUTH["Better Auth<br/>phone + password<br/>roles: subscriber, reception,<br/>floor_supervisor, admin"]
            JOBS["Scheduled jobs<br/>no-show release · auto check-out<br/>end unpaid after 3 working days<br/>locker notices · nightly backup"]
        end
        SCANS["Private folder<br/>signatures and signed contract scans"]
        subgraph DB["PostgreSQL"]
            direction LR
            D1["people<br/>user · session · account"]
            D2["money and plans<br/>plans · subscriptions<br/>payments · usage_ledger"]
            D3["spaces and bookings<br/>28 seats + rooms · bookings<br/>check_ins · qr_nonces"]
            D4["contracts and records<br/>contract_versions · contracts<br/>deposits · lockers · visitors<br/>incidents · outages · audit_log<br/>notifications · settings"]
            D5["staff<br/>staff_attendance"]
        end
    end

    B2["Backblaze B2<br/>encrypted nightly copy<br/>first 10 GB free"]
    MAIL["Resend<br/>booking and receipt emails<br/>free up to 3,000 a month"]

    PEOPLE -- "HTTPS" --> CADDY
    CADDY -- "forwards" --> UI
    UI -- "calls" --> API
    API -- "who is this, what role?" --> AUTH
    AUTH -- "sessions" --> D1
    API -- "one transaction: lock the space,<br/>check capacity and overlap, insert<br/>taken → 409" --> D3
    API -- "quota and payment rows" --> D2
    API -- "contract signed? countersigned? paid?<br/>only then active · ID reveal logged" --> D4
    FACE -- "clock events, shared secret<br/>POST /api/staff-attendance/device" --> API
    API -- "one row per event, deviceEventId unique" --> D5
    API -- "signature images, 5-minute signed link" --> SCANS
    JOBS -- "every 5 min and at closing" --> D3
    JOBS -- "pg_dump every night" --> B2
    API -- "send email" --> MAIL
```

**Why this check-in fits this desk.** Two receptionists, one laptop, 28 seats and about 60 bookings on a busy day.

- **Subscribers: a QR that changes every 15 seconds.** The phone makes each code from the subscriber's own secret (`user.qrSecret`, the same idea as an authenticator app), so it keeps working on weak internet. The server accepts only the current 15-second step and one step either side, and each code once (`qr_nonces`), so a screenshot or a forwarded photo is useless within seconds. The laptop's webcam reads it in about two seconds and shows the booking, plan, contract status, remaining room hours and payment status on one card. If a phone is dead, the receptionist searches by name or phone, and `check_ins.method` records which way was used. No hardware to buy.
- **Staff: the face-recognition device 360 Space already owns.** It matches faces on the device itself, so our database stores no face data, only clock events in `staff_attendance`. Integration, simplest first: the device pushes events to `POST /api/staff-attendance/device` with a shared secret; if it can't push, the server pulls events over the local network every few minutes; if neither, the manager uploads the device's CSV export. `deviceEventId` is unique, so an event is never saved twice. If the device is down, staff clock in with a PIN at reception.

A manual list alone is how the double-booking happened.

**Before the first booking: the two signatures.** The subscriber reads and signs the client's **main contract** (8 articles) and its **services annex** (the plans) on the phone, one signature each. The manager countersigns for 360 Space, reception records the full payment, and only then does the subscription turn `active` and `/book` open, as article 2 says ("the subscription is not activated until full payment"). Each signed document can be printed as a PDF in two original copies (article 8).

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Web server | Caddy, on the droplet | Gets and renews the HTTPS certificate on its own |
| App (pages + REST API + jobs) | One Node.js process, TypeScript, on the droplet | One deploy, one log; about 120 users don't need more |
| Validation | Zod, inside the API | The same rules check every request, whoever sends it |
| Login and roles | Better Auth (phoneNumber + admin plugins) | Phone and password with no SMS cost; roles and bans built in |
| Database | PostgreSQL with `btree_gist`, on the droplet | Exclusion constraints stop overlapping room bookings in the database itself, not only in the UI |
| File storage | Private folder on the droplet, never served directly | Contract scans hold the ID number |
| Backups | Nightly encrypted `pg_dump` to Backblaze B2 | The only copy must not live on the same disk |
| Email | Resend free plan | About 60 bookings a day stays under the 100-a-day limit; no SMS |
| Subscriber QR | Rotating TOTP code (15-second steps) on the phone; browser camera API + open-source QR library at reception | No hardware to buy; a screenshot stops working within seconds |
| Staff attendance | 360 Space's existing face-recognition device, sending events to the API | Already owned; matches faces on the device, so we store no face data |
| Contract signing | Signature pad in the browser (open-source), PDF of each signed document | The client's paper contract becomes a step before the first booking |

Open question for the client: the face device's brand and model, and whether it can push events, be read over the network, or only export CSV. That picks one of the three integration paths in section 1.
| Server | DigitalOcean Basic droplet, 1 vCPU, 2 GB, 50 GB SSD | Fixed monthly price in dollars, fits the 200 LYD limit |

## 3. Data

The trainer's 7 tables are kept with their columns; every other table or column comes from my PRD. Spaces, capacities, plans, subscribers and opening hours are rows the admin enters, never values in the code.

```mermaid
erDiagram
    user ||--o{ session : "logs in"
    user ||--o{ account : "password lives in"
    user ||--o{ subscriptions : "pays for"
    user |o--o{ subscriptions : "recorded by"
    user ||--o{ bookings : "makes"
    spaces ||--o{ bookings : "is booked in"
    bookings ||--o| check_ins : "checked in once"
    user ||--o{ check_ins : "staff who checked in"

    plans ||--o{ subscriptions : "is sold as"
    subscriptions |o--o| subscriptions : "renews"
    subscriptions ||--o{ bookings : "entitles"
    subscriptions ||--o{ usage_ledger : "counts quota in"
    bookings |o--o{ usage_ledger : "uses room hours"
    payments |o--o{ usage_ledger : "pays for extra"
    user |o--o| lockers : "holds"
    subscriptions |o--o| lockers : "includes"
    user ||--o{ contracts : "signs"
    contract_versions ||--o{ contracts : "is accepted as"
    subscriptions |o--o{ contracts : "is signed for"
    user ||--o{ contract_versions : "publishes"
    user ||--o{ payments : "pays"
    subscriptions |o--o{ payments : "is paid by"
    bookings |o--o{ payments : "is paid by"
    user ||--o{ incidents : "is reported in"
    user ||--o{ incidents : "reports"
    user ||--o{ audit_log : "acted"
    user ||--o{ notifications : "receives"
    user ||--o{ qr_nonces : "scanned"
    user ||--o{ settings : "last changed"
    user ||--o{ deposits : "leaves"
    subscriptions |o--o{ deposits : "secures"
    user ||--o{ visitors : "hosts"
    user ||--o{ staff_attendance : "clocks in"
    user ||--o{ outages : "records"

    user {
        text id PK "Better Auth id"
        text name "full name as on the ID"
        text phoneNumber UK "Better Auth phoneNumber plugin"
        text role "subscriber reception floor_supervisor admin"
        boolean banned "admin plugin, true only when a ban is final"
        timestamp createdAt
        boolean phoneNumberVerified "NEW set by reception at first visit"
        text email UK "NEW Better Auth core, notifications"
        boolean emailVerified "NEW Better Auth core"
        text image "NEW Better Auth core, always null"
        text banReason "NEW admin plugin"
        timestamp banExpires "NEW admin plugin, null means permanent"
        text idType "NEW national_number or passport"
        text idNumber "NEW encrypted, manager only"
        text idNumberHash UK "NEW HMAC, find duplicates without decrypting"
        text idLast4 "NEW masked display"
        text language "NEW ar or en"
        text qrSecret "NEW encrypted, makes the 15-second QR"
        date birthDate "NEW under 18 needs a guardian signature"
        timestamp updatedAt "NEW Better Auth core"
    }
    session {
        text id PK
        text userId FK "who is logged in"
        text token UK "session cookie, HttpOnly"
        timestamp expiresAt "subscribers 30 days, staff 12 h"
        text ipAddress "NEW"
        text userAgent "NEW"
        text impersonatedBy FK "NEW admin plugin, unused"
        timestamp createdAt "NEW"
        timestamp updatedAt "NEW"
    }
    account {
        text id PK
        text userId FK
        text providerId "credential, phone plus password"
        text password "hash, never the password"
        text accountId "NEW equals userId for credential"
        timestamp createdAt "NEW"
        timestamp updatedAt "NEW"
    }
    subscriptions {
        uuid id PK
        text userId FK "the subscriber"
        text plan "snapshot of plans.code"
        date paidUntil "last covered day"
        text recordedBy FK "receptionist who took the cash, null if online"
        timestamp createdAt
        uuid planId FK "NEW source of truth"
        date startsOn "NEW cycle start, quota reset"
        text status "NEW pending_payment active expired cancelled"
        integer price "NEW snapshot in dirhams"
        integer printPagesQuota "NEW snapshot"
        integer roomHoursQuota "NEW snapshot"
        boolean lockerIncluded "NEW snapshot"
        text changeType "NEW new renewal upgrade downgrade"
        uuid previousId FK "NEW the subscription it renews"
    }
    spaces {
        uuid id PK
        text name UK "set by the admin, unique"
        text kind "seat, desk or meeting_room"
        integer capacity "set by the admin, above 0, desk is 1"
        boolean active "hide without deleting"
        text zone "NEW area label"
        boolean monthlyBookable "NEW desk can be booked monthly"
        integer mapX "NEW optional desk map"
        integer mapY "NEW optional desk map"
        timestamp createdAt "NEW"
        timestamp updatedAt "NEW"
    }
    bookings {
        uuid id PK
        uuid spaceId FK "which desk, seat area or room"
        text userId FK "who the booking is for"
        date date "unique per desk per day"
        timestamp createdAt
        text kind "NEW copy of spaces.kind for constraints"
        timestamp startTime "NEW rooms only"
        timestamp endTime "NEW rooms only, no overlap per room"
        text status "NEW booked checked_in cancelled no_show"
        integer attendees "NEW rooms, not above capacity"
        uuid seriesId "NEW monthly desk series"
        uuid subscriptionId FK "NEW entitlement"
        text createdBy FK "NEW subscriber, reception or admin"
        text cancelledBy FK "NEW null when system cancels"
        text cancelReason "NEW required when admin cancels"
        integer amountDue "NEW paid room hours in dirhams"
        timestamp updatedAt "NEW"
    }
    check_ins {
        uuid id PK
        uuid bookingId FK, UK "unique: one check-in per booking"
        text staffId FK "staff who checked in"
        text method "qr or manual_search"
        timestamp checkedInAt
        timestamp checkedOutAt "NEW exit tracking"
        text checkoutMethod "NEW qr reception auto"
        boolean autoCheckedOut "NEW closed at closing time"
        text checkedOutBy FK "NEW staff who recorded the exit"
    }
    verification {
        text id PK "NEW Better Auth table"
        text identifier "email or purpose"
        text value "token"
        timestamp expiresAt "email link expiry"
        timestamp createdAt
        timestamp updatedAt
    }
    plans {
        uuid id PK "NEW table"
        text code UK "PRO ADVANCED ULTIMATE DAILY"
        text nameAr
        text nameEn
        integer price "dirhams, 500 LYD is 500000"
        text period "month or day"
        integer internetMbps "display only"
        integer wifiDevices "display only, null means unlimited"
        integer printPagesQuota "15 45 80 0"
        integer roomHoursQuota "0 5 20 0"
        boolean lockerIncluded "Advanced and Ultimate"
        boolean active "hidden from sale, never deleted"
        timestamp createdAt
        timestamp updatedAt
    }
    usage_ledger {
        uuid id PK "NEW table, append-only"
        uuid subscriptionId FK "cycle the row belongs to"
        text userId FK
        text resource "room_minutes or print_pages"
        text entryType "grant consume refund expire adjust"
        integer quantity "signed, balance is the sum"
        integer paidQuantity "part beyond the free quota"
        uuid bookingId FK "room rows"
        uuid paymentId FK "when the extra is paid"
        text reason "required for adjust"
        text createdBy FK "null means system"
        timestamp createdAt
    }
    lockers {
        uuid id PK "NEW table"
        text code UK "for example L-07"
        text zone
        boolean active "false when out of order"
        text userId FK, UK "one locker per person"
        uuid subscriptionId FK "locker ends with it"
        timestamp assignedAt
        date endsAt "paidUntil plus 3 days"
        timestamp rulesAcceptedAt "locker rules accepted"
        text assignedBy FK "receptionist"
    }
    contract_versions {
        uuid id PK "NEW table"
        text version UK "for example 2026-12"
        text kind "main_contract or services_annex"
        text bodyAr
        text bodyEn
        date effectiveFrom
        text createdBy FK "manager"
        timestamp createdAt
    }
    contracts {
        uuid id PK "NEW table"
        text userId FK "who accepted"
        uuid contractVersionId FK "exact text signed, main or annex"
        uuid subscriptionId FK
        timestamp acceptedAt
        text acceptedIp
        text typedName "name as on the ID"
        text idLast4 "ID number last 4 digits"
        text signatureKey "signature image, private"
        text guardianName "minors only"
        text guardianSignatureKey "minors only, guarantor"
        text countersignedBy FK "manager, for 360 Space"
        timestamp countersignedAt
        text scanFileKey "signed paper scan, private"
        timestamp scanUploadedAt
        text scanUploadedBy FK "receptionist, upload only"
        timestamp scanErasedAt "erased 12 months after leaving"
    }
    payments {
        uuid id PK "NEW table"
        text userId FK "payer"
        uuid subscriptionId FK
        uuid bookingId FK "paid room hours or daily pass"
        text type "payment or refund"
        text purpose "subscription daily_pass room_hours print_pages upgrade"
        integer amount "dirhams, above 0"
        text method "cash card_pos online"
        text status "pending paid failed expired void"
        text receiptNumber UK "sequential"
        text posReference
        text gatewayReference
        text idempotencyKey UK "online callback applied once"
        text recordedBy FK "receptionist, null if online"
        text approvedBy FK "manager, if below list price"
        text voidReason
        text voidedBy FK "manager only"
        timestamp paidAt
        timestamp createdAt
    }
    incidents {
        uuid id PK "NEW table"
        text userId FK "person concerned"
        text reportedBy FK "floor supervisor or manager"
        text category "noise phone_call food damage behaviour other"
        text note
        timestamp occurredAt
        text action "none warning suspension ban"
        text actionStatus "requested active rejected lifted expired"
        timestamp startsAt
        timestamp endsAt "null for a permanent ban"
        text approvedBy FK "manager approves suspension and ban"
        timestamp approvedAt
        text appealText "one appeal within 7 days"
        timestamp appealAt
        text appealDecision "upheld overturned reduced"
        text appealDecidedBy FK "manager"
        timestamp appealDecidedAt
        timestamp createdAt
    }
    audit_log {
        bigint id PK "NEW table, append-only"
        text actorId FK "null means system job"
        text actorRole
        text action "space.deactivate, booking.move, id.reveal"
        text entity "table name"
        text entityId
        jsonb before "never holds the ID number"
        jsonb after
        text reason "required for admin changes"
        text ip
        timestamp createdAt
    }
    notifications {
        uuid id PK "NEW table"
        text userId FK
        text type "N-01 to N-26"
        text title "in the user language"
        text body
        jsonb data
        timestamp readAt
        timestamp emailSentAt
        integer emailAttempts "max 3"
        timestamp createdAt
    }
    settings {
        text key PK "NEW table, for example openingHours"
        jsonb value
        text updatedBy FK "manager"
        timestamp updatedAt
    }
    deposits {
        uuid id PK "NEW table"
        text userId FK
        uuid subscriptionId FK
        text item "locker or cards"
        integer amount "dirhams, refundable"
        timestamp paidAt
        timestamp refundedAt "after clearance"
        text clearedBy FK "receptionist"
    }
    outages {
        uuid id PK "NEW table"
        date startsOn
        date endsOn
        integer workingDays
        text cause "360_space or force_majeure"
        text action "extend or refund"
        text recordedBy FK "manager"
        timestamp createdAt
    }
    visitors {
        uuid id PK "NEW table"
        text hostUserId FK "subscriber responsible"
        text name
        timestamp arrivedAt
        text recordedBy FK "receptionist"
    }
    staff_attendance {
        uuid id PK "NEW table"
        text staffId FK
        timestamp clockInAt
        timestamp clockOutAt
        text method "face_device or pin"
        text deviceEventId UK "same device event never saved twice"
    }
    qr_nonces {
        text nonce PK "NEW table, QR used once"
        text userId FK
        timestamp usedAt
        timestamp expiresAt "deleted after expiry"
    }
```

| Table | Who writes it | The rule it holds |
|---|---|---|
| `user` | Better Auth; manager (role, ban); subscriber (own profile) | One account per phone number (`phoneNumber` UK) and per ID number (`idNumberHash` UK); ID number only stored encrypted |
| `session` | Better Auth | Staff sessions last 12 h, subscribers 30 days |
| `account` | Better Auth | Password stored only as a hash |
| `verification` | Better Auth | Email links expire |
| `plans` | Manager | Price and quotas come from here; a plan is hidden, never deleted |
| `subscriptions` | Receptionist (cash) or manager | Copies the plan's price and quotas when sold; `paidUntil` decides whether the person may book |
| `spaces` | Manager | Starts as 28 individual seats (capacity 1) and the meeting rooms; `capacity` above 0; deactivate, never delete; can't drop capacity below a future booking |
| `subscriptions` (status) | Nightly job | Unpaid 3 working days after `paidUntil` → `cancelled` (contract article 2) |
| `bookings` | Subscriber, receptionist or manager | Desk: one active booking per day (`unique(spaceId, date)`); seat area: bookings that day ≤ capacity; room: no overlapping times (exclusion constraint); must have an active subscription |
| `check_ins` | Receptionist (or the closing job for check-out) | One check-in per booking (`bookingId` UK); only on the booking's own day |
| `qr_nonces` | API | A 15-second code works once; only the current step ±1 is accepted |
| `usage_ledger` | API and jobs; manager for adjustments (reason required) | Append-only; balance = sum of rows; can't consume past zero without a paid row |
| `payments` | Receptionist; manager voids | Sequential receipt number; amount above 0; no delete, only void with a reason |
| `contract_versions` | Manager | Two kinds: main contract and services annex; text is frozen once published |
| `contracts` | Subscriber (signs); manager (countersigns); receptionist (uploads paper scan) | One row per signed document; the subscription turns `active` only when both current documents are signed, countersigned and fully paid; under 18 needs a guardian signature |
| `deposits` | Receptionist | Refundable; returned only after clearance and handover |
| `outages` | Manager | 360 Space's fault over 5 working days: extend or pro-rated refund; force majeure over 7: extend only |
| `visitors` | Receptionist | Each visitor has a host subscriber who answers for them |
| `staff_attendance` | API, from the face device's events; receptionist for PIN fallback | `deviceEventId` unique; no face data in our database |
| `lockers` | Receptionist | One locker per person; only Advanced and Ultimate |
| `incidents` | Floor supervisor; manager approves | Suspension and ban need manager approval; one appeal within 7 days |
| `audit_log` | API | Append-only; every ID reveal and admin change is recorded |
| `notifications` | API | One row per message; email retried up to 3 times |
| `settings` | Manager | Opening hours and no-show times live here, not in code |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| DigitalOcean Basic droplet, 1 vCPU, 2 GB, 50 GB SSD ($12/month) | 1 | 135.60 (first month) | 135.60 | https://www.digitalocean.com/pricing/droplets |
| Domain 360space.ly (40 LYD a year) | 1 | 40.00 | 3.33 | Local registrar price from brief.md |
| Backblaze B2 backups (first 10 GB free; a nightly dump is a few MB) | under 10 GB | 0 | 0 | https://www.backblaze.com/cloud-storage/pricing |
| Resend email, free plan (3,000 a month, 100 a day) | about 60 a day | 0 | 0 | https://resend.com/pricing |
| Face-recognition attendance device (already owned by 360 Space) | 1 | 0 | 0 | Client's existing hardware |
| Caddy, Node.js, PostgreSQL, Better Auth, Zod, QR and signature-pad libraries | open source | 0 | 0 | Free software |
| **Total** | | **175.60** | **138.93** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD. Both totals are inside, with 61 LYD a month to spare. If the month's emails ever pass 3,000, Resend's next plan would need to be priced against that margin first. Development is quoted separately, as the brief says.

## 5. When it fails

The one failure I planned for, and what the user sees:

Two subscribers tap "Book" on the same desk for the same day within the same second, which is exactly what happened twice this month. The API runs the booking in one transaction that locks the space row and inserts; the database's `unique(spaceId, date)` rule (or, for rooms, the time-overlap rule) lets only one insert succeed. The second subscriber sees: **"This desk was just booked by someone else. Here are the free desks for that day."** The list refreshes in place, nothing is charged, and no room hours are consumed. Nobody arrives to find their desk taken.

## 6. Not built

One thing I chose not to build or buy, and why:

The online payment gateway. My PRD wanted online payment next to cash at reception, but a Libyan gateway's fee of about 1% on roughly 84,000 LYD of subscriptions a month would be about 840 LYD a month, four times the whole 200 LYD running budget, and it would take most of the build time. At launch, reception records cash and card-terminal payments in `payments` with a receipt number. The table already has `method` and `gatewayReference`, so a gateway can be added later if the client decides who pays the fees.

## 7. Overruled

One thing my agent proposed that I changed, and why:

My agent proposed moving the floor supervisor role and exit tracking to Phase 2, because the client only named subscribers, two receptionists and the manager, and the budget is tight. I kept both. The client's contract sells a quiet workspace, and someone has to enforce it with a fair process (warning, then a suspension the manager approves) instead of arbitrary bans. And "I want to see who came each day" means more when the daily report shows when people left, not just when they arrived. Both cost only one role value, one table and two columns, and no extra service.
