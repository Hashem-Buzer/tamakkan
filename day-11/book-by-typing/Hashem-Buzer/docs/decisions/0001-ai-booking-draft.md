# 0001: AI booking draft

- Status: accepted
- Date: 2026-12-10
- Scope: `POST /api/bookings/draft`, `lib/ai/booking-draft.ts`,
  `lib/ai/booking-draft-schema.ts`

## Context

360 Space subscribers text the desk what they need, and staff retype it into
the booking form. The app now turns a typed sentence into a booking draft
with Claude (the Claude Agent SDK). The output is bound to a Zod schema:
space, date, start, end, people and missing.

The app books per day. `POST /api/bookings` takes `{ spaceId, date, note? }`.
The draft's space is matched to a real space from the database, its date
fills the date field, and start, end and people go into the note as text.

## Decision 1: the AI never books on its own

The AI fills the form. The subscriber checks it and presses Book.

- **A person stays in charge.** The subscriber sees every field before
  anything is saved and can change or clear it. A missing field is listed,
  not guessed.
- **The rules stay in one place.** `POST /api/bookings` still checks the
  date, the capacity (409 when full) and the limits. The draft route never
  writes to the bookings table, so a wrong draft cannot get past those checks.
- **Dates can be wrong.** The eval found the model counting "tomorrow" from
  the wrong day (see [eval-results.md](../ai/eval-results.md)). A one-day
  slip on a real booking means a subscriber shows up to no desk. A person
  reading the date catches it; a silent auto-book does not.
- **Someone must answer for a booking.** A booking uses a subscriber's
  allowance. It must be the subscriber's own act, not the model's.
- **The output is never trusted raw.** It is parsed with the schema again on
  our side, and the route answers 502 when it does not fit.

## Decision 2: it runs server-side with a personal token, for now

The model is called only from the server (never from a client component),
through the Claude Code CLI that the Agent SDK starts, using
`CLAUDE_CODE_OAUTH_TOKEN` from `.env`.

Why this is fine now, and only now:

- A Claude Code OAuth token is tied to one person's subscription and is for
  personal use. The course rule is the same: the trainee's own subscription
  is for their own use only. So this setup is for local development and the
  course, run by the token's owner. It is not a way to serve the public.
- `.env` is git-ignored. `.env.example` has only an empty key.

How the call is hardened:

- **Temporary home.** Each call gets a fresh temporary folder as home and
  working folder, deleted afterwards. The CLI sees no user settings, no
  project files and no saved sessions (`settingSources: []`,
  `persistSession: false`).
- **Exact environment.** The child process gets only `PATH`, `HOME`, the
  token and, on Windows, `SystemRoot`, `USERPROFILE`, `TEMP` and `TMP`. No
  other secret from the server's environment reaches it.
- **Timeout.** 60 seconds, then the call is aborted and the route answers 504.
- **Token scrub.** Every error message has the token replaced with
  `[token]` before it is thrown or returned. The token is never logged.
- **No tools.** `tools: []` and `maxTurns: 3`. The model can only read the
  sentence and return the schema. It cannot read files, run commands or
  browse.
- **Limits on the route.** Signed-in, verified users only, 10 drafts per 10
  minutes per user, and at most 500 characters per sentence.

The eval script alone may use the developer's existing Claude Code login
when no token is set (`useLocalLogin`). The app route never does.

## Decision 3: what a public version needs

Before any real subscriber uses this, change the following.

- **An API key, not a personal token.** Call the model through the
  Anthropic API or a provider such as OpenRouter, with a key owned by the
  business and billed per call. Keep it server-side only, never with a
  `NEXT_PUBLIC_` prefix.
- **A cost limit.**
  - `max_tokens` on every call (a draft needs well under 1,000 output
    tokens).
  - A per-user daily spend cap and a global monthly spend cap, checked
    before each call. Stop drafting, not booking, when a cap is hit.
  - A spend limit set on the provider's own dashboard as a last stop.
- **Abuse protection.**
  - Auth: signed-in and verified users only (already in place).
  - Rate limit: 10 per 10 minutes per user (already in place). It is in
    memory now; a public version with more than one server needs a shared
    store.
  - Input cap: 500 characters (already in place).
  - Prompt injection: a sentence can try to give the model orders. The harm
    is contained because tools are off, the output must fit the schema, the
    space must be one of the real space names, and the person books, not
    the model. Keep it that way: never give this call tools or data it does
    not need.
- **Usage logging.** Log per call: user id, model, input and output tokens,
  cost, time and result (ok, invalid, timeout). Do not log the sentence by
  default; it may hold personal details. Use the log to watch the caps.
- **An evaluation gate.** Run the ten-sentence set before every prompt,
  schema or model change, and ship only when the error count does not go
  up. Grow the set over time: each mistake seen in real use becomes a new
  test sentence.

## Stretch: OpenRouter comparison

**Status: not run.** No OpenRouter API key is configured, and there is no
OpenRouter runner in the code yet. No numbers exist for it.

How to run it:

1. Create an OpenRouter account and an API key, with a small credit limit
   set on the key.
2. Add `OPENROUTER_API_KEY=` to `.env.example` (empty) and the real key to
   `.env` only.
3. Pick a model on vals.ai for structured extraction, and note its
   OpenRouter model id.
4. Add a second drafter next to `draftFromText` that calls OpenRouter's
   chat completions endpoint (`https://openrouter.ai/api/v1/chat/completions`)
   with the same prompt from `buildPrompt`, `max_tokens` set, and
   `response_format` of type `json_schema` built from the same
   `bookingDraftSchema` with `z.toJSONSchema`. Parse the answer with the
   same schema. Return tokens, cost and time in the same `DraftUsage` shape.
5. Let `eval-drafts.mts` choose the drafter with a flag, for example
   `npm run eval:drafts -- openrouter --provider openrouter`.
6. Compare its run file with `docs/ai/eval-runs/round-1.json`: errors per
   field (quality), average time (speed) and cost per draft. Add the result
   to `docs/ai/eval-results.md`.

## Consequences

- Drafting can be wrong, but a wrong draft costs one look from the
  subscriber, not a wrong booking.
- The feature works only where a token is set. Without one the route answers
  503 and the form works as before.
- Moving to the public version touches only the drafter and the route
  limits, not the booking rules.
