// Answer key for this page, used for instant feedback. One entry per tell.
window.SLOP_ZONES = [
  { sel: ".hero", rule: "cream-palette", label: "Warm beige page background",
    why: "Cream and beige is the default AI palette for a calm, premium look.", fix: "Plain white or a colour taken from your own brand." },
  { sel: ".kicker", rule: "kicker-above-heading", label: "Small uppercase label above every heading",
    why: "A tracked label over each heading repeats the heading and fills space.", fix: "Drop it; let the heading say it." },
  { sel: ".result", rule: "gpt-thin-border-wide-shadow", label: "Thin border with a wide soft shadow",
    why: "A hairline border plus a big blurred shadow is the template card.", fix: "Pick one: a border or a small shadow." },
  { sel: ".case", rule: "side-tab", label: "Thick coloured border on one side",
    why: "A side stripe on a rounded card is decoration that means nothing.", fix: "No stripe; space and a heading are enough." },
  { sel: ".status", rule: "pulsing-dot", label: "Pulsing status dot",
    why: "A dot that pulses forever pulls the eye to nothing live.", fix: "A plain line of text, or a dot that stays still." }
];
// Wrong answers: tells that are NOT on this page
window.SLOP_DECOYS = ["Purple to blue gradient", "Icon tile above each heading", "Gradient text on the headline",
  "Bouncy hover on the button", "Glowing card shadows", "Everything centred", "Scrolling marquee"];
// Easy mode: the tells are listed up front with a Hint button (from Day 5 on).
window.SLOP_EASY = true;
