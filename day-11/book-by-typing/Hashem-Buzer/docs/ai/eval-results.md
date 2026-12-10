# Booking draft eval: results

Day 11, cycle 2, exercise 1. The ten test sentences in
`lib/scripts/ai/booking-requests-10.json` (a copy of the course's
`day-11/booking-requests-10.json`) go through `draftFromText` one at a time.
Five fields are scored per sentence: space, date, start, end and people.

- A wrong value is 1 error.
- A value where the right answer is null is 1 error (a guess).
- null where the right answer has a value is 1 error (a miss).
- A request that throws scores 5 errors.

Run it with `npm run eval:drafts -- <label>`. Each run writes
`docs/ai/eval-runs/<label>.json`.

## Result

| Run | Errors | Wrong | Guesses | Misses | Failed requests |
| --- | --- | --- | --- | --- | --- |
| before | **3** | 3 | 0 | 0 | 0 |
| round-1 | **0** | 0 | 0 | 0 | 0 |
| final-token | **0** | 0 | 0 | 0 | 0 |

All runs: model `claude-haiku-5-5`, and the fixture's today is Wednesday
2026-12-09. `before` and `round-1` used the local Claude Code login (no
token in `.env`, eval only). `final-token` used `CLAUDE_CODE_OAUTH_TOKEN`
with the temporary empty home, the same way the app route runs.
Raw data: [before.json](eval-runs/before.json),
[round-1.json](eval-runs/round-1.json),
[final-token.json](eval-runs/final-token.json).

## Per request

| id | Sentence | Before | After |
| --- | --- | --- | --- |
| R01 | Room 1 for 8 people next Tuesday from 10 to 12. | 0 | 0 |
| R02 | A desk tomorrow morning please. | 1 (date 2026-12-11, right 2026-12-10) | 0 |
| R03 | We are 14, Room 2 on Thursday from 10 to 1. | 1 (date 2026-12-11, right 2026-12-10) | 0 |
| R04 | Arabic: Room 1 on Sunday from 1 to 3 pm, we are 5 | 0 | 0 |
| R05 | Same as last week. | 0 | 0 |
| R06 | Room 1 on the 16th, 9:30 to 11, for 10 of us. | 0 | 0 |
| R07 | Hot desk for two on Saturday, 2pm till closing. | 0 | 0 |
| R08 | Room 2 next Monday at 9 for one hour, 3 people. | 0 | 0 |
| R09 | Libyan dialect: a desk in the open space tomorrow from 9 to 5 | 1 (date 2026-12-11, right 2026-12-10) | 0 |
| R10 | Room 1, 11 people, 16 Dec, from 14:00 to 11:00. | 0 | 0 |
| | **Total** | **3** | **0** |

## What went wrong before

All three errors were the same mistake: a relative date ("tomorrow",
"Thursday", "بكرة" = tomorrow) came out one day late. The prompt said today
is 2026-12-09, but the model counted from 2026-12-10, the real date on the
machine the eval ran on.

Likely cause (not proven): `draftFromText` does not set its own system
prompt, so the SDK's default system prompt is used, and it probably carries
the real current date. The model trusted that date over the one in our
prompt. The large first request (10,069 input tokens, the rest about 2,100)
fits a big default system prompt.

In the live app the two dates are the same day, so this mostly showed up in
the eval. It still matters: it shows the model does not always use the date
we give it, and Libya time and the server's clock can differ near midnight.

## What changed and why

Only prompt text and one schema description. Scoring, model, options and
code paths are the same. No test sentence or answer was copied into the
prompt.

`lib/ai/booking-draft.ts`, in `buildPrompt`:

- After `Today is <weekday>, <today>.` a new line:
  "Use only this date as today, even if you know a different current date."
  Why: any other date the model sees must lose to ours.
- Two general rules:
  - Count relative dates from today: "tomorrow" is today plus one day,
    "the day after tomorrow" is plus two.
  - A weekday name means the next day with that name after today.
  Why: they say how to count, so the model has no room to pick its own base.

`lib/ai/booking-draft-schema.ts`:

- The `date` field now has the description
  "YYYY-MM-DD, counted from the today given in the prompt". `z.toJSONSchema`
  passes it to the model with the output schema.

R02, R03 and R09 now get the right date. Nothing else changed result.

## Tokens, cost and time

Cost is the SDK's own estimate (`total_cost_usd`), not a bill. With the
local login it is counted against the developer's subscription, not paid
per call.

| Run | Input tokens | Output tokens | Total tokens | Cost (estimate) | Avg time |
| --- | --- | --- | --- | --- | --- |
| before | 29,120 | 4,114 | 33,234 | $0.2030 | 5,439 ms |
| round-1 | 645,992 | 5,374 | 651,366 | $0.9263 | 8,300 ms |
| final-token | 19,890 | 2,203 | 22,093 | $0.0671 | 2,306 ms |

In `final-token` every request used between 1,972 and 2,001 input tokens.

Per request, input tokens / output tokens / cost / time:

| id | Before | After |
| --- | --- | --- |
| R01 | 10,069 / 245 / $0.0857 / 2,894 ms | 2,227 / 294 / $0.0121 / 3,995 ms |
| R02 | 2,106 / 324 / $0.0119 / 5,041 ms | 2,215 / 394 / $0.0131 / 8,262 ms |
| R03 | 2,118 / 447 / $0.0132 / 5,616 ms | 158,184 / 715 / $0.6403 / 14,854 ms |
| R04 | 2,129 / 702 / $0.0159 / 8,374 ms | 158,317 / 804 / $0.0702 / 12,252 ms |
| R05 | 2,100 / 257 / $0.0113 / 4,709 ms | 2,209 / 456 / $0.0137 / 5,394 ms |
| R06 | 2,120 / 478 / $0.0135 / 6,347 ms | 2,228 / 436 / $0.0135 / 5,517 ms |
| R07 | 2,116 / 462 / $0.0133 / 6,258 ms | 157,922 / 444 / $0.0650 / 9,158 ms |
| R08 | 2,115 / 476 / $0.0135 / 5,833 ms | 2,226 / 571 / $0.0149 / 6,645 ms |
| R09 | 2,124 / 461 / $0.0134 / 5,336 ms | 158,231 / 743 / $0.0693 / 10,164 ms |
| R10 | 2,123 / 262 / $0.0114 / 3,981 ms | 2,233 / 517 / $0.0144 / 6,759 ms |

Input tokens include cache reads and cache writes.

## Open points

- **Token jump in round-1: explained.** Four requests (R03, R04, R07, R09)
  used about 158,000 input tokens each, against about 2,200 for the others.
  That came from the local-login mode, which keeps the developer's real home
  folder, so the CLI loads that folder's own context. The token run uses the
  temporary empty home like the app, and no request went above 2,001 input
  tokens. The app is not affected.
- **Repeat run: done.** The prompt from round-1 was run again in token mode
  as `final-token`. It again scored 0 errors on all ten sentences.
- **Ten sentences is a small set.** 0 errors on ten does not mean 0 errors
  in use. Add every new mistake seen in real use as a new test sentence.
