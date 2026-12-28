/**
 * Everything a finger can press is big enough for one, and a held thumb picks up nothing
 * by mistake (#439, #444). On every page there is, on every screen after a recording and
 * on every sheet (scripts/pages.mjs):
 *
 *   44      from the middle of a control, up, down and across, what is under a finger is
 *           still that control for 44 points each way. So the reach a small mark is given
 *           past its own edges counts, and what a neighbour lies over does not. The one
 *           exception is the platform's own, a word that stands in a sentence: a link is
 *           as big as it is said. What they said is words you press, every one of them, with
 *           the ums and the pauses that play, and each of those reaches as far as its line is
 *           tall, so between two lines there is nothing that answers to nobody
 *   held    a thumb that rests on a control selects no words on it (the browser's Copy bar
 *           on a button), and the words they said, which are pressed too, can be selected
 *
 *   node scripts/check-targets.mjs                    at 390 and at 320
 *   WIDTH=320 node scripts/check-targets.mjs /you     one width, one page
 *   node scripts/check-targets.mjs sheets | results   those alone
 */
import { SHEET, everyPage, everySheet, everyStep, forgotten } from "./pages.mjs";
import { LAUNCH, playwright } from "./phone.mjs";

const want = process.argv.slice(2), widths = process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 320];
let passed = 0, failed = 0, pressed = 0;
const ok = (what, pass, detail = "") => { if (pass) passed++; else failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${what}${!pass && detail ? `  (${detail})` : ""}`); };

/** Runs in the page. `within` is the sheet that is up, where there is one: what is behind it is out of reach. */
const sweep = (within) => {
  const root = (within ? [...document.querySelectorAll(within)].at(-1) : null) ?? document;
  const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).trim().split(/\s+/).slice(0, 2).join(".")} “${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 28)}”`;
  const small = [], picked = [], under = []; let n = 0;
  for (const el of root.querySelectorAll('a[href], button, [role="button"], [role="radio"], [role="checkbox"], [role="switch"], [role="tab"], [role="option"], [role="slider"], input:not([type="hidden"]), select, textarea, summary')) {
    if (el.disabled || el.closest("nextjs-portal, [aria-hidden='true'], [inert], .sr-only")) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0 || !el.getClientRects().length) continue;
    el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    const r = el.getClientRects()[0], x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (r.width < 1 || r.height < 1) continue;
    /* a field is pressed by its own label too */
    const mine = (e) => !!e && (e === el || el.contains(e) || [...(el.labels ?? [])].some((l) => l === e || l.contains(e)));
    if (!mine(document.elementFromPoint(x, y))) { under.push(name(el)); continue; }
    n++;
    const far = (dx, dy) => { let d = 0; while (d < 46 && mine(document.elementFromPoint(x + dx * (d + 1), y + dy * (d + 1)))) d++; return d; };
    const w = far(-1, 0) + far(1, 0) + 1, h = far(0, -1) + far(0, 1) + 1;
    if (!/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !el.closest("p, li, .words") && cs.userSelect !== "none") picked.push(name(el));
    if (w >= 43 && h >= 43) continue;
    if (el.matches(".words [role=button]")) {
      /* how far it reaches by itself: the words over it and under it do too, and the last one drawn has what they share */
      const by = getComputedStyle(el, "::after"), px = (v) => (/px$/.test(v) ? -parseFloat(v) : 0), tall = r.height + (by.content !== "none" && by.position === "absolute" ? Math.max(0, px(by.top)) + Math.max(0, px(by.bottom)) : 0);
      if (tall >= parseFloat(getComputedStyle(el.closest(".words")).lineHeight) - 1) continue;
      small.push(`${name(el)} ${Math.round(tall)} tall in a line of ${getComputedStyle(el.closest(".words")).lineHeight}`);
      continue;
    }
    /* a link in a sentence: there is more of the line round it than it says itself */
    if (el.tagName === "A" && cs.display.startsWith("inline") && (el.parentElement.textContent ?? "").trim().length > (el.textContent ?? "").trim().length + 12) continue;
    small.push(`${name(el)} ${w}x${h}`);
  }
  return { small: [...new Set(small)], picked: [...new Set(picked)], under: [...new Set(under)], n, said: [...root.querySelectorAll(".words [role=button]:not(.hush)")].slice(0, 9).filter((el) => getComputedStyle(el).userSelect === "none").length };
};
async function hold(page, at, { within = null, why = "" } = {}) {
  if (!page) return ok(`${at}: it came up`, false, why);
  const is = await page.evaluate(sweep, within);
  pressed += is.n;
  if (process.env.UNDER && is.under.length) console.log(`      under something: ${is.under.join(" | ")}`);
  /* a tester's fourteen days are only read, and the dim or a pull puts them away */
  const least = /“test”/.test(at) ? 0 : 1;
  ok(`${at}: ${is.n} things to press, each 44 to a finger`, is.n >= least && !is.small.length, is.n ? is.small.slice(0, 8).join(" | ") : `none of ${is.under.length} could be`);
  ok(`${at}: a held thumb selects no control's words, and what was said still can be`, !is.picked.length && !is.said, `${is.picked.slice(0, 6).join(" | ")}${is.said ? ` (${is.said} of their own words cannot be)` : ""}`);
}

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const paths = want.filter((p) => p.startsWith("/"));
if (!want.length) ok("no page of the app is left out", !forgotten().length, forgotten().join(", "));
if (!want.length || paths.length) await everyPage(browser, { widths, only: paths }, (page, at) => hold(page, at));
if (!want.length || want.includes("results")) await everyStep(browser, { widths }, (page, at) => hold(page, at));
if (!want.length || want.includes("sheets")) await everySheet(browser, { widths }, (page, at, why) => hold(page, at, { within: SHEET, why }));
await browser.close();
console.log(`\n${passed}/${passed + failed} passed, ${pressed} things measured`);
process.exit(failed ? 1 : 0);
