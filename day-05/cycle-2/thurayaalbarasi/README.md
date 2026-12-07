# Day 5 cycle 2: components and content

Portfolio: https://github.com/thurayaalbarasi/thuraya-portfolio-v2/tree/day-05

- **ProjectCard:** `apps/web/src/components/work/ProjectCard.jsx` is the one card every project uses (inside the work-section folders).
- **Header and Footer** are components, split into small parts in `layout/header/` and `layout/footer/`.
- **Lint rule:** `.biome/plugins/no-raw-values.grit`, based on `day-05/biome-rule`, set to `error`, plus a check for raw hex colours. `components/ui/**` (shadcn's own files) is turned off in `biome.json` overrides.
  - `text-[17px]` in a `.tsx` file fails: exit code 1.
  - State variants such as `aria-[invalid=true]` and `transition-[…]` are allowed: they are not design values.
- **.astro files:** `bun run check:tokens` (`scripts/check-tokens.mjs`, in Node so it runs on Windows) fails on raw values in markup.
- **Exception:** the WebGL folder colours in `data/work.js` keep hex, each with a `biome-ignore` comment that gives the reason.
