# Eight criteria every portfolio must pass (Day 7)

Copy this file into your portfolio repo. Already wrote your own criteria? Add any of these yours is missing.
Each line is one Playwright test. Test at phone width (390 px) unless the line says otherwise.

1. **Who you are.** On the home page, a visitor sees your name and what you do without scrolling.
2. **Your work.** A visitor can open every project page from the home page.
3. **Page names.** Every page has one `h1` and a `<title>` that names the page.
4. **Contact by keyboard.** From any page, a visitor reaches the contact link with Tab only, and the focus ring is visible.
5. **Images.** Every image has alt text, or `alt=""` when it is only decoration.
6. **No sideways scroll.** At 320 px wide, no page scrolls sideways.
7. **Lost visitors.** A wrong address shows a 404 page with a link back home.
8. **Arabic pages.** Every `/ar/` page has `lang="ar"` and `dir="rtl"` on `<html>`.

Builders (few pages yet): write all eight tests now. The ones that fail are your build list for the rest of the day.
Finishers (pages done): run the tests on what you have; every red one is a fix.
