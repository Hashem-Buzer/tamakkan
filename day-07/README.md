# Day 7: testing against standards

Files to copy into your portfolio repo (Astro):

| File | Goes to |
|---|---|
| `playwright.config.ts` | the repo root |
| `tests/a11y.spec.ts` | `tests/` |
| `claude/settings.json` | `.claude/settings.json` (merge with yours if you have one) |
| `portfolio-criteria.md` | the repo root, or into your PRD |

## Give the agent current docs: Context7

```bash
claude mcp add --transport http context7 https://mcp.context7.com/mcp
```

Then add this line to your `CLAUDE.md`:

```
Always use Context7 when I need library/API documentation, code generation, setup or configuration steps without me having to explicitly ask.
```

WCAG 2.2 on Context7 is `/websites/w3_wai_wcag22`. No API key needed to start.

## The test hook

`claude/settings.json` is a **Stop** hook: it runs the Playwright tests when the agent says it is done, and sends
failures back to it. If the agent keeps failing on the same test, press Esc and read the test yourself.

## Install Playwright and axe

```bash
npm i -D @playwright/test @axe-core/playwright
npx playwright install chromium
npx playwright --version
npx playwright test
```

A pass looks like this (versions on 2 December 2026):

```
Version 1.65.2
Running 1 test using 1 worker
  ✓  1 tests/a11y.spec.ts:9:3 › / has no WCAG A/AA violations (432ms)
  1 passed (1.1s)
```

A red test is fine on the first run: it is your checklist of fixes.

## Scan it from outside

PageSpeed Insights and isitagentready.com run on someone else's server, so they need a public address. Build the
site, serve the build, and open a Cloudflare quick tunnel to it (same as Day 6):

```bash
npm run build && npm run preview
# second terminal:
cloudflared tunnel --url http://localhost:4321
# prints https://<random-words>.trycloudflare.com
```

The tunnel page says "Blocked request"? Allow tunnel addresses in `astro.config.mjs`:

```js
server: { allowedHosts: [".trycloudflare.com"] },
```

Scan that address. Never tunnel the dev server: it is unbundled and scores low. Fix, rebuild, rescan.
The address changes each time you start the tunnel.

Run the Playwright tests through the tunnel too:

```bash
BASE_URL=https://<random-words>.trycloudflare.com npx playwright test
```

## WCAG audit skill

A Claude Code skill that tests your site against all 55 WCAG 2.2 A and AA criteria and writes the results to
`WCAG_AUDIT.md`.

Copy `claude/skills/wcag-audit` to your project's `.claude/skills/`, then install (skip it if you did the step above):

```bash
npm i -D @playwright/test @axe-core/playwright
npx playwright install chromium
```

Serve the built site (`npm run build && npm run preview`) and ask Claude:

```
run the wcag audit on my site
```

Not every criterion can be decided by the agent (see `criteria.md` in the skill):

| Who | Criteria | Means |
|---|---|---|
| agent | 21 | The agent tests it alone: pass or fail. |
| judge | 28 | The agent finds the candidates, you decide. |
| you | 6 | Only you: watch the videos and the animations yourself. |
