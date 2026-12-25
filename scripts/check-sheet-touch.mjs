/**
 * A finger on a sheet (components/ui/Overlay.tsx, lib/sheet-gesture.ts), with real touches: the
 * browser's own pan takes a touch and cancels the pointer, which no made up event ever meets.
 *
 * Every case is a fresh sheet on the bench (/workbench/feel?part=sheet), which has on it everything
 * a finger can meet: words, a line that is scrubbed sideways, rows, somewhere to type, two keys at
 * its foot, and a second sheet over it. Then the long sheets of the app itself. What it holds:
 *
 *  - nothing scrolled: a pull down from anywhere closes it, a pull up scrolls, a tap that wobbles
 *    is a tap, a short slow pull springs home and presses nothing, the line is scrubbed sideways,
 *    and a field keeps its own finger;
 *  - scrolled down (25 Dec, "I got thrown out every single time I wanted to go back up to my
 *    words"): a pull back up to the top ends there. However hard it was flicked and however far the
 *    finger goes on, the sheet does not move a pixel and what is in it gives 12 at the most; the
 *    next pull closes it, and so does one on its handle; and it runs back down in the same touch;
 *  - let go before the top it glides, slows as an iPhone's does, and a touch on it stops it and
 *    presses nothing, while the keys at the foot still answer;
 *  - the first reading of a touch, which an iPhone settles the whole of it by, may be level, still
 *    or a hair sideways, and it is a pull all the same;
 *  - a second finger, a finger that stands still before it lifts, a sheet caught on its way home,
 *    and Escape in the middle of a pull;
 *  - a small sheet over a big one goes alone;
 *  - less motion changes none of it.
 *
 *   npx next dev -p 3123      (as for scripts/peek.mjs)
 *   node scripts/check-sheet-touch.mjs              PART=2 for one of the five; SIZE=320x568
 */
import { json, analyzeBody } from "./look-fixtures.mjs";
import { LAUNCH, open, phone, playwright, sleep, wake } from "./phone.mjs";

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const [W, H] = (process.env.SIZE ?? "375x667").split("x").map(Number), PART = Number(process.env.PART ?? 0);
const started = Date.now(), findings = [];
const ok = (name, pass, detail = "") => { findings.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };

const SHEET = '[role="dialog"]', BODY = `${SHEET} [data-sheet-scroll]`, at = (what) => `${SHEET} [data-bench="${what}"]`;
/** How far what is in the sheet may be shown past its top. */
const GIVE = 12;

/** Every frame: where the finger is, how far down the words are, where the sheet is, and how far its words are past their edge. */
function watch(sel) {
  const frames = [], panel = [...document.querySelectorAll('[role="dialog"] > div')].at(-1), body = panel?.querySelector(sel.replace(/^\[role="dialog"\] /, ""));
  let on = true;
  const look = () => {
    if (!on) return;
    const give = body?.firstElementChild ? getComputedStyle(body.firstElementChild).translate : "none";
    frames.push({ t: performance.now(), touching: window.__touching, y: window.__y, top: body?.isConnected ? body.scrollTop : null, sheet: panel?.isConnected ? new DOMMatrixReadOnly(getComputedStyle(panel).transform).m42 : null, give: give === "none" ? 0 : parseFloat(give.split(" ")[1] ?? "0") });
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  window.__stop = () => { on = false; return frames; };
}

/** A phone with one finger, two if need be, and the page's own word for what became of them. */
async function hand(w, h, opts = {}) {
  const { context, page } = await phone(browser, { w, h, insets: false, ...opts });
  await context.addInitScript(() => {
    window.__cancelled = 0; window.__touching = false; window.__y = null;
    addEventListener("pointercancel", () => { window.__cancelled++; }, true);
    addEventListener("touchstart", (e) => { window.__touching = true; window.__y = e.touches[0]?.clientY ?? null; }, { capture: true, passive: true });
    addEventListener("touchmove", (e) => { if (e.touches[0]) window.__y = e.touches[0].clientY; }, { capture: true, passive: true });
    addEventListener("touchend", (e) => { if (!e.touches.length) window.__touching = false; }, { capture: true, passive: true });
  });
  /* a stylesheet somebody is saving this minute is not the sheet's doing */
  page.on("pageerror", (e) => { if (!/No link element found for chunk|ChunkLoad/.test(e.message)) ok(`the page threw: ${e.message.slice(0, 160)}`, false); });
  const cdp = await context.newCDPSession(page);
  const send = (type, points = []) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y, id = 1]) => ({ x, y, id, radiusX: 4, radiusY: 4, force: 1 })) });
  /** The finger goes from one place to another, moved by the clock, and is still down. */
  async function go([x0, y0], [x1, y1], speed = 800) {
    const T = (Math.hypot(x1 - x0, y1 - y0) / speed) * 1000, t0 = Date.now();
    for (;;) {
      await sleep(12);
      const u = Math.min(1, (Date.now() - t0) / T);
      await send("touchMove", [[x0 + (x1 - x0) * u, y0 + (y1 - y0) * u]]);
      if (u >= 1) return [x1, y1];
    }
  }
  /** Down, along, and up again. */
  async function swipe([x, y], dx, dy, speed = 800, hold = 16) {
    await send("touchStart", [[x, y]]);
    await go([x, y], [x + dx, y + dy], speed);
    if (hold) await sleep(hold);
    await send("touchEnd");
  }
  const isOpen = async () => (await page.locator(SHEET).count()) > 0;
  const top = () => page.evaluate((s) => { const b = [...document.querySelectorAll(s)].at(-1); return b ? { top: b.scrollTop, max: b.scrollHeight - b.clientHeight } : null; }, BODY);
  const sheetAt = () => page.evaluate(() => { const p = [...document.querySelectorAll('[role="dialog"] > div')].at(-1); return p ? new DOMMatrixReadOnly(getComputedStyle(p).transform).m42 : null; });
  const scrollTo = async (y) => { await page.evaluate(([s, y]) => { [...document.querySelectorAll(s)].at(-1).scrollTop = y; }, [BODY, y]); await sleep(160); };
  /** The middle of something, or the part of it that is on the screen. */
  const middle = (sel) => page.evaluate((sel) => { const el = [...document.querySelectorAll(sel)].at(-1), r = el.getBoundingClientRect(), b = el.closest("[data-sheet-scroll]")?.getBoundingClientRect(); const [a, z] = [Math.max(r.top, (b?.top ?? 0) + 6), Math.min(r.bottom, (b?.bottom ?? innerHeight) - 6)]; return [Math.round(r.left + Math.min(60, r.width / 2)), Math.round((a + z) / 2)]; }, sel);
  /** High in what scrolls, so a pull has the most room under it. */
  const inside = () => page.evaluate((s) => { const r = [...document.querySelectorAll(s)].at(-1).getBoundingClientRect(); return [Math.round(r.left + 60), Math.round(r.top + 40)]; }, BODY);
  const record = () => page.evaluate(watch, BODY), stop = () => page.evaluate(() => window.__stop());
  return { context, page, send, go, swipe, isOpen, top, sheetAt, scrollTo, middle, inside, record, stop };
}

/** A fresh one, at rest. */
async function sheet(p) {
  if (!p.there) { p.there = await wake(p.page, "/workbench/feel?part=sheet", [], '[data-bench="open"]'); }
  while (await p.isOpen()) { await p.page.keyboard.press("Escape"); await sleep(420); }
  await p.page.evaluate(() => { document.querySelector('[data-bench="open"]').click(); window.__cancelled = 0; });
  await p.page.waitForSelector(BODY, { timeout: 8000 });
  await sleep(620);
}
const pressed = (p) => p.page.locator('[data-bench="pressed"]').textContent();
const most = (frames, what) => Math.max(0, ...frames.map((f) => f[what] ?? 0));
/** The first reading of a touch as an iPhone makes it, sent straight at what is under the finger. */
const firstReading = (page, [x, y], dx, dy) => page.evaluate(([x, y, dx, dy]) => {
  const target = document.elementFromPoint(x, y), t = new Touch({ identifier: 1, target, clientX: x + dx, clientY: y + dy });
  const e = new TouchEvent("touchmove", { touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true, cancelable: true });
  target.dispatchEvent(e);
  return e.defaultPrevented;
}, [x, y, dx, dy]);

/* ---- 1. nothing scrolled */
async function rest() {
  const p = await hand(W, H), { page, send, swipe, isOpen, sheetAt } = p;
  for (const [name, sel] of [["handle", `${SHEET} .grab`], ["name", `${SHEET} h2`], ["words", at("words")], ["line", `${SHEET} .play-line`], ["third row", at("row-3")], ["key", at("key")], ["quiet words under it", at("quiet")]]) {
    await sheet(p);
    const from = await p.middle(sel);
    await swipe(from, 0, H - 4 - from[1]);
    await sleep(700);
    ok(`at rest: a pull down from the ${name} closes it`, !(await isOpen()), `from ${from[1]} of ${H}`);
  }
  await sheet(p);
  await swipe(await p.middle(at("row-3")), 0, -160);
  await sleep(500);
  ok("at rest: a pull up scrolls it, and it is the browser that does", (await p.top()).top > 40 && (await page.evaluate(() => window.__cancelled)) > 0 && Math.abs(await sheetAt()) < 0.5);
  await sheet(p);
  { const [x, y] = await p.middle(at("key")); await send("touchStart", [[x, y]]); await sleep(30); await send("touchMove", [[x + 1, y + 2]]); await sleep(30); await send("touchEnd"); await sleep(300); ok("a tap on its key that wobbles by 2 presses it", (await pressed(p)) === "key"); }
  await sheet(p);
  await swipe(await p.middle(at("key")), 0, 30, 300);
  await sleep(700);
  ok("a slow pull of 30 on its key springs home and presses nothing", (await isOpen()) && (await pressed(p)) === "" && Math.abs(await sheetAt()) < 1);
  await sheet(p);
  { const [x, y] = await p.middle(`${SHEET} .play-line`); await p.record(); await swipe([x, y], 120, 18, 500); const f = await p.stop(); ok("sideways on the line is the line’s, drifting or not", (await isOpen()) && most(f, "sheet") < 0.5 && Number(await page.getAttribute(`${SHEET} .play-line`, "aria-valuenow")) > 0); }
  await sheet(p);
  await p.scrollTo(9999);
  await swipe(await p.middle(at("field")), 0, 90, 600);
  await sleep(500);
  ok("a finger that begins on a field is the field’s", (await isOpen()) && Math.abs(await sheetAt()) < 0.5);
  await p.context.close();
}

/* ---- 2. scrolled down */
async function scrolled(reduce = false) {
  const p = await hand(W, H, { reduce }), { page, send, go, swipe, isOpen, sheetAt } = p, less = reduce ? "less motion: " : "";
  /* how far down, how fast, and how long the finger stands before it lifts */
  for (const [name, down, speed, hold] of [["a slow pull from 60 down", 60, 500, 120], ["a quick pull from 200 down", 200, 1200, 16], ["a flick from 200 down", 200, 3200, 0]]) {
    await sheet(p);
    await p.scrollTo(down);
    const from = await p.inside();
    await p.record();
    await swipe(from, 0, H - 4 - from[1], speed, hold);
    await sleep(700);
    const f = await p.stop(), end = await p.top();
    ok(`${less}${name} and on to the foot of the phone ends at the top: the sheet stands still`, (await isOpen()) && most(f, "sheet") < 0.5 && end?.top <= 0.5, `the sheet moved ${most(f, "sheet").toFixed(1)}, ${Math.round(end?.top ?? -1)} left to scroll`);
    ok(`${less}${name}: what is in it gives ${GIVE} at the most and comes home`, most(f, "give") <= GIVE + 0.01 && most(f, "give") > 1 && Math.abs(f.at(-1).give) < 0.3, `gave ${most(f, "give").toFixed(1)}`);
    const again = await p.inside();
    await swipe(again, 0, H - 4 - again[1], 900);
    await sleep(700);
    ok(`${less}and the next pull closes it`, !(await isOpen()));
  }
  await sheet(p);
  await p.scrollTo(400);
  { const from = await p.middle(`${SHEET} .grab`); await swipe(from, 0, H - 4 - from[1]); await sleep(700); ok(`${less}scrolled a long way down, a pull on its handle closes it`, !(await isOpen())); }
  if (reduce) return p.context.close();
  await sheet(p);
  await p.scrollTo(80);
  {
    const [x, y] = await p.inside();
    await p.record();
    await send("touchStart", [[x, y]]);
    await go([x, y], [x, y + 200], 700);
    await go([x, y + 200], [x, y + 20], 700);
    await sleep(60);
    const now = await p.top();
    await send("touchEnd");
    const f = await p.stop();
    ok("back up in the same touch, its words come to rest and then scroll down again", now.top > 40 && most(f, "sheet") < 0.5, `${Math.round(now.top)} down again`);
  }
  await sheet(p);
  await p.scrollTo(120);
  await swipe(await p.inside(), 0, -110);
  await sleep(500);
  ok("up first is the browser’s own scroll", (await p.top()).top > 140 && (await page.evaluate(() => window.__cancelled)) > 0);
  await sheet(p);
  await p.scrollTo(120);
  { const b = await p.middle(at("row-4")); await send("touchStart", [b]); await sleep(30); await send("touchMove", [[b[0] + 1, b[1] + 2]]); await sleep(30); await send("touchEnd"); await sleep(300); ok("a tap on a row in it that wobbles by 2 presses the row", (await pressed(p)) === "row-4" && Math.abs((await p.top()).top - 120) < 1); }
  await sheet(p);
  await p.scrollTo(200);
  { const [x, y] = await p.inside(); await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i < 10; i++) { await page.mouse.move(x + 20, y + i * 12); await sleep(16); } const moved = await sheetAt(); await page.mouse.up(); await page.mouse.wheel(0, -60); await sleep(400); ok("a mouse never pulls it from there, and the wheel scrolls it", Math.abs(moved) < 0.5 && (await p.top()).top < 180); }
  await p.context.close();
}

/* ---- 3. let go on the way */
async function glides() {
  const p = await hand(W, H), { page, send, swipe, isOpen } = p;
  await sheet(p);
  await p.scrollTo(700);
  {
    await p.record();
    await swipe(await p.inside(), 0, 90, 700, 0);
    await sleep(1500);
    const f = await p.stop(), after = f.slice(f.findLastIndex((x) => x.touching) + 1), t0 = after[0].t, y = (ms) => after.find((x) => x.t - t0 >= ms)?.top ?? after.at(-1).top;
    const [v1, v2] = [(y(0) - y(120)) / 0.12, (y(200) - y(320)) / 0.12];
    ok("let go on the way it glides on, and slows as an iPhone’s does", y(0) - after.at(-1).top > 30 && v2 / v1 > 0.5 && v2 / v1 < 0.86, `${Math.round(v1)} a second, then ${Math.round(v2)} a fifth of a second on`);
    ok("and the sheet stands still for all of it", most(f, "sheet") < 0.5 && (await isOpen()));
  }
  await sheet(p);
  await p.scrollTo(700);
  {
    await swipe(await p.inside(), 0, 120, 1100, 0);
    await sleep(90);
    const b = await p.inside();
    await send("touchStart", [b]);
    const caught = (await p.top()).top;
    await sleep(40);
    await send("touchEnd");
    await sleep(400);
    ok("a touch on it stops it where it is, and presses nothing", Math.abs((await p.top()).top - caught) < 2 && (await pressed(p)) === "");
  }
  await sheet(p);
  await p.scrollTo(700);
  {
    await swipe(await p.inside(), 0, 120, 1100, 0);
    await sleep(90);
    const b = await p.middle(at("key"));
    await send("touchStart", [b]); await sleep(40); await send("touchEnd"); await sleep(300);
    ok("a tap on the key under it, while it glides, presses the key", (await pressed(p)) === "key");
  }
  await sheet(p);
  await p.scrollTo(300);
  { await swipe(await p.inside(), 0, 60, 700, 380); const rest = (await p.top()).top; await sleep(500); ok("a finger that stands still before it lifts throws nothing", Math.abs((await p.top()).top - rest) < 1); }
  await p.context.close();
}

/* ---- 4. what an iPhone reads, two fingers, and a sheet on the move */
async function edges() {
  const p = await hand(W, H), { page, send, go, swipe, isOpen, sheetAt } = p;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 0]]) {
    await sheet(p);
    const [x, y] = await p.inside();
    await send("touchStart", [[x, y]]);
    await sleep(16);
    const held = await firstReading(page, [x, y], dx, dy);
    await go([x + dx, y + dy], [x, H - 6], 800);
    await send("touchEnd");
    await sleep(700);
    ok(`at rest: a first reading of (${dx}, ${dy}) and then down is a pull, and closes it`, held && !(await isOpen()));
  }
  await sheet(p);
  { const [x, y] = await p.middle(at("row-3")); await send("touchStart", [[x, y]]); await sleep(16); await firstReading(page, [x, y], 1, 0); await go([x + 1, y], [x, y - 140], 500); await send("touchEnd"); await sleep(500); ok("at rest: a level first reading and then up scrolls it", (await p.top()).top > 60 && Math.abs(await sheetAt()) < 0.5); }
  await sheet(p);
  { const [x, y] = await p.middle(`${SHEET} .play-line`); await send("touchStart", [[x, y]]); await sleep(16); await firstReading(page, [x, y], 1, 0); await go([x + 1, y], [x, H - 6], 800); await send("touchEnd"); await sleep(700); ok("on the line, a hair sideways and then down is a pull", !(await isOpen())); }
  for (const first of ["second", "first"]) {
    await sheet(p);
    const [x, y] = await p.middle(`${SHEET} h2`);
    await send("touchStart", [[x, y]]);
    await go([x, y], [x, y + 130], 600);
    const mid = await sheetAt();
    await send("touchStart", [[x, y + 130, 1], [200, 200, 2]]); await sleep(60);
    await send("touchEnd", first === "second" ? [[x, y + 130, 1]] : [[200, 200, 2]]); await sleep(60);
    await send("touchEnd"); await sleep(900);
    ok(`two fingers, and the ${first} lifts first: the sheet is not left half way`, mid > 60 && (!(await isOpen()) || (Math.abs(await sheetAt()) < 1 && (await page.locator(`${SHEET} > div`).getAttribute("data-dragging")) === null)));
  }
  await sheet(p);
  {
    const [x, y] = await p.inside();
    await swipe([x, y], 0, 130, 300, 120);
    await sleep(60);
    await p.record();
    await swipe([x, y + 90], 0, 60, 250, 60);
    const f = (await p.stop()).filter((q) => q.touching && q.sheet !== null);
    ok("caught on its way home it stays under the finger, with no flash to its rest", f[0].sheet > 5 && Math.min(...f.map((q) => q.sheet)) >= f[0].sheet - 1, `caught at ${Math.round(f[0].sheet)}`);
  }
  await sheet(p);
  { const [x, y] = await p.middle(`${SHEET} h2`); await send("touchStart", [[x, y]]); await go([x, y], [x, y + 90], 600); await page.keyboard.press("Escape"); await sleep(60); await send("touchEnd"); await sleep(700); ok("Escape in the middle of a pull takes it all the way", !(await isOpen())); }
  await sheet(p);
  await p.scrollTo(9999);
  await page.locator(at("more")).click();
  await page.waitForFunction(() => document.querySelectorAll('[role="dialog"]').length === 2);
  await sleep(700);
  {
    const both = () => page.evaluate(() => [...document.querySelectorAll('[role="dialog"] > div')].map((el) => Math.round(new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)));
    const [x, y] = await p.middle(`${SHEET} .grab`);
    await send("touchStart", [[x, y]]);
    await go([x, y], [x, y + 60], 500);
    await sleep(120);
    const [big, small] = await both();
    ok("a sheet over a sheet: the small one goes with the finger and the big one stands still", big === 0 && small > 35, `${big} and ${small}`);
    await go([x, y + 60], [x, y + 200], 1400);
    await send("touchEnd");
    await sleep(700);
    ok("and only the small one goes", (await page.locator(SHEET).count()) === 1 && (await both())[0] === 0);
  }
  await p.context.close();
}

/* ---- 5. the long ones of the app: the ones they were thrown out of */
async function theirs() {
  const door = async (page, name) => { await page.getByRole("button", { name }).first().click({ timeout: 9000 }); };
  const talk = async (page) => {
    await page.waitForSelector("[data-record=start]", { timeout: 60000 });
    for (let k = 0; k < 9 && !(await page.$("[data-record=stop]")); k++) { await page.evaluate(() => document.querySelector("[data-record=start]")?.click()); await sleep(900); }
    await sleep(3200);
    await page.evaluate(() => document.querySelector("[data-record=stop]").click());
    const way = page.getByRole("button", { name: /^(What made \d+|What I counted)$/ });
    await way.waitFor({ timeout: 25000 });
    await sleep(1500);
    await way.click();
  };
  for (const [name, path, go] of [
    ["what made a score", "/rep?lesson=the-cold-open&q=1", talk],
    ["Earned", "/you", (page) => door(page, /earned/i)],
    ["the lessons", "/you", (page) => door(page, /^Lessons/)],
    ["his tail", "/you", (page) => door(page, /days? in a row/)],
  ]) {
    const p = await hand(320, 568);
    await p.context.route("**/api/analyze", (route) => route.fulfill(json(analyzeBody)));
    try {
      await open(p.page, path);
      await sleep(900);
      await go(p.page);
      await p.page.waitForSelector(SHEET, { timeout: 9000 });
      await sleep(900);
    } catch (e) { ok(`${name}: its door was not found`, false, String(e.message).split("\n")[0].slice(0, 120)); await p.context.close(); continue; }
    /* the part of it that scrolls, whatever it is made of */
    const body = await p.page.evaluate(() => { const els = [...document.querySelectorAll('[role="dialog"] *')].filter((el) => el.scrollHeight - el.clientHeight > 40 && /auto|scroll/.test(getComputedStyle(el).overflowY)); els[0]?.setAttribute("data-long", ""); if (els[0]) els[0].scrollTop = Math.min(160, els[0].scrollHeight - els[0].clientHeight); const r = els[0]?.getBoundingClientRect(); return r ? { at: [Math.round(r.left + 40), Math.round(r.top + 40)], down: els[0].scrollTop } : null; });
    if (!body) { console.log(`  --  ${name} fits on the smallest phone: nothing of it scrolls`); await p.context.close(); continue; }
    await sleep(200);
    await p.page.evaluate(watch, `${SHEET} [data-long]`);
    await p.swipe(body.at, 0, 564 - body.at[1], 2600, 0);
    await sleep(800);
    const f = await p.stop();
    ok(`${name}: a flick back up from ${Math.round(body.down)} down ends at its top`, (await p.isOpen()) && most(f, "sheet") < 0.5 && f.at(-1).top <= 0.5 && most(f, "give") <= GIVE + 0.01, `the sheet moved ${most(f, "sheet").toFixed(1)}, gave ${most(f, "give").toFixed(1)}`);
    await p.context.close();
  }
}

for (const [n, part] of [[1, rest], [2, async () => { await scrolled(); await scrolled(true); }], [3, glides], [4, edges], [5, theirs]]) if (!PART || PART === n) await part();
await browser.close();
const failed = findings.filter((f) => !f).length;
console.log(`\n${findings.length - failed}/${findings.length} at ${W}x${H} in ${Math.round((Date.now() - started) / 1000)}s`);
process.exit(failed ? 1 : 0);
