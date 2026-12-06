# 360 Space: Hashem-Buzer

## 0. What my PRD adds

Every feature in my Day 3 PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| F-01 Self-registration from the entrance poster, with rules acceptance | Page `/register`. Columns `user.rulesAcceptedAt`, `user.workOrMajor`, `user.heardFrom`, `user.source = 'self'`. Server rule: Zod refuses the form without the rules box ticked, and a CHECK requires `rulesAcceptedAt` unless `source = 'import'`. `user.phoneNumber` is unique, so a second sign-up with the same number gets HTTP 409 and the form offers login |
| F-02 Receptionist registers a visitor without a smartphone | Page `/reception/people`. Same form and same endpoint. It writes `user.source = 'reception'` and `user.registeredBy` (the receptionist's id) |
| F-03 Login: phone number + password | Page `/login`. Better Auth `phoneNumber` plugin with password sign-in. The member picks a password at registration (at least 8 characters). Only its hash is stored, in `account.password`. Better Auth's built-in rate limit slows password guessing. Logging in sends no message, so it costs nothing |
| Forgotten password: reset code by WhatsApp | Page `/login/reset`. The plugin's `sendPasswordResetOTP` hook calls `lib/messaging.ts`, which sends one WhatsApp authentication message. The code expires after 5 minutes and works once. `settings.resetCodesPerPhoneDaily` (default 3) caps codes per phone, counted in `message_log`. Backup: reception sets a temporary password on `/reception/people` (Better Auth `admin` plugin), and `user.mustChangePassword` makes the member change it at next login. Imported members set their first password through the same reset flow |
| Session length: members 30 days, staff 12 hours | Better Auth `session.expiresIn` is 30 days. Staff sessions end after 12 hours, and reception pages have a "Switch receptionist" button that signs out and asks for the next person's password, so each payment names the person who took the money |
| F-04 Phone pass: QR rotates every 30 s, unlocked by Face ID or fingerprint | Page `/pass`. Better Auth `passkey` plugin (WebAuthn): the phone checks the face or finger, and the server only sees a signed assertion. A good assertion sets `session.passUnlockedUntil` to now + 5 minutes. Endpoint `GET /api/pass/code` answers only inside that window and returns an HMAC-signed code that is valid for 30 s. Each member has at most one passkey. The first is added at registration. Replacing it (a new phone) needs reception's approval on `/reception/people`, which sets `user.passkeyApprovedUntil` to now + 15 minutes, and registering the new passkey clears it |
| Phones without passkeys (PRD Risk 4) | Only for members reception has marked `user.passkeyExempt`, typing the account password on `/pass` sets `session.passUnlockedUntil`. These members keep one active session, so a login on another phone signs the old one out. No message is sent |
| Old, used or screenshotted QR rejected | Server rule shared by `POST /api/door/scan` and `POST /api/checkins`: reject with `code_expired` if the code is more than 30 s old, and with `code_used` if it already opened. Every scan stores its code window in `door_events.passWindow`, with a unique `(userId, passWindow)` for opened scans, so one code opens once, for entry or exit |
| Door entry: the outside reader scans the member's phone | Tanmia fits an outside and an inside reader (QR + NFC), a fail-safe electric lock and a door box (section 1). The member holds My pass up to the reader. The door box sends the scan to `POST /api/door/scan` with its own door token (`doors.tokenHash`). The server runs the F-05 checks, writes the visit with `entryPoint = 'door'` and `doorId`, logs the scan in `door_events`, and answers `open` or `deny` with a reason. The door box opens the lock only on `open` |
| F-05 Check-in validates plan and opening hours | One server function, used by the door and the tablet, checks in this order: door token, code signature, age and one use (or card known and active), user not banned, not already inside, a `paid` row in `subscriptions` covers today, today's `opening_hours` row contains the current time (Africa/Tripoli). Each refusal returns a reason code: `code_invalid` (bad signature), `code_expired`, `code_used`, `unknown_card`, `card_blocked`, `banned`, `already_inside`, `no_plan`, `plan_expired`, `space_closed`, `room_client_only`. The reader shows red, and page `/reception/scan` shows the refusal with name and photo. A bad door token gets HTTP 401 and no `door_events` row. `already_inside` counts only an open visit that started today, so an older one never blocks entry, and the feed photo lets the receptionist check for a lent phone or card. When the receptionist presses "Let in" for a member who has an open visit, the same transaction first sets its `endedAt` to now |
| Outside clients (room only) are not let in by the pass | The same function gives a user with a booking today but no plan `room_client_only`, so the door stays shut. The reception feed shows the booking and a "Mark arrived and let in" button. It is enabled only when the booking has `status = 'paid'`, otherwise it opens `/reception/payment` first. It writes a visit with `bookingId` and `entryPoint = 'reception'` and sends an `open` command to the door |
| Member photo on the reception feed | Page `/reception/scan` shows every scan live, with the member's name and photo, so the receptionist can spot a lent phone or someone walking in behind a member. `user.photoKey` points to an object in a private Cloudflare R2 bucket. Only reception and manager pages request a 5-minute signed URL. A member with no photo shows as "no photo" with a Take photo button, and reception takes it on the tablet at that member's first visit |
| NFC cards for members without a smartphone | Table `access_cards`: a hash of the card UID, `userId`, `active`, `issuedBy`. Reception issues and blocks cards on `/reception/people`. A card runs the same F-05 checks at both readers. A card can be lent, unlike a passkey-unlocked phone, so cards are only for members and visitors without a smartphone, and the feed photo is the check |
| Visitors and walk-ins pay before entry | Either reception registers the visitor (F-02), takes the Daily payment and presses "Let in", or the visitor registers on their phone. On the first visit the reader refuses with `no_plan`, the feed shows "new visitor, unpaid", and the receptionist takes the Daily payment and presses "Let in". From then on the visitor scans like a member: with My pass, or, without a smartphone, with an NFC card that reception issues at that first visit. Both paths need a `paid` subscription, so nobody enters free |
| Leaving needs a scan | The inside reader (`doors.direction = 'out'`) scans My pass or a card, the server sets `visits.endedAt`, and the lock opens. Exit scans check only the door token, the code (or an active card) and that the user exists. They never refuse for plan, opening hours or `room_client_only`, so no business rule keeps anyone inside. Without a member scan, the door opens only by the receptionist's desk button or "Let in", or by the fire release: the lock is fail-safe, and a break-glass release and the fire alarm cut its power directly in hardware, not through the door box. The door box logs a power loss at the lock as `door_events.method = 'emergency'` when the box itself is on |
| Door works without internet | The door box keeps a list of every active card's UID hash with its paid-through date, plus the next 7 days of opening hours, refreshed from `GET /api/door/cards` every 5 minutes. With no internet, the outside reader opens only for cards paid through today, inside today's hours, and the inside reader opens for any listed card. The box queues the events then uploads them to `POST /api/door/events`, which writes the visits. The phone QR needs the server, so offline both readers show "ask reception", and the receptionist opens the door with a release button wired to the lock at the desk. It works with no internet and no server. The door box logs each press as `door_events.method = 'desk_button'`. The door box and the router run on the space's backup generator |
| ID check for monthly and quarterly plans | `plans.requiresIdCheck` (true for the monthly plans in the seed). The member uploads a photo of their ID card or driving licence once (`user.idPhotoKey`, private R2). Reception compares it with the member's face on `/reception/people`, sets `user.idVerifiedAt` and `idVerifiedBy`, and the ID photo is then deleted from R2. For a plan with `requiresIdCheck`, `/reception/payment` refuses the payment (HTTP 409 "verify ID first") until `idVerifiedAt` is set, so payment and "paid" still happen together. This proves who holds the account. The door scan proves they are present |
| F-06 Visits close at closing time | Exit scans set `visits.endedAt`. No frequent job. The live count on `/reception/today` counts only open visits that started today, so a visit left open yesterday never shows. When a member checks in, the same transaction first closes any older open visit of theirs at that day's closing time. Every night at 02:00 one crontab call to `POST /internal/jobs/nightly` sets `visits.endedAt` to the day's closing time from `opening_hours` for any visit still open, before the backup runs. Reports therefore read stored end times |
| F-07 Plans: daily, monthly, quarterly, shared or fixed desk | Table `plans` (admin-entered names, periods, desk type, prices). Table `subscriptions` copies the price and desk type at purchase. Page `/plans` lists exactly the active rows |
| Real plans from the contract annex | The seed script inserts the four annex plans (Pro, Advanced, Ultimate, Daily) once, as ordinary `plans` rows. After that, `/admin/settings` owns them. Allowance columns on `plans`: `printPagesPerMonth` (15, 45, 80), `roomHoursPerMonth` (0, 5, 20), `maxDevices` (2, 3, null = no limit), `speedMbps` (8, 16, 24; Daily 12), `includesLocker`. `subscriptions.allowances` copies these at purchase, like the price, so a later change does not alter a running contract |
| Monthly allowances, no rollover, overage charged | Table `allowance_usage`: one row per use (`kind` = print or room, `quantity`, `subscriptionId`, `recordedBy`). Reception records printed pages. When a member books a room, the steps covered by their remaining room hours are priced 0 and recorded here, and only the extra steps are charged at `pricePerSlotLyd`. A booking priced 0 goes straight to `paid`, and cancelling it deletes its usage row, so the hours return. Printing past the allowance becomes a `charges` row at `settings.printPriceLyd`. The used amount is a SUM over the current 30-day period, so nothing rolls over. `/me` shows "12 of 45 pages, 2 of 5 room hours left" |
| Lockers for Advanced and Ultimate | Table `lockers` (admin-entered number, `active`). `subscriptions.lockerId` with an exclusion constraint on `(lockerId WITH =, period WITH &&)`, the same pattern as fixed desks, so one locker has one holder per period. A CHECK allows `lockerId` only when the copied `allowances` include a locker. Reception assigns it on `/reception/payment` |
| Device limit and internet speed | Stored on the plan and shown on the member's pass and receipt. The space's router enforces them (per-device bandwidth rules set by hand), not this app. Reception sees the device limit when giving out the Wi-Fi password |
| Signed contract with the subscriber's ID number | Table `contracts`: `subscriptionId`, `fullName`, `idNumber`, `signedAt`, `signedBy` (the staff member), and `scanKey` (photo of the signed paper in the private R2 bucket). Only reception and manager routes can read `idNumber` or `scanKey`. Member pages and reports never select those columns, and the Excel export leaves them out. The column is encrypted at rest with a server key (`pgcrypto`), so a leaked backup does not expose ID numbers |
| Fixed desk assigned per plan, no overlap | `subscriptions.deskId` plus a Postgres exclusion constraint on `(deskId WITH =, period WITH &&)` for rows that are not cancelled. A CHECK on the copied `subscriptions.deskType` ties a fixed plan to a non-null `deskId` |
| Shared area never blocks entry; live count | `spaces` row of kind `shared_area` with an admin-entered `capacity` for display only. Page `/reception/today` shows the count of `visits` where `endedAt IS NULL` and `arrivedAt` is today (Africa/Tripoli) next to that capacity, for example "34 / 40". No check-in rule reads the capacity. This replaces the brief's seat booking on purpose: a shared-desk plan is the right to a free seat, and the double-booking complaint was about desks |
| Renewal reminder 3 days before a plan ends | Host crontab runs `POST /internal/jobs/renewal-reminders` daily at 10:00. It picks paid subscriptions that end in `settings.reminderDays` (default 3) days where `reminderSentAt IS NULL`, sends one WhatsApp utility message, then sets `subscriptions.reminderSentAt`. The guard makes it one reminder only |
| F-08 Rooms booked in 30-minute steps, priced per step | Page `/rooms`. `bookings.slot` (tstzrange) with a CHECK: bounded, start on :00 or :30, length a multiple of 30 minutes. `bookings.priceLyd` = charged steps x `spaces.pricePerSlotLyd`, computed by the server and copied at booking. An exclusion constraint on `(spaceId WITH =, slot WITH &&)` for `held` and `paid` rows refuses overlaps, and Postgres error `23P01` becomes HTTP 409 "time taken" |
| Unpaid hold released after hold time (default 2 h) | `bookings.holdUntil` = now + `settings.holdMinutes`. The booking transaction first sets expired holds in that room to `released`, so no job is needed. Room calendars also treat a hold past `holdUntil` as free when they read it |
| Cancellation rule: more than 24 h = full refund, otherwise none | `POST /api/bookings/:id/cancel` reads `settings.refundCutoffHours` and sets `status` to `refund_due` or `cancelled`. Reception pays the refund in cash or by card terminal on `/reception/payment`, which writes a `payments` row with `kind = 'refund'` and sets the booking to `refunded` in the same transaction. Revenue reports subtract refunds |
| Receptionist books for walk-ins and phone calls | Page `/reception/rooms`. Same endpoint and same constraints. `bookings.createdBy` holds the staff id |
| F-09 Desk payments recorded by the receptionist | Page `/reception/payment`. Table `payments`: amount, `method` (cash, card_terminal), `recordedBy`, `createdAt`. One transaction inserts the payment and marks the plan, booking or charge `paid`. A CHECK requires exactly one target |
| Receipt with the organization name | Page `/me/bookings`. The receipt reads `user.orgName` at render time |
| Online payment (open questions 3 and 4) | Deferred: in version 1, reception records cash and card-terminal payments, as the space does today. No gateway contract and no per-transaction fees. `payments.method` already allows `online`, and a CHECK requires `payments.onlineRef` for it. A future `POST /api/payments/callback` adapter for the chosen aggregator (Plutu, DPay or another) is the only new part |
| F-10 Manager settings; nothing fixed in code | Page `/admin/settings` writes `plans`, `spaces` (desks, rooms with size, capacity and price, the shared area), `lockers`, `opening_hours`, `settings`, `doors`. Pages read them on every load. Prices are copied into `subscriptions` and `bookings` at purchase, so a change applies only to new purchases |
| F-11 Reports and Excel export | Page `/admin/reports`: visits per day, revenue by plan, by room and by payment method, and "heard from" counts. One SQL query per report feeds both the screen and the `.xlsx` file (generated on the server with `exceljs`), so the numbers match |
| F-12 One-time Google Sheet import | Page `/admin/import`. The manager uploads the sheet as `.xlsx` or `.csv`. No Google API and no OAuth. A dry run shows the result first. Commit runs in one transaction. The server normalizes phones to `+218…` and merges rows by phone. Imported people get `user.source = 'import'` and accept the rules at first login. Visit rows get `visits.entryPoint = 'import'`. `import_runs` stores rows read, rows imported and every skipped row with its reason |
| F-13 Arabic first (RTL) and English | `next-intl` with `ar` as default locale, `<html dir="rtl">`, strings in `messages/ar.json` and `messages/en.json`, and Tailwind logical properties (`ms-`, `pe-`). `user.locale` remembers the choice. Admin-entered names have `nameAr` and `nameEn`. WhatsApp templates exist in both languages |
| Proofs of concept for Risks 1 to 4 | Run on the production VPS before launch, and they pick the exact door device before Tanmia orders it. The door test: one scan opens the test lock within 2 seconds, an expired code and a blocked card do not, an exit scan opens the lock and closes the visit, and with the internet cable pulled listed cards still open and the desk button opens the door. Then the WhatsApp delivery test for reset codes and reminders (priced in section 4) and the passkey test on members' phones. The payment test waits until online payment is built |

Changes from the PRD, from Tanmia's answers after it and from section 7:

- F-03, pages 2 and 7: login is phone number + password, not a one-time code, and the password is required at registration. WhatsApp sends only reset codes and reminders. No SMS (section 7).
- Risk 4: a phone without passkeys unlocks My pass with the password, only for members reception approves, not with a one-time code.
- Risk 3: the test sends WhatsApp reset codes, not login codes. It passes when a code reaches 5 Libyan numbers on different networks within 30 seconds. If it fails, reception temporary passwords are the reset path.
- Out of scope "NFC at the door": now in, as cards for members without a smartphone (Tanmia's answer 2).
- Out of scope "An exit scan": now required. Without a member scan, the door opens only by the fire release, the reception "Let in" command or the desk release button, and each one is logged in `door_events` (Tanmia's answers 2 and 3).
- Risk 1 and F-05: the door lock is built in version 1, on hardware Tanmia buys. Page 8 "Check-in scanner" becomes "Door feed and manual check-in".
- F-09, Risk 2, open questions 3 and 4: online payment is deferred. Reception records every payment.
- F-09: a plan with an ID check cannot be paid until reception verifies the member's ID (Tanmia's answer 1).
- F-08: a member's room hours inside their plan allowance are priced 0. Only extra steps are charged (contract annex).
- Open question 2 is answered by the contract annex. Still open before launch: room names, sizes and prices, opening hours, the Google Sheet columns (question 1), and a WhatsApp Business number verified in Tanmia's name (question 5). Question 6 is replaced by the hardware Tanmia buys.

## 1. Diagram

```mermaid
flowchart TB
    subgraph PEOPLE["Members, reception, manager (browser only)"]
        direction LR
        M["Member or outside client<br/>own phone<br/>register, log in, My pass,<br/>plans, rooms, receipts"]
        RC["Receptionist<br/>reception tablet<br/>door feed, Let in, Today, People,<br/>desk payment, room calendar"]
        MG["Manager<br/>any browser<br/>settings, reports, Excel,<br/>Google Sheet import"]
    end

    subgraph VPS["Libyan Spider VPS Opiliones+ · Tripoli · Docker Compose · 3 containers"]
        direction TB
        CADDY["Caddy<br/>automatic HTTPS for space.tanmia360.org"]
        subgraph APP["app container · Next.js 16 · Node 24"]
            direction LR
            UI["Pages, Arabic first<br/>next-intl · TanStack Query"]
            AUTH["Better Auth<br/>phone + password · WhatsApp reset code<br/>passkey plugin for My pass<br/>members 30 days · staff 12 h"]
            API["Hono API + Zod<br/>/api/bookings · /api/checkins<br/>/api/pass/code · /api/door/*<br/>/api/payments · /api/admin/*"]
            JOBS["/internal/jobs/*<br/>nightly: close open visits<br/>daily: renewal reminders"]
            MSG["lib/messaging.ts<br/>WhatsApp only<br/>reset codes capped per phone"]
        end
        PG[("PostgreSQL 18 · Drizzle<br/>exclusion constraints:<br/>room slots, fixed desks, lockers")]
        CRON["host crontab, 2 lines<br/>02:00 close visits, pg_dump + rclone<br/>10:00 renewal reminders"]
    end

    subgraph DOOR["Entrance · bought by Tanmia · on the backup generator"]
        direction LR
        RIN["Outside reader QR + NFC<br/>scan to enter"]
        ROUT["Inside reader QR + NFC<br/>scan to leave"]
        BOX["Door box (small Linux board)<br/>door token · offline card list"]
        LOCK["Fail-safe electric lock"]
        DESK["Desk release button<br/>works offline"]
        EMERG["Break-glass + fire alarm<br/>cut lock power directly"]
    end

    WA["Meta WhatsApp Cloud API<br/>password reset codes, renewal reminders"]
    R2["Cloudflare R2<br/>private photos, ID photos, nightly backups<br/>inside the free tier"]

    PEOPLE -->|"HTTPS"| CADDY --> UI
    RIN --> BOX
    ROUT --> BOX
    BOX -->|"relay"| LOCK
    DESK -->|"wired, also logged by the box"| LOCK
    EMERG -->|"wired, works if the box is off"| LOCK
    BOX -->|"HTTPS, outbound only<br/>scans, open commands, card list"| CADDY
    WA -->|"delivery webhook, HTTPS"| CADDY
    CADDY -->|"/api/door/* and /api/webhooks/whatsapp"| API
    UI --> AUTH
    UI --> API
    API -->|"session role on every route"| AUTH
    AUTH --> PG
    API -->|"exclusion constraints<br/>23P01 → 409"| PG
    CRON -->|"curl with job secret"| JOBS
    JOBS --> PG
    AUTH -->|"sendPasswordResetOTP hook"| MSG
    JOBS -->|"reminders"| MSG
    MSG --> WA
    API -->|"5-minute signed URLs for photos"| R2
    CRON -->|"every night 02:00"| R2
```

How check-in works:

```mermaid
sequenceDiagram
    participant P as Member phone
    participant D as Door reader and box
    participant S as Server
    participant T as Reception tablet
    S-->>P: WebAuthn challenge
    P->>P: Face ID or fingerprint, passkey stays on phone
    P->>S: WebAuthn assertion
    S-->>P: pass unlocked for 5 minutes
    loop every 30 seconds
        P->>S: GET /api/pass/code
        S-->>P: userId.issuedAt.HMAC shown as QR
    end
    P->>D: member holds My pass up to the outside reader
    D->>S: POST /api/door/scan with code and door token
    S->>S: door token ok? HMAC ok, under 30 s, unused?<br/>not banned? not inside? paid plan today? open now?
    alt all checks pass
        S->>S: insert visit (entryPoint door), log door_event
        S-->>D: open
        D->>D: relay releases the lock, reader shows green
        S-->>T: feed: name and photo, entered
    else a check fails
        S->>S: log door_event with reason
        S-->>D: deny, reader shows red
        S-->>T: feed: name, photo and reason
        T->>S: receptionist may fix it, then Let in
        S-->>D: open command
    end
    Note over D,S: NFC cards take the same path with the card uidHash. The inside reader checks only the token, the code or card and the user, then closes the visit.
    Note over D,S: Internet down: the box opens only for listed cards and queues events. The QR shows ask reception, and reception uses the desk button.
```

### Why this check-in fits

The client left check-in open in the brief. My PRD chose a rotating 30-second QR, unlocked by a passkey. Tanmia then told us that nobody may enter or leave without a QR or NFC scan at the door, and that they will buy the hardware. So a reader on each side of the door scans the member's phone or card. It fits this client for three reasons:

1. **It proves the member is at the door.** The reader scans the phone's screen, so the member must stand there with their own unlocked phone. We also looked at a static QR on the wall that the member's phone scans. We rejected it, because a photo of that QR, or its URL, can be sent by WhatsApp and opened by a member at home while a friend walks in.
2. **It stops the brief's real problem: people sharing access.** A screenshot or a forwarded code dies within 30 seconds and opens the door only once. Each member has one registered phone: one passkey, and a new phone needs reception's approval at the desk, checked against the member's photo, so logging in on a friend's phone (Tanmia's answer 1) does not unlock the pass. The reception feed shows the member's photo for every scan.
3. **It matches the hardware Tanmia wants.** One QR + NFC reader model takes both My pass and cards, on both sides of the door, so members without a smartphone are covered with no second system.

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Server | Libyan Spider VPS **Opiliones+** (2 vCPU, 2 GB RAM, 40 GB SSD), Tripoli data centre, billed quarterly | 170 LYD a quarter (56.67 LYD a month), only 10 LYD a quarter more than the smallest plan. The second vCPU keeps check-ins fast while a nightly dump or an Excel export runs, and the larger disk holds 30 days of dumps, logs and Docker images without watching the space. Enough for 120 users and about 60 bookings a day. Data stays in Libya, and the main bill is paid locally in LYD. Vercel Pro alone ($20 a seat, 226 LYD a month) would break the monthly budget. A 2 GB swap file covers memory peaks |
| Containers | Docker Compose: `caddy`, `app`, `postgres` | Three containers, one `compose.yml`, `restart: unless-stopped`. No job queue, no Redis, no separate worker |
| Web server | Caddy 2 | Free automatic HTTPS certificates with almost no configuration. The only public entry point |
| Domain | `space.tanmia360.org`, a subdomain of the domain Tanmia already owns | One `A` record at their current DNS host points to the VPS. No new registration and no yearly fee |
| App | Next.js 16 (React 19, TypeScript) on Node 24 | One codebase for all 15 pages and the API. The image is built on the developer's laptop and shipped with `docker save \| ssh docker load`, so the server never compiles. Node 24 is the runtime Next.js and Better Auth support best |
| API | Hono + Zod, mounted at `/api` inside Next.js | Small and typed. Zod checks every input before it reaches the database |
| Auth | Better Auth: `phoneNumber` plugin (password sign-in, WhatsApp reset code), `passkey` plugin (WebAuthn), `admin` plugin (roles, ban, staff accounts, temporary passwords) | Covers password login, reset codes, the passkey unlock for My pass and role checks without hand-written crypto. It is TypeScript, so it runs inside the same app. Tables live in the same Postgres |
| Database | PostgreSQL 18 with `btree_gist`, Drizzle ORM | `btree_gist` allows exclusion constraints that mix `=` with range overlap. The "no overlap" rules (room slots, fixed desks, lockers) are exclusion constraints, so the database refuses a double booking even if two requests arrive at the same millisecond |
| Scheduled jobs | Host `crontab`, 2 lines, calling `/internal/jobs/*` on localhost with a shared secret | No job queue: the space has about 120 members and two small daily tasks. 02:00 closes visits left open and then dumps the database to R2. 10:00 sends renewal reminders. Hold release runs inside the booking transaction, so a missed cron run never blocks a booking or a check-in |
| QR | `qrcode` on the phone. The door readers scan it. Browser `BarcodeDetector` with `@zxing/browser` on the tablet as a spare scanner | The door readers are the normal path. The tablet camera covers a broken reader |
| Door | Bought by Tanmia: an outside and an inside QR + NFC reader, a fail-safe electric lock, a wired desk release button and a break-glass release. The door box is a small Linux board with a relay. Both readers plug into it through an RS485 to USB adapter, because a signed rotating code is too long for Wiegand, and a script on it calls `/api/door/*` over HTTPS with its door token | Outbound HTTPS only: it posts scans, long-polls `GET /api/door/commands` for "Let in", and refreshes the card list every 5 minutes. No port is opened on the space's router, and no vendor cloud is involved. The fire release never goes through the box |
| WhatsApp | Meta WhatsApp Cloud API, direct (no reseller) | Password reset codes (authentication) and renewal reminders (utility) cost $0.004 each for Libya. Going direct to Meta avoids a reseller's per-message markup. No SMS provider |
| Files and backups | Cloudflare R2 private bucket, through `rclone` on the host and the S3 API in the app | Member photos, ID photos until verified, and nightly `pg_dump` files. All stay far inside the free 10 GB, and egress is free. Libyan Spider's backup add-on has no public price, so it is not used |
| Language | `next-intl`, Arabic default, RTL | Required by F-13 |
| Excel | `exceljs` on the server | Export uses the same query as the screen. It also reads the Google Sheet export for import |
| Payments | Recorded by reception: cash and card terminal | Matches how the space takes money today. An online gateway is deferred (see section 0) |

## 3. Data

```mermaid
erDiagram
    user ||--o{ session : "logs in"
    user ||--o{ account : "password hash"
    user ||--o| passkey : "unlocks My pass"
    user ||--o{ subscriptions : "holds"
    plans ||--o{ subscriptions : "sold as"
    spaces |o--o{ subscriptions : "fixed desk for"
    lockers |o--o{ subscriptions : "locker for"
    spaces ||--o{ bookings : "room booked in"
    user ||--o{ bookings : "books"
    user ||--o{ visits : "arrives"
    bookings |o--o{ visits : "arrived for"
    doors |o--o{ visits : "entered by"
    user ||--o{ payments : "pays"
    subscriptions |o--o{ payments : "paid by"
    bookings |o--o{ payments : "paid or refunded by"
    charges |o--o{ payments : "paid by"
    subscriptions ||--o{ allowance_usage : "uses"
    bookings |o--o{ allowance_usage : "room hours from"
    subscriptions ||--o{ charges : "extra use"
    subscriptions ||--o| contracts : "signed as"
    user |o--o{ message_log : "receives"
    user ||--o{ access_cards : "holds"
    doors |o--o{ door_events : "logs"
    user |o--o{ door_events : "scanned"

    user {
        text id PK
        text name
        text email
        text phoneNumber UK "normalized +218"
        text role "member, client, reception, manager"
        text source "self, reception, import"
        text workOrMajor
        text heardFrom "asked once"
        text orgName "optional, on receipts"
        text photoKey "R2 object key"
        text idPhotoKey "R2, deleted after the ID check"
        timestamp idVerifiedAt "reception compared with face"
        text idVerifiedBy FK
        boolean passkeyExempt "set by reception"
        boolean mustChangePassword "set with a temporary password"
        timestamp passkeyApprovedUntil "set by reception, allows one new passkey"
        timestamp rulesAcceptedAt "required unless import"
        text registeredBy FK "null means self"
        text locale "ar default"
        boolean banned
    }
    session {
        text id PK
        text userId FK
        timestamp expiresAt
        timestamp passUnlockedUntil "set by passkey or password, 5 min"
    }
    account {
        text id PK
        text userId FK
        text password "hash only"
    }
    verification {
        text id PK
        text identifier "phone number"
        text value "reset code, one use"
        timestamp expiresAt "5 minutes"
    }
    passkey {
        text id PK
        text userId FK "UK, one per member"
        text publicKey "no biometric data"
        integer counter
    }
    spaces {
        uuid id PK
        text kind "shared_area, desk, room"
        text nameAr "admin-entered, desk number or room name"
        text nameEn
        integer capacity "admin-entered, above 0"
        numeric sizeM2 "rooms"
        numeric pricePerSlotLyd "rooms, per 30 min"
        boolean active
    }
    plans {
        uuid id PK
        text nameAr
        text nameEn
        text period "daily, monthly, quarterly"
        integer durationDays "above 0"
        text deskType "shared, fixed"
        numeric priceLyd "admin-entered"
        integer printPagesPerMonth "15, 45, 80"
        integer roomHoursPerMonth "0, 5, 20"
        integer maxDevices "null means no limit"
        integer speedMbps "8, 16, 24, daily 12"
        boolean includesLocker
        boolean requiresIdCheck "monthly plans in the seed"
        boolean active
    }
    subscriptions {
        uuid id PK
        text userId FK
        uuid planId FK
        text deskType "copied at purchase"
        uuid deskId FK "fixed plans only"
        daterange period "EXCLUDE desk overlap"
        numeric priceLyd "copied at purchase"
        jsonb allowances "copied at purchase"
        uuid lockerId FK "EXCLUDE locker overlap"
        text status "pending, paid, cancelled"
        timestamp holdUntil "pending only"
        timestamp reminderSentAt "one reminder"
        text createdBy FK
    }
    bookings {
        uuid id PK
        uuid spaceId FK
        text clientId FK
        tstzrange slot "30-min steps, EXCLUDE overlap"
        text status "held, paid, cancelled, refund_due, refunded, released"
        timestamp holdUntil
        numeric priceLyd "copied at booking"
        text createdBy FK
    }
    visits {
        uuid id PK
        text userId FK
        uuid bookingId FK "outside client only"
        timestamp arrivedAt
        timestamp endedAt "null means inside"
        text entryPoint "reception, door, import"
        uuid doorId FK "door entries only"
        text scannedBy FK "receptionist for manual entries"
    }
    doors {
        uuid id PK
        text nameAr "admin-entered"
        text nameEn
        text direction "in, out"
        text tokenHash "door box secret, hash only"
        timestamp lastSeenAt "door box online check"
        boolean active
    }
    access_cards {
        uuid id PK
        text userId FK
        text uidHash UK "NFC card UID, hash only"
        boolean active
        text issuedBy FK
        timestamp createdAt
    }
    door_events {
        uuid id PK
        uuid doorId FK "null for the tablet"
        text userId FK "null if unknown"
        text method "qr, card, reception, desk_button, emergency"
        bigint passWindow "QR code window, null otherwise"
        text result "opened, denied"
        text reason "code_invalid, code_expired, no_plan, ..."
        boolean offline "uploaded after a link outage"
        timestamp createdAt
    }
    payments {
        uuid id PK
        text payerId FK
        text kind "payment, refund"
        uuid subscriptionId FK "exactly one target"
        uuid bookingId FK "exactly one target"
        uuid chargeId FK "exactly one target"
        numeric amountLyd "above 0"
        text method "cash, card_terminal, online"
        text recordedBy FK "required for desk methods"
        text onlineRef "required for online"
        timestamp createdAt
    }
    allowance_usage {
        uuid id PK
        uuid subscriptionId FK
        text kind "print, room"
        numeric quantity "pages or hours, above 0"
        uuid bookingId FK "room use only"
        text recordedBy FK
        timestamp createdAt
    }
    charges {
        uuid id PK
        uuid subscriptionId FK
        text kind "print"
        integer quantity "extra pages, above 0"
        numeric amountLyd "copied from settings.printPriceLyd"
        text status "due, paid"
        text recordedBy FK
        timestamp createdAt
    }
    lockers {
        uuid id PK
        text number "admin-entered"
        boolean active
    }
    contracts {
        uuid id PK
        uuid subscriptionId FK
        text fullName
        bytea idNumber "encrypted, staff only"
        text scanKey "R2 key, staff only"
        timestamp signedAt
        text signedBy FK
    }
    opening_hours {
        integer weekday PK "0 to 6"
        time opensAt
        time closesAt
        boolean closed
    }
    settings {
        integer id PK "single row"
        integer holdMinutes "default 120"
        integer refundCutoffHours "default 24"
        integer reminderDays "default 3"
        integer resetCodesPerPhoneDaily "default 3"
        numeric printPriceLyd "per page past allowance"
    }
    message_log {
        uuid id PK
        text userId FK "null if no account"
        text phone
        text purpose "password_reset, renewal"
        text status "sent, delivered, failed, refused"
        timestamp createdAt
    }
    import_runs {
        uuid id PK
        text fileName
        integer rowsRead
        integer rowsImported
        jsonb skippedRows "row and reason"
        text runBy FK
        timestamp createdAt
    }
```

| Table | Who writes it | The rule it holds |
|---|---|---|
| `user`, `session`, `account`, `verification`, `passkey` | Better Auth on registration and login. Reception for F-02, the ID check, passkey approval and photos. The import for F-12. Manager for staff accounts | One account per phone (unique `phoneNumber`). No account without `rulesAcceptedAt`, except imported rows, which accept at first login. Passwords stored as hashes. Reset codes expire after 5 minutes and work once. Member sessions end after 30 days, staff sessions after 12 hours. One passkey per user, holding a public key only. Replacing it needs `passkeyApprovedUntil` in the future. `passUnlockedUntil` must be in the future before `/api/pass/code` answers |
| `spaces` | Manager on `/admin/settings` | Every shared area, desk and room is a row the manager adds. `capacity > 0`. Rooms need `pricePerSlotLyd`. `active = false` hides a space without deleting its history. Nothing about spaces is in the code |
| `plans` | Manager | Plans and prices are rows. Members see exactly the active rows |
| `subscriptions` | Member (buy) or reception (sell) | Price, desk type and allowances copied at purchase (F-10). Exclusion constraints: one fixed desk, and one locker, cannot have two overlapping holders. A pending subscription holds its desk or locker until `holdUntil` (now + `settings.holdMinutes`). The purchase transaction first sets expired pending rows to `cancelled`, the same pattern as room holds. One renewal reminder (`reminderSentAt`) |
| `allowance_usage` | Reception (printing), the booking transaction (room hours) | Used amount = SUM for the current period, so no rollover. Only the free part is stored here. The extra part becomes a priced `bookings` row (room) or `charges` row (printing). Each use first locks the subscription row (`SELECT ... FOR UPDATE`), then sums and inserts, so two uses at the same moment cannot both spend the last free hour or page |
| `charges` | The same transaction, for printing past the allowance | Amount copied from `settings.printPriceLyd` at the time of use. Paid on `/reception/payment` like a plan or booking |
| `lockers` | Manager on `/admin/settings` | Lockers are rows. Assigned only to plans whose copied allowances include a locker |
| `contracts` | Reception at signing | `idNumber` encrypted, and `idNumber` and `scanKey` readable only by reception and manager routes. Never in member pages, reports or exports |
| `doors` | Manager on `/admin/settings` | Each door reader is a row with a direction. The door box token is stored as a hash, shown once at creation, and can be replaced if a box is lost. `/api/door/*` refuses any request without a valid active token |
| `access_cards` | Reception on `/reception/people` | One card, one holder (unique `uidHash`). A blocked card (`active = false`) is refused at once and leaves the offline list at the next refresh |
| `door_events` | `/api/door/*`, the door box's offline upload, and tablet scans | Every scan and release is logged, opened or denied, with its reason. A QR code window opens the door once. The reception feed and the door reports read this table. Nothing in it is ever edited |
| `bookings` | Member, client or reception | Slot is bounded, starts on :00 or :30 and lasts a multiple of 30 minutes (CHECK). Exclusion constraint on `(spaceId, slot)` for `held` and `paid`, error `23P01` becomes HTTP 409. Expired holds are released in the same transaction before insert. Price copied at booking |
| `visits` | `POST /api/door/scan` (entry and exit). `POST /api/door/events` (offline uploads: queued entries create visits, queued exits set `endedAt`). `POST /api/checkins` and "Let in" (reception). The nightly job. The import | At most one open visit per member (partial unique index). The live count is the open visits that started today. Open visits end at the exit scan or at closing time. "Let in" for a member with an open visit first ends that visit in the same transaction |
| `payments` | Reception (desk). Later the online callback | Exactly one of `subscriptionId`, `bookingId` or `chargeId` (CHECK `one_target`). Desk payments need `recordedBy`. Online payments need `onlineRef`. Insert and "mark paid" (or "refunded") happen in one transaction. A plan with `requiresIdCheck` is refused until the member's `idVerifiedAt` is set |
| `opening_hours`, `settings` | Manager | Opening hours, hold time, refund cut-off, reminder days and the reset-code cap are data. Changing them needs no deploy. `settings` has exactly one row |
| `message_log` | `lib/messaging.ts` and the WhatsApp webhook | The reset-code cap counts `purpose = 'password_reset'` rows per phone today, so a bot cannot run up the WhatsApp bill. Refused requests are logged with `status = 'refused'`, even for phones with no account |
| `import_runs` | Manager on `/admin/import` | Each import stores its counts and every skipped row with a reason (F-12) |

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Libyan Spider VPS Opiliones+ (2 vCPU, 2 GB, 40 GB), Tripoli, 170 LYD per quarter | 1 server. Build pays the first quarter, then 170 ÷ 3 a month | 170.00 | 56.67 | https://libyanspider.com/virtual-private-servers/ and https://my.libyanspider.com/store/linux-vps |
| Domain: subdomain `space.tanmia360.org` | One DNS record on the domain Tanmia already owns (https://www.tanmia360.org/) | 0.00 | 0.00 | No new registration |
| Cloudflare R2: photos (about 120 x 150 KB) and 30 nightly dumps (a few MB each); about 900 writes a month | Under 1 GB, inside the free 10 GB-month, 1M class A and 10M class B. Egress is free | 0.00 | 0.00 | https://developers.cloudflare.com/r2/pricing/ |
| WhatsApp authentication messages (password reset codes), $0.004 each, Libya = Rest of Africa | About 20 a month (1 in 8 of 120 members forgets, plus about 5 first passwords for imported members) x $0.004 = $0.08 | 0.00 | 0.90 | Meta USD rate card eff. 2026-10-01, linked from https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing |
| WhatsApp utility messages (renewal reminders), $0.004 each | About 120 a month x $0.004 = $0.48 | 0.00 | 5.42 | Same Meta rate card |
| Risk 3 proof of concept: WhatsApp test reset codes and reminders to 5 Libyan numbers on different networks | 50 messages x $0.004 = $0.20 | 2.26 | 0.00 | Same Meta rate card |
| Reception tablet for the door feed and "Let in" | Uses the space's existing tablet (assumption to confirm with Tanmia) | 0.00 | 0.00 | No purchase |
| Door traffic to the VPS | A few hundred small HTTPS requests a day, inside the VPS's included traffic | 0.00 | 0.00 | Same VPS |
| Door hardware: 2 QR + NFC readers with RS485 (ZKTeco QR600-V), door box, fail-safe lock, desk and break-glass releases, installation | Bought by Tanmia, outside these totals. Readers about 2,030 LYD each (277 AUD, about $180). Box, lock and installation need a Libyan supplier's quote | 0.00 | 0.00 | https://www.securitywholesalers.com.au/product/zkteco-qr600-v-qr-code-reader-and-card-reader/ |
| **Total** | | **172.26** | **62.99** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD.

## 5. When it fails

The one failure I planned for, and what the user sees: **a member forgot their password and the WhatsApp reset code does not arrive.** Possible causes are that WhatsApp is down, the number has no WhatsApp, or the member already used the 3 codes allowed today.

- After 60 seconds with no "delivered" receipt from Meta's webhook, `/login/reset` shows, in Arabic or English: "Code not received? Ask reception to reset your password."
- If the daily cap is reached, the page says: "Too many codes today. Ask reception to reset your password, or try again tomorrow." The server writes the refused request to `message_log`.
- Reception finds the member on `/reception/people`, checks their face against the photo, and sets a temporary password. The member must change it at the next login.
- Entry never depends on logging in. A member already logged in still has My pass. A member who cannot log in tells the receptionist their name, and the receptionist checks them in by hand and presses "Let in" (`entryPoint = 'reception'`). The visit and the report stay correct.

## 6. Not built

One thing I chose not to build or buy, and why: **a turnstile.** A turnstile is the only device that physically stops a second person walking in behind a member. The closest [Saudi listings](https://www.mstaml.com/product/%D8%A8%D9%88%D8%A7%D8%A8%D8%A7%D8%AA-%D8%AF%D9%88%D8%A7%D8%B1%D8%A9-%D9%85%D8%AA%D8%A3%D8%B1%D8%AC%D8%AD%D8%A9-%D9%84-%D8%AF%D8%AE%D9%88%D9%84-%D8%A7%D9%84%D8%A7%D9%81%D8%B1%D8%A7%D8%AF-%D8%A7%D9%84%D8%B3%D9%88%D8%A8%D8%B1%D9%85%D8%A7%D8%B1%D9%83%D8%AA-%D9%88%D8%A7%D9%84%D9%85%D9%88%D9%84%D8%A7%D8%AA-%D9%88%D8%A7%D9%84%D9%85%D8%AA%D8%A7%D8%AC%D8%B1) cost 3,800 to 7,000 SAR, about 11,000 to 21,000 LYD, more than twice the whole build budget, and it needs floor space, its own wiring and a separate wide gate for fire exit and wheelchairs. Instead, the existing door gets two readers and a fail-safe electric lock, and the receptionist covers tailgating. Every door scan appears on the reception feed with the member's name and photo, so a second person walking in behind a member is easy to notice. If tailgating becomes a real problem, a turnstile can call the same `POST /api/door/scan` as the door box, so it adds a device, not a redesign.

## 7. Overruled

One thing my agent proposed that I changed, and why:

**The login method.** The agent designed login around a one-time code sent by WhatsApp, with SMS as a fallback when WhatsApp fails, and it reused that code to unlock My pass on phones without passkeys. I changed it to phone number + password, and WhatsApp now carries only password reset codes and renewal reminders.

The agent's design sent a paid message every time someone logged in, and every time a member without a passkey opened My pass. That was about 550 authentication messages a month. Worse, one SMS to Libya costs about 5 LYD, so the design needed a monthly SMS cap, a per-phone daily cap, a 45-second wait before offering SMS, and a settings screen to manage it all. That is a lot of moving parts for a space with about 120 members, and the SMS cap alone was priced at 75.17 LYD a month, more than the server.

With a password, logging in costs nothing and depends on no outside service. The cost is that members must remember a password, which the reset flow and reception cover.
