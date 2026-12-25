/**
 * The look loop's camera for the practice interview (/interview): the door, the
 * frame opening out, every beat of the scene with a fake mic speaking, and the
 * ending, each size in both themes; what he says to somebody who says nothing; what
 * he says the second time; and the page with no mic.
 *
 *   node scripts/look-room.mjs                                393x852 and 320x568, a sheet of each
 *   node scripts/look-room.mjs --size 430x932 --theme dark --dir /somewhere
 *   node scripts/look-room.mjs --silent | --again | --denied | --reduce
 *
 * Pictures: --dir (LOOK_OUT, else /tmp/look-room/). It leaves with 1 when the page threw
 * or said an error, or a beat of the scene never came.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BASE, LAUNCH, phone, playwright, sleep } from "./phone.mjs";
import { writeRoomWavs } from "./room-wavs.mjs";

const argv = process.argv.slice(2);
const has = (name) => argv.includes(`--${name}`);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
const DIR = String(opt("dir", process.env.LOOK_OUT ?? "/tmp/look-room/")).replace(/\/?$/, "/");
const SIZES = opt("size", "393x852,320x568").split(",").map((s) => s.split("x").map(Number));
const THEMES = opt("theme", "light,dark").split(",");
mkdirSync(DIR, { recursive: true });
const wavs = writeRoomWavs(join(tmpdir(), "ethos-room-wavs"));
const { chromium } = await playwright();
const browser = await chromium.launch({ args: [...LAUNCH.args, `--use-file-for-fake-audio-capture=${has("silent") ? wavs.silent : wavs.speaking}`] });
const WALKED = JSON.stringify({ answers: { ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some" }, step: 14, done: true, start: "easy", walk: 4 });

const KIND = ["silent", "again", "denied"].filter(has).map((k) => `${k}-`).join("");
/* what he says in the middle, to somebody who spoke and to somebody who did not (lib/room-script.ts) */
const WHY = has("silent") ? "Take your time. I’ve got till five." : has("again") ? "I’ve got a pen. Look." : "Why would I need this pen?";

let bad = 0;
async function play({ w, h, theme }) {
  const { context, page, said } = await phone(browser, { w, h, theme, fresh: true, reduce: has("reduce"), set: { "ethos.welcomed": "x", "ethos.onboarding": WALKED } });
  if (has("denied")) await context.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("denied", "NotAllowedError"); }; });
  const shots = [];
  const shot = async (name) => { const f = `${DIR}room-${KIND}${name}-${w}x${h}-${theme}.png`; await page.screenshot({ path: f }); shots.push([name, f]); };
  const until = (fn, arg, timeout = 40_000) => page.waitForFunction(fn, arg, { timeout }).catch(() => said.push(`never: ${String(fn).slice(0, 90)}`));
  const onBeat = (b) => until((b) => document.querySelector("main.room")?.dataset.beat === b, b);
  const says = (line) => until((l) => document.querySelector(".room-bubble-text")?.textContent === l, line);
  /* a dev server mid-build is asked again */
  for (let i = 1; ; i++) {
    said.length = 0;
    await page.goto(`${BASE}/interview`, { waitUntil: "domcontentloaded" }).catch(() => {});
    if (await page.waitForFunction(() => { const k = document.querySelector("[data-room-enter]"); return !!k && Object.keys(k).some((x) => x.startsWith("__reactProps")); }, null, { timeout: 15_000 }).then(() => true, () => false)) break;
    if (i === 4) throw new Error("the door never woke");
  }
  await page.evaluate(() => document.fonts.ready);
  await sleep(2000);
  if (!has("again")) await shot("1-door");
  await page.locator("[data-room-enter]").tap();
  await sleep(170);
  if (!has("again")) await shot("2-stepping-in");
  const again = () => page.locator("[data-room-ending] .key").filter({ hasText: "Go again" });
  if (has("again")) {
    /* the first time round, as fast as it goes */
    for (const t of ["pitch", "answer"]) { await page.waitForSelector(`[data-room-turn="${t}"]`, { timeout: 40_000 }); await sleep(900); await page.locator("[data-room-turn] .key").tap(); }
    await onBeat("demos");
    await until(() => [...document.querySelectorAll("[data-room-ending] .key")].some((b) => b.textContent === "Go again" && b.getAttribute("aria-disabled") !== "true"));
    await again().tap();
  }
  await says("Sell me this pen.");
  await sleep(250);
  if (!has("again")) await shot("3-open");
  if (has("denied")) {
    /* it stops at the first turn there would have been */
    await page.waitForSelector("[data-mic-blocked]", { timeout: 20_000 }).catch(() => said.push("never: the page about the mic"));
    await sleep(900);
    await shot("4-blocked");
  } else {
    await page.waitForSelector("[data-room-turn]");
    await sleep(2600);
    await shot("4-your-turn");
    await onBeat("push");
    await sleep(1300);
    await shot("5-push");
    await says(WHY);
    await sleep(250);
    await shot("6-why");
    await onBeat("verdict");
    await says("I’m sorry, but you’re not who we’re looking for.");
    await sleep(300);
    await shot("7-verdict");
    await onBeat("demos");
    await sleep(1200);
    await shot("8-demos");
    await until(() => [...document.querySelectorAll("[data-room-demos] .bub")].every((b) => b.style.visibility !== "hidden"));
    await sleep(900);
    await shot("9-ending");
  }
  for (const s of new Set(said)) { bad++; console.log(`  ${s}`); }
  await context.close();
  return shots;
}

for (const [w, h] of SIZES) for (const theme of THEMES) {
  const shots = await play({ w, h, theme });
  const page = await browser.newPage({ viewport: { width: shots.length * 250 + 16, height: 700 }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${shots.length},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${shots.map(([n, f]) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(f).toString("base64")}"><figcaption style="padding:4px 0">${n}</figcaption></figure>`).join("")}`);
  await page.waitForTimeout(150);
  const sheet = `${DIR}room${KIND ? `-${KIND.slice(0, -1)}` : ""}-${w}x${h}-${theme}.png`;
  await page.screenshot({ path: sheet, fullPage: true });
  await page.close();
  console.log(sheet);
}
await browser.close();
process.exit(bad ? 1 : 0);
