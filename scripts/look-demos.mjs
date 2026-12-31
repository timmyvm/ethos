/**
 * Demos himself, on his own bench (app/workbench/pictures), light and dark: every pose
 * alive, each way he answers a press, the first picture of each of the five skills, and all
 * of his tail with the sheet it opens. The pages he is on have cameras of their own, and the
 * man with the pen has scripts/look-room.mjs.
 *
 *   npx next dev -p 3123      (as scripts/peek.mjs says)
 *   node scripts/look-demos.mjs                       all of it, 393x852
 *   node scripts/look-demos.mjs pressed tail --size 320x568 --theme dark --dir /tmp/x
 *
 *   poses     all of him, small, breathing
 *   worn      all of him with everything on that can be on at once, twice
 *   rooms     the four he has for the games that are a room: round the door, out of it, across the table, in the glass
 *   eyes      a blink, half and whole; and his eyes shutting to listen with nothing else of him moving
 *   pressed   down, up, the ear, the laugh, one too many; asleep; found counting
 *   skills    how each of the five ends
 *   tail      none, a day, a run with a day off in it, two bands and a year; and the sheet, with a stripe pressed and a day inside a band
 *   day       the page of the day itself: thirty days in its booth, four weeks being woven, and a finger on it
 *
 * It leaves with 1 where a press is not met with what it should be, a stripe does not say its
 * day, something is wider than the phone, or a page threw.
 */
import { mkdirSync } from "node:fs";
import { LAUNCH, phone, playwright, sheet, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(`--${name}`); return i < 0 ? d : argv.splice(i, 2)[1]; };
const DIR = String(flag("dir", process.env.LOOK_OUT ?? "/tmp/look-demos")).replace(/\/?$/, "/");
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light,dark")).split(",");
mkdirSync(DIR, { recursive: true });

let bad = 0;
const shots = [];
const ok = (what, good, detail = "") => { if (!good) bad++; console.log(`${good ? "PASS" : "FAIL"}  ${what}${detail && !good ? `  (${detail})` : ""}`); };
const BENCH = "/workbench/pictures";

/* A finger on his nose. He is one drawing, and `d-hit` is where he can be pressed. */
const him = (page) => page.evaluate(() => { const b = [...document.querySelectorAll(".demos")].at(-1).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.45 }; });
const does = (page) => page.evaluate(() => { const d = [...document.querySelectorAll(".demos")].at(-1).dataset; return { poke: d.poke, see: d.see, pressed: "pressed" in d }; });

const SCENES = {
  async poses({ go, shot }) { await go("?show=poses&size=82", "[data-pose=leaning]"); await shot("poses"); },

  async worn({ go, shot }) {
    for (const [name, on] of [["one", "hat,glasses,scarf"], ["two", "beanie,moustache,phones,bowtie"]]) { await go(`?show=poses&size=82&wears=${on}`, "[data-pose=leaning]"); await shot(name); }
  },

  async rooms({ go, shot }) {
    for (const pose of ["roundthedoor", "bargesin", "attable", "attablelistens", "buried", "buriedlooks"]) { await go(`?show=one&pose=${pose}`); await shot(pose); }
  },

  async eyes({ page, at, go, shot }) {
    await go("?show=one&pose=neutral");
    /* each frame of a blink is a drawing of its own, so each can be stood still and looked at */
    for (const lid of ["half", "shut"]) {
      await page.addStyleTag({ content: `.demos .d-lid { visibility: hidden !important; animation: none !important } .demos .d-${lid} { visibility: visible !important }` });
      await shot(lid);
    }
    await go("?show=turns&poses=attable,attablelistens");
    const body = () => page.evaluate(() => document.querySelector(".demos .d-in").getAnimations().length);
    await page.locator(".on-key > button.key").click();
    await sleep(40);
    ok(`${at}: he shuts his eyes to listen, and nothing else of him moves`, (await body()) === 0);
    await sleep(300);
    ok(`${at}: and they are shut`, await page.evaluate(() => document.querySelector(".demos").dataset.pose) === "attablelistens");
    await shot("listens");
  },

  async pressed({ page, at, go, shot }) {
    await go("?show=one&pose=neutral");
    const nose = await him(page);
    await page.mouse.move(nose.x, nose.y);
    await page.mouse.down();
    await sleep(60);
    const under = await does(page);
    ok(`${at}: down under the finger, with his eyes on it`, under.pressed && under.see === "look", JSON.stringify(under));
    await shot("down");
    await page.mouse.up();
    /* one after another in one go, and a picture only of the last: he forgets, and a picture takes as long as a press */
    for (const [n, wants] of [[2, "ear"], [3, "laugh"], [5, "cross"]]) {
      await go("?show=one&pose=neutral");
      for (let i = 0; i < n; i++) { if (i) await sleep(230); await page.mouse.click(nose.x, nose.y, { delay: 95 }); }
      await sleep(90);
      const met = await does(page);
      ok(`${at}: pressed ${n} times, ${wants}`, met.poke === wants, JSON.stringify(met));
      await shot(wants);
    }
    for (const [pose, wants, ms] of [["asleep", "peep", 90], ["count", "caught", 420]]) {
      await go(`?show=one&pose=${pose}`);
      const p = await him(page);
      await page.mouse.click(p.x, p.y + (pose === "asleep" ? 40 : 0), { delay: 60 });
      await sleep(ms);
      const met = await does(page);
      ok(`${at}: ${pose}, ${wants}`, met.see === wants, JSON.stringify(met));
      await shot(pose);
    }
  },

  async skills({ go, shot }) {
    for (const skill of ["fillers", "pause", "repairs", "pace", "range"]) { await go(`?show=skill&skill=${skill}`); await sleep(3300); await shot(skill); }
  },

  async tail({ page, at, go, shot }) {
    for (const [name, q] of [["none", "days=0"], ["one", "days=1"], ["run", "days=12&off=5&kept=8&open=1"], ["woven", "days=71"], ["year", "days=365"]]) { await go(`?show=tail&${q}`, ".tail-lies"); await shot(`strip-${name}`); }
    await go("?show=tail&days=26&off=5&best=41&sheet=1", ".tail-whole");
    const said = () => page.locator(".tail-says").innerText();
    const today = await said();
    const b = await page.locator(".tail-whole").boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + 14);
    await sleep(260);
    const then = await said();
    ok(`${at}: a stripe that is pressed says its day`, /^Today/.test(today) && /^(\w{3} \d+ \w{3}|\d+ \w{3} \d{4}), /.test(then) && then !== today, JSON.stringify([today, then]));
    ok(`${at}: and he looks at it`, (await does(page)).see === "look");
    await shot("sheet");
    /* four weeks that are woven are gone through a day at a time, like any others */
    await go("?show=tail&days=71&sheet=1", ".tail-whole");
    const band = await page.evaluate(() => { const p = document.querySelectorAll('.tail-all [data-t="thread"]')[1].getBoundingClientRect(); return [p.left + p.width / 2, p.top + p.height / 2]; });
    const days = [];
    for (const dy of [-6, 0, 6]) { await page.mouse.click(band[0], band[1] + dy); await sleep(120); days.push(await said()); }
    ok(`${at}: three places in one band are three days`, new Set(days).size === 3, JSON.stringify(days));
    ok(`${at}: and the rest of the tail steps back`, await page.evaluate(() => getComputedStyle(document.querySelector(".tail-all")).opacity) === "0.7");
    await shot("band");
  },

  async day({ page, at, go, shot }) {
    await go("?show=day&days=30", "[data-streak-moment]");
    await sleep(2700);
    await shot("thirty");
    const gold = await page.evaluate(() => { const p = document.querySelector('.d-tail [data-t="tip"]').getBoundingClientRect(); return [p.left + p.width / 2, p.top + p.height / 2]; });
    const lies = () => page.evaluate(() => document.querySelector('.d-tail [data-t="out"]').getAttribute("d"));
    const before = await lies();
    await page.mouse.move(...gold);
    await page.mouse.down();
    await sleep(50);
    ok(`${at}: a finger on his tail moves it at once`, (await lies()) !== before);
    await page.mouse.up();
    await sleep(700);
    ok(`${at}: and it lies as it did`, (await lies()) === before);
    await go("?show=day&days=28", "[data-streak-moment]");
    const bands = () => page.evaluate(() => (document.querySelector('.d-tail [data-t="gold"]').getAttribute("d").match(/Z/g) ?? []).length);
    await page.waitForFunction(() => (document.querySelector('.d-tail [data-t="gold"]').getAttribute("d").match(/Z/g) ?? []).length === 28, null, { timeout: 6000 });
    await shot("full");
    await page.waitForFunction(() => { const p = document.querySelector("[data-streak-moment] .tip"); return p && getComputedStyle(p).visibility === "visible" && /woven/.test(p.innerText); }, null, { timeout: 6000 });
    ok(`${at}: four weeks are one band by the time he says so`, (await bands()) === 1);
    await sleep(500);
    await shot("woven");
  },
};
const names = argv.length ? argv : Object.keys(SCENES);
for (const n of names) if (!SCENES[n]) { console.log(`no scene ${n}: ${Object.keys(SCENES).join(" ")}`); process.exit(1); }

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
for (const [w, h] of SIZES) for (const theme of THEMES) {
  const { context, page, said } = await phone(browser, { w, h, theme });
  for (const name of names) {
    const at = `${name} ${w}x${h} ${theme}`;
    const shot = async (what) => { const file = `${DIR}${name}-${what}-${w}x${h}-${theme}.png`; await page.screenshot({ path: file }); shots.push({ file, name: `${what} ${w} ${theme}` }); };
    const go = async (q, ready = ".d-hit") => { await wake(page, BENCH + q, said, ready); await sleep(700); };
    try { await SCENES[name]({ page, at, go, shot }); }
    catch (e) { ok(`${at}: every page came`, false, e.message.split("\n")[0]); await shot("stuck").catch(() => {}); }
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`${at}: no wider than the phone`, wide <= 0, `${wide} over`);
  }
  for (const x of new Set(said)) if (/^THREW/.test(x)) ok(`${w}x${h} ${theme}: nothing threw`, false, x);
  await context.close();
}
await sheet(browser, shots, `${DIR}demos.png`, 10);
await browser.close();
console.log(`${DIR}demos.png  (${shots.length} pictures)\n${bad ? `${bad} to fix` : "every check passed"}`);
process.exit(bad ? 1 : 0);
