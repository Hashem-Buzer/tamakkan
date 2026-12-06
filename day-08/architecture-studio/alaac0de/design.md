# 360 Space: alaac0de

## 0. What my PRD adds

Every feature in my Day 3 PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| Plans (Pro, Advanced, Ultimate, Daily) with price, length and free room hours | `plans` table, edited by the admin on `/admin/plans`; shown publicly on `/` |
| Online subscription request, contract and payment stay on paper | `subscription_requests` table from the public form; reception activates on `/reception/requests` after ticking `contractSigned` and entering `amountPaid`, `paymentMethod`, `paymentRef` on `subscriptions` |
| Subscription valid for 30 days (Daily = 1 day) | `plans.durationDays`; `subscriptions.startsOn` / `endsOn` set by the server on activation |
| Only an active subscriber can book | Server rule in `POST /api/bookings`: a subscription with `startsOn ≤ date ≤ endsOn` must exist, otherwise 403 |
| Meeting-room hours (Advanced 5 h, Ultimate 20 h, Pro and Daily 0), reset every period, no carry-over | `plans.roomHours`; `bookings.startsAt` / `endsAt` for meeting rooms; server rule sums the member's room hours inside the current subscription period, over the limit → 409 |
| QR check-in, manual search as backup | `user.qrToken` (random, unique); `/reception` scans it; `check_ins.method` = `qr` or `manual` |
| Check-out time | `check_ins.checkedOutAt`, set by a second scan |
| Personal locker | `subscriptions.lockerNumber` (empty = no locker) |
| National ID number | Not stored. It stays on the paper contract only; members are identified by phone |
| Arabic (RTL) and English | Translation files in the Next.js app (`next-intl`); `user.language` keeps the choice |
| Attendance and subscriptions reports with CSV export | `/admin/reports`, read from `check_ins` and `subscriptions`; `GET /api/admin/reports/*.csv` |
| Working hours and how far ahead members can book | `settings` table, edited by the admin; nothing fixed in the code |

## 1. Diagram

```mermaid
flowchart TB
    subgraph PEOPLE["People: a browser on any device"]
        direction LR
        V["<b>Visitor</b><br/>sees plans<br/>sends a subscription request"]
        M["<b>Member</b> · own phone<br/>books a seat, desk or room<br/>shows QR code at the door"]
        RC["<b>Reception</b> · front-desk laptop + webcam<br/>scans QR · activates subscriptions<br/>records cash or transfer"]
        AD["<b>Admin</b> · manager<br/>plans, spaces, settings, staff<br/>reports and CSV"]
    end

    subgraph SERVER["VPS in Libya · Docker Compose"]
        direction TB
        WEB["<b>Caddy</b><br/>HTTPS for 360space.ly"]
        subgraph NEXT["Next.js app (TypeScript)"]
            direction LR
            UI["<b>Pages</b> AR / EN<br/>/ · /book · /me<br/>/reception · /admin"]
            AUTH["<b>Better Auth</b><br/>phone + password<br/>roles: member, reception, admin"]
            API["<b>Hono API + Zod</b><br/>/api/requests · /api/bookings<br/>/api/checkins · /api/admin/*"]
            CRON["<b>Nightly job</b><br/>pg_dump backup"]
        end
        DB[("<b>PostgreSQL</b> · Drizzle<br/>plans · subscriptions · spaces<br/>bookings · check_ins · settings")]
    end

    BK["<b>Cloudflare R2</b><br/>off-site backup copy"]

    PEOPLE -->|HTTPS| WEB --> UI
    UI --> AUTH
    UI --> API
    API -->|role check on every call| AUTH
    AUTH --> DB
    API -->|"booking: active subscription?<br/>lock space row, count, insert<br/>room: hours left? no overlap?<br/>full or over → 409"| DB
    API -->|"check-in: QR token → member<br/>→ today's booking → insert once"| DB
    CRON -->|every night| BK
```

**Why QR check-in fits:** members already carry their phone, reception already has a laptop with a webcam, so it costs nothing extra and needs no hardware at the door. The QR code holds only a random token, not the phone number or any ID. If the scan fails, reception searches the member by phone number and the check-in is marked `manual`.

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Next.js (React, TypeScript) | VPS, Docker | One app for pages and API; the course starter |
| Hono + Zod | Inside Next.js | Small REST API; Zod rejects bad input before it reaches the database |
| Better Auth | Inside Next.js | Phone + password login and roles without writing auth by hand; the admin creates staff accounts |
| PostgreSQL + Drizzle ORM | VPS, Docker | Row locks and transactions stop two people taking the last seat; migrations track every change |
| next-intl | Inside Next.js | Arabic RTL and English from translation files |
| Caddy | VPS, Docker | Free HTTPS certificate, renewed by itself |
| Cloudflare R2 | Cloudflare | Nightly backup copy away from the server, free at this size |
| VPS (Libyan Spider) | Data centre in Libya | Paid in LYD, close to users, fits the monthly budget |

## 3. Data

```mermaid
erDiagram
    user ||--o{ session : "logs in"
    user ||--o{ account : "password in"
    user ||--o{ subscriptions : "holds"
    plans ||--o{ subscriptions : "type of"
    plans ||--o{ subscription_requests : "asked for"
    user ||--o{ bookings : "makes"
    spaces ||--o{ bookings : "booked in"
    bookings ||--o| check_ins : "checked in once"

    user {
        text id PK
        text name
        text phoneNumber UK
        text email
        text role "member, reception, admin"
        text qrToken UK "random, can be regenerated"
        text language "ar or en"
        timestamp createdAt
    }
    session {
        text id PK
        text userId FK
        text token UK
        timestamp expiresAt
    }
    account {
        text id PK
        text userId FK
        text password "hash only"
    }
    plans {
        uuid id PK
        text nameAr
        text nameEn
        integer priceLyd "set by admin"
        integer durationDays "30, or 1 for Daily"
        integer roomHours "free meeting-room hours per period"
        text detailsAr "internet, devices, printing: display only"
        text detailsEn
        boolean active
    }
    subscription_requests {
        uuid id PK
        text name
        text phone
        uuid planId FK
        text status "pending, activated, rejected"
        timestamp createdAt
    }
    subscriptions {
        uuid id PK
        text userId FK
        uuid planId FK
        date startsOn
        date endsOn "startsOn + durationDays"
        boolean contractSigned
        integer amountPaid "LYD actually paid"
        text paymentMethod "cash or transfer"
        text paymentRef
        text lockerNumber "empty = no locker"
        text recordedBy FK "reception user"
        timestamp createdAt
    }
    spaces {
        uuid id PK
        text name "set by admin"
        text kind "seat, desk, meeting_room"
        integer capacity "above 0"
        boolean active
    }
    bookings {
        uuid id PK
        uuid spaceId FK
        text userId FK
        date date
        timestamp startsAt "meeting rooms only"
        timestamp endsAt "meeting rooms only"
        text status "booked or cancelled"
        timestamp createdAt
    }
    check_ins {
        uuid id PK
        uuid bookingId FK,UK "one check-in per booking"
        text staffId FK
        text method "qr or manual"
        timestamp checkedInAt
        timestamp checkedOutAt
    }
    settings {
        text key PK "opensAt, closesAt, maxDaysAhead"
        text value
    }
```

| Table | Who writes it | The rule it holds |
|---|---|---|
| `user`, `session`, `account` | Better Auth; admin sets the role | Phone is unique; `qrToken` is unique and random |
| `plans` | Admin | Prices, length and room hours are data, not code |
| `subscription_requests` | Visitor (public form) | Only a request; it gives no access until reception activates it |
| `subscriptions` | Reception | Activation needs `contractSigned` and `amountPaid`; `amountPaid` keeps what was paid even if the plan price changes later |
| `spaces` | Admin | Kind and capacity set by the admin; `active = false` hides a space without deleting history |
| `bookings` | Member, or reception for walk-ins | Needs an active subscription on that date. Seat or desk: one transaction, lock the space row, count that day's bookings, full → 409. Meeting room: no overlapping time on the same room, and the member's room hours in the current period stay within `plans.roomHours` |
| `check_ins` | Reception | `bookingId` is unique, so a booking checks in once; only a booking for today |
| `settings` | Admin | Working hours and booking window, nothing fixed in the code |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Libyan Spider VPS Opiliones+ (2 vCPU, 2 GB), billed per quarter | 1 | 170 (first quarter) | about 57 | libyanspider.com, VPS price page (figure as given in the course brief) |
| Domain 360space.ly, yearly renewal | 1 | 0 (the client already uses info@360space.ly) | about 3 | Course brief: .ly = 40 LYD a year |
| Cloudflare R2 backups, under 10 GB | 1 | 0 | 0 | cloudflare.com/developer-platform/products/r2 (free tier) |
| **Total** | | **170** | **about 60** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD. Both totals are inside the budget.

## 5. When it fails

The one failure I planned for, and what the user sees:

The QR scan fails at the front desk (webcam broken, phone screen too dim or cracked, member forgot the phone). Reception types the member's phone number in the search box on `/reception`, picks the member, and the system checks in today's booking with `method = manual`. The member waits a few seconds longer, and the attendance report still counts the visit, with the manual check-ins visible.

## 6. Not built

One thing I chose not to build or buy, and why:

Online payment. Members pay cash or by bank transfer at reception today, and the paper contract is signed there anyway. A Libyan payment gateway would add setup fees, monthly costs and integration work for about 120 members. Reception records the amount and the receipt reference on the subscription instead.

## 7. Overruled

One thing my agent proposed that I changed, and why:

My agent proposed keeping price history by storing each plan's price on every subscription. I said no: the admin should be free to change prices, and `amountPaid` on the subscription already shows what each member really paid, so a separate price history adds a column and rules for no real use.
