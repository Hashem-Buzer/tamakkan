# WCAG 2.2 A and AA: who decides each criterion

55 criteria: 31 at level A, 24 at level AA. Source: w3.org/WAI/WCAG22/quickref.

| Who | Count | Means |
|---|---|---|
| agent | 21 | The rule has a measurable answer. The agent tests it and marks it pass or fail. |
| judge | 28 | The agent finds every candidate and writes a draft verdict. A person confirms it. |
| you | 6 | The agent cannot listen or watch. It finds where the check is needed; a person does it. |

`audit.mjs` is the script in this folder. Its output keys are in brackets.

## 1 Perceivable

| Criterion | Level | Who | How to test |
|---|---|---|---|
| 1.1.1 Non-text Content | A | judge | axe finds missing alt [axe]. Open each image's screenshot: does the alt say what the image shows? Decorative images need alt="". |
| 1.2.1 Audio-only and Video-only (Prerecorded) | A | you | [media] lists audio and video. None: n/a. Otherwise a person checks the transcript matches. |
| 1.2.2 Captions (Prerecorded) | A | you | [media]: does each video have a captions track? A person watches and checks the captions match the speech. |
| 1.2.3 Audio Description or Media Alternative (Prerecorded) | A | you | [media]. A person checks that what is only shown is also described. |
| 1.2.4 Captions (Live) | AA | you | Live streams only. Usually n/a on a portfolio. |
| 1.2.5 Audio Description (Prerecorded) | AA | you | [media]. A person checks. |
| 1.3.1 Info and Relationships | A | judge | axe covers lists, tables and labels [axe]. Look at the screenshots: anything that looks like a heading, list or table must be one in the HTML. |
| 1.3.2 Meaningful Sequence | A | judge | Read the DOM order against the screenshot: does it read in a sensible order? |
| 1.3.3 Sensory Characteristics | A | judge | Search the text for "click the round", "on the right", "the green button". |
| 1.3.4 Orientation | AA | agent | [orientation]: the page works in portrait and landscape, no "rotate your device". |
| 1.3.5 Identify Input Purpose | AA | agent | [inputs]: name, email and phone fields have autocomplete (name, email, tel). |
| 1.4.1 Use of Color | A | judge | axe checks links inside text [axe]. Look for errors, states or charts shown by colour alone. |
| 1.4.2 Audio Control | A | agent | [media]: no audio or unmuted video that autoplays. |
| 1.4.3 Contrast (Minimum) | AA | agent | axe color-contrast [axe], light and dark. Text over images: check the screenshot. |
| 1.4.4 Resize Text | AA | agent | [zoom]: the page at 200% zoom has no cut-off text and no sideways scroll. |
| 1.4.5 Images of Text | AA | judge | Look at the images in the screenshots: is any of them text that could be real text? Logos are fine. |
| 1.4.10 Reflow | AA | agent | [reflow]: at 320 px wide there is no sideways scroll. |
| 1.4.11 Non-text Contrast | AA | judge | Input borders, icons and focus rings need 3:1 against the background. Measure the colours from the CSS. |
| 1.4.12 Text Spacing | AA | agent | [spacing]: with wider line, letter, word and paragraph spacing, no text is clipped. |
| 1.4.13 Content on Hover or Focus | AA | agent | [hover] lists tooltips and title attributes. Hover each: Escape closes it, the pointer can move onto it, it stays until dismissed. |

## 2 Operable

| Criterion | Level | Who | How to test |
|---|---|---|---|
| 2.1.1 Keyboard | A | agent | [keyboard.unreachable]: things you can click that Tab never reaches. Empty list: pass. |
| 2.1.2 No Keyboard Trap | A | agent | [keyboard.trap]: Tab never gets stuck. Also open each dialog: Escape closes it. |
| 2.1.4 Character Key Shortcuts | A | judge | Search the code for keydown listeners on single letters. None: n/a. |
| 2.2.1 Timing Adjustable | A | judge | Search the code for setTimeout redirects or session timeouts. None: n/a. |
| 2.2.2 Pause, Stop, Hide | A | judge | Carousels, marquees or animations that run longer than 5 s need a pause control. |
| 2.3.1 Three Flashes or Below Threshold | A | you | A person watches the animations: nothing flashes more than 3 times a second. |
| 2.4.1 Bypass Blocks | A | agent | [keyboard.skipLink]: the first Tab shows a skip link, or the page has a main landmark [hasMain]. |
| 2.4.2 Page Titled | A | judge | [pages.title]: every page has a title. Do the titles say which page it is? |
| 2.4.3 Focus Order | A | judge | [keyboard.stops] in order, with screenshots: does focus move in reading order? |
| 2.4.4 Link Purpose (In Context) | A | judge | [links]: is each link's text clear with its sentence? "Click here" and "More" fail. |
| 2.4.5 Multiple Ways | AA | judge | Two ways to reach each page: navigation plus a sitemap, search or links in the footer. |
| 2.4.6 Headings and Labels | AA | judge | [headings], [inputs]: do they describe their section or field? |
| 2.4.7 Focus Visible | AA | agent | [keyboard.invisible]: focus stops where nothing on screen changed. Empty list: pass. |
| 2.4.11 Focus Not Obscured (Minimum) | AA | agent | [keyboard.obscured]: focus stops hidden under a sticky header or a banner. |
| 2.5.1 Pointer Gestures | A | judge | Pinch, swipe or path gestures need a single-tap way too. None: n/a. |
| 2.5.2 Pointer Cancellation | A | judge | Actions fire on release (click), not on press (mousedown, pointerdown). Search the code. |
| 2.5.3 Label in Name | A | agent | [labelInName]: the visible text is inside the accessible name. |
| 2.5.4 Motion Actuation | A | judge | Search the code for devicemotion or deviceorientation. None: n/a. |
| 2.5.7 Dragging Movements | AA | judge | Anything you drag (sliders, sortable lists) also works with a click. None: n/a. |
| 2.5.8 Target Size (Minimum) | AA | agent | [targets]: targets under 24 x 24 px with no room around them. Links inside a sentence are exempt. |

## 3 Understandable

| Criterion | Level | Who | How to test |
|---|---|---|---|
| 3.1.1 Language of Page | A | agent | [pages.lang]: html has a lang that matches the page (lang="ar" and dir="rtl" on Arabic pages). |
| 3.1.2 Language of Parts | AA | judge | An English quote on an Arabic page (or the reverse) needs its own lang. |
| 3.2.1 On Focus | A | agent | [keyboard.navigated]: focusing something never changes the page. |
| 3.2.2 On Input | A | agent | Change each select, checkbox and field: nothing submits or navigates by itself. |
| 3.2.3 Consistent Navigation | AA | agent | [navOrder]: the navigation links are in the same order on every page. |
| 3.2.4 Consistent Identification | AA | judge | The same thing has the same name on every page (not "Contact" on one, "Reach me" on another). |
| 3.2.6 Consistent Help | A | agent | [help]: a contact or help link, if there is one, sits in the same place on every page. |
| 3.3.1 Error Identification | A | judge | Submit each form empty: the error is in text and names the field. |
| 3.3.2 Labels or Instructions | A | judge | [inputs]: every field has a visible label, not only a placeholder. |
| 3.3.3 Error Suggestion | AA | judge | The error says how to fix it ("Enter an email like name@site.com"). |
| 3.3.4 Error Prevention (Legal, Financial, Data) | AA | judge | Payments or legal forms can be checked and undone. Usually n/a on a portfolio. |
| 3.3.7 Redundant Entry | A | judge | A multi-step form never asks for the same thing twice. |
| 3.3.8 Accessible Authentication (Minimum) | AA | judge | Login with no puzzle; paste and password managers work. No login: n/a. |

## 4 Robust

| Criterion | Level | Who | How to test |
|---|---|---|---|
| 4.1.2 Name, Role, Value | A | agent | axe [axe] plus [keyboard.unreachable]: every control has a name and a role. |
| 4.1.3 Status Messages | AA | judge | Send the contact form: the "sent" or error message has role="status" or role="alert". |

Beyond the criteria, two checks stay human: listen to the site with a screen reader (VoiceOver on Mac, NVDA on Windows), and ask a disabled user to try it.
