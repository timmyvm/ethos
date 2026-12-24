/**
 * Say it better (DECISIONS #507) in every state it has, as pictures side by side:
 * the page (app/say), one swap's sheet and its Undo, and today's few said out loud
 * (app/say/test), with Whisper's check stood in for.
 *
 *   npx next dev -p 3123      (as for scripts/peek.mjs)
 *   node scripts/look-say-it-better.mjs                      all of it, light, 393x852
 *   node scripts/look-say-it-better.mjs page test-walk       what starts with a name
 *   node scripts/look-say-it-better.mjs test --theme light,dark --size 320x568,430x932
 *
 * Pictures and one sheet of them all: --dir (default /tmp/look-say/).
 * Who is due what is look-fixtures.mjs `sayMode`. Taking one off and putting it back
 * is held by scripts/check-undo.mjs; You's row by look-you.mjs; a saved phrase said in
 * a recording by look-results.mjs.
 */
import { mkdirSync } from "node:fs";
import * as F from "./look-fixtures.mjs";
import { BASE, LAUNCH, phone, playwright, sheet, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(`--${name}`); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const DIR = String(flag("dir", "/tmp/look-say/")).replace(/\/?$/, "/");
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light")).split(",");
mkdirSync(DIR, { recursive: true });

/* ------------------------------------------------------------- what they have saved */
/** The person in the fixtures: three due, three they now say, four on the way. `dry`: none due. `empty`: none at all. */
const person = ({ dry = false, empty = false } = {}) => { Object.assign(F.sayMode, { on: true, dry, empty, table: "ok", written: [] }); F.savedWordsMode.rows = empty ? [] : F.SAY_SAVED.map((r) => ({ ...r })); F.savedWordsMode.fail = false; };
const RAN_ON = "And so what I was trying to get across to everyone in the room that day was that at the end of the day it really comes down to whether or not the people who are going to use the thing every single morning actually want it, because if they do not then none of the rest of it matters at all.";
const LONG = ["at the end of the day it really comes down to whether or not", "what matters most is whether", RAN_ON];
/** Only these, saved nine days ago unless the row says when; the coach has given them none. */
const only = (list) => async (context) => {
  person();
  F.savedWordsMode.rows = list.map(([word, instead, sentence = null, ago = 9], i) => ({ id: `5a1b2c3d-0000-4000-8000-${String(900 + i).padStart(12, "0")}`, word, instead, sentence, rep_id: null, created_at: new Date(Date.now() - ago * 864e5).toISOString() }));
  await context.route("**/rest/v1/lexicon**", (r) => r.fulfill(F.json([])));
};
const KNOWN = ["in the end", "landed", "decide on", "enough", "habits", "the plan", "the weekend", "the interview", "nobody"];

/* -------------------------------------------------------------- what Whisper heard */
const SAID = { heard: true, at: 0.7, old: false, text: "It's for example when you plan a week nobody could actually do." };
const MISSED = { heard: false, at: null, old: true, text: "I was doing stuff for the trip all week." };
const OTHER = { heard: false, at: null, old: false, text: "I was sort of busy with the trip and everything else all week long" };
/** the first of the day's sentences, said a better way that is not the one it holds */
const OWN = { heard: false, at: null, old: false, text: "It reminds me of when you plan a week nobody could do." };
const NOTHING = { heard: false, at: null, old: false, text: "" };
const hears = (context, ...answers) => { let k = 0; return context.route("**/api/say", async (r) => { const [status, body] = answers[Math.min(k++, answers.length - 1)]; await sleep(900); await r.fulfill(F.json(body, status)); }); };

const REC = 'button[data-record="start"]', STOP = 'button[data-record="stop"]', KEY = ".shelf .key[data-tone='go']";
const go = async (page, path, sel) => { await wake(page, path, [], sel); await sleep(900); };
/** While its list is still on its way: a page that is waited for has given up by the time its picture is taken. */
const early = async (page, path) => { await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => Object.keys(document.querySelector("main") ?? {}).some((k) => k.startsWith("__react")), null, { timeout: 8000 }); await sleep(1600); };
const talk = async (page, ms = 2400) => { await page.click(REC); await page.waitForSelector(STOP, { timeout: 8000 }); await sleep(ms); };
const next = async (page) => { await page.waitForFunction((k) => { const b = document.querySelector(k); return b && !b.getAttribute("aria-disabled"); }, KEY, { timeout: 9000 }); await page.click(KEY); };
const never = () => new Promise(() => {});
const broken = (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" });
/** One line that comes to nothing, and what the recorder says about it. */
const comes = (...answer) => async ({ page, context, shot }) => { person(); await hears(context, answer); await go(page, "/say/test", "[data-say-sentence]"); await talk(page); await page.click(STOP); await page.waitForSelector(REC, { timeout: 9000 }); await sleep(900); await shot(); };
const openRow = async (page, list) => { await page.locator(`[data-say-list='${list}'] button.go-row`).first().click(); await page.waitForSelector("[data-say-sheet]"); await sleep(1200); };

const SCENES = {
  page: async ({ page, shot }) => { person(); await go(page, "/say", "[data-say-count]"); await shot("top"); await page.evaluate(() => scrollTo(0, 9999)); await sleep(300); await shot("end"); },
  "page-dry": async ({ page, shot }) => { person({ dry: true }); await go(page, "/say", "[data-say-dry]"); await shot(); },
  "page-empty": async ({ page, shot }) => { person({ empty: true }); await go(page, "/say", "main[data-empty]"); await shot(); },
  "page-none-yet": async ({ page, context, shot }) => { await only([["very cold", "freezing"], ["got a hold of", "grasped"], ["a bunch of", "several"], ["really tired", "worn out", null, 0]])(context); await go(page, "/say", "[data-say-count]"); await shot(); },
  "page-all": async ({ page, context, shot }) => { await only([["got", "landed"], ["at the end of the day", "in the end"]])(context); await go(page, "/say", "[data-say-count]"); await shot(); },
  "page-many": async ({ page, context, shot }) => { await only(Array.from({ length: 74 }, (_, i) => [`plain phrase ${i + 1}`, KNOWN[i] ?? `better one ${i + 1}`]))(context); await go(page, "/say", "[data-say-count]"); await shot(); },
  "page-loading": async ({ page, context, shot }) => { person(); await context.route("**/rest/v1/lexicon**", never); await early(page, "/say"); await shot(); },
  "page-failed": async ({ page, context, shot }) => { person(); await context.route("**/rest/v1/lexicon**", broken); await go(page, "/say", "[role=alert]"); await shot(); },
  "page-offline": async ({ page, context, shot }) => { person(); await context.route("**/rest/v1/**", (r) => r.abort()); await context.addInitScript(() => Object.defineProperty(navigator, "onLine", { get: () => false })); await go(page, "/say", "[role=alert]"); await shot(); },
  "page-stuck": async ({ page, context, shot }) => { person(); await go(page, "/say", "[data-say-list='learning'] button.go-row"); await context.route("**/rest/v1/saved_words**", (r) => (r.request().method() === "DELETE" ? broken(r) : r.fallback())); await openRow(page, "learning"); await page.locator("[data-say-remove]").click(); await sleep(1600); await page.evaluate(() => scrollTo(0, 0)); await sleep(300); await shot(); },
  sheet: async ({ page, context, shot }) => { person(); await context.route("**/api/audio**", (r) => r.fulfill(F.json({ url: `${BASE}/none.m4a` }))); await go(page, "/say", "[data-say-list='now'] button.go-row"); await openRow(page, "now"); await shot("theirs"); await page.keyboard.press("Escape"); await sleep(700); await openRow(page, "learning"); await shot("not-yet"); },
  "sheet-long": async ({ page, context, shot }) => { await only([[...LONG, 0], ["got", "landed"]])(context); await go(page, "/say", "[data-say-list='learning'] button.go-row"); await openRow(page, "learning"); await shot(); },
  undo: async ({ page, shot }) => { person(); await go(page, "/say", "[data-say-list='learning'] button.go-row"); await openRow(page, "learning"); await page.locator("[data-say-remove]").click(); await sleep(1500); await shot(); },

  "test-walk": async ({ page, context, shot }) => {
    person(); await hears(context, [200, SAID], [200, MISSED]); await go(page, "/say/test", "[data-say-sentence]"); await shot("ask");
    await talk(page); await shot("live"); await page.click(STOP); await sleep(600); await shot("checking"); await page.waitForSelector("[data-say-result='said']"); await sleep(1300); await shot("said");
    await next(page); await page.waitForSelector(REC); await sleep(500); await talk(page); await page.click(STOP); await page.waitForSelector("[data-say-result='missed']"); await sleep(1300); await shot("missed");
    await next(page); await page.waitForSelector(REC); await sleep(500); await page.getByRole("button", { name: "Show me" }).click(); await page.waitForSelector("[data-say-result='shown']"); await sleep(1500); await shot("shown");
    await next(page); await page.waitForSelector("[data-say-end]"); await sleep(1300); await shot("end");
  },
  "test-all": async ({ page, context, shot }) => { person(); await hears(context, [200, SAID]); await go(page, "/say/test", "[data-say-sentence]"); for (let i = 0; i < 3; i++) { await talk(page, 1900); await page.click(STOP); await page.waitForSelector("[data-say-result='said']"); await next(page); await sleep(700); } await page.waitForSelector("[data-say-end]"); await sleep(1000); await shot(); },
  "test-other": async ({ page, context, shot }) => { person(); await hears(context, [200, OTHER]); await go(page, "/say/test", "[data-say-sentence]"); await talk(page); await page.click(STOP); await page.waitForSelector("[data-say-result='missed']"); await sleep(1300); await shot(); },
  "test-own": async ({ page, context, shot }) => { person(); await hears(context, [200, OWN], [200, SAID]); await go(page, "/say/test", "[data-say-sentence]"); await shot("ask"); await talk(page); await page.click(STOP); await page.waitForSelector("[data-say-result='own']"); await sleep(1300); await shot(); for (let i = 0; i < 2; i++) { await next(page); await page.waitForSelector(REC); await sleep(500); await talk(page, 1900); await page.click(STOP); await page.waitForSelector("[data-say-result='said']"); } await next(page); await page.waitForSelector("[data-say-end]"); await sleep(1000); await shot("end"); },
  "test-long": async ({ page, context, shot }) => { await only([LONG, ["utilise", "use"]])(context); await go(page, "/say/test", "[data-say-sentence]"); await shot("bare"); await page.getByRole("button", { name: "Show me" }).click(); await sleep(1500); await next(page); await page.waitForSelector(REC); await sleep(700); await shot("ask"); await page.getByRole("button", { name: "Show me" }).click(); await sleep(2400); await shot("shown"); await next(page); await page.waitForSelector("[data-say-end]"); await sleep(1200); await shot("end"); },
  "test-unheard": async (s) => { await s.context.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream; }); await comes(200, NOTHING)(s); },
  "test-unclear": comes(502, {}),
  "test-failed": comes(500, {}),
  "test-limited": comes(429, {}),
  "test-short": async ({ page, shot }) => { person(); await go(page, "/say/test", "[data-say-sentence]"); await talk(page, 500); await page.click(STOP); await sleep(700); await shot(); },
  "test-offline": async ({ page, context, shot }) => { person(); await go(page, "/say/test", "[data-say-sentence]"); await context.setOffline(true); await sleep(900); await shot(); },
  "test-blocked": async ({ page, context, shot }) => { person(); await context.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); }); await go(page, "/say/test", "[data-say-sentence]"); await page.click(REC); await sleep(900); await shot(); },
  "test-leave": async ({ page, shot }) => { person(); await go(page, "/say/test", "[data-say-sentence]"); await talk(page); await page.click(".flow .ico"); await page.waitForSelector("[data-leave-sheet]"); await sleep(900); await shot(); },
  "test-nothing": async ({ page, shot }) => { person({ dry: true }); await go(page, "/say/test", ".on-key"); await shot(); },
  "test-loading": async ({ page, context, shot }) => { person(); await context.route("**/rest/v1/lexicon**", never); await early(page, "/say/test"); await shot(); },
  "test-read-failed": async ({ page, context, shot }) => { person(); await context.route("**/rest/v1/lexicon**", broken); await go(page, "/say/test", ".on-key"); await shot(); },
};
const names = Object.keys(SCENES).filter((n) => !argv.length || argv.some((a) => n.startsWith(a)));
if (!names.length) { console.log(`Nothing called ${argv.join(", ")}. There is ${Object.keys(SCENES).join(" ")}`); process.exit(1); }

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const shots = [];
const wrong = [];
for (const [w, h] of SIZES) for (const theme of THEMES) for (const name of names) {
  const { context, page, said } = await phone(browser, { w, h, theme });
  const at = `${name} ${w} ${theme}`;
  const shot = async (tag = "") => { const file = `${DIR}${name}${tag ? `-${tag}` : ""}-${w}x${h}-${theme}.png`; await page.screenshot({ path: file }); shots.push({ file, name: `${name}${tag ? ` ${tag}` : ""} ${w} ${theme}` }); };
  try { await SCENES[name]({ page, context, shot }); } catch (e) { wrong.push(`${at}: ${e.message.split("\n")[0]}`); await shot("stuck").catch(() => {}); }
  /* a scene that asks for a bad answer gets one */
  for (const x of new Set(said)) if (!/HTTP (4|5)\d\d .*\/api\/say/.test(x)) wrong.push(`${at}: ${x}`);
  await context.close();
}
await sheet(browser, shots, `${DIR}sheet.png`, Math.min(8, shots.length));
await browser.close();
for (const x of new Set(wrong)) console.log(`WRONG  ${x}`);
console.log(`${shots.length} pictures, ${DIR}sheet.png`);
process.exit(wrong.length ? 1 : 0);
