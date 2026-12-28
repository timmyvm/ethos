/**
 * The words, as they are drawn (DESIGN.md, section 4): every page there is, every screen after
 * a recording and every sheet (scripts/pages.mjs), at 390 and at 320. The stylesheet's own
 * sizes and trackings are lib/type-scale.test.ts and lib/type-tracking.test.ts; this reads the
 * page, so a size or a tracking given on the element is seen as well.
 *
 *   small     nothing anybody reads is under 13 px, and the four named below, a number on a
 *             mark each, are 12
 *   whole     no word lies on another, and none is cut short: no name and no value in Ethos is
 *   across    no page scrolls sideways
 *   tight     no heavy line of letters is tracked past -0.012em, and no number past -0.01em:
 *             after that Lexend's own pairs touch. The name, "ethos", is a picture
 *   plain     nothing is in capitals, and no title of one sentence ends in a full stop (#454)
 *
 * The Log's rows, with every topic there is, are scripts/check-log.mjs; Today's are check-today.mjs.
 *
 *   node scripts/check-type.mjs                      all of it
 *   node scripts/check-type.mjs /you /shop           these pages
 *   node scripts/check-type.mjs results | sheets     those alone
 */
import { SHEET, everyPage, everySheet, everyStep, forgotten } from "./pages.mjs";
import { LAUNCH, playwright } from "./phone.mjs";

const want = process.argv.slice(2), widths = process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 320];

/** Runs in the page. `within` is the sheet that is up, where there is one. */
const measure = (within) => {
  /* the number on a pin, a key's own name on a keyboard's key, an um caught on the front page, the price on a month */
  const NAMED = ".line > i > b, .keycap, .pitch mark > b, .months-bars b";
  const root = (within ? [...document.querySelectorAll(within)].at(-1) : null) ?? document.body;
  const small = [], over = [], cut = [], tight = [], loud = [], stops = [], words = [];
  const r2 = (n) => Math.round(n * 1000) / 1000;
  const layer = (el) => { for (let p = el; p && p !== document.documentElement; p = p.parentElement) if (/fixed|sticky/.test(getComputedStyle(p).position)) return p; return null; };
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), seen = new Set();
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement;
    if (!walk.currentNode.nodeValue.trim() || !el || seen.has(el)) continue;
    seen.add(el);
    if (el.closest("svg, script, style, noscript, nextjs-portal, .sr-only, [inert], [aria-hidden='true'], [role='img']")) continue;
    const cs = getComputedStyle(el), box = el.getBoundingClientRect();
    if (cs.display === "none" || cs.visibility === "hidden" || !box.width || !box.height) continue;
    let o = 1; for (let p = el; p; p = p.parentElement) o *= Number(getComputedStyle(p).opacity);
    if (o < 0.05) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(""), said = own.trim().replace(/\s+/g, " ").slice(0, 28), size = parseFloat(cs.fontSize);
    if (size < (el.matches(NAMED) ? 12 : 13) - 0.01) small.push(`${size}px “${said}”`);
    if (cs.textTransform === "uppercase" && /[a-z]{2}/i.test(own)) loud.push(`“${said}”`);
    const em = (parseFloat(cs.letterSpacing) || 0) / size;
    if (Number(cs.fontWeight) >= 700 && (/[A-Za-z]{2}/.test(own) ? em < -0.0125 : /\d/.test(own) && em < -0.0105)) tight.push(`${r2(em)}em at ${size}px “${said}”`);
    /* it says it is cut, or there is more of it than its box shows */
    if (!/^(INPUT|TEXTAREA)$/.test(el.tagName) && cs.overflowX !== "visible" && (el.scrollWidth > el.clientWidth + 1 || (cs.webkitLineClamp !== "none" && el.scrollHeight > el.clientHeight + 1))) cut.push(`“${said}”`);
    /* where its ink is, a line at a time: from the top of a capital to the line it stands on, and no more of it than what it is in lets be seen */
    const range = document.createRange(); range.selectNodeContents(walk.currentNode);
    const on = layer(el), see = { l: -Infinity, r: Infinity, t: -Infinity, b: Infinity }, ends = { l: -Infinity, r: Infinity }; let pulled = false;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const c = getComputedStyle(p); if (!/hidden|auto|scroll|clip/.test(c.overflowX + c.overflowY)) continue;
      const q = p.getBoundingClientRect(); see.l = Math.max(see.l, q.left); see.r = Math.min(see.r, q.right); see.t = Math.max(see.t, q.top); see.b = Math.min(see.b, q.bottom);
      /* what it is in shows no more of it than this, and it is in no row that can be pulled along */
      pulled ||= /auto|scroll/.test(c.overflowX);
      if (!pulled && /hidden|clip/.test(c.overflowX)) { ends.l = Math.max(ends.l, q.left); ends.r = Math.min(ends.r, q.right); }
    }
    for (const r of range.getClientRects()) {
      if (r.width > 1 && (r.right > ends.r + 1.5 || r.left < ends.l - 1.5)) cut.push(`“${said}”`);
      const top = r.top + (r.height - size * 1.25) / 2, at = { l: Math.max(r.left, see.l), r: Math.min(r.right, see.r), t: Math.max(top + size * 0.3, see.t), b: Math.min(top + size, see.b) };
      if (at.r - at.l > 1 && at.b - at.t > 1) words.push({ el, on, said, ...at });
    }
  }
  words.sort((a, b) => a.t - b.t);
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length && words[j].t < words[i].b; j++) {
    const [a, b] = [words[i], words[j]];
    if (a.el === b.el || a.on !== b.on || a.el.contains(b.el) || b.el.contains(a.el)) continue;
    if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1.5) over.push(`“${a.said}” and “${b.said}”`);
  }
  for (const el of root.querySelectorAll("h1, h2, h3, h4, .large-title, .section-head")) {
    if (el.closest("nextjs-portal, .sr-only, [inert]") || !el.getClientRects().length || getComputedStyle(el).visibility === "hidden") continue;
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    /* a stop inside it, then a space, is a second sentence, and two keep both */
    if (/[^.]\.$/.test(text) && !/[.!?]\s/.test(text.slice(0, -1))) stops.push(`“${text.slice(0, 48)}”`);
  }
  const de = document.documentElement, once = (a) => [...new Set(a)];
  return { small: once(small), over: once(over), cut: once(cut), tight: once(tight), loud: once(loud), stops: once(stops), across: de.scrollWidth - de.clientWidth > 1 ? [`${de.scrollWidth - de.clientWidth}px`] : [], words: seen.size };
};

const HOLDS = { small: "nothing anybody reads is under 13 px, or 12 on a mark", over: "no word lies on another", cut: "none is cut short", across: "nothing scrolls sideways", tight: "no heavy letters are tracked past -0.012em, and no number past -0.01em", loud: "nothing is in capitals", stops: "no title ends in a full stop" };
const wrong = Object.fromEntries(Object.keys(HOLDS).map((k) => [k, []])), never = [];
let screens = 0, read = 0;
const look = async (page, at, within = null, why = "") => {
  if (!page) return void never.push(`${at}${why ? `: ${why}` : ""}`);
  const is = await page.evaluate(measure, within);
  screens++; read += is.words;
  for (const k of Object.keys(HOLDS)) for (const x of is[k]) wrong[k].push(`${at}: ${x}`);
};

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const paths = want.filter((p) => p.startsWith("/"));
if (!want.length || paths.length) await everyPage(browser, { widths, only: paths }, (page, at) => look(page, at));
if (!want.length || want.includes("results")) await everyStep(browser, { widths }, (page, at) => look(page, at));
if (!want.length || want.includes("sheets")) await everySheet(browser, { widths: widths.slice(-1) }, (page, at, why) => look(page, at, SHEET, why));
await browser.close();

let failed = 0;
const ok = (what, bad) => { if (bad.length) failed++; console.log(`${bad.length ? "FAIL" : "PASS"}  ${what}${bad.length ? ` (${bad.length})\n        ${bad.slice(0, 24).join("\n        ")}` : ""}`); };
ok("every screen came up, and no page of the app is left out", [...never, ...(want.length ? [] : forgotten())]);
for (const [k, says] of Object.entries(HOLDS)) ok(says, wrong[k]);
console.log(`\n${Object.keys(HOLDS).length + 1 - failed}/${Object.keys(HOLDS).length + 1} passed, on ${screens} screens and ${read} pieces of text`);
process.exit(failed || !read ? 1 : 0);
