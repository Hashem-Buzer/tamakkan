# 360 Space: thurayaalbarasi

## 0. What my PRD adds

Every feature in my Day 3 PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| Four plans (Daily 50, Pro 500, Advanced 750, Ultimate 900 LYD) with printing pages, meeting-room hours, locker days, devices | `plans` table, every value edited by the admin on `/admin/plans`; nothing priced in the code |
| Individual and organization clients | `user.role` (`individual`, `org_signatory`, `org_member`); `organizations` table; sign-up page `/register` asks Individual or Organization |
| Organization needs admin approval and an agreed price | `organizations.status` (`pending`, `approved`) and `organizations.agreedPriceLyd`; server rule: no payment while `pending` |
| Organization fields are not final: the admin decides what is asked and required | `field_defs` (scope `organization`, `required`) + `field_values`; `/register` builds the form from these rows; server rule: a required field missing → 400 |
| Admin adds extra information to any client | `field_defs` with `staffOnly = true` + `field_values`; the API never returns them to a client |
| Admin adds organization members | `org_members` table; `/admin/organizations/:id` |
| Digital signature, once per subscription | `contracts` table: signature image and signed PDF in Backblaze B2, `contractHash`, `ip`, `device`, `signedAt`; counter-signature in `counterSignedBy` |
| Online payment or cash at the desk | `payments.method` (`online`, `cash`); online through Plutu (Sadad, Adfali, local cards); cash marked on `/reception` with `receivedBy` |
| Confirmation to the client, receipt to reception and admin | `receipts` table (unique number); emails sent by Resend through a pg-boss job after the payment row is written |
| Booking channel: Online or Walk-in | `subscriptions.channel` set by the server from the route used, never from the form; `createdBy` holds the receptionist for walk-ins |
| Walk-in booking only by staff | `/reception/walk-in`; server rule: role must be `reception` or `admin` |
| Every booking is in the system, no paper | server rule: check-in needs an active subscription row; reception search with no result offers "New walk-in" |
| Check-in by scanning a QR code that changes every 60 seconds | `/reception/qr` shows the code; `POST /api/checkins/scan` checks the token, the session and the subscription; `check_ins.method = 'qr'` |
| Phone-number backup check-in | `/reception/today` search by phone; `check_ins.method = 'reception'`, `staffId` |
| Check-out and auto close at closing time | `check_ins.outAt`; nightly pg-boss job sets `outAt` and `autoClosed = true` |
| Room capacity and live occupancy | `spaces.capacity` (admin rows); open `check_ins` counted inside a transaction that locks the space row; full → 409 |
| Meeting-room hours per plan | `bookings` with `startsAt` / `endsAt` on a `meeting_room` space; hours used this month checked against `plans.meetingHours` |
| Who sees the ID number | `user.idNumber`; returned only to `admin` and `reception` roles |
| Audit of cash, refunds, approvals, check-in edits | `audit_log` table, written in the same transaction as the change |

## 1. Diagram

```mermaid
flowchart TB
    subgraph PEOPLE["Browsers only, nothing to install"]
        direction TB
        C["Client on own phone<br/>register · sign · pay · scan QR"]
        O["Organization signatory<br/>register · sign · pay · see members"]
        RT["Reception tablet<br/>shows the 60-second QR<br/>walk-in signature pad"]
        RL["Reception laptop<br/>Today page · cash · phone search"]
        AD["Admin<br/>plans · spaces · fields · approvals · reports"]
    end

    subgraph DO["DigitalOcean droplet, Frankfurt · Docker Compose"]
        direction TB
        PX["Caddy · HTTPS for 360space.ly"]
        subgraph NEXT["Next.js app"]
            direction TB
            UI["Pages: /register /me /reception /admin"]
            AUTH["Better Auth · email OTP · roles"]
            API["Hono + Zod<br/>/api/register /api/payments<br/>/api/checkins/scan /api/admin/*"]
            QR["QR signer<br/>HMAC of the current minute"]
            JOBS["pg-boss jobs<br/>emails · auto check-out · nightly backup"]
        end
        DB[("PostgreSQL 18 · Drizzle")]
    end

    subgraph OUT["Outside services"]
        direction TB
        PLUTU["Plutu gateway<br/>Sadad · Adfali · local cards"]
        RESEND["Resend<br/>confirmations and receipts"]
        B2["Backblaze B2<br/>signatures · signed PDFs · backups"]
    end

    PEOPLE -->|HTTPS| PX --> UI
    UI --> API
    API -->|role check first| AUTH
    AUTH --> DB
    API -->|one transaction| DB
    UI -->|tablet asks every 60 s| QR
    API --> JOBS
    API -->|online payment| PLUTU
    PLUTU -.->|callback: paid| API
    JOBS -->|emails| RESEND
    API -->|signature, PDF| B2
    JOBS -->|nightly pg_dump| B2
```

Check-in fits this client because the client already has the website open on the phone: scanning the reception screen takes about 5 seconds and needs no staff. The code changes every minute, so only someone standing at reception can use it. People without a smartphone, and walk-ins, are found by phone number on the Today page.

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Next.js + React + TypeScript | The droplet, in Docker | One app serves the client pages, reception and admin; the course starter already uses it |
| Hono + Zod | Inside Next.js (`app/api/[[...route]]`) | Every request is validated before it reaches the database; clear 400 / 409 answers |
| Better Auth (email OTP, admin roles) | Inside Next.js, tables in PostgreSQL | Roles (`admin`, `reception`, `individual`, `org_signatory`, `org_member`) checked on the server for every route |
| PostgreSQL 18 + Drizzle ORM | The droplet, in Docker | Transactions with row locks stop two people taking the last seat; migrations track every schema change |
| pg-boss | Uses PostgreSQL, no extra server | Email queue, nightly auto check-out and backup without Redis |
| Caddy | The droplet | Automatic HTTPS certificate for 360space.ly |
| DigitalOcean Basic droplet, 2 GB | Frankfurt | Enough memory for Next.js and PostgreSQL together; priced in dollars on a public page; Frankfurt is the closest region to Benghazi |
| Plutu | Hosted by Plutu | One integration for the Libyan payment methods (Sadad, Adfali, local cards) |
| Resend | Hosted by Resend | Free plan covers confirmations and receipts |
| Backblaze B2 | Hosted by Backblaze | Signature images, signed PDFs and backups off the server; first 10 GB free |
| Reception tablet (Samsung Galaxy Tab A11+) | At the front desk | Shows the rotating QR code, and walk-ins sign on it |

## 3. Data

```mermaid
erDiagram
    user ||--o{ subscriptions : "holds"
    organizations ||--o{ subscriptions : "holds"
    organizations ||--o{ org_members : "has"
    user ||--o{ org_members : "is"
    plans ||--o{ subscriptions : "priced by"
    subscriptions ||--|| contracts : "signed once"
    subscriptions ||--o{ payments : "paid by"
    payments ||--|| receipts : "proved by"
    spaces ||--o{ bookings : "booked in"
    user ||--o{ bookings : "makes"
    spaces ||--o{ check_ins : "entered"
    user ||--o{ check_ins : "checks in"
    field_defs ||--o{ field_values : "answered by"

    user {
        text id PK
        text name
        text email UK
        text phone UK
        text idNumber "staff only"
        text role "admin, reception, individual, org_signatory, org_member"
    }
    organizations {
        uuid id PK
        text name
        text status "pending, approved"
        numeric agreedPriceLyd "set by admin on approval"
        text signatoryId FK
        text approvedBy FK
    }
    org_members {
        uuid orgId FK
        text userId FK
    }
    field_defs {
        uuid id PK
        text scope "organization or client"
        text label
        boolean required
        boolean staffOnly "extra info clients never see"
        boolean active
    }
    field_values {
        uuid id PK
        uuid fieldId FK
        text ownerId "user or organization"
        text value
    }
    plans {
        uuid id PK
        text name
        text billing "daily, monthly"
        numeric priceLyd
        integer printPages
        integer meetingHours
        integer lockerDays
        boolean active
    }
    subscriptions {
        uuid id PK
        uuid planId FK
        text userId FK "or orgId"
        uuid orgId FK
        date startsOn
        date endsOn
        text status "awaiting_payment, active, expired"
        text channel "online, walk_in"
        text createdBy FK "receptionist for walk-ins"
    }
    contracts {
        uuid id PK
        uuid subscriptionId FK,UK
        text contractHash
        text signatureKey "B2 object"
        text pdfKey "B2 object"
        text ip
        text device
        timestamp signedAt
        text counterSignedBy FK
    }
    payments {
        uuid id PK
        uuid subscriptionId FK
        text method "online, cash"
        numeric amountLyd
        text gatewayRef UK
        text receivedBy FK "cash only"
        timestamp paidAt
    }
    receipts {
        uuid id PK
        uuid paymentId FK,UK
        text number UK
        timestamp emailedAt
    }
    spaces {
        uuid id PK
        text name
        text kind "open_space, meeting_room, org_room"
        integer capacity "above 0, set by admin"
        uuid orgId FK "org rooms only"
        boolean active
    }
    bookings {
        uuid id PK
        uuid spaceId FK
        text userId FK
        timestamp startsAt
        timestamp endsAt
    }
    check_ins {
        uuid id PK
        text userId FK
        uuid spaceId FK
        timestamp inAt
        timestamp outAt
        text method "qr, reception"
        text staffId FK
        boolean autoClosed
    }
```

`audit_log` (actor, action, target, time) and the Better Auth tables `session` and `account` are left out of the picture to keep it readable.

| Table | Who writes it | The rule it holds |
|---|---|---|
| `plans` | Admin | Prices and allowances are rows, not code |
| `organizations` | Signatory registers, admin approves | No payment while `status = pending` |
| `org_members` | Admin | A member checks in only under an approved organization |
| `field_defs` | Admin | Which organization and client fields exist and which are required |
| `field_values` | Client on `/register`, admin for extra info | A required field cannot be empty; `staffOnly` values are never sent to clients |
| `subscriptions` | Server, from the online route or the walk-in route | `channel` comes from the route, not the form; one active subscription per client per period |
| `contracts` | Client signs, staff counter-signs | One contract per subscription (`subscriptionId` unique); hash proves the text did not change |
| `payments` | Plutu callback or reception | `gatewayRef` unique, so a repeated callback pays once; cash needs `receivedBy` |
| `receipts` | Server, in the payment transaction | One receipt per payment, numbered without gaps |
| `spaces` | Admin | Capacity above 0; spaces are hidden with `active`, never deleted |
| `bookings` | Client or reception | Meeting-room hours within the plan's monthly allowance; no overlap past capacity |
| `check_ins` | Server on QR scan, or reception | Lock the space row, count open check-ins, refuse at capacity (409); one open check-in per person |
| `audit_log` | Server | Written in the same transaction as every cash mark, refund, approval and check-in edit |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| DigitalOcean Basic droplet, 2 GB, 1 vCPU, 50 GB ($12/mo) | 1 | 0 | 135.60 | [digitalocean.com/pricing/droplets](https://www.digitalocean.com/pricing/droplets) |
| Domain 360space.ly (40 LYD a year) | 1 | 40.00 | 3.33 | brief.md |
| Resend free plan (3,000 emails a month, 100 a day) | 1 | 0 | 0 | [resend.com/pricing](https://resend.com/pricing) |
| Backblaze B2 (first 10 GB free; signatures, PDFs and dumps stay well under) | 1 | 0 | 0 | [backblaze.com/cloud-storage/pricing](https://www.backblaze.com/cloud-storage/pricing) |
| Samsung Galaxy Tab A11+ for reception, list price $299.99 | 1 | 3,389.89 | 0 | [samsung.com/us/tablets](https://www.samsung.com/us/tablets/galaxy-tab-a9-plus/buy/) |
| Plutu gateway | per payment | 0 | fee per transaction, not published | Quote needed from Plutu |
| **Total** | | **3,429.89** | **138.93** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD.

Both totals fit, with 61 LYD a month left for the Plutu transaction fees. The reception laptop already exists, so it is not in the build cost.

## 5. When it fails

The one failure I planned for, and what the user sees:

The Plutu payment gateway is down or does not answer. The client sees "Online payment is not available right now. You can pay cash at reception." with a button to switch to cash. The subscription is saved as `awaiting_payment` with the seat held until the time the admin sets, and it shows on the reception Today page. Reception marks it paid when the client arrives, and the receipt is sent the same way as an online payment. A Plutu callback that arrives late is matched by `gatewayRef`, so the client is never charged twice.

## 6. Not built

One thing I chose not to build or buy, and why:

SMS codes to verify phone numbers. An SMS provider would cost more each month than the rest of the system, and the 200 LYD budget would not hold. Clients verify their email with a one-time code instead, and reception checks the ID card and phone on the first visit.

## 7. Overruled

One thing my agent proposed that I changed, and why:

The agent proposed that organizations could not register themselves and that the admin would create every organization account. I changed it: organizations sign up on the website like individuals, and the admin approves them. The information we need from organizations is not final yet, so instead of fixing the fields in the code, the admin edits which fields are asked and which are required (`field_defs`).
