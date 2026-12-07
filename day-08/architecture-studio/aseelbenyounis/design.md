# 360 Space: aseelbenyounis

Built from my PRD: the brief plus plans (daily, monthly, annual), fixed and flexible desks, seats kept for day visitors, meeting-room hours, contracts, print quotas, lockers, discounts, ID-number privacy, QR check-in, no-show handling and reports.

## 0. What my PRD adds

Every feature in my PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| Self sign-up from the phone (the brief has the admin add subscribers) | Better Auth `phoneNumber` plugin with open sign-up. A new user has no `subscriptions` row with `status = active`, so `POST /api/bookings` answers 403 until reception activates them. Admin and reception can still add users at `/admin/subscribers` |
| Plans: daily, monthly (30 days), annual (365 days), with prices and quotas | `plans` table written by the admin at `/admin/plans` (`durationDays`, `seatType`, `printPages`, `roomMinutes`, `locker`). Nothing priced in the code. `subscriptions.priceLyd` copies the price at signup, so a price change never touches active subscriptions |
| Payment recorded at reception, then activation | `POST /api/subscriptions/:id/activate` (role `reception`). It inserts `payments` and sets `status = active`, `startsOn = today`, `endsOn = today + durationDays`, and the quotas in **one transaction**. No payment row means no activation |
| Discounts the admin may add | `discounts` table (admin). `subscriptions.discountId` + `discountLyd` are set at activation, and the payment amount is checked against `priceLyd - discountLyd` |
| Contract issued as a PDF, signed copy brought later | `contracts` table. `POST /api/contracts` renders the PDF from the user, plan and dates (`@react-pdf/renderer`, Arabic font). Activation does **not** wait for it. Reception sets `signedReceivedAt`, and `/reception` lists active subscriptions whose contract has no `signedReceivedAt` |
| Fixed desks for some plans | `spaces.kind = fixed_desk` (capacity 1). `subscriptions.fixedSpaceId` has a partial unique index (one active holder per desk). Fixed desks never appear on `/book` |
| Seats kept for day visitors (default 5) | `spaces.dayVisitorSeats` on each flexible area, set by the admin. The booking rule counts two pools on the locked row: subscribers may use `capacity - dayVisitorSeats`, day visitors only `dayVisitorSeats` |
| Nobody rents the whole space | Rule inside the same booking transaction: one booking takes one seat (one row per person). There is no "whole area" booking type, and fixed desks held by subscribers are excluded |
| Opening hours 9:00–21:00, Fridays and public holidays closed | `settings` (opening hours, weekly days off) and the `holidays` table (admin adds dates). Zod plus a server check refuse bookings on those days or outside those hours |
| Meeting-room booking asks for organisation, profession and employer | `users.organization`, `profession`, `employer`. The Zod schema for `kind = meeting_room` requires them; they are saved to the profile and prefilled next time |
| Meeting-room hours (0 / 5 / 20 a month) and extra hours | `bookings.startsAt/endsAt`. A Postgres exclusion constraint stops two overlapping bookings on one room. Minutes come off `subscriptions.roomMinutesLeft`; anything beyond becomes a `charges` row (type `room_hours`) |
| No-show: paid bookings stay, unpaid ones are released after reception confirms | `bookings.paid`. `/reception` lists today's unchecked bookings. `POST /api/bookings/:id/release` (reception) works only when `paid = false` and records `releasedBy`, `releasedAt`. Nothing is released automatically |
| Print quota (15 / 45 / 80 pages) | `print_logs` written at `/reception/print`. Pages come off `subscriptions.printPagesLeft`; extra pages become `charges` (type `print`) at the price in `settings` |
| Lockers | `lockers` and `locker_assignments`, with a partial unique index so a locker has one open assignment |
| Day visitor (50 LYD) | `/reception/day-pass`: one transaction creates the user, a subscription on the `daily` plan, the payment, a booking from the day-visitor pool and the check-in. It expires at closing time |
| Who sees the ID number | `users.idNumber` is never sent to subscriber pages. The API returns it only to roles `reception` and `admin`, and the subscriber sees `•••• 1234`. It never appears in emails or logs |
| How subscribers check in | QR on the subscriber's phone (`/me`), scanned by the reception laptop webcam at `/reception/scan`. Fallback: search by phone. `check_ins.method` is `qr` or `manual` (see "Why QR" below) |
| One seat per subscriber per day | Unique index on `bookings (userId, date)` for seat bookings with `status = booked` |
| Renewal reminders 3 days before expiry, and activation notices | pg-boss daily job: email through Resend plus an in-app notice on `/me`, logged in `notification_log`. The admin edits the email texts in `settings` |
| Expiry and quota reset | pg-boss nightly job sets `status = expired` after `endsOn` and frees the fixed desk. Quotas belong to one subscription, so a renewal starts fresh and nothing rolls over |
| Audit log | `audit_log`, written by the API on every payment, activation, discount, quota change, release and manual check-in |
| Reports: daily attendance, active by plan, revenue, occupancy, no-shows, meeting-room organisations | `/admin/reports`: read-only SQL over `check_ins`, `bookings`, `payments`, `subscriptions`, `users`. CSV export |
| Arabic first (RTL), plus English | `next-intl`, with `dir="rtl"` on the root layout |

**Why QR for check-in.**
- **Fast:** about 60 check-ins on a busy day and two receptionists. A scan takes about 2 seconds.
- **No hardware:** the reception laptop's webcam reads the code, and subscribers already carry the phone they book with.
- **It proves the right person.** The QR holds a signed token for that user. The server finds *today's booking* for that user and checks it in once, because `check_ins.bookingId` is unique.
- **Fixed-desk holders:** they never book, so the first scan of the day creates today's booking on their own desk (`paid = true`) and checks it in. Every check-in therefore points to a booking, and the attendance report reads one table.
- **Fallback:** if the camera, the phone or the battery fails, reception searches by phone number and the row is marked `manual`.

## 1. Diagram

```mermaid
flowchart TB
    subgraph USERS["Browsers only, nothing to install"]
        direction LR
        S["<b>Subscriber</b> · own phone<br/>sign up · pick a plan<br/>book a flexible seat or a room<br/>show my QR"]
        R["<b>Receptionist x2</b> · reception laptop + webcam<br/>scan QR · activate after cash<br/>issue contract · log prints<br/>day visitor · release unpaid no-shows"]
        A["<b>Manager</b> · laptop<br/>spaces, seats, rooms · plans and prices<br/>hours, holidays, discounts<br/>daily attendance and reports"]
    end

    subgraph VPS["Libyan Spider VPS Araneae (2 vCPU, 4 GB) · Tripoli · Docker Compose"]
        direction TB
        CADDY["<b>Caddy</b><br/>HTTPS for 360space.ly"]
        subgraph APP["Next.js app (TypeScript)"]
            direction LR
            UI["<b>Pages</b><br/>/book · /me · /my-bookings<br/>/reception · /reception/scan<br/>/admin · /admin/reports<br/>TanStack Query · shadcn · RTL"]
            AUTH["<b>Better Auth</b><br/>phone + password<br/>roles: subscriber, reception, admin"]
            API["<b>Hono API + Zod</b><br/>/api/bookings · /api/check-ins<br/>/api/subscriptions/:id/activate<br/>/api/contracts · /api/prints · /api/admin/*"]
            PDF["<b>Contract PDF</b><br/>react-pdf, Arabic font"]
            JOBS["<b>pg-boss</b><br/>nightly: expire, free fixed desks, backup<br/>daily: renewal reminders"]
        end
        PG[("<b>PostgreSQL 18</b> · Drizzle<br/>users · plans · subscriptions · payments · discounts<br/>spaces · bookings · check_ins · contracts<br/>charges · print_logs · lockers · holidays<br/>settings · notification_log · audit_log")]
    end

    B2["<b>Backblaze B2</b><br/>encrypted nightly backup<br/>first 10 GB free"]
    MAIL["<b>Resend</b><br/>activation and reminder emails<br/>free: 3,000 a month"]

    USERS -->|HTTPS| CADDY --> UI
    UI --> API
    API -->|"role check first;<br/>idNumber only for reception and admin"| AUTH
    API -->|"book: one transaction<br/>lock the space row, count the pool, insert<br/>full: 409"| PG
    API -->|"check-in: QR token, user,<br/>today's booking, insert once"| PG
    API --> PDF
    AUTH --> PG
    JOBS --> PG
    JOBS -->|"nightly pg_dump, encrypted"| B2
    JOBS --> MAIL
```

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Next.js (React, TypeScript) | VPS, Docker | One app for subscriber, reception and admin pages; the course stack |
| Hono + Zod | Inside Next.js (`/api/[[...route]]`) | Every input is validated before the database, with clear status codes (201/400/403/409/500). The meeting-room schema requires the organisation fields |
| Better Auth (phoneNumber + admin plugins) | Inside Next.js, tables in Postgres | Subscribers know their phone number. Roles for reception and admin |
| PostgreSQL 18 + Drizzle ORM | VPS, Docker volume | Row locks (`FOR UPDATE`) and unique and exclusion constraints stop double bookings in the database, not in the code. Migrations are tracked in git |
| pg-boss | Inside the app, queue in Postgres | Reminders, nightly expiry and backups without another service |
| `@react-pdf/renderer` + Noto Naskh Arabic (OFL font) | Server | Contract PDF filled from the database, printed and signed later |
| TanStack Query + shadcn/ui | Browser | Every state of the form is shown: loading, field error, full, success |
| `html5-qrcode` (scan) + `qrcode` (draw) | Browser | Webcam scanning with no hardware to buy |
| Caddy | VPS, Docker | Automatic HTTPS certificate for 360space.ly |
| Libyan Spider VPS Araneae | Tripoli data centre | Data with ID numbers stays in Libya, paid locally in LYD. 4 GB RAM leaves room for Postgres, Next.js, PDF rendering and report queries |
| Backblaze B2 | Cloud, off the server | Backup copy outside the VPS. Dumps of about 1 MB a day stay inside the free 10 GB |
| Resend | Cloud | Activation and reminder emails. 120 subscribers is about 250 emails a month, inside the free plan |
| Domain 360space.ly | Local registrar | The client already uses it (`info@360space.ly` is on their contract), so only the renewal is paid |

## 3. Data

```mermaid
erDiagram
    users ||--o{ subscriptions : "pays for"
    plans ||--o{ subscriptions : "priced by"
    discounts |o--o{ subscriptions : "reduces"
    subscriptions ||--o{ payments : "paid by"
    subscriptions ||--o| contracts : "has"
    spaces |o--o{ subscriptions : "fixed desk of"
    users ||--o{ bookings : "makes"
    spaces ||--o{ bookings : "is booked in"
    bookings ||--o| check_ins : "checked in once"
    users ||--o{ charges : "owes"
    charges ||--o{ payments : "settled by"
    users ||--o{ print_logs : "prints"
    lockers ||--o{ locker_assignments : "assigned in"
    subscriptions ||--o{ locker_assignments : "includes"

    users {
        text id PK
        text name
        text phoneNumber UK
        text email
        text role "subscriber, reception, admin"
        text idNumber UK "reception and admin only"
        text organization "asked when booking a room"
        text profession
        text employer
    }
    plans {
        uuid id PK
        text name "set by admin"
        integer priceLyd
        integer durationDays "1, 30 or 365"
        text seatType "flexible, fixed, daily"
        integer printPages
        integer roomMinutes
        boolean locker
        boolean active
    }
    discounts {
        uuid id PK
        text name
        text type "percent, amount, free"
        integer value
        boolean active
    }
    subscriptions {
        uuid id PK
        text userId FK
        uuid planId FK
        uuid discountId FK
        uuid fixedSpaceId FK "fixed plans only"
        integer priceLyd "copied at signup"
        integer discountLyd
        text status "pending, active, expired, cancelled"
        date startsOn
        date endsOn
        integer printPagesLeft
        integer roomMinutesLeft
        timestamp termsAcceptedAt
    }
    contracts {
        uuid id PK
        uuid subscriptionId FK,UK
        text templateVersion
        timestamp issuedAt
        text issuedBy FK
        timestamp signedReceivedAt "null until brought back"
    }
    payments {
        uuid id PK
        uuid subscriptionId FK
        uuid chargeId FK
        integer amountLyd
        text method "cash, transfer"
        text receiptNo
        text recordedBy FK
    }
    spaces {
        uuid id PK
        text name "set by admin"
        text kind "flexible_area, fixed_desk, meeting_room"
        integer capacity "above 0"
        integer dayVisitorSeats "flexible areas, default 5"
        boolean active
    }
    bookings {
        uuid id PK
        uuid spaceId FK
        text userId FK
        date date
        text pool "subscriber, day_visitor, fixed"
        timestamp startsAt "meeting rooms only"
        timestamp endsAt "meeting rooms only"
        integer quotaMinutes
        integer extraMinutes
        boolean paid
        text status "booked, cancelled, released"
        text releasedBy FK
    }
    check_ins {
        uuid id PK
        uuid bookingId FK,UK
        text staffId FK
        text method "qr, manual"
        timestamp checkedInAt
    }
    charges {
        uuid id PK
        text userId FK
        text type "print, room_hours"
        integer quantity
        integer amountLyd
        text status "due, paid"
    }
    print_logs {
        uuid id PK
        text userId FK
        integer pages
        integer fromQuota
        text staffId FK
    }
    lockers {
        uuid id PK
        text label
    }
    locker_assignments {
        uuid id PK
        uuid lockerId FK
        uuid subscriptionId FK
        date fromDate
        date toDate "null while assigned"
    }
```

Also in the database:
- `holidays` (date, name).
- `settings`: opening hours, weekly days off, extra-page and extra-hour prices, cancel window, booking horizon, unpaid-request timeout, reminder days, email texts.
- `notification_log` and `audit_log`.
- Better Auth adds `session` and `account`.

**IDs:** I use `uuid` for my own tables. Booking and subscription ids appear in URLs and in QR payloads, and a random uuid neither shows how many bookings exist nor lets anyone guess the next one.

| Table | Who writes it | The rule it holds |
|---|---|---|
| `spaces` | Admin | `capacity > 0` and `0 <= dayVisitorSeats <= capacity` (check constraints). A space is hidden with `active = false` and never deleted while bookings point to it. Seat and room counts change only here |
| `bookings` (flexible seat) | Subscriber, or reception on their behalf | The insert runs in a transaction that locks the `spaces` row (`FOR UPDATE`) and counts today's `booked` rows in the same pool. The `subscriber` pool is full at `capacity - dayVisitorSeats`, the `day_visitor` pool at `dayVisitorSeats`. Full means 409. Unique `(userId, date)`. Fridays, holidays, past dates and dates after `endsOn` are refused |
| `bookings` (meeting room) | Subscriber, or reception | Exclusion constraint: no two `booked` rows on one room with overlapping `[startsAt, endsAt)`. The booking must fall inside opening hours, and `users.organization`, `profession` and `employer` must be filled |
| `bookings` release | Reception | Allowed only when `paid = false` and the booking is not checked in. Sets `status = released`, `releasedBy` and the time |
| `check_ins` | Reception | `bookingId` is unique, so a booking checks in once, by QR or by hand. Only today's booking of an active subscription can check in |
| `subscriptions` | The subscriber creates it as `pending`; reception activates it | It becomes `active` only in the transaction that inserts a `payments` row. One active subscription per user. `fixedSpaceId` is unique among active subscriptions |
| `contracts` | Reception or admin | One per subscription. Issuing it never blocks activation. `signedReceivedAt` stays null until the signed paper comes back |
| `payments` | Reception | Amount > 0 and `recordedBy` required. Never edited: a mistake is reversed with a new row |
| `plans` / `discounts` | Admin | A price change applies to new subscriptions only, because the price is copied into `subscriptions.priceLyd` |
| `print_logs` / `charges` | Reception / API | Pages above `printPagesLeft` and minutes above `roomMinutesLeft` become `charges` at the price in `settings` |
| `locker_assignments` | Reception | Partial unique index on `lockerId` where `toDate is null`: one holder at a time |
| `holidays` / `settings` | Admin | Read by every booking check: nothing about hours or closed days is fixed in the code |
| `users.idNumber` | The subscriber at signup | Unique. Returned by the API only to `reception` and `admin` |
| `audit_log` | API | Insert only |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Libyan Spider VPS **Araneae** (2 vCPU, 4 GB RAM, 40 GB SSD), 245 LYD per quarter | 1 | 245 (first quarter) | 81.67 | [libyanspider.com/virtual-private-servers](https://libyanspider.com/virtual-private-servers/) (checked 2026-12-06) |
| Domain 360space.ly renewal (the client already owns it) | 1 year | 40 | 3.33 | Brief: .ly = 40 LYD a year |
| Backblaze B2 backups (first 10 GB always free; after that $5/TB = 56.5 LYD/TB) | < 1 GB | 0 | 0 | [backblaze.com/cloud-storage/pricing](https://www.backblaze.com/cloud-storage/pricing) |
| Resend email, Free plan (3,000 emails a month, 100 a day) | ~250 emails a month | 0 | 0 | [resend.com/pricing](https://resend.com/pricing) |
| Open-source software and fonts (Next.js, Hono, Postgres, Better Auth, pg-boss, react-pdf, Caddy, html5-qrcode, Noto Naskh Arabic) | — | 0 | 0 | Open-source licences |
| QR scanning hardware | Reception laptop webcam | 0 | 0 | Already owned |
| **Total** | | **285** | **≈ 85** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD.

Both totals stay inside: **285 of 5,000** to build and **about 85 of 200** a month. The one risk is email volume. Resend Pro costs $20, which is 226 LYD a month and would break the budget on its own. So each subscriber gets one activation email and one reminder per cycle, about 250 a month, far under the 3,000 limit.

## 5. When it fails

**The one failure I planned for: the reception internet (or power) drops during the morning rush.**

- When `/reception` opens, it loads **today's bookings and fixed-desk holders** and keeps them in the browser: the TanStack Query cache is saved to IndexedDB and refreshed every 2 minutes while online.
- If the connection drops, a yellow bar says **"Offline: check-ins will be sent when the connection is back"**. Reception can still search today's list by name or phone and tap **Check in**. The check-ins wait in a queue in the browser.
- When the connection returns, the queue is sent to `POST /api/check-ins`. Because `check_ins.bookingId` is unique, sending the same check-in twice is harmless: the server answers 409 "already checked in" and the item is cleared.
- **What the subscriber sees:** nothing different. Their QR is a picture that works from a screenshot with no data on their phone. If the scan page cannot load, reception finds them by phone number.
- **What does not work offline:** new bookings, releases and activations. They need the capacity lock on the server, and the bar says so.

## 6. Not built

**SMS and WhatsApp messages.** Subscribers live on WhatsApp today, so it is tempting. But the WhatsApp Business API needs Meta business verification and charges per conversation, and SMS to Libyan numbers needs a paid local gateway with no public price I could cite. Either one would make the monthly cost unpredictable inside a 200 LYD budget, for a message that email and the in-app notice already deliver. The client agreed to drop SMS, and the PRD lists both as out of scope.

## 7. Overruled

My agent's first version of the PRD tied the **QR check-in to the subscription** ("is this person's subscription active?"). I changed it to tie the check-in to **today's booking**, with `check_ins.bookingId` unique.

- **It fixes the real problem.** The client's problem is two people arriving for the same desk. A check-in that only looks at the subscription would let someone sit without a booking, and the double seating would continue.
- **It gives the reports for free.** The manager's "who came each day, and where" report comes straight from `check_ins`, and no-shows can be counted. That is how the PRD's rule "release unpaid no-shows after reception confirms" can work.
