# 360 Space: ib092

## 0. What my PRD adds

Every feature in my Day 3 PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| Four plans from the contract annex (Pro, Advanced, Ultimate, Daily) with their price, internet, devices, print pages and locker (F2) | `plans` rows seeded from the annex, editable on `/admin/plans`. Length is `durationDays` (30 or 1), so a weekly or quarterly plan is a new row, not new code |
| What each plan may book, and how many free hours: meeting rooms 5 h for Advanced, 20 h for Ultimate, none for Pro and Daily (F5) | `plan_access` rows: plan × space type × hours for the whole subscription (empty = unlimited). No row = that plan can't book that type, and its page is hidden |
| A plan sold keeps its terms even if the admin edits the plan later | `subscriptions.priceLyd` and `subscription_access` are copied from the plan when it is sold |
| Accounts with phone number and password; no self sign-up (F1) | Better Auth. The admin creates every account; reception may create **subscriber** accounts only, for walk-ins buying a plan it can sell. Never a staff account |
| A private first password | `user.mustChangePassword` is set when an account is created or its password reset; until the person picks their own, every page goes to `/change-password` and the API answers 403 |
| Expired subscription: can log in and see status, but cannot book (F1, F2) | Worked out as `subscriptions.endsOn < today`; server answers 403 on `POST /api/bookings`; booking buttons disabled with "No active subscription" |
| One subscription per person at a time; a renewal starts the day after the current one ends | Database exclusion constraint on `subscriptions` (same `userId`, overlapping dates, not voided) |
| Booking a date in an already-sold renewal | The server uses the subscription **whose dates contain the booking date**, not the one running today |
| Upgrade or downgrade in the middle of a month | `POST /api/admin/subscriptions/:id/change-plan`: the new subscription runs from the later of today and the old start date to the **old end date**; hours already used are carried over; bookings from today on move across; any the new plan can't hold are listed and cancelled (section 3) |
| Admin can suspend, resume or end a subscription early | `subscriptions.suspendedAt` (resume clears it). End early: `voidedAt` if `startsOn` is today or later, otherwise `endsOn` set to yesterday. Suspending or ending cancels its future bookings with a reason |
| Reception sells a daily pass to a walk-in (50 LYD) without waiting for the manager | `plans.receptionCanSell` (true for Daily only): reception finds the person by phone or creates their subscriber account, then sells the plan |
| Daily plan books only its own day (F3) | Daily subscription has `startsOn = endsOn`; server rule "booking inside the subscription's dates", else 400 |
| Seats and desks booked in fixed slots: Morning, Afternoon, Full day (F3, F4) | `space_types.bookingMode = 'slot'`; `slots` table (names and times set by the admin); each slot is trimmed to the day's opening hours; `bookings.slotId` |
| A slot already under way can still be booked | Allowed until the slot ends (`endsAt > now`), never after; useful for walk-ins at 11:00 |
| Meeting rooms by the hour, in clean steps (F5) | `space_types.bookingMode = 'hourly'` with `stepMinutes` (30) and `minMinutes` (60) |
| The admin can add a new meeting room, or turn a seat area into one | A meeting room is a `spaces` row whose `spaceTypeId` is the meeting-room type. Changing the type is an edit; future bookings that no longer fit are listed and cancelled with a reason. Past hours are not rewritten, because each booking copied its `spaceTypeId` |
| Holidays (Eid) and special hours (Ramadan) | `special_days`: a date range, closed or open with its own hours; slots are trimmed to those hours (Morning 09:00–13:00 becomes 10:00–13:00 when Ramadan opens at 10:00) |
| Book at most a few days ahead, so no one holds the best desk all month | `settings.maxDaysAhead` (7 by default); server refuses later dates with 400 |
| Cancel only before start; frees the place and returns room hours (F8) | `POST /api/bookings/:id/cancel` by the subscriber, or by reception and the admin for them: `status = 'cancelled'`, `cancelledAt`, `cancelledBy`, `cancelReason`; refused after `startsAt` |
| No two overlapping seat or desk bookings for one subscriber (F4) | Server rule in the booking transaction, under the lock on the person's subscription, else 409 |
| Reception books for a subscriber who is present (F4, P8) | `bookings.createdBy`; same `POST /api/bookings`; **Book and check in** also records a scan with `source = 'desk'` |
| A unique QR per booking, nothing personal inside, works if typed by hand (F6, F7) | `bookings.code`: 10 random characters, unique; shown as QR and as text on the booking details page |
| QR scan with one clear reason when invalid, every scan logged with the staff member (F7) | `scans` table (`result`, `reason`, `staffId`); `POST /api/scans`; page `/reception/scan` |
| Check-in once; a second scan shows "already used" and the first time (F7) | `UPDATE bookings SET status = 'checked_in' WHERE status = 'confirmed'`, in the same transaction as the scan log; `bookings.checkedInAt` |
| Early-entry margin set by the admin (F7) | `settings.earlyEntryMinutes`: a QR is valid from `startsAt − earlyEntryMinutes` until `endsAt`, so late arrivals inside their booking get in |
| No-show when a booking ends without check-in (F8) | Worked out: `status = 'confirmed'` and `endsAt` passed; no stored status, no job |
| Space out of service, with the upcoming bookings it affects (F9) | `spaces.status = 'out_of_service'`; affected bookings listed before saving |
| Lockers for plans that include one (F2) | `lockers` table; `subscriptions.lockerId`; server refuses when the plan has no locker or the locker is on another current subscription |
| Present now vs building capacity (F10) | `settings.buildingCapacity` against today's `checked_in` bookings whose `endsAt` has not passed, on `/admin/attendance`. An estimate: there is no check-out, so someone who leaves early still counts until their booking ends |
| Attendance log filtered by date, subscriber and result (F10) | `scans` joined to `bookings` and `user`, on `/admin/attendance` |
| Who changed a price, a capacity or a plan, and when | `audit_log`: every admin and reception change, with the values before and after |
| Contract signed date (F2) | `user.contractSignedOn`, `user.contractNumber` |
| Arabic and English | next-intl, `user.locale`, `/ar/...` and `/en/...` routes, RTL for Arabic; every name the admin enters has an Arabic and an English column |
| Password recovery with no SMS or email (P1) | Admin resets the password from `/admin/subscribers` (Better Auth admin plugin); the person must change it at next login |
| Internet outage at reception (R4) | Print button on `/reception/today`, reprinted any time; paper walk-in sheet; **From paper** entry when the line is back (section 5) |

## 1. Diagram

```mermaid
flowchart TB
    subgraph USERS["Who uses it: a browser in Arabic or English, nothing to install"]
        direction LR
        S["<b>Subscriber</b> · own phone<br/>book a seat, desk or room<br/>show the booking QR · cancel"]
        R["<b>Reception</b> · laptop with camera<br/>scan QR or type the code<br/>today's bookings · book and check in<br/>sell a daily pass · print today's list"]
        A["<b>Admin</b> · the manager<br/>plans, prices, who books what<br/>space types, spaces, slots, hours<br/>subscribers · attendance · change log"]
    end

    subgraph DO["DigitalOcean Droplet · 2 GB + 2 GB swap · Frankfurt · Docker Compose"]
        direction TB
        CADDY["<b>Caddy</b><br/>HTTPS for fada360.ly<br/>certificate renewed by itself"]
        subgraph APP["Next.js app · TypeScript · Node 24 · image built off the server"]
            direction LR
            PAGES["<b>Pages</b><br/>/[locale]/book · /rooms · /my-bookings<br/>/reception/scan · /reception/today<br/>/admin/... · /change-password<br/>next-intl: ar RTL, en LTR"]
            AUTH["<b>Better Auth</b><br/>phone + password, login rate limit<br/>admin creates accounts; reception<br/>creates walk-in subscribers only<br/>first password must be changed"]
            API["<b>Hono API</b> + Zod<br/>POST /api/bookings<br/>POST /api/bookings/:id/cancel<br/>POST /api/scans<br/>/api/admin/..."]
        end
        subgraph PG["PostgreSQL 18 · Drizzle ORM · time zone Africa/Tripoli"]
            direction LR
            T1["<b>user · session · account</b>"]
            T2["<b>plans · plan_access<br/>subscriptions · subscription_access<br/>lockers</b><br/>what each person paid for"]
            T3["<b>space_types · spaces · slots<br/>opening_hours · special_days<br/>settings</b><br/>everything the admin sets"]
            T4["<b>bookings</b><br/>times, type, status, code"]
            T5["<b>scans</b><br/>every scan, valid or not"]
            T6["<b>audit_log</b><br/>every change, before and after"]
        end
        DUMP["<b>pg_dump</b> container<br/>02:00 every night<br/>keeps 14 dumps on disk"]
    end

    SNAP["<b>DigitalOcean daily backups</b><br/>copy of the whole server, dumps included<br/>kept off the server"]

    USERS -->|"HTTPS"| CADDY --> PAGES
    PAGES --> API
    API -->|"checks the role first"| AUTH --> T1
    API -->|"admin; reception sells<br/>plans marked for it"| T2
    API -->|"admin only: lock, recompute the<br/>bookings a change breaks, confirm"| T3
    API -->|"one transaction: lock the person's<br/>subscription, then the space;<br/>open? allowed? peak check, hours left?<br/>insert, else 409 or 403"| T4
    API -->|"one transaction: check in once,<br/>then log the final result"| T5
    API -->|"same transaction as every change"| T6
    PG --> DUMP
    DO -->|"every day"| SNAP
```

Two states are **worked out, never stored**, so no background job is needed: a subscription is *expired* when `endsOn` is before today, and a booking is a *no-show* when it is still `confirmed` after `endsAt`.

**Check-in: why a QR code fits 360 Space.** The client left check-in open; my PRD chose a QR code per booking. It fits because every subscriber already books from their own phone, so the QR is already in their hand, and reception already has a laptop with a camera, so there is nothing to buy (0 LYD). The code proves more than a name would: this person has a booking, for this space, at this time, on a subscription that is still valid, and it works once only, so a screenshot passed to a friend is caught as "already used" with the first check-in time. It holds no personal data, just a random code. When the camera struggles, reception types the same code; when the internet is down, the printed list has the codes (section 5). A card reader or a smart lock would cost money and still need a fallback; checking by name alone would not prove that this person booked this place at this time.

**Time zone.** The server is in Frankfurt (which changes clocks in summer); the space is in Benghazi (UTC+2 all year). Every moment is stored as `timestamptz` (Drizzle `withTimezone: true`), the database's `timezone` is set to `Africa/Tripoli` so `CURRENT_DATE` means today in Benghazi, and the app reads every date, opening hour and slot time in `Africa/Tripoli`, never in the server's time. Without this, bookings near midnight land on the wrong day twice a year.

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Server | DigitalOcean Droplet, 2 GB, Frankfurt region, Docker Compose, plus a 2 GB swap file | One small server is plenty for ~120 subscribers and ~60 bookings a day. Daily backups of the whole server are one switch. Prices are in USD on a public page. The swap file absorbs memory peaks |
| Build | The app's Docker image is built on GitHub Actions (or the developer's laptop) and pulled by the server | `next build` next to PostgreSQL on 2 GB can run out of memory; the server only runs the finished image |
| Web server | Caddy, in a container | HTTPS certificate obtained and renewed automatically; a 3-line config |
| App | Next.js (React, TypeScript) on Node 24 | One app serves every page and the API; it is the course starter |
| Pages | shadcn/ui, TanStack Query, next-intl | Phone-first forms; every request shows loading, error and success; Arabic RTL by default, English LTR, both from one set of pages |
| API | Hono + Zod inside Next.js | Every input validated before it reaches the database; exact status codes (400, 403, 409) for each PRD rule |
| Accounts | Better Auth (phone number + admin plugins) | Phone and password login, roles, no public sign-up (PRD F1); passwords hashed by a tested library, not by us; its built-in rate limit slows password guessing. Better Auth requires an email, so each account gets a placeholder built from its user id (`<userId>@users.invalid`), never shown or mailed; it never changes, so a phone number moving to a new person can't clash with it |
| Database | PostgreSQL 18 with Drizzle ORM, in a container | Row locks inside a transaction stop two people taking the last place (PRD R3). Exclusion constraints (`btree_gist`) stop two subscriptions overlapping for one person, and two special-day ranges overlapping, in the database itself. Drizzle migrations track every change to the tables |
| Setup | `npm run db:seed`, once | Creates the first admin from `ADMIN_PHONE` and `ADMIN_PASSWORD` in `.env` (who must change the password at first login), the `settings` row, the four plans and their access from the contract annex, the three space types, example slots and opening hours. Spaces and subscribers are then entered by the admin |
| QR | `qrcode` makes the image; `@zxing/browser` scans it with the laptop camera | Works in every browser, Safari included. The QR holds only a random booking code, no name or ID (PRD F6) |
| Backups | A pg_dump container every night, then DigitalOcean daily backups copy the server | A clean dump can be restored on its own; the daily server copy takes it off the machine. No extra storage account |
| Domain | fada360.ly from a local registrar | Local name; DNS at the registrar |

## 3. Data

```mermaid
erDiagram
    user ||--o{ session : "logs in"
    user ||--o{ account : "password lives in"
    user ||--o{ subscriptions : "holds"
    plans ||--o{ subscriptions : "sold as"
    plans ||--o{ plan_access : "may book"
    space_types ||--o{ plan_access : "booked under"
    subscriptions ||--o{ subscription_access : "copied terms"
    space_types ||--o{ subscription_access : "booked under"
    lockers |o--o{ subscriptions : "assigned to"
    space_types ||--o{ spaces : "kind of"
    subscriptions ||--o{ bookings : "pays for"
    user ||--o{ bookings : "makes"
    spaces ||--o{ bookings : "is booked in"
    space_types ||--o{ bookings : "type when booked"
    slots |o--o{ bookings : "seat and desk time"
    bookings |o--o{ scans : "scanned at reception"
    user ||--o{ scans : "staff who scanned"
    user ||--o{ audit_log : "changed"

    user {
        text id PK
        text name
        text phoneNumber UK "login and contact, editable"
        text email UK "placeholder from the user id: Better Auth needs one, never shown"
        text role "subscriber, reception, admin"
        text locale "ar or en, default ar"
        text contractNumber UK "finds the paper contract; the ID number stays on paper"
        date contractSignedOn "from the paper contract"
        boolean mustChangePassword "true after create or reset"
        boolean banned "left or deactivated; history kept"
        timestamptz createdAt
    }
    session {
        text id PK
        text userId FK
        text token UK
        timestamptz expiresAt
    }
    account {
        text id PK
        text userId FK
        text password "hash only"
    }
    plans {
        uuid id PK
        text nameAr
        text nameEn "Pro, Advanced, Ultimate, Daily"
        integer durationDays "30 or 1; 7 for a weekly plan"
        numeric priceLyd "500, 750, 900, 50"
        integer internetMbps "shown only"
        integer maxDevices "null = unlimited or not stated"
        integer printPages "shown only"
        boolean includesLocker
        boolean receptionCanSell "true for Daily"
        boolean active "false = no longer sold"
    }
    plan_access {
        uuid planId PK,FK
        uuid spaceTypeId PK,FK
        integer hoursPerPeriod "for the whole subscription; null = unlimited"
    }
    subscriptions {
        uuid id PK
        text userId FK
        uuid planId FK
        date startsOn
        date endsOn "same day for daily; yesterday when ended early after it started"
        numeric priceLyd "copied from the plan; admin may discount"
        uuid lockerId FK "only if the plan includes a locker"
        timestamptz suspendedAt "null unless suspended; resume clears it"
        timestamptz voidedAt "ended or replaced on or before its first day; ignored everywhere"
        text createdBy FK "admin, or reception for plans it can sell"
        timestamptz createdAt
    }
    subscription_access {
        uuid subscriptionId PK,FK
        uuid spaceTypeId PK,FK
        integer hoursPerPeriod "copied from plan_access when sold"
        numeric hoursCarried "hours already used before a mid-month plan change"
    }
    lockers {
        uuid id PK
        text number UK "e.g. 07"
        boolean active "false when broken"
    }
    space_types {
        uuid id PK
        text nameAr
        text nameEn "Seat, Desk, Meeting room"
        text bookingMode "slot or hourly"
        integer stepMinutes "hourly only: 30"
        integer minMinutes "hourly only: 60"
        boolean active
    }
    spaces {
        uuid id PK
        uuid spaceTypeId FK "change it to turn a seat area into a meeting room"
        text nameAr
        text nameEn
        integer capacity "people at the same time, above 0; 1 for a desk or room"
        integer seats "people it fits, shown for rooms"
        text status "available, out_of_service, or retired"
    }
    slots {
        uuid id PK
        text nameAr
        text nameEn "e.g. Morning, Afternoon, Full day"
        time startsAt "e.g. 09:00; trimmed to the day's hours"
        time endsAt "e.g. 13:00"
        boolean active
    }
    opening_hours {
        integer weekday PK "0 Sunday to 6 Saturday"
        time opensAt
        time closesAt
        boolean closed
    }
    special_days {
        uuid id PK
        date startsOn "e.g. first day of Ramadan; ranges never overlap"
        date endsOn
        boolean closed "true for Eid"
        time opensAt "special hours when not closed"
        time closesAt
        text reasonAr
        text reasonEn
    }
    settings {
        integer id PK "always 1, created by the seed"
        integer buildingCapacity "shown against present now"
        integer earlyEntryMinutes "QR valid this long before start"
        integer maxDaysAhead "7: furthest date a booking can be for"
    }
    bookings {
        uuid id PK
        uuid spaceId FK
        uuid spaceTypeId FK "copied from the space when booked"
        text userId FK
        uuid subscriptionId FK "the one whose dates contain the booking"
        uuid slotId FK "slot types only; null for hourly"
        timestamptz startsAt "the slot trimmed to the day, or the room start"
        timestamptz endsAt "after startsAt"
        text status "confirmed, cancelled, checked_in"
        text code UK "10 random characters: in the QR and typed by hand"
        text createdBy FK "subscriber or reception"
        timestamptz checkedInAt
        timestamptz cancelledAt
        text cancelledBy FK "subscriber, reception or admin"
        text cancelReason "shown to the subscriber, e.g. room converted"
        timestamptz createdAt
    }
    scans {
        uuid id PK
        text code "what was scanned or typed"
        text source "camera, typed, desk, or paper (entered after an outage)"
        uuid bookingId FK "null if the code is unknown"
        text result "valid or invalid"
        text reason "unknown, cancelled, account_disabled, suspended, expired, other_date, outside_time, already_used"
        text staffId FK
        timestamptz scannedAt
    }
    audit_log {
        uuid id PK
        text userId FK "who made the change"
        text tableName "e.g. plans"
        text rowId
        text action "insert, update, delete"
        jsonb before "values before"
        jsonb after "values after"
        timestamptz changedAt
    }
```

| Table | Who writes it | The rule it holds |
|---|---|---|
| `user`, `session`, `account` | Better Auth. The admin creates any account; reception creates `subscriber` accounts only | No self sign-up (F1). `phoneNumber` is unique and is the identity in the system; the admin can change it, and bookings follow because they point to the user's id. `mustChangePassword` keeps a password set by staff from staying in use. **No national ID number is stored**: it stays on the signed paper contract, and `contractNumber` points to it. People who leave are `banned`, never deleted: their sessions end, their future bookings are cancelled, and the attendance history stays whole. The last active admin can't be banned or demoted, so the system can't lock itself out |
| `plans` | Admin | Every price and allowance is a row, never a constant in code. Seeded from the contract annex. `active = false` stops selling a plan; subscriptions already sold run to their end |
| `plan_access` | Admin | Which space types a plan may book, and how many hours for the whole subscription (empty = unlimited; a 90-day plan sets three months' hours). Seeded: every plan books seats; monthly plans also book desks; Advanced books meeting rooms 5 h, Ultimate 20 h. No row = refused with 403 and the page hidden |
| `subscriptions` | Admin; reception only for plans with `receptionCanSell` | **One subscription per person at a time:** an exclusion constraint refuses two with the same `userId` and overlapping dates (voided ones ignored), so a renewal starts the day after the current one ends. A booking is paid by **the subscription whose dates contain the booking date**, so booking into an already-sold renewal works. Price and access are **copied when sold**; the admin may lower `priceLyd` for a discount, and the change is in `audit_log`. **Expired** is not stored: it is `endsOn < today`. **Suspend** sets `suspendedAt` and cancels its future bookings; **resume** clears it (cancelled bookings stay cancelled). **End early** has one rule everywhere: if `startsOn` is today or later it sets `voidedAt`, otherwise it sets `endsOn` to yesterday; either way its future bookings are cancelled and the dates are free for a new sale. **Every change to a subscription** (change plan, suspend, resume, end early, extend) locks its row `FOR UPDATE` first, the same lock a booking takes, so a booking and a change can't interleave. A locker only if the plan includes one, and one locker is on at most one current subscription |
| `subscription_access` | The server, when a subscription is sold or its plan changed | The terms the person paid for. Hours used = `hoursCarried` + the hours of this subscription's bookings of that type (`confirmed` or `checked_in`, so no-shows count). Used + new ≤ `hoursPerPeriod`, else 403 with hours left |
| `lockers` | Admin | Numbers unique. `active = false` when broken. The system records the number only, not the contents |
| `space_types` | Admin | Seeded with Seat and Desk (`slot`) and Meeting room (`hourly`, 30-minute steps, 1 hour minimum). A new kind of space, such as a phone booth or a private office, is a new row plus `plan_access` rows, not new code |
| `spaces` | Admin | Capacity above 0. Never deleted: `retired` keeps the history. `out_of_service` and `retired` block new bookings |
| `slots` | Admin | Slot-type spaces are booked only in these. Seeded with Morning, Afternoon and Full day; the times are examples until the client confirms opening hours. On each date a slot is **trimmed to that day's hours**, and offered only if something is left. A booking copies the trimmed times, so editing a slot never moves an existing booking |
| `opening_hours` | Admin | The normal hours for each weekday |
| `special_days` | Admin | Overrides `opening_hours` for a date range: closed (Eid) or open with its own hours (Ramadan). An exclusion constraint stops two ranges overlapping, so a date has one answer. The reason is shown in Arabic or English |
| `settings` | Admin | One row, created by the seed. Building capacity, early-entry margin and how far ahead to book are data, not code |
| `bookings` | Subscriber, or reception on their behalf | **One transaction, locks always in this order** (so two transactions never wait on each other in a circle): (1) `settings` row `FOR SHARE`, so the hours and special days can't change mid-booking; (2) the subscription whose dates contain the booking date, `FOR UPDATE`, then **re-read after the lock** (an admin change may have moved its dates while the booking waited): it still contains the date, not voided, not suspended, account not banned, else 403; (3) its `subscription_access` allows the space's type, else 403; the date not more than `maxDaysAhead` away and open that day (special days first, then weekday hours); slot types take a slot trimmed to the day, hourly types start on a step, last at least the minimum and fit the hours; the booking has not already ended, else 400 (the one exception is a **paper entry** by reception after an outage, for a date within the last 7 days: see section 5); (4) the space row `FOR UPDATE`, status `available`; then the **peak check**: at the new booking's start and at the start of every active booking inside its time, count the bookings active at that moment; every count must be below capacity, else 409. (Counting every booking that merely touches the new time would wrongly refuse a Full day when the morning and afternoon each have a place.) Because the subscription is locked, no two overlapping slot bookings and no room hours beyond the allowance can slip through from two devices at once. The space's type is copied into `spaceTypeId`. Cancel only before `startsAt`; it frees the place and returns hours. A `confirmed` booking past its `endsAt` is shown as **no-show**: worked out when read, never stored. No-shows still use hours |
| `scans` | Reception (camera, typed code, desk, or from paper after an outage) | **One transaction per scan**: find the booking by code, then check in this order and stop at the first failure: `unknown`, `cancelled`, `account_disabled`, `suspended`, `expired`, `other_date`, `outside_time` (valid window: `startsAt − earlyEntryMinutes` until `endsAt`). If all pass, `UPDATE bookings SET status = 'checked_in' WHERE id = ? AND status = 'confirmed'`; if no row changes, the result is `already_used` and shows the first `checkedInAt`. Only then is the scan row written with its final result, so the log never says "valid" for a second scan. `paper` is for a booking dated today or within the last 7 days and only reception can use it: it skips `other_date`, `outside_time` and `expired` (the subscription is judged on the booking's date, not today), but never `unknown`, `cancelled`, `account_disabled` or `suspended` |
| `audit_log` | The server, in the same transaction as every admin and reception change | Who changed what and when, with the values before and after. Password hashes are never copied into it. Never edited or deleted from the app |

### What the admin can change, and what happens to bookings already made

The space will change after launch. Every change below is made on an admin page, with no code change and no deploy. One rule covers them all: **a change never silently breaks a booking.** If a change would make future bookings impossible, the admin first sees the list of those bookings. On **confirm**, one transaction locks what the change touches (the `settings` row `FOR UPDATE` for hours, special days and slots; the space row for a space), **recomputes the list**, and if it grew since the admin looked (someone booked meanwhile) shows the new list again instead of saving. The listed bookings are cancelled with a `cancelReason` the subscriber reads in "My bookings", and their hours come back. Reception can call the people on the list, since there are no SMS messages (PRD out of scope). Every change is written to `audit_log`.

| The client decides to... | What the admin edits | What happens to bookings and subscriptions already made |
|---|---|---|
| Raise or lower a plan's price | `plans.priceLyd` | Only new sales. Sold subscriptions keep their price until they end |
| Give one person a discount | `subscriptions.priceLyd` when selling | That subscription only; logged with the admin's name |
| Add a plan (weekly, student, quarterly) | New `plans` row with `durationDays`, and its `plan_access` rows | Nothing else changes |
| Stop selling a plan | `plans.active = false` | Current subscriptions run to their end |
| Give Pro 2 room hours, or let Daily book desks | Add or edit a `plan_access` row | New sales only; sold subscriptions keep their copied `subscription_access` |
| Add a new meeting room | New `spaces` row with the Meeting room type, capacity 1, seats | Bookable at once by plans whose access includes meeting rooms |
| Turn a seat area into a meeting room (or back) | Change `spaces.spaceTypeId`, `capacity` and `seats` | Future bookings made under the old type are listed, then cancelled with "This space became a meeting room". Past bookings keep their own `spaceTypeId`, so hours already used are not rewritten |
| Add a new kind of space (phone booth, private office) | New `space_types` row (slot or hourly), its spaces, and `plan_access` rows | Nothing else changes |
| Remove a space for good | `spaces.status = 'retired'` | Future bookings listed and cancelled; past bookings and attendance keep pointing to it |
| Close a space for repairs | `spaces.status = 'out_of_service'` | Future bookings listed (F9); the admin cancels them or keeps those after the repair date |
| Lower a space's capacity | `spaces.capacity` | The peak check runs on future bookings; the ones over the new capacity are listed, most recently made first, and cancelled on confirm |
| Change opening hours | `opening_hours` | Future bookings outside the new hours are listed and cancelled on confirm |
| Close for Eid, or open shorter hours in Ramadan | New `special_days` range | Slots are trimmed to the new hours for new bookings; existing bookings on those dates that fall outside the hours are listed and cancelled on confirm |
| Change the slot times | `slots` | New bookings only: existing bookings copied their times |
| Upgrade or downgrade a subscriber mid-month | Change plan on `/admin/subscribers` | One transaction that locks the old subscription first: it ends by the same rule as end early (voided if `startsOn` is today or later, otherwise `endsOn` = yesterday); the new one starts on **the later of today and the old `startsOn`** and runs to the **old end date**, so it never overlaps the subscription before it or a renewal already sold. Hours used on bookings left on the old subscription go into `hoursCarried`, so a change never hands out fresh hours. Every booking from today on moves to the new subscription; any whose type the new plan doesn't allow, or that push room hours past the new allowance (latest first), are listed and cancelled. A locker is released if the new plan has none. Any price difference is collected outside the system (PRD out of scope) and entered as the new `priceLyd` |
| Suspend, resume, or end early | `suspendedAt`, `endsOn`, `voidedAt` | Suspend and end early cancel future bookings with a reason; resume lets the person book again; ending early frees the dates for a new sale |
| Extend a subscription (gift days, travel) | `subscriptions.endsOn` | Refused only if it would overlap the next subscription |
| Replace a broken locker | `lockers.active = false`, assign another | The subscription points to the new locker |
| Change the early-entry margin, booking window or building capacity | `settings` | From the next scan or booking |
| A receptionist leaves | `user.banned = true` | Their sessions end at once; their name stays on past scans and sales |
| A subscriber leaves for good | `user.banned = true` | Sessions end, future bookings are cancelled, a scan of an old code says `account_disabled`; their history stays for reports |
| A subscriber forgets their password | Reset on `/admin/subscribers` | `mustChangePassword` is set, so the temporary password works once |
| A subscriber changes phone number | `user.phoneNumber` | Bookings and history unchanged (they point to the user's id) |
| Open a second branch | Not built (PRD out of scope) | Would add a `branchId` to `spaces`, `slots`, `opening_hours`, `special_days` and `settings` in one migration |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| DigitalOcean Basic Droplet, Regular, 2 GiB / 1 vCPU / 50 GiB SSD / 2,000 GiB transfer, $12.00 a month | 1, plus 1 month while building and testing | 135.60 | 135.60 | [digitalocean.com/pricing/droplets](https://www.digitalocean.com/pricing/droplets) |
| DigitalOcean daily backups, 30% of the Droplet price ($3.60 a month) | 1 | 40.68 | 40.68 | [docs.digitalocean.com/products/backups/details/pricing](https://docs.digitalocean.com/products/backups/details/pricing/) |
| Domain fada360.ly, 40 LYD a year | 1 year | 40.00 | 3.33 | Local registrar price from the brief |
| Caddy, PostgreSQL, Next.js, Better Auth, Drizzle, next-intl, QR libraries | Open source | 0 | 0 | Free |
| **Total** | | **216.28** | **179.61** | |

Budgets: 5,000 LYD to build (4,783.72 left), 200 LYD a month (20.39 left). 1 USD = 11.3 LYD.

Why this size: the 1 GiB Droplet ($6.00) is too tight for Next.js and PostgreSQL in one box; the 2 GiB / 2 vCPU one ($18.00, 264.42 LYD a month with daily backups) breaks the monthly budget. Daily backups cost 13.56 LYD more a month than weekly (20%), so at most one day of bookings can be lost instead of seven. If prices rise, weekly backups bring the month to 166.05 LYD with the domain.

## 5. When it fails

The one failure I planned for, and what the user sees:

**The internet at reception goes down** (PRD risk R4). The app lives on the server in Frankfurt, so the reception laptop can't reach it and the QR scan stops working.

- **Before it happens:** every morning reception presses **Print today's list** on `/reception/today`, and prints again whenever it likes (the sheet shows the time it was printed, so the newest one is obvious). It lists each booking's time, subscriber name, plan, space and booking code. A blank **walk-in sheet** sits next to it.
- **What reception sees:** the scan page shows "No connection: use today's printed list" instead of spinning. Reception asks for the subscriber's name, finds it on the sheet, checks the code shown on the subscriber's phone against the sheet, and ticks the line by hand.
- **Someone not on the sheet:** a subscriber who booked over mobile data after the last print, or a walk-in who wants a daily pass. Reception writes name, phone, booking code (if any), plan, slot and cash taken on the walk-in sheet, and lets them in.
- **What the subscriber sees:** nothing different. Their QR and code are already on their phone (the booking details page can be saved as an image, PRD F6), so they can show them without data.
- **When the line is back:** reception enters each line with **From paper** selected, for dates up to 7 days back. Ticked codes are checked in even though their time has passed, and a Daily pass from the outage day is judged on that day, so it is not refused as expired. Walk-ins get their account, daily subscription and booking for the date on the sheet: paper entry is the only path allowed to create a booking that has already ended. Everything is logged in `scans` with `source = 'paper'` and in `audit_log` with the receptionist's name, so the attendance log is complete and no one who came is counted as a no-show. A code that turns out to be invalid is logged as invalid, with its reason, for the manager to see.
- **If the server itself is down:** the same paper routine. The nightly dump plus DigitalOcean's daily backup mean at most one day of bookings is lost, and the restore is a new Droplet from the latest backup. **The restore is rehearsed once before launch** (restore last night's dump into an empty database and open today's bookings), and the time it takes is written down, so the first real restore is not the first try.

## 6. Not built

One thing I chose not to build or buy, and why:

**The national ID number.** The PRD (F2) asks the admin to record each subscriber's ID number from the contract. I chose not to store it. Nothing in the system uses it: login and identity are the phone number, which is unique, and reception matches the person by the name shown on a valid scan (F7). The ID stays on the signed paper contract, and the system keeps only `contractNumber` to find that paper. A leak can't expose what isn't stored, so PRD risk R7 (personal data leak) is gone rather than guarded, and the server can sit in Frankfurt without holding national IDs abroad.

## 7. Overruled

One thing my agent proposed that I changed, and why:

**My agent designed `payments` and `print_jobs` tables; I removed them.** From the price list alone, the agent proposed a `payments` table (every cash payment with the receptionist who took it) and a `print_jobs` table (reception records each print, and the server refuses it past the plan's free pages). My PRD's out-of-scope section says payments and invoices are handled outside the system, and printing is shown as information only, with no page tracking and no link to the printers. Building them would add two tables, two reception screens and daily work for reception that the client did not ask for. The plan keeps `printPages` as a number to show, and the admin creates a subscription after the cash is paid.
