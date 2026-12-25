/**
 * A film of the app moving: a picture for every sixtieth of a second, where each thing was in them, and
 * everything that was pressed, heard and felt meanwhile. It is how DESIGN.md section 8 is looked at.
 *
 * The page's own clock runs --f times slower than the wall's: its timers, its animations, and the times its
 * touches are stamped with. The camera takes picture after picture, and each sixtieth gets the nearest one. So
 * a busy machine films what a quick phone shows. It cannot say whether a slow phone keeps up with it.
 *
 *   npx next dev -p 3123      (as for scripts/peek.mjs; or LOOK_BASE=http://localhost:3127 for a production build)
 *   node scripts/film.mjs "/ :: tap button.rc-disc ; wait 900" --out /tmp/film/talk
 *   node scripts/film.mjs "/ :: tap .up-next ; wait 900 ; tap [role=dialog] .ico ; wait 700" --out /tmp/film/sheet --watch ".sheet-panel" --strip 900:1700:33
 *   node scripts/film.mjs "/games :: tap a[href='/boss'] ; wait 700" --out /tmp/film/push --desk --size 1440x900 --theme dark
 *   node scripts/film.mjs day.scene.mjs --out /tmp/film/day
 *
 * What is done on the page, one thing after another with `;`. A finger does it, or a mouse with --desk:
 *   tap <selector | x,y> [ms down]    drag <selector | x,y> > <x,y> [ms]    key <Enter>    back    go <path>
 *   wait <ms>    for <selector>    mark <name>    cut off | cut on    eval <js>    set <localStorage key> = <value>
 * Or a scene in a file: `opts` for phone() in scripts/phone.mjs, and
 *   export default async ({ page, context, go, cut, tap, hold, drag, touch, finger, wait, until, mark, F }) => { ... }
 * where nothing is filmed until `cut(true)`. A page being opened never is.
 *
 * What it leaves: <out>.mp4 (with an ffmpeg), <out>/00000.jpg and on (--keep off: none), <out>.png with the frames
 * of --strip (from:to:every, ms after the first press; 0:600:50), and <out>.json: `log`, and `seen`, which is where each
 * thing in --watch was, [ms, left, top, width, height, opacity]. It prints the log, and what each of those did.
 *   --f 9   --size 393x852   --theme dark   --reduce   --lite   --guest   --fresh   --desk   --scale 2 (dots a point)
 * A page that would scroll by itself is where it was going at once: that is the browser's own move, at the browser's
 * own speed, and the camera stands still for as long as it lasts.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const DESK = !!flag("desk", false), REDUCE = !!flag("reduce", false), LITE = !!flag("lite", false), GUEST = !!flag("guest", false), FRESH = !!flag("fresh", false);
const F = Number(flag("f", 9)), [W, H] = String(flag("size", DESK ? "1440x900" : "393x852")).split("x").map(Number), SCALE = Number(flag("scale", DESK ? 1 : 2)), THEME = String(flag("theme", "light")), KEEP = flag("keep", "on") !== "off";
const OUT = path.resolve(String(flag("out", "/tmp/film/film"))), STRIP = String(flag("strip", "0:600:50")).split(":").map(Number), WATCH = String(flag("watch", "")).split(/,(?![^([]*[)\]])/).map((s) => s.trim()).filter(Boolean);
const [SCENE] = argv, FRAME = 1000 / 60;
if (!SCENE) { console.error('node scripts/film.mjs "<path> :: <step> ; <step>" --out <where>      the top of the file has the rest'); process.exit(1); }
if (GUEST) process.env.LOOK_GUEST = "1";
if (FRESH) process.env.LOOK_FRESH = "1";
/* after the two above: the fixtures read them as they load */
const { BASE, LAUNCH, phone, playwright, sleep } = await import("./phone.mjs");

const set = LITE ? { "ethos.prefs": JSON.stringify({ theme: THEME, reducedMotion: false, pose: "pose_speaking", skipIntros: true, haptics: false, liteGraphics: true }) } : {};
const scene = SCENE.endsWith(".mjs") ? await import(path.resolve(SCENE)) : { default: spoken(SCENE) };

/* ---------------------------------------------------------- in the page */
/** Whoever asks what time it is, or to be woken, is told the slow one; and what happens is written down in it. */
function slow({ F, WATCH }) {
  const now0 = performance.now(), pn = performance.now.bind(performance), Real = Date, date0 = Real.now(), dn = Real.now.bind(Real);
  const at = (t) => now0 + (t - now0) / F, day = () => date0 + (dn() - date0) / F;
  performance.now = () => at(pn());
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(day()); } static now() { return day(); } };
  const st = window.setTimeout.bind(window), si = window.setInterval.bind(window), raf = window.requestAnimationFrame.bind(window);
  window.setTimeout = (fn, ms = 0, ...a) => st(fn, ms * F, ...a);
  window.setInterval = (fn, ms = 0, ...a) => si(fn, ms * F, ...a);
  window.requestAnimationFrame = (cb) => raf(() => cb(performance.now()));
  /* nobody can slow the browser's own scrolling, and no picture is taken while it is at it */
  const there = (on, names) => { for (const n of names) { const own = on[n]; on[n] = function (...a) { return own.apply(this, a[0] && typeof a[0] === "object" ? [{ ...a[0], behavior: "instant" }] : a); }; } };
  there(window, ["scroll", "scrollTo", "scrollBy"]);
  there(Element.prototype, ["scroll", "scrollTo", "scrollBy", "scrollIntoView"]);
  /* how hard something was thrown is worked out from these */
  const stamp = Object.getOwnPropertyDescriptor(Event.prototype, "timeStamp");
  Object.defineProperty(Event.prototype, "timeStamp", { configurable: true, get() { return at(stamp.get.call(this)); } });

  const log = [], seen = Object.fromEntries(WATCH.map((w) => [w, []])), round = (n, by = 10) => Math.round(n * by) / by;
  const said = (what, more = "") => log.push([round(performance.now()), what, String(more).slice(0, 120)]);
  window.__film = { log, seen, said };
  const called = (e) => { const k = e.target?.closest?.("a,button,label,[role]") ?? e.target; return k?.tagName ? `${k.tagName.toLowerCase()}${k.classList.length ? `.${k.classList[0]}` : ""} ${(k.innerText || k.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40)}` : ""; };
  for (const type of ["pointerdown", "pointerup", "pointercancel", "click", "keydown"]) addEventListener(type, (e) => said(type, called(e)), { capture: true, passive: true });
  const vib = navigator.vibrate?.bind(navigator);
  if (vib) navigator.vibrate = (p) => { said("felt", JSON.stringify(p)); return vib(p); };
  /* a sound is laid ahead on a clock of its own, which nobody slows: said once for all that starts together */
  let last = "";
  for (const k of ["OscillatorNode", "AudioBufferSourceNode", "ConstantSourceNode"]) {
    const own = window[k]?.prototype.start;
    if (own) window[k].prototype.start = function (when = 0, ...a) { const ms = Math.max(0, Math.round((when - this.context.currentTime) * 1000)), is = `${Math.round(performance.now() / 4)} ${Math.round(ms / 12)}`; if (is !== last && !(this.buffer?.duration < 0.01)) said("heard", `in ${ms} ms`); last = is; return own.call(this, when, ...a); };
  }
  const push = history.pushState.bind(history);
  history.pushState = (...a) => { said("page", a[2] ?? ""); return push(...a); };
  const look = () => {
    const t = round(performance.now());
    for (const w of WATCH) {
      const e = [...document.querySelectorAll(w)].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden"), was = seen[w];
      if (!e) { if (was.length && was.at(-1)[1] !== null) was.push([t, null]); continue; }
      let o = 1; for (let p = e; p; p = p.parentElement) o *= Number(getComputedStyle(p).opacity);
      const r = e.getBoundingClientRect(); was.push([t, ...[r.left, r.top, r.width, r.height, o].map((v) => round(v, 100))]);
    }
    raf(look);
  };
  raf(look);
  addEventListener("DOMContentLoaded", () => { const dot = document.createElement("div"); dot.id = "film-finger"; dot.style.cssText = "position:fixed;z-index:2147483647;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgb(20 20 20/.22);box-shadow:0 0 0 2px rgb(255 255 255/.55);opacity:0;pointer-events:none"; document.documentElement.append(dot); });
}

const { chromium } = await playwright(), browser = await chromium.launch(LAUNCH);
const { opts = {} } = scene, { context, page, said } = await phone(browser, { w: W, h: H, theme: THEME, scale: SCALE, desk: DESK, reduce: REDUCE, guest: GUEST, fresh: FRESH, ...opts, set: { ...set, ...opts.set } });
await context.addInitScript(slow, { F, WATCH });
const cdp = await context.newCDPSession(page);
await cdp.send("Animation.enable");
const slowly = () => cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / F });

/* ----------------------------------------------------------- the camera */
/* The film is stretches of the page's own time, end to end. A page that is opened starts that time again. */
let zero = 0, film = 0, part = null, rolling = true;
const parts = [], shots = [], log = [], seen = Object.fromEntries(WATCH.map((w) => [w, []])), tmp = `${OUT}.raw`;
const now = () => (Date.now() - zero) / F, filmed = (t) => { const p = parts.find((p) => t >= p.from && t <= p.to); return p ? Math.round((p.at + t - p.from) * 10) / 10 : null; };
const cut = async (go) => {
  if (go && !part) { const a = Date.now(), p = await page.evaluate(() => performance.now()); zero = (a + Date.now()) / 2 - p * F; part = { from: now(), at: film }; }
  else if (!go && part) { part.to = now(); film = part.at + part.to - part.from; parts.push(part); part = null; }
};
/** What the page wrote down, into the film's own time, before it is let go of. */
const gather = async () => {
  const got = parts.length ? await page.evaluate(() => ({ log: window.__film.log, seen: window.__film.seen })).catch(() => null) : null;
  for (const [t, ...x] of got?.log ?? []) { const at = filmed(t); if (at !== null) log.push([at, ...x]); }
  for (const w of WATCH) for (const [t, ...x] of got?.seen[w] ?? []) { const at = filmed(t); if (at !== null) seen[w].push([at, ...x]); }
  parts.length = 0;
};
rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
const camera = (async () => {
  while (rolling) {
    if (!part) { await sleep(5); continue; }
    /* one dot a point is what a browser gives by itself. Two are asked for as a part of the page, from its top, and the window may be some way down it */
    const down = () => cdp.send("Runtime.evaluate", { expression: "scrollY" }).then((r) => r.result.value ?? 0, () => 0);
    const clip = SCALE === 1 ? null : { x: 0, y: await down(), width: W, height: H, scale: SCALE };
    const a = now(), r = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 92, optimizeForSpeed: true, ...(clip ? { clip } : null) }).catch(() => null), t = (a + now()) / 2;
    if (!r || !part || t < part.from) continue;
    /* it went somewhere else in the middle of it, back to where it was scrolled to: the picture is of neither */
    if ((clip && (await down()) !== clip.y) || !part) continue; /* and the film may have been cut while that was asked */
    const f = `${tmp}/${String(shots.length).padStart(6, "0")}.jpg`;
    writeFileSync(f, Buffer.from(r.data, "base64")); shots.push({ f, t: part.at + t - part.from });
  }
})();

/* ------------------------------------------------------------- the hand */
const wait = (ms) => sleep(ms * F), until = (what, ms = 20_000) => page.waitForSelector(what, { timeout: ms * F });
const mark = (name) => page.evaluate((n) => window.__film.said("mark", n), name).catch(() => {});
const finger = (x, y, down) => (DESK ? null : page.evaluate(([x, y, down]) => { const d = document.getElementById("film-finger"); if (d) Object.assign(d.style, { opacity: down ? 1 : 0, transform: `translate(${x}px,${y}px)` }); }, [x, y, down]).catch(() => {}));
const where = async (what) => { if (Array.isArray(what)) return what; if (/^-?[\d.]+\s*,\s*-?[\d.]+$/.test(what)) return what.split(",").map(Number); const b = await page.locator(what).first().boundingBox({ timeout: 9000 * F }); return [b.x + b.width / 2, b.y + b.height / 2]; };
const MOUSE = { touchStart: "mousePressed", touchMove: "mouseMoved", touchEnd: "mouseReleased" };
const touch = (type, x, y) => (DESK ? cdp.send("Input.dispatchMouseEvent", { type: MOUSE[type], x, y, button: "left", buttons: type === "touchEnd" ? 0 : 1, clickCount: 1 }) : cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, radiusX: 8, radiusY: 8, force: 1 }] }));
const hold = async (what, ms = 110) => { const [x, y] = await where(what); if (DESK) await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }); await finger(x, y, true); await wait(60); await touch("touchStart", x, y); await wait(ms); await touch("touchEnd", x, y); await finger(x, y, false); };
/** From one place to another at one speed: what is under it is what eases. `rest` is how long it is held there. */
const drag = async (from, to, ms = 200, rest = 0) => {
  const [x0, y0] = await where(from), [x1, y1] = await where(to), t0 = Date.now(); let k = 0;
  await finger(x0, y0, true); await touch("touchStart", x0, y0);
  while (k < 1) { k = Math.min(1, (Date.now() - t0) / (ms * F)); const at = [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k]; await touch("touchMove", ...at); await finger(...at, true); await sleep(6); }
  await wait(rest); await touch("touchEnd", x1, y1); await finger(x1, y1, false);
};
const go = async (to) => {
  const on = !!part; await cut(false); await gather();
  await page.goto(`${BASE}${to}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelectorAll(".skeleton").length === 0, null, { timeout: 30_000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready); await slowly();
  if (on) await cut(true);
};
/** The language at the top of this file. */
function spoken(line) {
  const [first, ...rest] = line.split("::"), steps = rest.join("::").split(";").map((s) => s.trim()).filter(Boolean).map((s) => s.match(/^(\w+)\s*([\s\S]*)$/).slice(1));
  for (const [verb, more] of steps) if (verb === "set") { const [k, ...v] = more.split("="); set[k.trim()] = v.join("=").trim(); }
  return async () => {
    await go(first.trim()); await wait(900); await cut(true); await wait(100);
    for (const [verb, more] of steps) {
      const [, what, ms] = more.match(/^([\s\S]*?)(?:\s+(\d+))?$/);
      const does = { tap: () => hold(what, Number(ms ?? 110)), drag: () => { const [a, b] = what.split(/\s*>\s*(?=-?\d)/); return drag(a, b, Number(ms ?? 200)); }, wait: () => wait(Number(more)), for: () => until(more), key: () => page.keyboard.press(more), back: () => page.evaluate(() => history.back()), go: () => go(more), mark: () => mark(more), cut: () => cut(more !== "off"), eval: () => page.evaluate(more), set: () => {} }[verb];
      if (!does) throw new Error(`there is no "${verb}"`);
      await does();
    }
  };
}

/* -------------------------------------------------------------- rolling */
let stopped = "";
try { await scene.default({ page, context, go, cut, tap: hold, hold, drag, touch, finger, wait, until, mark, F }); }
catch (e) { stopped = String(e).slice(0, 400); await page.screenshot({ path: `${OUT}.stopped.png` }).catch(() => {}); }
await cut(false); rolling = false; await camera; await gather();

/* ------------------------------------------------- a picture a sixtieth */
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const n = shots.length > 1 ? Math.floor(shots.at(-1).t / FRAME) + 1 : 0, name = (i) => `${OUT}/${String(i).padStart(5, "0")}.jpg`;
for (let i = 0, k = 0; i < n; i++) { while (k + 1 < shots.length && Math.abs(shots[k + 1].t - i * FRAME) <= Math.abs(shots[k].t - i * FRAME)) k++; writeFileSync(name(i), readFileSync(shots[k].f)); }
rmSync(tmp, { recursive: true, force: true });
const down = log.find(([, what]) => what === "pointerdown" || what === "keydown")?.[0] ?? 0;
writeFileSync(`${OUT}.json`, JSON.stringify({ frames: n, down, log, seen }));
/* a list of pictures with a time on each comes out at 25 a second, whatever it is asked for: so they are numbered, one a frame */
let mp4 = ""; if (n) try { execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "60", "-i", `${OUT}/%05d.jpg`, "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-movflags", "+faststart", `${OUT}.mp4`]); mp4 = `${OUT}.mp4 `; } catch { /* no ffmpeg here: the frames are the film */ }
const pick = []; for (let ms = STRIP[0]; ms <= STRIP[1]; ms += STRIP[2]) { const i = Math.round((down + ms) / FRAME); if (i >= 0 && i < n) pick.push([i, ms]); }
if (pick.length) {
  const cell = DESK ? 460 : 230, cols = Math.min(pick.length, DESK ? 4 : 8), sheet = await browser.newPage({ viewport: { width: cols * (cell + 6) + 6, height: 900 }, deviceScaleFactor: 1 });
  await sheet.setContent(`<body style="margin:0;padding:6px;background:#46444c;display:grid;grid-template-columns:repeat(${cols},${cell}px);gap:6px;font:12px sans-serif;color:#fff">${pick.map(([i, ms]) => `<div>${i} &nbsp; ${ms} ms<img style="width:100%;display:block" src="data:image/jpeg;base64,${readFileSync(name(i)).toString("base64")}"></div>`).join("")}`);
  await sheet.screenshot({ path: `${OUT}.png`, fullPage: true });
}
await browser.close();
if (!KEEP) rmSync(OUT, { recursive: true, force: true });

/* --------------------------------------------------------- what it says */
const per = shots.length > 1 ? shots.at(-1).t / (shots.length - 1) : 0, ms = (t) => Math.round(t - down);
console.log(`${mp4}${OUT}.png  ${n} frames, ${(n / 60).toFixed(2)} s, a picture every ${per.toFixed(1)} ms${per > FRAME ? ": too few of them, so a bigger --f" : ""}. ${said.length ? said.slice(0, 4).join(" | ") : "The page said nothing."}`);
if (stopped) console.log("the scene stopped:", stopped);
for (const [t, what, more] of log) console.log(`${String(ms(t)).padStart(7)} ms  ${what}  ${more}`);
for (const [w, all] of Object.entries(seen)) {
  const live = all.filter(([, x]) => x !== null), end = live.at(-1);
  if (live.length < 2) { console.log(`${w}: never seen`); continue; }
  const gone = all.flatMap(([t, x], i) => (x === null ? [`gone at ${ms(t)}${all[i + 1] ? `, back at ${ms(all[i + 1][0])}` : ""} ms`] : []));
  const did = ["left", "top", "width", "height", "opacity"].flatMap((side, i) => {
    const by = side === "opacity" ? 0.02 : 0.3, v = live.map((r) => r[i + 1]), lo = Math.min(...v), hi = Math.max(...v);
    if (hi - lo < by) return [];
    /* the furthest it went in one frame, which is how a jump is told from a move */
    let far = 0, at = 0; for (let a = 0, b = 0; b < live.length; b++) { while (live[b][0] - live[a][0] > FRAME + 1) a++; const d = Math.abs(v[b] - v[a]); if (d > far) { far = d; at = live[b][0]; } }
    const first = live.find((r) => Math.abs(r[i + 1] - v[0]) > by), rest = live.findLast((r) => Math.abs(r[i + 1] - end[i + 1]) > by);
    return [`${side} ${v[0]} to ${v.at(-1)}, between ${lo} and ${hi}, from ${ms(first?.[0] ?? 0)} to ${ms(rest?.[0] ?? 0)} ms, at most ${far.toFixed(side === "opacity" ? 2 : 1)} in a frame (${ms(at)} ms)`];
  });
  console.log(`${w}: ${did.length ? `\n    ${did.join("\n    ")}` : `still, at ${end.slice(1, 5).join(" ")}`}${gone.length ? `\n    ${gone.join("; ")}` : ""}`);
}
