# 360 Space: alryshysalm573-lgtm

## 0. What my PRD adds

Every feature in my PRD that the brief does not ask for, and where it lives in this design.

| Feature from my PRD | Where it lives (table, column, server rule, page) |
|---|---|
| A QR code for every booking, drawn from the booking id | Page `/my-bookings`. Nothing stored: the code is made from `bookings.id` |
| Reception checks in by scanning that QR code with a phone | Page `/reception`, `POST /api/check-ins`, table `check_ins` |
| Only reception sees a subscriber's email | `GET` for today's list is used by `/reception` only. The attendance report returns names, not emails. (Without login this is not enforced yet: see section 5) |
| A page where the subscriber sees their own bookings | Page `/my-bookings` |

Why this check-in fits: the client left it open, with about 120 subscribers and two receptionists. A fixed QR code per booking needs no hardware and no biometric data, and the receptionist already stands at the desk with a phone.

## 1. Diagram

```mermaid
---
title: "360 Space architecture: alryshysalm573-lgtm"
---
flowchart TB
    subgraph USERS["Who uses it: a browser on a phone or a laptop"]
        direction LR
        S["<b>Subscriber</b><br/>books a space<br/>sees bookings and QR codes"]
        R["<b>Receptionist</b><br/>scans the QR code<br/>sees today's list and emails"]
        A["<b>Manager</b><br/>manages spaces and subscribers<br/>reads the attendance report"]
    end

    subgraph APP["Next.js app: pages and API in one project"]
        direction TB
        subgraph PAGES["Pages: React + TanStack Query"]
            direction LR
            P1["<b>/book</b><br/>booking form"]
            P2["<b>/my-bookings</b><br/>draws a QR code<br/>from the booking id"]
            P3["<b>/reception</b><br/>phone camera reads<br/>the QR code"]
            P4["<b>/admin</b><br/>spaces, subscribers,<br/>attendance report"]
        end
        API["<b>Hono API + Zod</b><br/>POST /api/bookings<br/>POST /api/check-ins<br/>/api/spaces<br/>GET /api/attendance"]
    end

    subgraph DB["PostgreSQL 18 + Drizzle ORM"]
        direction LR
        T1["<b>spaces</b><br/>name, kind, capacity"]
        T2["<b>bookings</b><br/>space, name, email, date"]
        T3["<b>check_ins</b><br/>booking, time, receptionist"]
    end

    S --> P1
    S --> P2
    R --> P3
    A --> P4
    PAGES -->|"every page talks to the API"| API
    API -->|"the admin adds spaces: nothing is fixed in the code"| T1
    API -->|"book: one transaction. Lock the space row, count, insert. Full gives 409"| T2
    API -->|"check-in: is there a booking today? not checked in yet?"| T3
```

## 2. Stack

| Part | Runs on | Why |
|---|---|---|
| Pages: Next.js + React + TypeScript, TanStack Query | One Libyan Spider VPS (Opiliones+ Native: 2 vCPU, 2 GB RAM, 40 GB SSD) | The Day 8 starter is already built this way. One app serves the pages and the API, so there is one thing to run |
| API: Hono + Zod | Inside the same Next.js app | Zod checks every input before it touches the database: bad data answers 400, never reaches a table |
| Database: PostgreSQL 18 + Drizzle ORM | The same VPS | About 120 subscribers and about 60 bookings on a busy day is small. One server holds it. Drizzle migrations record every change to the tables |
| HTTPS: Caddy (free, open source) | The same VPS | A phone camera in the browser only works on an HTTPS address, and the receptionist's phone scans QR codes with it |
| QR code drawing: one small npm package | In the subscriber's browser | The code is drawn from the booking id, so nothing is stored. The exact package is chosen when feature F2 is built |

## 3. Data

```mermaid
---
title: "360 Space database: alryshysalm573-lgtm"
---
erDiagram
    spaces ||--o{ bookings : "is booked in"
    bookings ||--o| check_ins : "is checked in once"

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
        text name
        text email "only reception sees it"
        date date "one calendar day"
        timestamp createdAt
        timestamp updatedAt
    }
    check_ins {
        integer id PK "auto-increment"
        integer bookingId FK "unique: one check-in per booking"
        text receptionist "who scanned it, typed at reception"
        timestamp checkedInAt
    }
```

`spaces` and `bookings` are built and migrated. `check_ins` is the design for the next step.

| Table | Who writes it | The rule it holds |
|---|---|---|
| `spaces` | The manager, from `/admin` | Name and capacity are data the admin enters, never fixed in the code |
| `bookings` | The subscriber, through `POST /api/bookings` | A booking needs a real space, and the space must have free capacity on that date (409 when full) |
| `check_ins` | The receptionist, through `POST /api/check-ins` | `bookingId` is unique, so a booking is checked in once, however many times its QR code is scanned |

Ids are auto-increment integers: simple to read, enough for one center. A uuid would help only if ids were shared across systems or shown publicly.

## 4. Cost

| Item | Quantity | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Libyan Spider VPS, Opiliones+ Native (2 vCPU, 2 GB, 40 GB SSD), billed 170 LYD per quarter | 1 server | 170 (first quarter) | about 57 (170 / 3) | [libyanspider.com VPS page](https://libyanspider.com/virtual-private-servers/), read on 6 December 2026: "170 LYD / Quarterly" |
| Domain `.com.ly`, per year | 1 domain | 15 | about 1 (15 / 12) | Day 8 brief, fixed numbers: local registrar, 15 LYD a year |
| Caddy (HTTPS certificate) | 1 | 0 | 0 | Free, open-source software |
| **Total** | | **185** | **about 58** | |

Budgets: 5,000 LYD to build, 200 LYD a month. 1 USD = 11.3 LYD. Both totals stay inside them. All prices are in LYD on the provider's page, so no dollar conversion was needed.

Not in the table: development time (quoted separately, as the brief says), and backups. A nightly backup copy off the server is a real need that I have not priced yet.

## 5. When it fails

The one failure I planned for, and what the user sees:

The last seat. Two subscribers book the same space on the same day when only one seat is left. The server counts the bookings for that space and date inside one transaction that first locks the space row, so the second request is refused. The subscriber sees the message "This space is full on that date" (status 409) next to the form, and nothing is saved. This is the exact problem the client described: "twice this month two people came for the same desk".

Today the 409 rule works (tested: the fourth booking on a 3-seat space was refused). The transaction lock that stops two requests arriving at the same moment is the next step, and it will be tested with 10 requests at once.

## 6. Not built

One thing I chose not to build or buy, and why:

Login and accounts. For 120 subscribers they would add sign-up, passwords and roles, which is a large piece of work and not what the client asked first. The cost is honest: without login, anyone who knows the address of `/admin` or `/reception` can open it, and the rule that only reception sees emails is not enforced. Accounts must be built before this goes public.

## 7. Overruled

One thing my agent proposed that I changed, and why:

My agent proposed using the trainer's three spaces from the starter form (Open seat, Fixed desk, Meeting room). I changed it: 360 Space has a shared workspace and halls, so the seed spaces are Shared Space, Hall and one small test room with 3 seats for the last-seat test. The capacities are sample numbers until the real ones are known.
