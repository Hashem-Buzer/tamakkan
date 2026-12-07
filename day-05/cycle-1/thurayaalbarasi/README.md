# Day 5 cycle 1: your look in one theme file

Portfolio: https://github.com/thurayaalbarasi/thuraya-portfolio-v2/tree/day-05 (Astro + shadcn, Base UI)

- **Theme:** shadcn tokens in `apps/web/src/styles/global.css` (`:root` and `.dark`), site colour names mapped onto them, and a type scale (`text-display`, `text-title`, `text-headline`, `text-lead`).
- **Raw values swapped for tokens:** the hero illustration, monogram and project thumbnails now use theme classes (`fill-brand`, `fill-plum-300`, `stroke-brand` …) instead of about 90 hex colours; `WorkSection.css` uses `var(--color-ink)` etc.
- **Check:** `grep -rnE '(bg|text|rounded|p|px|py|gap)-\[' src --exclude-dir=ui` prints nothing.
- **Kept on purpose:** the work-section folders are drawn with WebGL, which needs real hex values, so their 4 colours stay hex in `data/work.js` (see cycle 2). `<meta name="theme-color">` needs a literal colour too.
- **Dark mode:** the `.dark` values exist with the same token names.
