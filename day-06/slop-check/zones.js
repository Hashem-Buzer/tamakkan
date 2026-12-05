// Answer key for this page, used for instant feedback. One entry per tell.
window.SLOP_ZONES = [
  { sel: "h1", rule: "oversized-h1", label: "Headline is far too big",
    why: "A whole sentence at 92px shouts instead of reading.", fix: "Cap it near 48 to 64px and trim the line." },
  { sel: ".hero svg", rule: "shape-assembled-illustration", label: "Clip-art illustration made of shapes",
    why: "A browser window built from circles and rectangles is the default AI picture.", fix: "Use a real screenshot or photo of the work." },
  { sel: ".btn", rule: "bounce-easing", label: "Bouncy hover on the button",
    why: "Elastic overshoot reads as a template effect.", fix: "Ease out with a short, calm transition." },
  { sel: ".band", rule: "repeating-stripes-gradient", label: "Diagonal stripes behind a section",
    why: "Stripes add noise and make the text harder to read.", fix: "A flat colour or plain white." }
];
// Wrong answers: tells that are NOT on this page
window.SLOP_DECOYS = ["Purple to blue gradient", "Icon tile above each heading", "Gradient text on the headline",
  "Text too small to read", "Low contrast text", "Glowing card shadows", "Everything centred"];
// Second tell on the headline: it shares the h1 box with the size tell, so a second pin on the h1 can find it.
window.SLOP_ZONES.splice(1, 0, { sel: "h1", rule: "extreme-negative-tracking", label: "Letters crushed together",
  why: "Tracking at -0.1em makes letters touch and slows reading.", fix: "Keep tracking near 0, at most -0.02em on big type." });
// Generic hint (touch phones have no hover). Not clickable, so it never takes a pin.
document.body.append(Object.assign(document.createElement("div"), { textContent: "Some tells only show when you hover.",
  style: "position:fixed;z-index:99999;left:50%;bottom:76px;transform:translateX(-50%);background:#111;color:#fff;font:600 13px system-ui,sans-serif;padding:6px 14px;border-radius:999px;pointer-events:none" }));
// Easy mode: the tells are listed up front with a Hint button (from Day 5 on).
window.SLOP_EASY = true;
