# 360 Space: Nonan03

## 0. What my PRD adds

Every feature in my Day 3 PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| Four plans (Daily, Pro, Advanced, Ultimate) with prices and benefits | `plans` table, edited on `/admin/plans`. A subscription copies the plan's values into `subscriptions` when it is sold, so later price changes don't touch it |
| Free meeting room hours per plan, set by the admin | `plans.roomHours`. Deducted only once `settings.roomDayHours` is set (PRD open question 25); until then `/me` shows the allowance and nothing is deducted |
| Printing allowance with extra pages charged | `usage` rows written on `/reception/usage`; extra pages are priced from `settings.extraPagePrice`, or saved with `chargeLyd = null` ("price not set") |
| Desks and rooms booked by the **whole day** only | `bookings.date` (a date, no time) |
| The admin marks each physical desk **Fixed** or **Shared** | `spaces` rows with `kind = desk`, a unique `number` and `deskType`. The shared capacity is **counted from these rows**, never typed in, so fixed + shared always equals the real desks |
| Shared desk availability, used by daily customers **and** subscribers without a fixed desk | Server rule in `POST /api/bookings`: free = active shared desks − shared-desk bookings for that date that are `pending_payment` or `confirmed`. Fixed desks are never counted |
| Customer picks a date, never a specific desk | A shared-desk booking has `kind = shared_desk` and no `spaceId`; reception seats the customer on arrival |
| Subscribers with a fixed desk come any day without booking | `fixed_desk_assignments` (desk, subscription, start, end) with an exclusion constraint: one subscriber per desk at a time. Written by a receptionist on `/reception/fixed-desks` (decided P36). If proposed P37 is approved, only the admin writes it, on `/admin/fixed-desks` |
| Subscribers without a fixed desk book an included shared-desk day | `bookings.subscriptionId` set and `included = true`; no payment, status `confirmed` at once, only on days the subscription is active |
| Included days booked at most 7 days ahead, rolling (P39, proposed) | Server rule in `POST /api/bookings` for `included = true`: date must be within `settings.includedBookingWindowDays` (7) of today |
| One person takes one desk a day | Partial unique index on `bookings (userId, date)` for active shared-desk bookings |
| Changing a shared desk to fixed can't push a day over capacity | Server rule in `PATCH /api/admin/spaces/:id`: locks the shared desk rows, checks every future date, answers 409 with the dates that would overflow |
| Admin enters desks, rooms and room size | `spaces` rows on `/admin/spaces`. Nothing is fixed in the code |
| Deactivate instead of delete when future bookings exist (P24, proposed) | `spaces.active`; `DELETE /api/admin/spaces/:id` answers 409 while future active bookings exist |
| Pending Payment, a hold, then Confirmed after payment | `bookings.status` and `bookings.holdUntil`; pg-boss job `release-expired-holds` runs every 5 minutes. A held booking counts as taken |
| Payment deadline set by the admin | `settings.paymentDeadlineHours` |
| Customer pays online by **bank transfer or cash at the desk** | `payments.method`. Transfer: the customer uploads the receipt (`receiptKey`). Cash: the booking stays Pending Payment until a receptionist records and confirms the cash. With P40 (proposed), a cash booking's `holdUntil` is the booked day at `settings.cashArrivalDeadline` instead of the normal payment deadline, so it is paid on arrival |
| Receipts and the WhatsApp "payment confirmed" message | `payments.receiptKey` in a **private** Cloudflare R2 bucket (staff see it through a short-lived signed link); verifying a payment queues a `notifications` row |
| Cancel and refund only at least 1 day before the start date | Server rule in `POST /api/bookings/:id/cancel` using `settings.cancelCutoffDays` (starts at 1); writes a `refunds` row with status `owed` when money was paid |
| Included days can be cancelled until the day starts (P38, proposed) | Same endpoint: when `included = true`, the cutoff is the booked day's opening time instead of `cancelCutoffDays`; no refund row |
| Refund records (P27, proposed) | `refunds` table: amount, reason, method, status, `refundedBy` |
| Who can be checked in today | Server rule in `POST /api/checkins`: a confirmed booking for today, **or** an active fixed-desk assignment for today. A subscriber without a fixed desk and no confirmed booking gets 409 "no booking for today" |
| Face check-in with 3 attempts, then a manual ID check (P13, P15, proposed) | Face matching runs **in the reception browser** on `/reception/arrivals`; the result goes to `POST /api/checkins`, which stores `method`, `attempts`, `reason`, `outcome` in `check_ins` |
| First face photo taken by the receptionist (P13, proposed) | `face_profiles` (photo in private R2, face descriptor in Postgres), written on `/reception/customers/:id` |
| Only the admin and authorized receptionists see face photos and ID numbers (P14, proposed) | Server rule: `user.canSeeIdentity` is checked before the API returns `nationalId`, the photo link or the descriptor |
| Lockers for Advanced and Ultimate | `lockers` and `locker_assignments`; the server refuses if the plan's `hasLocker` is false |
| Paper contract details (name, ID number, signature, representative, stamp) | `contracts` table; the signed paper is scanned into private R2 (`scanKey`) |
| WhatsApp messages: one per booking after payment is confirmed, plus a subscription-ending reminder (P19, proposed) | `notifications` table and the pg-boss job `send-whatsapp`, calling the WhatsApp Cloud API. `settings.whatsappMonthlyCap` stops sending when the budget is reached |
| Arabic (right-to-left) and English | `user.locale` and `next-intl` message files; `dir="rtl"` on Arabic pages |
| 1 admin and 2 receptionists at launch | `user.role`; no public sign-up for staff. The admin creates staff accounts on `/admin/staff` |

## 1. Diagram

```mermaid
flowchart TB
    subgraph PEOPLE["Who uses it: a browser, nothing to install"]
        direction LR
        C["<b>Customer</b> · own phone<br/>book a shared desk day or a room day<br/>pay by transfer or cash at the desk<br/>my plan · my bookings"]
        R["<b>Receptionist ×2</b> · reception laptop + its webcam<br/>face check-in · walk-ins · confirm payments<br/>assign fixed desks · printing · lockers"]
        A["<b>Admin</b> · the manager<br/>desks (Fixed or Shared), rooms, plans<br/>prices, settings · staff · reports"]
    end

    subgraph BROWSER["Runs inside the reception browser"]
        FACE["<b>Face matcher</b> · @vladmandic/human<br/>webcam frame → face descriptor<br/>compared with the stored one<br/>3 tries, then manual ID check"]
    end

    subgraph VPS["Libyan Spider VPS Araneae · Tripoli · Docker Compose"]
        direction TB
        PROXY["<b>Caddy</b><br/>HTTPS for 360space.ly"]
        subgraph APP["Next.js app · TypeScript"]
            direction LR
            UI["<b>Pages</b><br/>/book · /me<br/>/reception/* · /admin/*<br/>next-intl: Arabic RTL + English"]
            AUTH["<b>Better Auth</b><br/>phone + password<br/>roles: customer, reception, admin"]
            API["<b>Hono API + Zod</b><br/>/api/bookings · /api/payments<br/>/api/checkins · /api/fixed-desks<br/>/api/usage · /api/admin/*"]
            JOBS["<b>pg-boss jobs</b><br/>release expired holds (5 min)<br/>monthly benefit reset<br/>send WhatsApp · nightly backup"]
        end
        DB[("<b>PostgreSQL 18</b><br/>Drizzle ORM<br/>all rules and settings")]
    end

    R2[("<b>Cloudflare R2</b> · private buckets<br/>receipts · face photos<br/>contract scans · nightly backups")]
    WA["<b>WhatsApp Cloud API</b> · Meta<br/>utility templates"]

    C -->|HTTPS| PROXY
    R -->|HTTPS| PROXY
    A -->|HTTPS| PROXY
    R --- FACE
    FACE -->|"match result + attempts only"| API
    PROXY --> UI
    UI --> AUTH
    UI --> API
    API -->|"checks role first;<br/>ID number and photos only<br/>for canSeeIdentity"| AUTH
    API -->|"shared desk: lock the shared desk rows,<br/>count the day's bookings, insert;<br/>room: lock the room row;<br/>full → 409"| DB
    API -->|"check-in: confirmed booking today<br/>or active fixed desk today,<br/>else 409"| DB
    AUTH --> DB
    JOBS --> DB
    API -->|"signed upload / view links"| R2
    JOBS -->|"pg_dump every night"| R2
    JOBS -->|"payment confirmed,<br/>subscription ending"| WA
```

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Next.js (React, TypeScript) pages | VPS, Docker | One app for customers, reception and admin; the course stack, so Day 8 code drops straight in |
| Hono API + Zod | Inside the Next.js app | Every rule (shared capacity, holds, cancel cutoff, who can check in, who sees ID numbers) is checked on the server, with the right status code; bad data never reaches the database |
| Better Auth | Inside the app, tables in Postgres | Phone + password suits WhatsApp users; roles keep reception and admin pages closed; staff accounts are created only by the admin |
| PostgreSQL 18 + Drizzle | VPS, Docker volume | Row locks make "never past capacity" true under load; exclusion constraints stop a fixed desk going to two subscribers; migrations track every change |
| pg-boss | Inside the app, queue in Postgres | Holds must expire, benefits reset monthly, messages retry: no extra queue service to pay for |
| Face matcher (@vladmandic/human, MIT licence) | Reception laptop browser | Uses the laptop webcam (P14), costs nothing per check, and the live face never leaves 360 Space |
| Caddy | VPS, Docker | Automatic HTTPS certificate for 360space.ly |
| Cloudflare R2 | Cloudflare | Private storage for receipts, face photos and contract scans, plus backups off the server; inside the free tier |
| WhatsApp Cloud API | Meta | The PRD's chosen channel; utility templates only, no marketing |
| Libyan Spider VPS Araneae (2 vCPU, 4 GB, 40 GB SSD) | Tripoli data centre | Local provider billed in LYD; 4 GB leaves room for Postgres and the app together |

## 3. Data

```mermaid
erDiagram
    user ||--o{ session : "logs in"
    user ||--o{ account : "password lives in"
    user ||--o| face_profiles : "has one"
    user ||--o{ subscriptions : "buys"
    user ||--o{ bookings : "makes"
    plans ||--o{ subscriptions : "sold as"
    spaces ||--o{ bookings : "room booked in"
    spaces ||--o{ fixed_desk_assignments : "fixed desk given in"
    subscriptions ||--o{ fixed_desk_assignments : "holds"
    subscriptions ||--o{ bookings : "includes shared-desk days"
    subscriptions ||--o{ usage : "uses benefits"
    subscriptions ||--o| contracts : "signed as"
    subscriptions ||--o{ locker_assignments : "gets"
    lockers ||--o{ locker_assignments : "assigned in"
    user ||--o{ payments : "pays"
    bookings ||--o{ payments : "paid by"
    subscriptions ||--o{ payments : "paid by"
    payments ||--o{ refunds : "refunded by"
    bookings ||--o| check_ins : "checked in once"
    subscriptions ||--o{ check_ins : "fixed-desk visits"
    user ||--o{ notifications : "receives"

    user {
        text id PK
        text name
        text phoneNumber UK "WhatsApp number"
        text nationalId "seen only with canSeeIdentity"
        text role "customer, reception, admin"
        boolean canSeeIdentity "admin sets it for receptionists"
        text locale "ar or en"
    }
    session {
        text id PK
        text userId FK
        timestamp expiresAt
    }
    account {
        text id PK
        text userId FK
        text password "hash only"
    }
    face_profiles {
        text userId PK,FK
        text photoKey "private R2"
        real_array descriptor "face embedding"
        timestamp consentAt
        text takenBy FK "receptionist"
    }
    plans {
        uuid id PK
        text name
        text period "day or month"
        numeric priceLyd
        integer internetMbps
        integer deviceLimit "null = unlimited"
        integer printPages
        integer roomHours "set by the admin"
        boolean hasLocker
        boolean active
    }
    spaces {
        uuid id PK
        text kind "desk or meeting_room"
        text number UK "desk number or room name"
        text deskType "fixed or shared, desks only"
        integer people "room size, rooms only"
        numeric dailyPriceLyd "rooms only, null = not set"
        boolean active "hide without deleting"
    }
    fixed_desk_assignments {
        uuid id PK
        uuid spaceId FK "a fixed desk"
        uuid subscriptionId FK
        date startDate
        date endDate "subscription end"
        text assignedBy FK "receptionist"
    }
    subscriptions {
        uuid id PK
        text userId FK
        uuid planId FK
        date startDate "picked by the customer"
        date endDate
        text status "pending_payment, active, ended, cancelled"
        timestamp holdUntil
        numeric pricePaidLyd "copied from plan"
        integer roomHours "copied from plan"
        integer printPages "copied from plan"
    }
    bookings {
        uuid id PK
        text kind "shared_desk or room"
        uuid spaceId FK "rooms only"
        text userId FK
        uuid subscriptionId FK "set when included"
        boolean included "true = covered by subscription"
        date date "whole day, 9 AM to 9 PM"
        text status "pending_payment, confirmed, cancelled, expired"
        text payChoice "transfer or cash, null when included"
        timestamp holdUntil "null when included; cash: arrival deadline (P40)"
        text createdBy FK
    }
    payments {
        uuid id PK
        text userId FK
        uuid bookingId FK "one of the three"
        uuid subscriptionId FK
        uuid usageId FK "extra charge"
        numeric amountLyd
        text method "transfer or cash"
        text receiptKey "private R2"
        text status "awaiting, verified, rejected"
        text recordedBy FK
        text verifiedBy FK
    }
    refunds {
        uuid id PK
        uuid paymentId FK
        numeric amountLyd
        text reason
        text method
        text status "owed or refunded"
        text refundedBy FK
    }
    usage {
        uuid id PK
        uuid subscriptionId FK
        text kind "printing or room"
        integer quantity
        integer extraQuantity
        numeric chargeLyd "null = price not set"
        date month
        text recordedBy FK
    }
    lockers {
        uuid id PK
        text number UK
        boolean active
    }
    locker_assignments {
        uuid id PK
        uuid lockerId FK
        uuid subscriptionId FK
        date startDate
        date endDate
    }
    contracts {
        uuid subscriptionId PK,FK
        text repName
        text repTitle
        date signedOn
        text scanKey "signed paper, private R2"
    }
    check_ins {
        uuid id PK
        text userId FK
        uuid bookingId FK,UK "daily customers and subscribers without a fixed desk"
        uuid subscriptionId FK "subscribers with a fixed desk"
        date day
        text method "face or manual_id"
        integer attempts "1 to 3"
        text outcome "matched, verified_manually, refused"
        text reason "required for manual_id"
        text staffId FK
    }
    notifications {
        uuid id PK
        text userId FK
        text template
        text status "queued, sent, failed, capped"
        timestamp sentAt
    }
    settings {
        text key PK
        text value "set by the admin"
    }
```

**Shared desk availability for a date** = active `spaces` rows with `kind = desk` and `deskType = shared` − `bookings` with `kind = shared_desk`, that `date`, and status `pending_payment` or `confirmed`. Fixed desks never enter this number, even on days their subscriber stays home. Because the shared capacity is counted from real desk rows, it can never be more than the desks that exist.

| Table | Who writes it | The rule it holds |
|---|---|---|
| `user` | Better Auth; the admin for staff | Phone number is unique; staff roles are only set by the admin; `nationalId` is returned only when the caller has `canSeeIdentity` |
| `face_profiles` | Receptionist (first visit) | One profile per customer; consent time is required before a photo is saved |
| `plans` | Admin | Prices and benefits live here, not in the code; `roomHours` is the admin's number (contract values 5 and 20 to start) |
| `spaces` | Admin | Each desk is exactly one of Fixed or Shared; unique number. Shared → Fixed or deactivate is refused (409) if any future date would then have more shared bookings than shared desks. A fixed desk with an active assignment can't be changed or deactivated |
| `fixed_desk_assignments` | Receptionist | Only desks with `deskType = fixed`; exclusion constraint: no two assignments of one desk overlap; one active assignment per subscription; ends with the subscription |
| `subscriptions` | Customer (online) or receptionist | Becomes `active` only when a payment is verified; benefits are copied at sale |
| `bookings` | Customer or receptionist | **Shared desk:** in one transaction, lock the active shared desk rows (`SELECT … FOR UPDATE`), count that date's pending + confirmed shared bookings, insert only if below the count; full → 409. **Included** bookings need an active subscription covering the date and no fixed desk, and are `confirmed` at once. One active shared-desk booking per person per day (partial unique index). **Room:** lock the room row; one active booking per room per day (partial unique index) |
| `payments` | Customer (transfer) or receptionist (cash or transfer) | Points to exactly one of booking, subscription or extra charge (check constraint); only staff verify; verifying confirms the booking or subscription and queues the WhatsApp message |
| `refunds` | System on cancel; receptionist marks refunded | Created only when money was paid and the cancel happens at least `cancelCutoffDays` before the start date |
| `usage` | Receptionist; system for room days | Extra quantity is charged at the admin's price, or left `null` as "price not set"; reset per `month` |
| `lockers`, `locker_assignments` | Admin; receptionist | Only for plans with `hasLocker`; one active assignment per locker |
| `contracts` | Receptionist | One per subscription |
| `check_ins` | Receptionist | Allowed only with a **confirmed** booking for today, or an **active fixed-desk assignment** for today; otherwise 409. One per booking (`bookingId` unique) and one per person per day (unique `userId, day`); `manual_id` needs `reason` and `staffId` |
| `notifications` | pg-boss job | Stops sending when the month's count reaches `whatsappMonthlyCap` |
| `settings` | Admin | `paymentDeadlineHours`, `cashArrivalDeadline` (P40, time not given yet), `cancelCutoffDays`, `includedBookingWindowDays` (P39, 7), `extraPagePrice`, `roomDayHours` (empty until the client answers), `subscriptionReminderDays` (not given yet), `whatsappMonthlyCap` |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Libyan Spider VPS Araneae (2 vCPU, 4 GB RAM, 40 GB SSD), 245 LYD a quarter | 1 | 245 (first quarter) | 81.67 | [libyanspider.com/virtual-private-servers](https://libyanspider.com/virtual-private-servers/) |
| Domain 360space.ly, 40 LYD a year | 1 | 40 (first year) | 3.33 | Course brief (local registrar) |
| Cloudflare R2 (10 GB-month storage free; receipts, photos and a few-MB nightly dump stay under it) | 1 | 0 | 0 | [developers.cloudflare.com/r2/pricing](https://developers.cloudflare.com/r2/pricing/) |
| WhatsApp utility messages, Libya ("Rest of Africa"): 0.0040 USD = 0.0452 LYD each. Worst case 60 bookings × 30 days + 120 subscription reminders = 1,920 a month | 1,920 | 0 | 86.78 | [Meta: Pricing on the WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) |
| Face matching (open-source library in the browser, existing laptop webcam) | 1 | 0 | 0 | MIT licence, no fee |
| **Total** | | **285** | **171.78** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD.

Both totals are inside the budgets. The worst case assumes a busy day (60 bookings) every day of the month, with **one** WhatsApp message per booking ("payment confirmed", or "booking confirmed" for included subscriber days) plus one "subscription ending" reminder per subscriber. A second message when a booking is first made would add about 81 LYD a month and push the total to about 253 LYD, over the 200 LYD budget; the website shows that status instead (PRD P19, proposed). `settings.whatsappMonthlyCap` defaults to 2,500 messages (113 LYD) so a mistake can't push the bill past 200 LYD.

## 5. When it fails

**The face check fails to recognise a real customer** (bad lighting, glasses, the webcam is broken).

The matcher runs at most 3 attempts. After the third miss, the arrivals screen shows "Face not recognised. Check the ID card", the customer's name, and the last four digits of their ID number. If the receptionist confirms the card matches, they press "Verified by ID card" and must type a reason. `check_ins` saves `method = manual_id`, `outcome = verified_manually`, the reason and the receptionist. The customer sees nothing worse than a short wait at the desk. If the webcam is broken, the receptionist can go straight to the ID check, and the admin's attendance report shows how many check-ins were manual that day.

## 6. Not built

**A paid cloud face-recognition service (for example AWS Rekognition).** It would charge for every check and send customers' face photos to a server outside Libya. The open-source matcher in the reception browser costs nothing, keeps the live image on the laptop, and the manual ID check covers the cases it misses. The PRD lists face matching as a risk that needs a proof of concept, so it is cheap to replace if the test fails.

## 7. Overruled

**A fixed desk for every monthly subscriber, with no daily booking.** The first proposal (P36) gave every monthly subscriber a fixed desk, reserved for the whole month, and let them walk in any day without booking. I changed it because the numbers don't fit: about **120 subscribers** can't each get a fixed desk when the venue has about **40 desks**. Letting subscribers without a desk walk in would also bring back the client's real problem, two people coming for the same desk.

What I chose instead:
- The admin marks each physical desk Fixed or Shared, so fixed desks can never be more than the real desks.
- Subscribers **with** a fixed desk come any working day of their subscription without booking. Their desk stays reserved even on days they don't come.
- Subscribers **without** a fixed desk book a shared desk for each day they come. The booking is included in their plan, at no extra cost.
- Daily customers and these subscribers share one shared-desk availability, checked in a locked transaction, so a day can never be overbooked.
- No walk-ins: a subscriber without a fixed desk needs a confirmed booking for today before check-in.
