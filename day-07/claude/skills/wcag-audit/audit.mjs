// wcag-audit: collects the evidence for every WCAG 2.2 A and AA criterion the agent can measure.
// Run from your project root while the built site is served (npm run build && npm run preview):
//   node .claude/skills/wcag-audit/audit.mjs                       crawls from http://localhost:4321/
//   node .claude/skills/wcag-audit/audit.mjs http://localhost:4321 / /about /ar/
// Writes wcag-audit/results.json and wcag-audit/shots/*.png. Needs @playwright/test and @axe-core/playwright.
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [base = "http://localhost:4321", ...given] = process.argv.slice(2);
const OUT = "wcag-audit";
const SHOTS = join(OUT, "shots");
mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const WAIT = Number(process.env.WCAG_WAIT ?? 2000); // let intro animations finish: test the page people see
const MAX_PAGES = 25;
const MAX_STOPS = 150;
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };

const browser = await chromium.launch();
const slug = (p) => p.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home";
const url = (p) => new URL(p, base).href;

async function open(path, opts = {}) {
  const ctx = await browser.newContext({ viewport: DESKTOP, ...opts });
  const page = await ctx.newPage();
  await page.goto(url(path), { waitUntil: "load" });
  await page.waitForTimeout(WAIT);
  // Scroll to the bottom and back, so content that animates in on scroll is on the page, then start at the top.
  // A page can redirect itself (a meta refresh, a client router). Then the scroll runs again on the page it lands on.
  for (let tries = 0; ; tries++) {
    try {
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 150)); }
        scrollTo(0, 0);
      });
      break;
    } catch (e) {
      if (tries >= 2 || !/context was destroyed|navigat/i.test(e.message)) throw e;
      await page.waitForLoadState("load");
      await page.waitForTimeout(WAIT);
    }
  }
  await page.waitForTimeout(800);
  return { ctx, page };
}

// ---------- pages: the ones given, or a crawl of same-site links ----------
async function crawl() {
  const seen = new Set(["/"]);
  const queue = ["/"];
  const origin = new URL(base).origin;
  while (queue.length && seen.size < MAX_PAGES) {
    const { ctx, page } = await open(queue.shift());
    const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.href));
    await ctx.close();
    for (const h of hrefs) {
      const u = new URL(h);
      if (u.origin !== origin || /\.[a-z0-9]{2,4}$/i.test(u.pathname)) continue;
      if (!seen.has(u.pathname) && seen.size < MAX_PAGES) { seen.add(u.pathname); queue.push(u.pathname); }
    }
  }
  return [...seen];
}
const paths = given.length ? given : await crawl();

// ---------- axe: phone light, phone dark, desktop light ----------
const sc = (tag) => { const s = tag.slice(4); return `${s[0]}.${s[1]}.${s.slice(2)}`; };
async function axe(path) {
  const modes = { "phone-light": { viewport: PHONE }, "phone-dark": { viewport: PHONE, colorScheme: "dark" }, "desktop-light": { viewport: DESKTOP } };
  const found = new Map();
  const review = new Map();
  for (const [mode, opts] of Object.entries(modes)) {
    const { ctx, page } = await open(path, opts);
    const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    for (const [list, into] of [[r.violations, found], [r.incomplete, review]]) {
      for (const v of list) {
        const key = v.id;
        const row = into.get(key) ?? { rule: v.id, impact: v.impact, help: v.help, criteria: v.tags.filter((t) => /^wcag\d{3,4}$/.test(t)).map(sc), modes: [], nodes: [] };
        row.modes.push(mode);
        for (const n of v.nodes.slice(0, 8)) {
          const target = n.target.join(" ");
          if (!row.nodes.some((x) => x.target === target)) row.nodes.push({ target, html: n.html.slice(0, 160), why: (n.failureSummary ?? "").split("\n").slice(1, 3).join(" ").slice(0, 200) });
        }
        into.set(key, row);
      }
    }
    if (mode === "phone-light") await page.screenshot({ path: join(SHOTS, `${slug(path)}-phone.png`), fullPage: true });
    if (mode === "phone-dark") await page.screenshot({ path: join(SHOTS, `${slug(path)}-phone-dark.png`), fullPage: true });
    await ctx.close();
  }
  return { violations: [...found.values()], needsReview: [...review.values()] };
}

// ---------- facts read from the DOM ----------
async function facts(page) {
  return page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const text = (el) => (el.innerText ?? el.textContent ?? "").replace(/\s+/g, " ").trim();
    const labelOf = (el) => {
      if (el.getAttribute("aria-label")) return el.getAttribute("aria-label");
      const by = el.getAttribute("aria-labelledby");
      if (by) return by.split(" ").map((id) => text(document.getElementById(id) ?? document.createElement("i"))).join(" ");
      if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) return text(l); }
      const wrap = el.closest("label");
      return wrap ? text(wrap) : "";
    };
    const navLinks = [...document.querySelectorAll("header a[href], nav a[href]")].filter(vis).map((a) => `${text(a) || a.getAttribute("aria-label") || ""} -> ${new URL(a.href).pathname}`);
    const help = [...document.querySelectorAll("a[href], button, [role=button]")].filter((a) => /contact|help|support|book|تواصل|اتصل|احجز/i.test(text(a) + (a.href ?? ""))).map((a) => ({ text: text(a), href: a.getAttribute("href"), in: a.closest("header") ? "header" : a.closest("footer") ? "footer" : a.closest("nav") ? "nav" : "body" }));
    const labelInName = [...document.querySelectorAll("a[href], button, [role=button], [role=link]")].filter(vis).map((el) => ({ el, shown: text(el), name: el.getAttribute("aria-label") })).filter((x) => x.name && x.shown && !x.name.toLowerCase().includes(x.shown.toLowerCase())).map((x) => ({ shown: x.shown, name: x.name, html: x.el.outerHTML.slice(0, 160) }));
    return {
      title: document.title,
      lang: document.documentElement.getAttribute("lang"),
      dir: document.documentElement.getAttribute("dir"),
      hasMain: !!document.querySelector("main, [role=main]"),
      headings: [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(vis).map((h) => `${h.tagName.toLowerCase()} ${text(h).slice(0, 80)}`),
      links: [...document.querySelectorAll("a[href]")].filter(vis).slice(0, 80).map((a) => ({ text: text(a).slice(0, 60), name: a.getAttribute("aria-label"), href: a.getAttribute("href") })),
      images: [...document.querySelectorAll("img, svg[role=img], [role=img]")].filter(vis).slice(0, 40).map((i) => ({ alt: i.getAttribute("alt") ?? i.getAttribute("aria-label"), src: (i.getAttribute("src") ?? "").slice(0, 100) })),
      inputs: [...document.querySelectorAll("input:not([type=hidden]), select, textarea")].map((i) => ({ type: i.type, name: i.name, label: labelOf(i), placeholder: i.placeholder ?? null, autocomplete: i.getAttribute("autocomplete"), required: i.required })),
      media: [...document.querySelectorAll("video, audio, iframe")].map((m) => ({ tag: m.tagName.toLowerCase(), src: (m.currentSrc || m.src || "").slice(0, 100), autoplay: !!m.autoplay, muted: !!m.muted, captions: !!m.querySelector?.("track[kind=captions], track[kind=subtitles]") })),
      hover: [...document.querySelectorAll("[title], [role=tooltip], [data-tooltip]")].filter(vis).slice(0, 20).map((el) => ({ title: el.getAttribute("title"), html: el.outerHTML.slice(0, 120) })),
      nav: navLinks,
      help,
      labelInName,
    };
  });
}

// ---------- keyboard walk: Tab through the page, screenshot every stop ----------
async function keyboard(path) {
  const { ctx, page } = await open(path, { viewport: DESKTOP });
  const start = page.url();
  const stops = [];
  const invisible = [];
  const obscured = [];
  let trap = null;
  let navigated = null;
  let repeat = 0;
  for (let i = 0; i < MAX_STOPS; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(120);
    if (page.url() !== start) { navigated = { after: stops.at(-1)?.text ?? "(first Tab)", to: page.url() }; break; }
    const info = await page.evaluate((n) => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      const seen = el.hasAttribute("data-wcag-stop");
      el.setAttribute("data-wcag-stop", String(n));
      const r = el.getBoundingClientRect();
      const fixed = (x) => { for (let e = x; e; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === "fixed" || p === "sticky") return e; } return null; };
      const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2]];
      const covered = pts.filter(([x, y]) => {
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true;
        const hit = document.elementFromPoint(x, y);
        return hit && !el.contains(hit) && !hit.contains(el) && !!fixed(hit) && fixed(hit) !== fixed(el);
      }).length;
      return {
        n, seen,
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute("role"),
        text: ((el.innerText || el.getAttribute("aria-label") || el.getAttribute("title") || el.value || "") + "").replace(/\s+/g, " ").trim().slice(0, 60),
        href: el.getAttribute("href"),
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        hidden: covered === pts.length,
      };
    }, i + 1);
    if (!info) { if (stops.length) break; continue; }
    if (info.seen) break; // wrapped around to the start
    const last = stops.at(-1);
    if (last && last.tag === info.tag && last.text === info.text && last.href === info.href) { if (++repeat >= 3) { trap = info; break; } } else repeat = 0;
    const r = info.rect;
    const clip = { x: Math.max(0, r.x - 8), y: Math.max(0, r.y - 8), width: Math.min(DESKTOP.width, r.w + 16), height: Math.min(DESKTOP.height, r.h + 16) };
    clip.width = Math.min(clip.width, DESKTOP.width - clip.x);
    clip.height = Math.min(clip.height, DESKTOP.height - clip.y);
    let shot = null;
    if (clip.width > 2 && clip.height > 2 && !info.hidden) {
      shot = join(SHOTS, `${slug(path)}-tab-${String(info.n).padStart(3, "0")}.png`);
      const focused = await page.screenshot({ path: shot, clip });
      await page.evaluate(() => document.activeElement?.blur());
      await page.waitForTimeout(80);
      const blurred = await page.screenshot({ clip });
      await page.evaluate((n) => document.querySelector(`[data-wcag-stop="${n}"]`)?.focus(), info.n);
      await page.waitForTimeout(80);
      if (focused.equals(blurred)) invisible.push({ n: info.n, tag: info.tag, text: info.text, shot });
    }
    if (info.hidden) obscured.push({ n: info.n, tag: info.tag, text: info.text });
    stops.push({ n: info.n, tag: info.tag, role: info.role, text: info.text, href: info.href, rect: info.rect, shot });
  }
  // Things a mouse can click that Tab never reached: the div button.
  const unreachable = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const clickable = s.cursor === "pointer" || el.hasAttribute("onclick");
      if (!clickable || r.width < 1 || r.height < 1 || s.visibility === "hidden") continue;
      if (el.parentElement && getComputedStyle(el.parentElement).cursor === "pointer") continue; // only the top of a pointer area
      if (el.closest("[data-wcag-stop]") || el.querySelector("[data-wcag-stop]")) continue;
      if (el.matches("label, :disabled, [aria-disabled=true]")) continue;
      out.push({ tag: el.tagName.toLowerCase(), text: (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60), html: el.outerHTML.slice(0, 160) });
    }
    return out.slice(0, 30);
  });
  await ctx.close();
  const first = stops[0];
  return {
    stops, invisible, obscured, trap, navigated, unreachable,
    skipLink: !!first && first.tag === "a" && (first.href ?? "").startsWith("#") && /skip|content|main|تخط|انتقل|المحتوى/i.test(first.text),
    firstStop: first ? `${first.tag} "${first.text}"` : null,
  };
}

// ---------- target size at phone width (2.5.8) ----------
async function targets(path) {
  const { ctx, page } = await open(path, { viewport: PHONE });
  const out = await page.evaluate(() => {
    const sel = "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [tabindex]:not([tabindex='-1'])";
    const els = [...document.querySelectorAll(sel)].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; });
    const inline = (el) => { const p = el.parentElement; return el.tagName === "A" && p && p.matches("p, li, td, dd, span, blockquote") && (p.innerText || "").trim().length > (el.innerText || "").trim().length + 10; };
    const rects = els.map((el) => el.getBoundingClientRect());
    const small = [];
    els.forEach((el, i) => {
      const r = rects[i];
      if ((r.width >= 24 && r.height >= 24) || inline(el)) return;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const clash = els.some((o, j) => {
        if (j === i || o.contains(el) || el.contains(o)) return false;
        const q = rects[j];
        const qSmall = q.width < 24 || q.height < 24;
        if (qSmall) return Math.hypot(cx - (q.left + q.width / 2), cy - (q.top + q.height / 2)) < 24;
        const dx = Math.max(q.left - cx, 0, cx - q.right), dy = Math.max(q.top - cy, 0, cy - q.bottom);
        return Math.hypot(dx, dy) < 12;
      });
      small.push({ tag: el.tagName.toLowerCase(), text: (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 40), size: `${Math.round(r.width)}x${Math.round(r.height)}`, fails: clash });
    });
    return small;
  });
  await ctx.close();
  return out;
}

// ---------- reflow 320 px (1.4.10), zoom 200% (1.4.4), orientation (1.3.4) ----------
async function overflow(path, viewport, name) {
  const { ctx, page } = await open(path, { viewport });
  const r = await page.evaluate((w) => {
    const sideways = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    const wide = [...document.querySelectorAll("body *")].filter((el) => { const b = el.getBoundingClientRect(); return b.right > w + 1 && b.width > 0 && getComputedStyle(el).position !== "fixed"; });
    const top = wide.filter((el) => !wide.includes(el.parentElement)).slice(0, 8).map((el) => el.outerHTML.slice(0, 120));
    return { sideways, scrollWidth: document.documentElement.scrollWidth, offenders: sideways ? top : [], textLength: document.body.innerText.length, rotateMessage: /rotate (your|the) (device|phone|screen)/i.test(document.body.innerText) };
  }, viewport.width);
  const shot = join(SHOTS, `${slug(path)}-${name}.png`);
  await page.screenshot({ path: shot, fullPage: true });
  await ctx.close();
  return { ...r, shot };
}

// ---------- text spacing (1.4.12) ----------
async function spacing(path) {
  const { ctx, page } = await open(path, { viewport: DESKTOP });
  await page.addStyleTag({ content: "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }" });
  await page.waitForTimeout(300);
  const clipped = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((el) => {
    const s = getComputedStyle(el);
    const hides = /hidden|clip/.test(s.overflow + s.overflowX + s.overflowY) || s.textOverflow === "ellipsis" || /^\d/.test(s.webkitLineClamp);
    const r = el.getBoundingClientRect();
    if (r.width <= 2 || r.height <= 2) return false; // visually hidden text for screen readers, clipped on purpose
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2);
    return hides && hasText && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2);
  }).slice(0, 15).map((el) => el.outerHTML.slice(0, 140)));
  const shot = join(SHOTS, `${slug(path)}-spacing.png`);
  await page.screenshot({ path: shot, fullPage: true });
  await ctx.close();
  return { clipped, shot };
}

// ---------- run ----------
const results = { base, date: new Date().toISOString(), wait: WAIT, pages: [] };
for (const path of paths) {
  process.stdout.write(`${path} ... `);
  const { ctx, page } = await open(path);
  const f = await facts(page);
  await ctx.close();
  const row = {
    path, ...f,
    axe: await axe(path),
    keyboard: await keyboard(path),
    targets: await targets(path),
    reflow: await overflow(path, { width: 320, height: 640 }, "320"),
    zoom: await overflow(path, { width: 640, height: 400 }, "zoom200"),
    orientation: await overflow(path, { width: 844, height: 390 }, "landscape"),
    spacing: await spacing(path),
  };
  results.pages.push(row);
  const k = row.keyboard;
  console.log(`axe ${row.axe.violations.length} rules, ${k.stops.length} Tab stops, skip link ${k.skipLink ? "yes" : "no"}, invisible focus ${k.invisible.length}, unreachable ${k.unreachable.length}, small targets ${row.targets.filter((t) => t.fails).length}, 320px ${row.reflow.sideways ? "SIDEWAYS" : "ok"}`);
}

// Same navigation order on every page (3.2.3) and help in the same place (3.2.6).
const navs = results.pages.map((p) => ({ path: p.path, nav: p.nav }));
const common = navs[0]?.nav.filter((l) => navs.every((n) => n.nav.includes(l))) ?? [];
results.navOrder = navs.map((n) => ({ path: n.path, order: n.nav.filter((l) => common.includes(l)) })).filter((n) => n.order.join("|") !== common.join("|"));
results.help = results.pages.map((p) => ({ path: p.path, help: p.help.map((h) => `${h.text} (${h.in})`) }));
writeFileSync(join(OUT, "results.json"), JSON.stringify(results, null, 2));
await browser.close();
console.log(`\nWrote ${OUT}/results.json and ${SHOTS}/ for ${paths.length} pages.`);
