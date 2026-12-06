# 360 Space: decisions on top of the PRD

Source of truth: `PRD منصة حجز وإدارة مساحات العمل (فضاء 360).pdf` (Nov 30, 2026), in Downloads.
This file only records what the PRD left open (its section 8) and what we decided. **(Claude's call)** = decided by the agent; change any you disagree with.

## Plans (PRD 5.1, from the contract annex)

| | Pro | Advanced | Ultimate | Daily |
|---|---|---|---|---|
| Price (LYD) | 500 / month | 750 / month | 900 / month | 50 / day |
| Internet | 8 Mbps | 16 Mbps | 24 Mbps | 12 Mbps |
| Devices | 2 | 3 | Unlimited | not stated |
| Free print pages / month | 15 | 45 | 80 | not stated |
| Free meeting-room hours / month | not stated (0) | 5 | 20 | not stated (0) |
| Locker | No | 30 days | 30 days | No |

These are default rows; the admin can edit them (PRD F9). Printing and internet are **shown only** (PRD out of scope).

## Our answers to the PRD's open points (section 8)

| Open point | Decision |
|---|---|
| Language | Arabic (RTL, default) and English. **(the user's choice)** |
| Definition of "month" for room hours | The subscription's own period (start date to end date), not the calendar month. Someone who joins on the 20th gets full hours. **(Claude's call)** |
| Editing a plan after it is sold | The subscription copies price and allowances when created; editing a plan changes only new subscriptions. **(Claude's call)** |
| Room hours charged for no-shows | Yes, a no-show keeps its hours used; only cancelling before start returns them (PRD F5). **(Claude's call)** |
| "Designated seat" | Any free seat, booked like the rest (not a fixed seat per person). Still to confirm with the client |
| How seats and desks are booked | **Fixed slots** set by the admin: Morning, Afternoon, Full day. Meeting rooms stay hourly in 30-minute steps, 1 hour minimum. **(the user's choice)** |
| Holidays | `closures` table: the admin enters closed dates (Eid, national days); no booking on them |
| Daily pass for a walk-in | Reception can sell daily passes; monthly plans stay admin only (changes PRD F2) |
| Renewals | One subscription per person at a time; a renewal starts the day after the current one ends |
| Booking ahead | At most 7 days ahead (a setting) |
| Suspension | Cancels the subscription's future bookings |
| Time zone | All dates and times read in Africa/Tripoli |
| Everything editable **(the user's choice)** | Prices, plans, who books what (`plan_access`), space types, spaces (including turning a seat area into a meeting room), slots, hours, special days, lockers and settings are all admin-edited data. A change that breaks future bookings lists them first; the admin confirms and they are cancelled with a reason. Every change goes to `audit_log` |
| Desks | Monthly plans book desks; Daily books seats only (one `plan_access` row to change) |
| Accounts (final review) | Reception may create subscriber accounts for walk-ins (changes PRD F1); a staff-set password must be changed at first login; the last admin can't be disabled; a seed script creates the first admin |
| Plan change mid-month | New plan runs to the old end date; hours already used carry over; bookings from today move across |
| Suspension | Can be resumed; "end early" frees the dates for a new sale; banning a subscriber cancels their future bookings |
| Ramadan and short days | Slots are trimmed to the day's hours |
| Private desks: who books them | Any monthly plan. Still to confirm |
| Room for Pro and Daily, paid | Not built (no prices in the contract); the room page is hidden for them (PRD F5) |
| Early-entry margin, cancel cut-off | Admin sets the early-entry minutes in settings; cancel allowed until start (PRD F8) |
| National ID number | **Not stored** (changes PRD F2). The phone number is the identity; the ID stays on the paper contract and the system stores only `contractNumber`. **(the user's choice)** |
| Password recovery | The admin resets it (no SMS or email in scope). **(Claude's call)** |
| Building capacity | One number in settings, shown against "present now" (PRD F10). Each space also has its own capacity |
