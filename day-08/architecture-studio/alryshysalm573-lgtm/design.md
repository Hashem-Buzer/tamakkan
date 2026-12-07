# 360 Space: alryshysalm573-lgtm

## 0. What my PRD adds

Every feature in my PRD that the brief does not ask for, and where it lives in this design. My PRD is `PRD.md` in the `space-360` project: it was written on the Day 3 template while building Day 8, because my Day 3 PRD was not submitted.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| Login with three roles: subscriber, reception, admin | Tables `user`, `session`, `account` (made by Better Auth), column `user.role`. Page `/login`. Every API route checks the role first |
| The admin enters subscribers; nobody can sign up alone | `user` rows with `role = subscriber`, made from `/admin` through `POST /api/subscribers`. No public sign-up page |
| A QR code for every booking, drawn from the booking id | Page `/my-bookings`. Nothing stored: the code is made from `bookings.id` |
| A subscriber sees only their own bookings | `GET /api/bookings/mine` filters by the logged-in `user.id`. Page `/my-bookings` |
| Reception checks in by scanning that QR code with a phone | Page `/reception`, `POST /api/check-ins`, table `check_ins` |
| Only reception sees a subscriber's email | `GET /api/bookings/today` answers the reception role only. The attendance report (admin) returns names, not emails |
| Every page in Arabic and English, Arabic laid out right to left | All five pages. The text of each page lives in one file per language, so no page has words fixed in its code. No table: the choice of language is not stored yet (see Assumptions) |

Why this check-in fits: the client left it open, with about 120 subscribers and two receptionists. A fixed QR code per booking needs no hardware and no biometric data, and the receptionist already stands at the desk with a phone.

## 1. Diagram

```mermaid
---
title: "360 Space architecture: alryshysalm573-lgtm"
---
flowchart TB
    subgraph USERS["Who uses it: a browser on a phone or a laptop"]
        direction LR
        S["<b>Subscriber</b><br/>books a space<br/>sees own bookings and QR codes"]
        R["<b>Receptionist</b><br/>scans the QR code<br/>sees today's list and emails"]
        A["<b>Manager (admin)</b><br/>manages spaces and subscribers<br/>reads the attendance report"]
    end

    subgraph APP["Next.js app: pages and API in one project"]
        direction TB
        subgraph PAGES["Pages: React + TanStack Query"]
            direction LR
            P0["<b>/login</b><br/>email and password"]
            P1["<b>/book</b><br/>booking form"]
            P2["<b>/my-bookings</b><br/>own bookings, QR code<br/>drawn from the booking id"]
            P3["<b>/reception</b><br/>today's list, phone camera<br/>reads the QR code"]
            P4["<b>/admin</b><br/>spaces, subscribers,<br/>attendance report"]
        end
        AUTH["<b>Better Auth</b><br/>email and password<br/>role: subscriber, reception, admin<br/>no public sign-up"]
        API["<b>Hono API + Zod</b><br/>POST /api/bookings<br/>GET /api/bookings/mine<br/>GET /api/bookings/today<br/>POST /api/check-ins<br/>/api/spaces<br/>/api/subscribers<br/>GET /api/attendance"]
    end

    subgraph DB["PostgreSQL 18 + Drizzle ORM"]
        direction LR
        T0["<b>user, session, account</b><br/>Better Auth tables<br/>name, email, role"]
        T1["<b>spaces</b><br/>name, kind, capacity"]
        T2["<b>bookings</b><br/>space, user, date"]
        T3["<b>check_ins</b><br/>booking, staff, time"]
    end

    USERS -->|"everyone signs in first"| P0
    S --> P1
    S --> P2
    R --> P3
    A --> P4
    PAGES -->|"every page talks to the API"| API
    API -->|"checks the role first"| AUTH
    AUTH --> T0
    API -->|"the admin adds subscribers: no public sign-up"| T0
    API -->|"the admin adds spaces: nothing is fixed in the code"| T1
    API -->|"book: one transaction. Lock the space row, count, insert. Full gives 409"| T2
    API -->|"check-in: is there a booking today? not checked in yet?"| T3
```

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Pages: Next.js + React + TypeScript, TanStack Query | One Libyan Spider VPS (Opiliones+ Native: 2 vCPU, 2 GB RAM, 40 GB SSD) | The Day 8 starter is already built this way. One app serves the pages and the API, so there is one thing to run |
| API: Hono + Zod | Inside the same Next.js app | Zod checks every input before it touches the database: bad data answers 400, never reaches a table |
| Login: Better Auth (email and password, roles) | Inside the same Next.js app, tables in the same database | The client has three kinds of people who must see different things. Better Auth is free and keeps passwords as hashes, so I do not write password code myself |
| Database: PostgreSQL 18 + Drizzle ORM | The same VPS | About 120 subscribers and about 60 bookings on a busy day is small. One server holds it. Drizzle migrations record every change to the tables |
| HTTPS: Caddy (free, open source) | The same VPS | A phone camera in the browser only works on an HTTPS address, and login should never travel unencrypted |
| QR code drawing: one small npm package | In the subscriber's browser | The code is drawn from the booking id, so nothing is stored. The exact package is chosen when feature F2 is built |
| Arabic and English interface, right-to-left layout for Arabic | In the same Next.js app | The subscribers are in Benghazi and the contract is in Arabic. Page text is kept in one file per language and the page direction follows the language. The exact method is chosen when the pages are built |

## 3. Data

```mermaid
---
title: "360 Space database: alryshysalm573-lgtm"
---
erDiagram
    user ||--o{ session : "signs in"
    user ||--o{ account : "password hash lives in"
    user ||--o{ bookings : "makes"
    spaces ||--o{ bookings : "is booked in"
    bookings ||--o| check_ins : "is checked in once"
    user ||--o{ check_ins : "staff who checked in"

    user {
        text id PK
        text name
        text email UK
        text role "subscriber, reception, admin"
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
        text password "hash, never the password"
    }
    spaces {
        integer id PK "auto-increment"
        text name "set by the admin"
        text kind "workspace, hall, meeting room"
        integer capacity "set by the admin"
        timestamp createdAt
        timestamp updatedAt
    }
    bookings {
        integer id PK "auto-increment"
        integer spaceId FK "must be a real space"
        text userId FK "the subscriber"
        date date "one calendar day"
        timestamp createdAt
        timestamp updatedAt
    }
    check_ins {
        integer id PK "auto-increment"
        integer bookingId FK "unique: one check-in per booking"
        text staffId FK "the receptionist who scanned it"
        timestamp checkedInAt
    }
```

Built today: `spaces` and `bookings`. The built `bookings` still has `name` and `email` columns; a migration will replace them with `userId` once login exists. Not built yet: `user`, `session`, `account`, `check_ins`, login, and every page except `/book`. This section is the design.

| Table | Who writes it | The rule it holds |
|---|---|---|
| `user` | The admin, from `/admin` (subscribers, receptionists). Better Auth keeps it | `email` is unique. `role` is one of subscriber, reception, admin. There is no public sign-up |
| `session`, `account` | Better Auth | Passwords are stored as hashes. Sessions expire |
| `spaces` | The admin, from `/admin` | Name and capacity are data the admin enters, never fixed in the code |
| `bookings` | A logged-in subscriber, through `POST /api/bookings` | A booking needs a real space and a real user, and the space must have free capacity on that date (409 when full) |
| `check_ins` | A logged-in receptionist, through `POST /api/check-ins` | `bookingId` is unique, so a booking is checked in once, however many times its QR code is scanned |

Ids of our own tables are auto-increment integers: simple to read, enough for one center. Better Auth makes its own text ids for `user`, `session` and `account`.

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Libyan Spider VPS, Opiliones+ Native (2 vCPU, 2 GB, 40 GB SSD), billed 170 LYD per quarter | 1 server | 170 (first quarter) | about 57 (170 / 3) | [libyanspider.com VPS page](https://libyanspider.com/virtual-private-servers/), read on 6 December 2026: "170 LYD / Quarterly" |
| Domain `.com.ly`, per year | 1 domain | 15 | about 1 (15 / 12) | Day 8 brief, fixed numbers: local registrar, 15 LYD a year |
| Caddy (HTTPS certificate) | 1 | 0 | 0 | Free, open-source software |
| Better Auth (login) | 1 | 0 | 0 | Free, open-source library |
| **Total** | | **185** | **about 58** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD. Both totals stay inside them. All prices are in LYD on the provider's page, so no dollar conversion was needed.

Not in the table: development time (quoted separately, as the brief says), and backups. A nightly backup copy off the server is a real need that I have not priced yet.

## 5. When it fails

The one failure I planned for, and what the user sees:

The last seat. Two subscribers book the same space on the same day when only one seat is left. The server counts the bookings for that space and date inside one transaction that first locks the space row, so the second request is refused. The subscriber sees the message "This space is full on that date" (status 409) next to the form, and nothing is saved. This is the exact problem the client described: "twice this month two people came for the same desk".

Today the 409 rule works (tested: the fourth booking on a 3-seat space was refused). The transaction lock that stops two requests arriving at the same moment is the next step, and it will be tested with 10 requests at once.

## 6. Not built

One thing I chose not to build or buy, and why:

Subscription plans and payments (Pro, Advanced, Ultimate, Daily). The 360 Space contract has them with prices, but the client's brief asks only for booking, check-in and attendance. Plans and payments need money rules, paid-until dates and receipts, which is a project of its own. The cost is that reception still records cash outside the system.

## 7. Overruled

One thing my agent proposed that I changed, and why:

My agent proposed leaving login out of the design to keep it small, and noting the risk instead. I changed it: an `/admin` page that anyone with the address can open is not acceptable, and the client has three kinds of people who must see different data. Login with roles also lets the admin enter subscribers as data, which the brief requires.

## 8. The other quote

Its worst flaw, and what it would cost the client:

Not filled yet. This section asks me to judge a second quote, and no second quote has been given to me for this exercise. I will fill it in as soon as I have one: its worst flaw, and what that flaw would cost the client in Libyan dinars.

## Twist

Added after the twist: what breaks, and the fix.

Not filled yet. No twist has been announced. When it is, I will add here what breaks in this design and the fix, on this same branch.

## Assumptions and open questions

What I have not confirmed. Each line is something this design depends on.

| Assumption or question | Status |
|---|---|
| Real capacities of the spaces, and the real names of the halls | Sample numbers today. "Small Room" is invented for the 3-seat test |
| Domain `.com.ly` | My choice, because it is the cheapest of the three in the brief. `.ly` costs 40 LYD a year |
| Login with roles (Better Auth) | Not tried in this project yet. Needs a proof of concept: sign in as each of the three roles and open `/admin` |
| Reading a QR code with a phone camera in the browser | Not tried yet. Needs a proof of concept on a real phone |
| Backups | Not priced and not designed yet |
| Arabic and English interface | Decided to have both. Not tried in this project yet. Not decided: where a person's chosen language is remembered, and who writes and checks the Arabic text |
| My Day 3 PRD | Not submitted. This design uses `PRD.md`, written on the Day 3 template while building Day 8 |
| How long personal data is kept, and how a subscriber's data is deleted | Not decided yet: see Privacy and data |
| A second quote and a twist | None given yet: see sections 8 and Twist |

## Flow: from booking to check-in

The diagrams above show the parts. This one shows the order of steps, and what happens when the space is full.

```mermaid
---
title: "360 Space flow: alryshysalm573-lgtm"
---
sequenceDiagram
    actor S as Subscriber
    participant P as Pages
    participant API as Hono API
    participant DB as PostgreSQL
    actor R as Receptionist

    S->>P: sign in, open /book
    S->>P: pick a space and a date, press Book
    P->>API: POST /api/bookings
    API->>API: Zod checks the input, the role is subscriber
    API->>DB: begin, lock the space row, count the bookings
    alt the space has free capacity
        API->>DB: insert the booking, commit
        API-->>P: 201 created
        P-->>S: Booked, the QR code is on /my-bookings
    else the space is full on that date
        API->>DB: rollback
        API-->>P: 409 full
        P-->>S: message This space is full on that date
    end
    Note over S,R: The subscriber arrives at 360 Space
    R->>P: open /reception, scan the QR code
    P->>API: POST /api/check-ins with the booking id
    API->>DB: is there a booking today, and not checked in yet
    alt the booking is for today and not checked in
        API->>DB: insert the check-in
        API-->>P: 201 checked in
    else already checked in, or no booking today
        API-->>P: 409 already checked in, or 404 no booking today
    end
```

## Privacy and data

What personal data the system keeps, and who can see it.

| Data | Where it is kept | Who can see it |
|---|---|---|
| Name and email of every person | `user` | The admin sees all. Reception sees the email of a subscriber who booked today. A subscriber sees only their own |
| Password | `account`, as a hash: the password itself is never stored | Nobody. Not even the admin |
| Bookings (who booked which space on which day) | `bookings` | The subscriber sees their own. Reception sees today's. The admin sees all |
| Check-ins (who came, when, and who checked them in) | `check_ins` | The admin, in the attendance report. The report shows names, not emails |

Rules this design holds: no public sign-up, so only people the admin added can sign in. Every API route checks the role before it answers. The QR code holds only a booking id, not a name or an email.

Not decided yet, and a person has to decide it: how long bookings and check-ins are kept, and how a subscriber's data is deleted if they leave. Until it is decided, nothing is deleted automatically.

Not covered: the contract's ID number field. This system does not collect it. If the center wants it, who sees it must be decided first.

## Build order

What to build next, riskiest first, so a surprise comes early. This order is my suggestion; each step ends with a test, not with reading the code.

| Step | What | Done when |
|---|---|---|
| 1 | Last-seat transaction on `POST /api/bookings` | 10 requests at once on a 3-seat space save exactly 3 rows, the other 7 get 409 |
| 2 | Proof of concept: login with three roles | Each role signs in, and only the admin can open `/admin` |
| 3 | Proof of concept: a phone reads a QR code in the browser | A real phone reads a QR code on an HTTPS address |
| 4 | Move `bookings` from `name` and `email` to `userId`, then the booking form with server errors beside the right inputs | A real booking is saved from the form by a signed-in subscriber |
| 5 | `check_ins`, `/reception` and the attendance report | A booking checks in once, and the report lists it by name |
| 6 | `/admin`: spaces and subscribers as data | A new space appears in the booking form with no code change |
| 7 | Arabic and English text for every page, with right-to-left layout for Arabic | Every page opens in both languages on a phone and nothing is cut off or reversed |
| 8 | Backups, then deploy to the VPS with HTTPS | A restored backup works, and the site opens on the domain |

## Proof table

Every acceptance criterion in `PRD.md`, and the request or test that proves it. A criterion counts as done only when a request showed it. Results marked done were run on 6 December 2026, before login existed, so they do not yet check "for that subscriber".

| Feature | Criterion | Proof | Status |
|---|---|---|---|
| F0 | Not signed in, opening a page sends the person to `/login` | Open each page with no session | Not built |
| F0 | A subscriber opening `/admin` or `/reception` gets 403 | Sign in as a subscriber, request both | Not built |
| F0 | A wrong password stays on `/login` with an error | Sign in with a wrong password | Not built |
| F1 | Free capacity, valid fields: 201 and the booking is saved | `POST /api/bookings` with good input | Done: 201 |
| F1 | Space full on that date: 409, nothing saved | Fill Small Room (3 seats), then book a fourth | Done: the fourth got 409 |
| F1 | Missing or invalid field: 400 with the wrong fields | Request without an email, with the date `2027-13-45`, and with `{}` | Done: all three got 400 with field errors |
| F1 | Unknown space: 400, nothing saved | `spaceId` 999 | Done: 400 |
| F1 | 10 requests at the same moment on a 3-seat space save exactly 3 | 10 parallel requests, then count the rows | Not yet: needs the transaction lock |
| F2 | A subscriber sees only their own bookings, each with a QR code | Two subscribers, compare their lists | Not built |
| F3 | Scanning today's booking records one check-in with time and receptionist | Scan once, read `check_ins` | Not built |
| F3 | Scanning again records no second check-in | Scan twice, count the rows | Not built |
| F4 | A space the admin adds appears in the booking form with no code change | Add a space in `/admin`, reload `/book` | Not built (spaces come from a seed script today) |
| F4 | A subscriber the admin adds can sign in and book | Add one in `/admin`, sign in as them | Not built |
| F5 | The attendance report lists names, not emails | Open the report for a day with check-ins | Not built |
| F6 | Choosing Arabic shows Arabic text laid out right to left; choosing English shows English left to right | Open every page in both languages, on a phone | Not built |

Count: 4 of 15 criteria are proven today. The 10-at-once test is the next one to pass.

## When it grows

The brief says about 120 subscribers and about 60 bookings on a busy day. That is small, so the cheapest plan that fits is enough today. If the center grows, these are the next Libyan Spider VPS plans, from the same price page as section 4 (read on 6 December 2026). The monthly column is the quarterly price divided by 3, plus about 1.25 LYD for the domain.

| Plan | Spec | Price per quarter (LYD) | About per month, with domain (LYD) | Inside the 200 LYD budget? |
|---|---|---|---|---|
| **Opiliones+ Native (now)** | 2 vCPU, 2 GB RAM, 40 GB SSD | 170 | 58 | Yes |
| Araneae Native | 2 vCPU, 4 GB RAM, 40 GB SSD | 245 | 83 | Yes |
| Araneae+ Native | 2 vCPU, 8 GB RAM, 80 GB SSD | 430 | 145 | Yes |

Source: [libyanspider.com VPS page](https://libyanspider.com/virtual-private-servers/).

When to move up is decided by measuring memory use and response time on the real server, not by a guess. I have measured nothing yet, so I set no number of subscribers. Moving up means a bigger plan on the same provider: the database and the app move together, so nothing in the design changes.
