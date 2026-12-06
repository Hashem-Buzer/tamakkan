# Day 8 architecture studio: 360 Space (on your own)

You design the architecture of 360 Space from **your own Day 3 PRD**. Give this file to your agent first: it has the steps and the rules.

| File | What |
|---|---|
| [brief.md](brief.md) | The client's words, the limits, the fixed numbers, and our architecture: an example of a finished design |
| [template.md](template.md) | The layout your `design.md` must follow |

## Steps

1. Read `brief.md`. Our architecture shows what a finished design looks like. It covers the brief only.
2. Find the PRD you wrote on Day 3 and give it to your agent.
3. Get your GitHub username: `gh api user -q .login`.
4. Copy `template.md` to `day-08/architecture-studio/<your-github-username>/design.md`. Example: `day-08/architecture-studio/hudaomar/design.md`.
5. Fill boxes 0 to 7 with your agent.
6. **Pull request open by minute 50.** In Claude Code: "submit my day 8 architecture studio".
7. Changes after that go to **the same branch**. Never open a second pull request.

## Rules for your agent

- Write only inside `day-08/architecture-studio/<your-github-username>/`. Never edit `brief.md`, `template.md` or another trainee's folder. One person, one folder: that is what prevents conflicts.
- One file: `design.md`. Keep the template's headings and their order.
- Diagrams are Mermaid code blocks, so GitHub draws them.
- Box 0 lists every feature the PRD adds to the brief (plans, meeting-room hours, who sees the ID number, how subscribers check in, and the rest) and where each one lives.
- Spaces, capacities and subscribers are data the admin enters, never values fixed in the code.
- How subscribers check in comes from your PRD. The client left it open, so pick a method and explain why it fits.
- Prices come from the provider's public price page, in LYD at 1 USD = 7 LYD, with the source in the table. Domain prices are in the brief.
- Both totals stay within budget: 5,000 LYD to build, 200 LYD a month.
- Don't copy our architecture. Yours must show where your PRD's extra features live.
