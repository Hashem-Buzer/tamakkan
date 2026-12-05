---
name: wcag-audit
description: Audit a website against all 55 WCAG 2.2 A and AA criteria with Playwright and axe, then write WCAG_AUDIT.md. Use when the user asks for a "WCAG audit", an "accessibility audit", to "test accessibility", or an "a11y check".
---

# WCAG 2.2 audit

`audit.mjs` collects the evidence. `criteria.md` says who decides each criterion (agent, judge, you) and which results key to read. Read `criteria.md` fully before step 5.

1. **Setup (once per project).**
   `npm i -D @playwright/test @axe-core/playwright`
   `npx playwright install chromium`

2. **Build and serve the site.** Test the built site, never the dev server. Astro: `npm run build && npm run preview` (default http://localhost:4321). Keep it running in a second terminal.

3. **Run the script** from the project root:
   `node .claude/skills/wcag-audit/audit.mjs [base] [paths...]`
   Example: `node .claude/skills/wcag-audit/audit.mjs http://localhost:4321 /en/ /ar/`
   With no paths, it crawls up to 25 same-site pages. Slow intro animation? Set `WCAG_WAIT=5000` (ms, default 2000) so axe sees the finished page.
   It writes `wcag-audit/results.json` and `wcag-audit/shots/`.

4. **Read the evidence.** Read `results.json`, then open every screenshot it names (`reflow.shot`, `zoom.shot`, `orientation.shot`, `spacing.shot`, `keyboard.stops[].shot`, `keyboard.invisible[].shot`) and the phone shots (`<page>-phone.png`, `<page>-phone-dark.png`). A number is not proof: look at the picture. Check both EN and AR pages (AR is RTL).
   Three keys to know: top-level `navOrder` (pages whose nav order differs, for 3.2.3), top-level `help` (where each page's contact link sits, for 3.2.6) and per-page `hasMain` (for 2.4.1).

5. **Mark all 55 rows** of `criteria.md` in a new `WCAG_AUDIT.md`: one table, columns Criterion, Who, Verdict, Evidence. Verdict is `pass`, `fail`, `needs you` or `n/a`. Put a summary line with counts at the top.
   ```
   55 criteria: 30 pass, 3 fail, 16 needs you, 6 n/a
   | 1.4.10 Reflow | agent | fail | /en/ at 320 px is 347 px wide (reflow.sideways true); LinkedIn link overflows; wcag-audit/shots/en-320.png |
   ```

6. **Follow the "Who" column.**
   - **agent**: pass or fail from the data and the screenshots.
   - **judge**: list every candidate and write a draft verdict, marked `draft, needs you`. Example: `needs you (draft: pass, all 4 alt texts match the images)`.
   - **you**: never pass. Write where a person must check (which page, which video, which animation).
   - Never mark a judge or you row as `pass` on your own. Only a person turns them into pass.
   - `n/a` only when the data shows the thing is not there (for example `media` is empty on every page).

7. **Do not fix anything in this skill.** The user asks for the fixes next.

8. **End your reply** with the counts, the fails, the `needs you` rows the user must check, and what the script cannot see:
   - how the site sounds in a screen reader (VoiceOver on Mac, NVDA on Windows): a person must listen;
   - how a disabled user actually uses it: ask one to try it.
