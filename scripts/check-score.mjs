/**
 * The score is whole when it says Continue. Somebody has talked for a minute, and four times in twenty five
 * a judge's phone never brought one piece of what came back: the score itself, the line under it, or the row
 * of what was counted (25 December). It was being photographed while it played, as a phone that is busy is slow.
 *
 * So the show is played six times slower than a phone, with pictures taken all the way through it, again and
 * again; every other time nothing that moves ever moves at all, and only the page's own clock goes on. The
 * moment the key says Continue every piece has to be there, at rest, and the same to the pixel as it is for
 * somebody who has asked their phone for no motion (a hair of softness at an edge is let go).
 *
 *   npx next dev -p 3123                    (as for scripts/peek.mjs)
 *   node scripts/check-score.mjs            twenty times in a row, three phones at a time: about five minutes
 *   node scripts/check-score.mjs --times 4 --dir /tmp/score
 *
 * Leaves with 1 when anything is missing once.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { BASE, LAUNCH, phone, playwright, sleep } from "./phone.mjs";

const argv = process.argv.slice(2), flag = (name, d) => { const i = argv.indexOf(`--${name}`); return i < 0 ? d : argv[i + 1]; };
const TIMES = Number(flag("times", 20)), DIR = String(flag("dir", "/tmp/check-score")).replace(/\/?$/, "/"), SLOWER = 6, AT_ONCE = 3;
mkdirSync(DIR, { recursive: true });

/** The page's own time, so many times slower: its timers, its frames and what it reads off the clock. */
function slow(F) {
  const now0 = performance.now(), pn = performance.now.bind(performance), Real = Date, d0 = Real.now(), dn = Real.now.bind(Real);
  performance.now = () => now0 + (pn() - now0) / F;
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(d0 + (dn() - d0) / F); } static now() { return d0 + (dn() - d0) / F; } };
  const st = window.setTimeout.bind(window), raf = window.requestAnimationFrame.bind(window);
  window.setTimeout = (fn, ms = 0, ...a) => st(fn, ms * F, ...a);
  window.requestAnimationFrame = (cb) => raf(() => cb(performance.now()));
}
/** Every piece of it, by what a person would call it, and what is wrong with each. */
const PIECES = { "the stars": ".star-seat", "their line": ".score-goals > :last-child", "the score": ".huge", "the line under it": ".score-under", "the ums": ".score-ums", "the fact": ".score-facts .score-fact", "the way in": "[data-glance-door]" };
const look = (page) => page.evaluate((PIECES) => {
  const wrong = [], boxes = {};
  for (const [name, at] of Object.entries(PIECES)) {
    const all = [...document.querySelectorAll(at)];
    if (!all.length) { wrong.push(`${name}: not on the page`); continue; }
    for (const e of all) {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      let o = 1; for (let p = e; p; p = p.parentElement) { const c = getComputedStyle(p); o *= Number(c.opacity); if (p !== e && p.closest(".score") && c.transform !== "none" && !p.closest(".score-him")) wrong.push(`${name}: moved (${c.transform})`); }
      if (cs.visibility === "hidden" || o < 0.99 || r.width < 4 || r.height < 4 || r.bottom > innerHeight || r.top < 0) wrong.push(`${name}: not to be seen (${cs.visibility}, ${o}, ${Math.round(r.width)} by ${Math.round(r.height)} at ${Math.round(r.top)})`);
    }
    const r = all[0].getBoundingClientRect(), l = all.at(-1).getBoundingClientRect();
    boxes[name] = { x: Math.floor(r.left), y: Math.floor(r.top), width: Math.ceil(l.right - r.left) + 1, height: Math.ceil(Math.max(r.bottom, l.bottom) - r.top) + 1 };
  }
  const score = document.querySelector(".score"), moving = (score?.getAnimations({ subtree: true }) ?? []).filter((a) => !a.effect?.target?.closest?.(".demos") && a.playState !== "finished");
  for (const a of moving) wrong.push(`something still moves it: ${a.animationName ?? a.transitionProperty ?? a.id} on ${a.effect.target.className}`);
  if (!score?.hasAttribute("data-done")) wrong.push("it does not say that it is done");
  return { wrong, boxes };
}, PIECES);
/** How much of one picture is not the other: the edge of a thing that has moved is drawn a hair softer, and that is not a piece missing. */
const differs = (page, a, b) => page.evaluate(async (two) => {
  const [x, y] = await Promise.all(two.map(async (data) => { const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), c = new OffscreenCanvas(im.width, im.height).getContext("2d"); c.drawImage(im, 0, 0); return c.getImageData(0, 0, im.width, im.height); }));
  if (x.width !== y.width || x.height !== y.height) return 1;
  let n = 0;
  for (let i = 0; i < x.data.length; i += 4) if (Math.max(Math.abs(x.data[i] - y.data[i]), Math.abs(x.data[i + 1] - y.data[i + 1]), Math.abs(x.data[i + 2] - y.data[i + 2])) > 110) n++;
  return n / (x.data.length / 4);
}, [a.toString("base64"), b.toString("base64")]);
const SAME = 0.008;
const isOn = (page) => page.evaluate(() => { const k = document.querySelector(".flow .shelf > .key"); return !!k && k.getAttribute("aria-disabled") !== "true" && /Continue/.test(k.textContent); }).catch(() => false);
const WHERE = `${BASE}/workbench/results?of=score`;

const { chromium } = await playwright(), browser = await chromium.launch(LAUNCH);
/* as it is with no show at all, which is what every one of them has to end as */
const calm = await phone(browser, { reduce: true, set: { "ethos.prefs": JSON.stringify({ theme: "light", reducedMotion: true, skipIntros: true, haptics: false }) } });
await calm.page.goto(WHERE, { waitUntil: "domcontentloaded" });
for (let i = 0; i < 240 && !(await isOn(calm.page)); i++) await sleep(250);
await sleep(900);
const { boxes, wrong: off } = await look(calm.page), is = {};
if (off.length) { console.log(`It is not whole even with no motion: ${off.join("; ")}`); await calm.page.screenshot({ path: `${DIR}calm.png` }); process.exit(1); }
for (const [name, clip] of Object.entries(boxes)) is[name] = await calm.page.screenshot({ clip });
await calm.page.screenshot({ path: `${DIR}calm.png` });
await calm.context.close();

const bad = [];
/* a page with nothing on it, to hold two pictures against each other */
const ruler = await browser.newPage();
let next = 0, taken = 0;
async function runs() {
  while (next < TIMES) {
    const n = ++next, stuck = n % 2 === 0;
    const { context, page } = await phone(browser, {});
    try {
      await context.addInitScript(slow, SLOWER);
      const cdp = await context.newCDPSession(page);
      await cdp.send("Animation.enable");
      /* a dev server that is building something else makes everybody wait */
      for (let go = 1; ; go++) try { await page.goto(WHERE, { waitUntil: "domcontentloaded" }); break; } catch (e) { if (go === 4) throw e; await sleep(4000); }
      await cdp.send("Animation.setPlaybackRate", { playbackRate: stuck ? 0 : 1 / SLOWER });
      const until = Date.now() + 150_000;
      while (!(await isOn(page)) && Date.now() < until) { await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 40 }).then(() => taken++).catch(() => {}); }
      const { wrong } = await look(page);
      const whole = await page.screenshot({ path: `${DIR}${String(n).padStart(2, "0")}${stuck ? "-stuck" : ""}.png` });
      /* what stands still is the same picture whatever became of the show */
      for (const [name, clip] of Object.entries(boxes)) { const got = await page.screenshot({ clip }), by = got.equals(is[name]) ? 0 : await differs(ruler, got, is[name]); if (by > SAME) { wrong.push(`${name}: not the picture it is with no show, by ${(by * 100).toFixed(1)} in a hundred`); writeFileSync(`${DIR}${n}-${name.replace(/ /g, "-")}.png`, got); } }
      if (!whole.length) wrong.push("no picture");
      bad.push(...wrong.map((w) => `${n}${stuck ? " (nothing ever moved)" : ""}: ${w}`));
      console.log(`${wrong.length ? "MISSING" : "whole"}  ${n} of ${TIMES}${stuck ? ", nothing ever moved" : ""}${wrong.length ? `: ${wrong.join("; ")}` : ""}`);
    } catch (e) { bad.push(`${n}: ${e.message.split("\n")[0]}`); console.log(`FAILED  ${n}: ${e.message.split("\n")[0]}`); }
    await context.close().catch(() => {});
  }
}
await Promise.all(Array.from({ length: Math.min(AT_ONCE, TIMES) }, runs));
await browser.close();
console.log(bad.length ? `${bad.length} things missing, in ${TIMES} goes.` : `Whole, ${TIMES} times in a row, with ${taken} pictures taken while it came. ${DIR}`);
process.exit(bad.length ? 1 : 0);
