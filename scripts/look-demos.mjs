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
 *   pressed   down, up, the ear, the laugh, one too many; asleep; found counting
 *   skills    how each of the five ends
 *   tail      none, a day, a run with a day off in it, a year; and the sheet, with a stripe pressed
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
    for (const [name, q] of [["none", "days=0"], ["one", "days=1"], ["run", "days=12&off=5&kept=8&open=1"], ["year", "days=365"]]) { await go(`?show=tail&${q}`, ".tail-lies"); await shot(`strip-${name}`); }
    await go("?show=tail&days=26&off=5&best=41&sheet=1", ".tail-whole");
    const said = () => page.locator(".tail-says").innerText();
    const today = await said();
    const b = await page.locator(".tail-whole").boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + 14);
    await sleep(260);
    const then = await said();
    ok(`${at}: a stripe that is pressed says its day`, /^Today/.test(today) && /^\w{3} \d+ \w{3}, /.test(then) && then !== today, JSON.stringify([today, then]));
    ok(`${at}: and he looks at it`, (await does(page)).see === "look");
    await shot("sheet");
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
