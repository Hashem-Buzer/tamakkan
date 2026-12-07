# Day 5 cycle 3: a page for every project

Portfolio: https://github.com/thurayaalbarasi/thuraya-portfolio-v2/tree/day-05

- **Pages:** `apps/web/src/pages/work/[slug].astro` builds one static page per Markdown file in `src/content/work/`, checked by the schema in `src/content.config.js`.
- **Projects:**
  - Service Affairs: National Safety Authority, Eastern Region Branch (desktop: C#, WPF, Windows Forms, SQL Server).
  - Social media for a fashion designer (Instagram and Facebook; ongoing).
- Each page says what the project is and what I built; every project card opens its page, with previous/next links (`ProjectNav.astro`).
- The sample projects were removed. The Frontend / Web folder stays, empty, marked "Coming soon".
- **Mobile:** the work filter uses short labels at phone widths and scrolls instead of overlapping.
