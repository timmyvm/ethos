/**
 * Lite graphics (#412) under full: Today, the recorder before and during a
 * recording, the wait for its score, and Settings' Appearance, which says what
 * goes and why it is on. Two rows of pictures, and beside each what it costs the
 * phone: the layers that draw, and the memory they stand in at its own scale.
 *
 *   npx next dev -p 3123      (as scripts/peek.mjs says)
 *   node scripts/look-lite.mjs                              light and dark
 *   node scripts/look-lite.mjs --theme dark --size 320x568 --dir /tmp/s
 *
 * It is a gate too. Lite has to be what Appearance says it is: Demos holds still
 * where he would have moved, and video is never offered where it would have been.
 * And a key still goes down under a finger: lite was once "less motion", and took
 * the press off every key on every iPhone SE, XR and 11.
 */
import { mkdirSync } from "node:fs";
import * as F from "./look-fixtures.mjs";
import { LAUNCH, phone, playwright, sheet, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
const DIR = String(flag("dir", process.env.LOOK_OUT ?? "/tmp/look-lite")).replace(/\/?$/, "/");
const [W, H] = flag("size", "393x852").split("x").map(Number);
const SCALE = 3;
mkdirSync(DIR, { recursive: true });

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const shots = [];
let bad = 0;
const ok = (what, good, detail = "") => { if (!good) bad++; console.log(`${good ? "PASS" : "FAIL"}  ${what}${detail ? `  (${detail})` : ""}`); };

/** Layers that draw, and what they stand in. Read once the page has stopped arriving. */
async function cost(page) {
  const cdp = await page.context().newCDPSession(page);
  let tree = [];
  cdp.on("LayerTree.layerTreeDidChange", (e) => { if (e.layers) tree = e.layers; });
  await cdp.send("LayerTree.enable");
  /* a page that is still draws no frame and says nothing: one speck comes and goes, and the last answer is without it */
  await page.evaluate(() => new Promise((done) => { const i = document.createElement("i"); i.style.cssText = "position:fixed;width:1px;height:1px;will-change:transform"; document.body.append(i); requestAnimationFrame(() => requestAnimationFrame(() => { i.remove(); requestAnimationFrame(() => requestAnimationFrame(done)); })); }));
  await sleep(300);
  await cdp.detach();
  const drawn = tree.filter((l) => l.drawsContent);
  return `${drawn.length} layers, ${(drawn.reduce((n, l) => n + l.width * l.height * SCALE * SCALE * 4, 0) / 1e6).toFixed(1)} MB`;
}
const RECORD = 'main button[data-record="start"]:not([aria-disabled])', STOP = 'main button[data-record="stop"]';
/** Whether a key is lower while it is held than when it is not. */
async function goesDown(page, sel) {
  const el = page.locator(sel).first(), box = await el.boundingBox();
  const at = () => el.evaluate((n) => new DOMMatrix(getComputedStyle(n).transform).m42);
  const rest = await at();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await sleep(120);
  const held = await at();
  await page.mouse.move(4, 4);
  await page.mouse.up();
  return held - rest;
}

async function run(theme, lite) {
  const mode = lite ? "lite" : "full", seen = {};
  const { context, page, said } = await phone(browser, { w: W, h: H, theme, scale: SCALE, set: lite ? { "ethos.lite": "crash" } : {} });
  await context.route("**/api/analyze", async (r) => { await sleep(9000); await r.fulfill(F.json(F.analyzeBody)).catch(() => {}); });
  /** `still` is what has to be on the screen for it to be the picture it says it is. */
  const shot = async (name, still) => {
    const file = `${DIR}${name}-${mode}-${theme}.png`;
    const costs = await cost(page);
    await page.waitForSelector(still, { timeout: 20000 });
    await page.screenshot({ path: file });
    shots.push({ file, name: `${name}, ${mode}: ${costs}` });
    const says = await page.evaluate(() => document.documentElement.getAttribute("data-graphics"));
    if (says !== mode) ok(`${theme} ${mode}: ${name} is drawn ${mode}`, false, String(says));
  };
  const to = async (path, ready) => { if (!(await wake(page, path, said, ready))) throw new Error(`${path} never woke up`); };
  try {
    await to("/", "main [data-demos]");
    /* long enough for him to have done something of his own (components/demos/life.ts) */
    seen.idle = await page.waitForFunction(() => document.querySelector("main [data-idle]"), null, { timeout: 6000 }).then(() => true, () => false);
    await shot("today", "main [data-demos]");
    await to("/rep?lesson=the-cold-open&q=1", RECORD);
    await sleep(900);
    seen.camera = (await page.locator("main [data-camera]").count()) > 0;
    await shot("before", RECORD);
    await page.click(RECORD);
    await page.waitForSelector(STOP, { timeout: 30000 });
    await sleep(3000);
    await shot("recording", STOP);
    await page.click(STOP);
    await sleep(1600);
    await shot("waiting", "main [data-demos]");
    /* a switch that has not been read yet is busy */
    await to("/settings/appearance", "main [role=switch]:not([aria-busy])");
    await sleep(600);
    seen.row = (await page.locator("main .go-row", { hasText: "Lite graphics" }).innerText()).replace(/\s+/g, " ").trim();
    seen.on = (await page.getByRole("switch", { name: /Lite graphics/ }).getAttribute("aria-checked")) === "true";
    await shot("appearance", "main [role=radio][aria-checked=true]");
    seen.down = await goesDown(page, 'main [role=radio][aria-checked="false"]');
  } catch (e) { ok(`${theme} ${mode}: every screen came`, false, String(e.message ?? e).split("\n")[0]); }
  for (const s of new Set(said)) if (!/Invalid or unexpected token/.test(s)) console.log(`      ${theme} ${mode}: ${s}`);
  await context.close();
  return seen;
}

for (const theme of flag("theme", "light,dark").split(",")) {
  const full = await run(theme, false), lite = await run(theme, true);
  ok(`${theme}: Demos moves by himself, and in lite he holds still`, full.idle === true && lite.idle === false, `${full.idle}, ${lite.idle}`);
  ok(`${theme}: the camera is offered here, and in lite it is not`, full.camera === true && lite.camera === false, `${full.camera}, ${lite.camera}`);
  ok(`${theme}: Appearance says both, and why it came on by itself`, full.on === false && /No video, and Demos holds still, for (?:phone|device)s that struggle\./.test(full.row) && lite.on === true && /On because Ethos closed by itself on this (?:phone|device)\. No video, and Demos holds still\./.test(lite.row), lite.row);
  ok(`${theme}: a key goes down as far in lite as in full`, full.down > 0 && lite.down === full.down, `${full.down}, ${lite.down}`);
}
await sheet(browser, shots, `${DIR}lite.png`, 5);
await browser.close();
console.log(`\n${DIR}lite.png  (${shots.length} pictures)\n${bad ? `${bad} to fix` : "every check passed"}`);
process.exit(bad ? 1 : 0);
