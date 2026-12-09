# An accounting program: row <number> · <team usernames>

Five parts. Short answers: a row in a table beats a paragraph. The diagrams carry the design.

The examples below come from the 360 Space client you met on Day 8, not from this brief. Delete them and write your own.

| Minute | What should be done |
|---|---|
| 15 | Part 1: your 3 questions and the answers |
| 15 | The trainer shares the other quote. The checker pair starts part 5 |
| 40 | Parts 2 (both diagrams) and 3 drafted. The checker pair attacks them |
| 50 | Pull request open with all five parts |

## 1. Questions (the whole row)

One row per question. "What it changed" names a part of your diagram, or says "nothing", which is a sign the question was weak.

| We asked | The client answered | What it changed |
|---|---|---|
| *Example: What happens when two people want the same desk?* | *"The first one to book gets it. The second must be told at once"* | *Booking checks capacity inside one database transaction; a full desk returns an error* |
| | | |

Assumptions we did not get to ask about (each one is a risk):

-

## 2. Diagrams: the system and its database (builder pair)

A Mermaid diagram. It answers, by looking at it:

- Who uses it, and on what device.
- Every part of the system, and what it runs on.
- Where the data is kept.
- How each part reaches the next, written on the arrow.

```mermaid
flowchart LR
  R["Receptionist<br/>reception laptop, browser"] -- "HTTPS" --> APP["Booking app<br/>Next.js on a VPS"]
  APP -- "SQL, one transaction per booking" --> DB[("PostgreSQL<br/>same VPS")]
```

Done when someone outside your row can explain how one entry travels from the keyboard to where it is stored.

### The database

A Mermaid `erDiagram`: every table, its columns with their types, and how the tables link. It answers:

- What one row of each table is (one booking, one subscriber).
- Which column is the id, and which columns point to another table.
- How money, dates and amounts are stored, and why.
- What is never stored because it can be worked out from other rows.

```mermaid
erDiagram
    spaces ||--o{ bookings : "is booked in"
    spaces {
        uuid id PK
        text name
        integer capacity "set by the admin, above 0"
    }
    bookings {
        uuid id PK
        uuid spaceId FK
        text userId FK
        date date
    }
```

Done when you can point to the rows that answer the client's main question (for 360 Space: "who is booked on this desk today?").

## 3. Parts and cost (checker pair finds the prices)

One row for every part in your diagram that costs money or runs somewhere. Every price has a link to the provider's public price page.

| Part | Runs on, and why | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| *Example: VPS* | *Libyan Spider Opiliones+: local, 2 GB is enough for 60 bookings a day* | *170* | *57* | *Libyan Spider VPS price page* |
| | | | | |
| **Total** | | | | |

Against the client's range (500 to 1,500 LYD to set up, up to 100 a month): **inside**, or **outside, and what the extra money buys him**.

## 4. Weak points (checker pair)

Every design fails somewhere. Attack your own draft: where does it let this client down, in his real week? Two or three rows. "None" is never true.

| Where it fails | A real moment it happens | What it costs the client | What we do about it |
|---|---|---|---|
| *Example: the same booking checked in twice* | *Both receptionists tap "check in" for Ali at 9:00* | *Attendance shows two visits, the report is wrong* | *`check_ins.bookingId` is unique: the second tap gets "already checked in"* |
| | | | |

## 5. The other quote (checker pair)

The trainer shares another company's quote for the same client at minute 15. Read it as if the client asked you: "should I pay for this?"

| Its worst flaw | Where in the quote | What it would cost the client |
|---|---|---|
| *Example: no limit on bookings per desk* | *"Bookings table: user, desk, date"* | *Two people come for the same desk, the problem he is paying to fix* |
| | | |

"What it would cost" means real harm to this client: money, lost data, lost customers, or a program that does not work where he works.
