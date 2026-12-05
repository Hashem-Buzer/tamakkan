/* Slop check pins: click the page to pin a tell, pick what it is, get told instantly, then submit as a PR.
   Pins anchor to the element you click, so they survive any screen width.
   Fair play: one question per pin, answered before the next pin; each tell is decided by the first answer about it;
   the score is tells found out of all tells. Needs zones.js (answer key). ?trainer shows the room's pins as a heatmap. */
(() => {
  const KEY = "slop-pins:" + location.pathname;
  const REPO = window.SLOP_REPO || "mosabsomaer/tamakkan"; // submissions become a PR here
  const ZONES = window.SLOP_ZONES || [], DECOYS = window.SLOP_DECOYS || [];
  const isTrainer = new URLSearchParams(location.search).has("trainer");
  const css = `
  #sp-bar{position:fixed;z-index:100000;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:10px;align-items:center;
    background:#111;color:#fff;font:600 14px system-ui,sans-serif;padding:10px 12px 10px 18px;border-radius:999px;box-shadow:0 8px 30px #0006}
  #sp-bar button{font:inherit;border:0;border-radius:999px;padding:9px 16px;cursor:pointer}
  #sp-submit{background:#ffd166;color:#111} #sp-undo{background:#333;color:#fff} #sp-bar button[disabled]{opacity:.35;cursor:default}
  body.sp-on, body.sp-on *{cursor:crosshair !important}
  #sp-layer{position:absolute;left:0;top:0;width:0;height:0;z-index:99998}
  .sp-pin{position:absolute;width:30px;height:30px;margin:-30px 0 0 -15px;background:#888;color:#fff;border-radius:50% 50% 50% 0;
    transform:rotate(-45deg);font:700 13px system-ui;display:grid;place-items:center;box-shadow:0 3px 10px #0005;pointer-events:auto;cursor:pointer;
    animation:sp-drop .28s cubic-bezier(.2,.9,.3,1.3)}
  .sp-pin>span{transform:rotate(45deg)}
  @keyframes sp-drop{from{opacity:0;translate:0 -24px}}
  .sp-pin.hit{background:#06a77d} .sp-pin.miss{background:#ef476f}
  .sp-note{position:absolute;z-index:99999;background:#fff;color:#111;border-radius:14px;padding:12px;width:270px;box-shadow:0 10px 36px #0005;font:14px/1.4 system-ui}
  .sp-note, .sp-note *, #sp-done div, #sp-done div *{color:#111;letter-spacing:normal;text-transform:none;text-align:left;line-height:1.4}
  #sp-done div{text-align:center} #sp-done div *{text-align:inherit}
  .sp-note p{margin:0 0 8px;font-weight:700;font-size:14px}
  .sp-note button.opt{display:block;width:100%;text-align:left;font:inherit;padding:9px 11px;margin:0 0 6px;border:2px solid #111;border-radius:9px;background:#fff;cursor:pointer}
  .sp-note button.opt:hover{background:#ffd166}
  .sp-note button.fine{border-style:dashed;color:#555}
  .sp-res{padding:2px 2px 0} .sp-res b{display:block;font-size:15px;margin-bottom:4px} .sp-note .sp-res.ok b{color:#06a77d} .sp-note .sp-res.no b{color:#d6264f}
  .sp-heat{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:radial-gradient(#ef476fcc,#ef476f00 70%);pointer-events:none;mix-blend-mode:multiply}
  #sp-panel{position:fixed;z-index:99999;right:16px;top:16px;width:300px;background:#111;color:#fff;font:14px system-ui;padding:16px;border-radius:14px;box-shadow:0 10px 36px #0006}
  #sp-panel h4{margin:0 0 10px;font-size:15px} #sp-panel .row{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid #333}
  #sp-panel button{margin-top:10px;font:inherit;border:0;border-radius:8px;padding:8px 12px;cursor:pointer}
  #sp-done{position:fixed;z-index:100000;inset:0;background:#000a;display:grid;place-items:center}
  #sp-done div{background:#fff;color:#111;font:16px system-ui;padding:28px 32px;border-radius:18px;max-width:380px;text-align:center}
  #sp-done b{display:block;font-size:22px;margin-bottom:8px}
  #sp-list{position:fixed;z-index:99999;right:16px;top:16px;width:290px;background:#111;color:#fff;font:14px/1.4 system-ui,sans-serif;padding:14px 16px;border-radius:14px;box-shadow:0 10px 36px #0006}
  #sp-list h4{margin:0 0 8px;font-size:15px;color:#fff} #sp-list .it{display:flex;gap:8px;align-items:center;padding:7px 0;border-top:1px solid #333}
  #sp-list .it span{flex:1} #sp-list .it.found span{color:#7ee2b8;text-decoration:line-through} #sp-list .it.missed span{color:#ff8fa8}
  #sp-list button{font:600 12px system-ui;border:0;border-radius:999px;padding:5px 10px;background:#ffd166;color:#111;cursor:pointer}
  .sp-flash{outline:4px dashed #ffd166 !important;outline-offset:6px;transition:outline-color .3s}
  #sp-gh{display:inline-block;background:#ffd166;color:#111;padding:10px 18px;border-radius:999px;font-weight:700;text-decoration:none;cursor:pointer}`;
  document.head.append(Object.assign(document.createElement("style"), { textContent: css }));

  const $ = (h) => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstChild; };
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const layer = $('<div id="sp-layer"></div>'); document.body.append(layer);
  const ui = (el) => el.closest("#sp-bar,#sp-panel,#sp-list,#sp-done,.sp-note,.sp-pin");

  // anchor = element path + position inside it, so a pin follows its element when the layout changes
  const path = (el) => { const p = []; while (el && el !== document.body) { p.unshift(el.tagName.toLowerCase() + ":" + ([...el.parentNode.children].indexOf(el) + 1)); el = el.parentElement; } return p.join(">"); };
  const resolve = (p) => { let el = document.body; for (const s of p.split(">")) { const [t, n] = s.split(":"); el = el?.children[n - 1]; if (!el || el.tagName.toLowerCase() !== t) return null; } return el; };
  const place = (pin) => { const el = resolve(pin.path); if (!el) return null; const r = el.getBoundingClientRect();
    return { x: r.left + scrollX + pin.fx * r.width, y: r.top + scrollY + pin.fy * r.height }; };
  // a pin is "in" a tell if its point lies inside that tell's box
  // zones can overlap (a chip inside a gradient hero), so a point can be inside several tells
  const zonesAt = (pin) => { const pt = place(pin); if (!pt) return [];
    return ZONES.filter((z) => [...document.querySelectorAll(z.sel)].some((el) => { const r = el.getBoundingClientRect();
      return pt.x >= r.left + scrollX && pt.x <= r.right + scrollX && pt.y >= r.top + scrollY && pt.y <= r.bottom + scrollY; })); };

  const res2cls = { found: "hit", clean: "hit", missed: "miss", false: "miss" };
  const draw = (list) => {
    layer.replaceChildren();
    list.forEach((p, i) => { const pt = place(p); if (!pt) return;
      layer.append($(`<div class="sp-pin ${res2cls[p.res] || ""}" style="left:${pt.x}px;top:${pt.y}px"><span>${i + 1}</span></div>`)); });
  };

  if (isTrainer) return trainer();

  // The run lives in localStorage, so a reload neither resets the score nor reshuffles the options.
  const RUN = KEY + ":run", N = ZONES.length;
  const st = JSON.parse(localStorage.getItem(RUN) || "null") || { id: Math.random().toString(36).slice(2, 8), start: Date.now(), pins: [], zones: {}, opts: {} };
  const save = () => localStorage.setItem(RUN, JSON.stringify(st));
  const pins = st.pins; // st.zones[rule] = "found" | "missed": each tell is decided once, by the first answer about it
  const POOL = [...new Set([...ZONES.map((z) => z.label), ...DECOYS])];
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  const isOpen = (z) => !st.zones[z.rule];
  const found = () => Object.values(st.zones).filter((v) => v === "found").length;

  // One fixed set of options on every spot: every tell on the page plus three decoys, in alphabetical order.
  // The right answer is always there and never moves, so a wrong pick is a wrong judgement, not a missing button.
  const OPTIONS = [...new Set([...ZONES.map((z) => z.label), ...DECOYS.slice(0, 3)])].sort((x, y) => x.localeCompare(y));

  const bar = $(`<div id="sp-bar"><span id="sp-count"></span><button id="sp-undo" disabled>Undo</button><button id="sp-submit" disabled>Submit</button></div>`);
  document.body.append(bar); document.body.classList.add("sp-on");
  // Easy mode (window.SLOP_EASY): the tells are listed up front, so the job is to locate and name them, not to guess what exists.
  // Each open tell has a Hint button that scrolls to its section and outlines it. Hints are counted in the submission, like undos.
  const EASY = window.SLOP_EASY, list = EASY ? $('<div id="sp-list"></div>') : null;
  if (list) { document.body.append(list);
    list.onclick = (e) => { const b = e.target.closest("button[data-r]"); if (!b) return;
      const z = ZONES.find((z) => z.rule === b.dataset.r), el = document.querySelector(z.sel); if (!el) return;
      st.hints = st.hints || {}; st.hints[z.rule] = (st.hints[z.rule] || 0) + 1; save();
      el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("sp-flash"); setTimeout(() => el.classList.remove("sp-flash"), 2500); }; }
  const drawList = () => { if (!list) return;
    list.innerHTML = `<h4>Find these ${N} on the page</h4>` + ZONES.map((z) => { const r = st.zones[z.rule];
      return `<div class="it ${r || ""}"><span>${r === "found" ? "✓ " : r === "missed" ? "✗ " : ""}${z.label}</span>${r ? "" : `<button data-r="${z.rule}">Hint</button>`}</div>`; }).join(""); };
  const redraw = () => { draw(pins); drawList();
    const done = pins.filter((p) => p.res), wrong = done.filter((p) => p.res === "missed" || p.res === "false").length;
    bar.querySelector("#sp-count").textContent = done.length ? `Found ${found()} of ${N}` + (wrong ? ` · ${wrong} wrong` : "") : `Click the page to find ${N} tells`;
    bar.querySelector("#sp-submit").disabled = !done.length; bar.querySelector("#sp-undo").disabled = !pins.length; };
  addEventListener("resize", redraw);

  // Ask about a pin. The question must be answered before the next pin: no free peeks at other spots' options.
  const ask = (pin) => {
    const here = zonesAt(pin), live = here.filter(isOpen), pt = place(pin) || { x: 20, y: scrollY + 20 };
    pin.opts = OPTIONS; save(); redraw();
    const note = $(`<div class="sp-note" style="left:${Math.min(pt.x + 14, innerWidth - 290)}px;top:${pt.y + 10}px"><p>What is wrong here?</p>
      ${pin.opts.map((o) => `<button class="opt">${o}</button>`).join("")}<button class="opt fine">Looks fine</button></div>`);
    document.body.append(note);
    note.style.top = Math.max(scrollY + 8, Math.min(pt.y + 10, scrollY + innerHeight - note.offsetHeight - bar.offsetHeight - 30)) + "px";
    note.onclick = (ev) => { const b = ev.target.closest("button.opt"); if (!b || pin.res) return;
      const pick = b.textContent, fine = b.classList.contains("fine");
      const named = live.find((z) => z.label === pick), asked = live.find((z) => pin.opts.includes(z.label)) || live[0];
      const done = here.find((z) => !isOpen(z) && z.label === pick); // naming a tell already decided here costs nothing
      let zone = named || done || asked || here[0], head, body;
      if (done || (here.length && !live.length)) [pin.res, head, body] = ["repeat", "Already answered here", `${zone.label}. ${zone.why}`];
      else if (named) [pin.res, head, body] = ["found", "Yes, found one", `${zone.why}<br><b style="display:inline">Fix:</b> ${zone.fix}`];
      else if (zone) [pin.res, head, body] = ["missed", fine ? "There is a tell here" : "Right spot, wrong name", `It is: ${zone.label}. ${zone.why} Counted as missed.`];
      else [pin.res, head, body] = fine ? ["clean", "Correct, this part is clean", "Not every part is slop. Knowing what is fine matters too."]
        : ["false", "Nothing wrong here", "This part is clean. Don't flag it."];
      if (pin.res === "found" || pin.res === "missed") st.zones[zone.rule] = pin.res; // first answer about a tell decides it
      Object.assign(pin, { label: pick, rule: zone?.rule || null, ok: pin.res === "found" || pin.res === "clean", at: Date.now() - st.start });
      save();
      note.innerHTML = `<div class="sp-res ${pin.ok || pin.res === "repeat" ? "ok" : "no"}"><b>${head}</b>${body}</div>`;
      setTimeout(() => note.remove(), 5000); redraw(); };
  };

  document.addEventListener("click", (e) => {
    if (ui(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    const last = pins.at(-1);
    if (last && !last.res) { const n = document.querySelector(".sp-note"); // shake the open question instead of pinning again
      return n ? n.animate([{ translate: "-8px 0" }, { translate: "8px 0" }, { translate: "0" }], 240) : ask(last); }
    document.querySelector(".sp-note")?.remove();
    const el = e.target.closest("svg") || e.target; // an svg is one object
    const r = el.getBoundingClientRect();
    const pin = { path: path(el), fx: (e.clientX - r.left) / (r.width || 1), fy: (e.clientY - r.top) / (r.height || 1), t: Date.now() - st.start };
    pins.push(pin); ask(pin);
  }, true);
  // Undo takes back the last pin and the tell it decided. A daily activity, not an exam: undos are counted in the submission, not blocked.
  // Every spot shows the same options, so undo and re-pin never changes them.
  bar.querySelector("#sp-undo").onclick = () => { const p = pins.pop(); if (!p) return;
    if (p.rule && st.zones[p.rule] === p.res) delete st.zones[p.rule];
    st.undos = (st.undos || 0) + 1; document.querySelector(".sp-note")?.remove(); save(); redraw(); };
  redraw(); if (pins.at(-1) && !pins.at(-1).res) ask(pins.at(-1)); // a reload keeps an unanswered question open

  bar.querySelector("#sp-submit").onclick = () => {
    const done = pins.filter((p) => p.res), wrong = done.filter((p) => p.res === "missed" || p.res === "false").length;
    // pins is the per-pin log (t = pinned, at = answered, ms since start), so a trainer can check the totals against it
    const sub = { t: Date.now(), run: st.id, vw: innerWidth, score: `${found()}/${N}`, wrong, undos: st.undos || 0, hints: st.hints || {}, easy: !!EASY, zones: st.zones, ms: Date.now() - st.start, pins: done };
    localStorage.setItem(KEY, JSON.stringify([...JSON.parse(localStorage.getItem(KEY) || "[]"), sub])); // local copy
    const day = location.pathname.match(/day-\d+/)?.[0] || "day-XX";
    // GitHub's "new file" page, pre-filled. No write access? GitHub writes it to their fork and offers "Create pull request".
    // No username needed: the PR author says who it is. A unique file name means PRs never touch the same path.
    const id = new Date().toISOString().slice(0, 10) + "-" + Math.random().toString(36).slice(2, 8);
    const url = `https://github.com/${REPO}/new/main/${day}/slop-check/submissions?filename=${id}.json&value=${encodeURIComponent(JSON.stringify(sub, null, 1))}`;
    window.open(url, "_blank"); // inside the click, so popup blockers allow it
    document.body.classList.remove("sp-on");
    const m = $(`<div id="sp-done"><div><b>Found ${found()} of ${N}</b>GitHub opened in a new tab. Press <b style="display:inline;font-size:inherit">Commit changes</b>, then <b style="display:inline;font-size:inherit">Create pull request</b>.<br><br><a id="sp-gh" href="${url}" target="_blank" rel="noopener">Didn't open? Click here</a></div></div>`);
    document.body.append(m); bar.remove(); list?.remove(); m.onclick = (e) => { if (e.target === m) m.remove(); }; // braces: returning false from onclick cancels the link
  };

  /* ---------- trainer view: heatmap + per-tell count ---------- */
  function trainer() {
    const subs = () => JSON.parse(localStorage.getItem(KEY) || "[]");
    const panel = $(`<div id="sp-panel"></div>`); document.body.append(panel);
    const render = () => {
      const all = subs(), pins = all.flatMap((s) => s.pins);
      layer.replaceChildren();
      pins.forEach((p) => { const pt = place(p); if (pt) layer.append($(`<div class="sp-heat" style="left:${pt.x}px;top:${pt.y}px"></div>`)); });
      const rows = ZONES.map((z) => { const n = all.filter((s) => s.pins.some((p) => zonesAt(p).includes(z))).length;
        return `<div class="row"><span>${z.rule}</span><b>${n}/${all.length}</b></div>`; }).join("");
      const noise = pins.filter((p) => !zonesAt(p).length).length;
      panel.innerHTML = `<h4>Room: ${all.length} submitted, ${pins.length} pins</h4>${rows}<div class="row"><span>Pins on clean parts</span><b>${noise}</b></div>
        <button id="sp-demo">Add 8 demo trainees</button> <button id="sp-clear">Clear</button>`;
      panel.querySelector("#sp-clear").onclick = () => { localStorage.removeItem(KEY); render(); };
      panel.querySelector("#sp-demo").onclick = () => { const out = subs();
        for (let i = 0; i < 8; i++) { const ps = ZONES.filter(() => Math.random() < 0.65).map((z) => ({ path: path(document.querySelector(z.sel)), fx: .2 + Math.random() * .6, fy: .2 + Math.random() * .6 }));
          if (Math.random() < .5) ps.push({ path: path(document.querySelector("footer")), fx: Math.random(), fy: .5 });
          out.push({ t: Date.now(), vw: innerWidth, pins: ps }); }
        localStorage.setItem(KEY, JSON.stringify(out)); render(); };
    };
    render(); addEventListener("resize", render);
  }
})();
