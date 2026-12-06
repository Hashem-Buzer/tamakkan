# Architecture studio: 360 Space

**The client says:** "We run 360 Space, Tanmia 360's coworking space in Benghazi. Today subscribers book over WhatsApp and reception keeps a paper list. Twice this month two people came for the same desk. I want subscribers to book a seat, a desk or a meeting room from their phone, and reception to check them in when they arrive. How they check in, you decide. I also want to see who came each day."

| | |
|---|---|
| Environment | Subscribers book from their phones. Staff work at the front desk |
| Users | About 120 subscribers. Two receptionists. The manager |
| Spaces | Today about 40 seats and desks and 2 meeting rooms. The admin adds, changes and removes spaces and subscribers; nothing is fixed in the code |
| Build budget | 5,000 LYD. Covers setup and services only; development is quoted separately |
| Operating budget | 200 LYD per month |

## Fixed numbers

Choose and price everything yourself from the provider's public price page, converted at the exercise rate. Only these are fixed for the exercise:

| Item | Value | Notes |
|---|---|---|
| Exercise exchange rate | 1 USD = 11.3 LYD | Use for any price in dollars |
| Bookings on a busy day | About 60 | |
| Domain .ly | 40 LYD a year | Local registrar |
| Domain .com.ly | 15 LYD a year | Local registrar |
| Domain .com | 140 LYD a year | Local registrar |

## Our architecture for this brief

This is what a finished architecture looks like. Today you design **your own**, from the PRD you wrote on Day 3. Ours covers the brief only; yours must also show where your PRD's extra features live (plans, meeting-room hours, who sees the ID number, how subscribers check in, and anything else you wrote).

```mermaid
flowchart TB
    subgraph USERS["Who uses it: a browser, nothing to install"]
        direction LR
        S["<b>Subscriber</b> · own phone<br/>book a seat, desk or room<br/>see my bookings"]
        R["<b>Receptionist</b> · reception laptop<br/>checks the subscriber in<br/>today's list · records cash payment"]
        A["<b>Admin</b> · the manager<br/>adds spaces and their capacity<br/>adds subscribers and their plan<br/>attendance report"]
    end

    subgraph VPS["Libyan Spider VPS Opiliones+ · Tripoli data centre · Docker Compose"]
        direction TB
        CADDY["<b>Caddy</b><br/>web server in front: HTTPS certificate<br/>for 360space.ly (as in Super Fit)"]
        subgraph APP["Next.js app · React + TypeScript · Bun"]
            direction LR
            PAGES["<b>Pages</b><br/>/book · /my-bookings<br/>/reception · /admin<br/>TanStack Query"]
            AUTH["<b>Better Auth</b><br/>phoneNumber plugin: phone + password<br/>admin plugin: roles, no public sign-up"]
            API["<b>Hono API</b> + Zod<br/>POST /api/bookings<br/>POST /api/checkins<br/>/api/admin/spaces · /subscribers"]
            JOB["<b>pg-boss</b><br/>nightly job: pg_dump"]
        end
        subgraph PG["PostgreSQL 18 · Drizzle ORM"]
            direction LR
            T1["<b>user · session · account</b><br/>Better Auth tables<br/>role, phone"]
            T2["<b>subscriptions</b><br/>user, plan, paid until"]
            T3["<b>spaces</b><br/>name, kind, capacity"]
            T4["<b>bookings</b><br/>space, user, date"]
            T5["<b>check_ins</b><br/>booking, time, staff,<br/>method"]
        end
    end

    R2["<b>Cloudflare R2</b><br/>backup copy off the server<br/>free up to 10 GB a month"]

    USERS -->|"HTTPS"| CADDY --> PAGES
    PAGES --> AUTH
    PAGES --> API
    API -->|"checks the role first"| AUTH
    AUTH --> T1
    API -->|"admin writes them: nothing fixed in the code"| T3
    API --> T2
    API -->|"book: one transaction<br/>lock the space row, count, insert<br/>full → 409"| T4
    API -->|"check-in: today's booking?<br/>not checked in yet?<br/>method is your choice"| T5
    JOB -->|"every night"| R2
```

### The database

```mermaid
erDiagram
    user ||--o{ session : "logs in"
    user ||--o{ account : "password lives in"
    user ||--o{ subscriptions : "pays for"
    user ||--o{ bookings : "makes"
    spaces ||--o{ bookings : "is booked in"
    bookings ||--o| check_ins : "checked in once"
    user ||--o{ check_ins : "staff who checked in"

    user {
        text id PK
        text name
        text phoneNumber UK "Better Auth phoneNumber plugin"
        text role "subscriber, reception, admin (admin plugin)"
        boolean banned "admin plugin"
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
        text providerId "credential"
        text password "hash, never the password"
    }
    subscriptions {
        uuid id PK
        text userId FK
        text plan
        date paidUntil
        text recordedBy FK "the receptionist who took the cash"
        timestamp createdAt
    }
    spaces {
        uuid id PK
        text name "set by the admin"
        text kind "seat, desk or meeting room"
        integer capacity "set by the admin, above 0"
        boolean active "hide without deleting"
    }
    bookings {
        uuid id PK
        uuid spaceId FK
        text userId FK
        date date
        timestamp createdAt
    }
    check_ins {
        uuid id PK
        uuid bookingId FK,UK "unique: one check-in per booking"
        text staffId FK
        text method "how they checked in: the design picks"
        timestamp checkedInAt
    }
```

The tables a rule needs live in the database, not the code: spaces and their capacity are rows the admin adds. `check_ins.bookingId` is unique, so a booking checks in once, whatever the method. Better Auth makes `user`, `session` and `account` itself.

| Cost | Build (LYD) | Monthly (LYD) |
|---|---|---|
| Libyan Spider VPS Opiliones+ (2 vCPU, 2 GB), billed per quarter | 170 | about 57 |
| Domain 360space.ly, per year | 40 | about 3 |
| Cloudflare R2 backups (free up to 10 GB a month; a nightly dump is a few MB) | 0 | 0 |
| **Total** | **210** | **about 60** |

## Submit

A pull request with `day-08/architecture-studio/<your-github-username>/design.md`, copied from [template.md](template.md) in this folder. On your own today. The goal and the limits for your agent are in [README.md](README.md).
