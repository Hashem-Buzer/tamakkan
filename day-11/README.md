# Day 11: An AI feature

Brain Thought: an AI cannot judge its own output where there is no clear test. An AI feature needs an evaluation before it ships. Choose a model by evidence: the trainer shows vals.ai, where models are benchmarked on real tasks. Public AI features use an API key (for example through OpenRouter); the trainee's own subscription is for their own use only.

No architecture studio and no slop check today (scratched 2026-12-09): the two book-by-typing cycles take the time, cycle 1 from minute 20 to 90 and cycle 2 from the break to minute 220.

**Problem:** 360 Space subscribers text the desk what they need, and staff retype it into the booking form.

**Targets**

- I can call a model from my code and get structured output I validate. This means that my app never trusts raw model text.
- I can harden an AI call: timeout, isolated environment, no leaked secrets. This means that a failure is handled, not a crash.
- I can keep a person in charge of every AI decision. This means that the AI fills the form, and the subscriber books.

**Cycle 1: The Claude Agent SDK**

| Exercise | Done when |
|---|---|
| 1. `claude setup-token`, put the token in `.env`, call `query()` with structured output: a JSON schema built from a Zod schema (space, date, start, end, people, missing), validated with Zod; the prompt carries today's date and the three spaces | A typed object, and a clear error when validation fails |
| 2. A "type your booking" box above the booking form: the draft fills the form, the subscriber confirms, `POST /api/bookings` still checks capacity. Hardened: temporary home folder, an exact list of environment variables, a timeout, the token scrubbed from every error | A typed sentence fills the form and nothing is booked until the subscriber confirms; missing token and timeout each give a clear message |
| Stretch: log the tokens used per run | Usage printed after each run |

**Cycle 2: Judging the output**

| Exercise | Done when |
|---|---|
| 1. Run the ten test sentences (seed: `day-11/booking-requests-10.json`, each with its right draft); count every wrong field and every guess, and change the prompt or schema until they stop | An error count before and after |
| 2. Write the decision note: why the AI never books on its own, why it runs locally, and what a public version needs (API key, cost limit, abuse protection) | The note committed in the repo |
| Stretch: the same ten drafts through OpenRouter with a model chosen on vals.ai; compare | A comparison of quality, speed and cost |

**AI in the workflow:** AI is both the tool and the feature; the trainee validates every draft before it fills the form.

**Ship it:** book by typing: a sentence fills the booking form, validated, the subscriber confirms, with an error count before and after.

**Submit:** put your work in `day-11/<activity>/<your-github-username>/` and open a pull request. In Claude Code, ask: "submit my day 11 work".
