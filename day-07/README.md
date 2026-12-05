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

## Scan the live site

PageSpeed Insights and isitagentready.com need a public address. Use your Vercel **production** address
(Vercel, your project, Domains, for example `your-name.vercel.app`). Preview addresses are behind a Vercel login by
default, so the scanners only see the login page. Push your fix to main, wait for the deploy, then rescan.

Run the Playwright tests on the live site too:

```bash
BASE_URL=https://your-name.vercel.app npx playwright test
```
