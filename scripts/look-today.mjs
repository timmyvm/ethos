/**
 * Today in every state it has (components/home/Today.tsx): the record on any day of
 * somebody's life, everything that can take the row under it, the two sheets, the page
 * before its reads have come and when they do not, the way in over it (`way-in`, and as it
 * lifts), the page as the server sends it, and the way from it to the recorder and home
 * again with time held (`talk-*`, `home-*`: how many ms in).
 *
 *   node scripts/look-today.mjs                              all of it, light, 393x852, one sheet of pictures
 *   node scripts/look-today.mjs day12 lessons --theme light,dark
 *   node scripts/look-today.mjs 'day*' --size 320x568,375x667,393x852,430x932
 *   node scripts/look-today.mjs --list                       the names
 *   --dir <folder>  --out <name>  --cols 6  --reduce (less motion)  --desk (a mouse and no insets)
 *
 * One page at a time, and a page the dev server was still building is taken again. It leaves
 * with 1 when a state could not be reached, or a page threw, scrolled or was wider than the phone.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { at, crossed, hold, holdable } from "./carried.mjs";
import { LAUNCH, phone, playwright, sleep } from "./phone.mjs";
import { analyzeBody, json, lifeRows, repsMode, session, testerMode } from "./look-fixtures.mjs";
import { BASE, BUSY, REST, arrive, awake, forgetChunks, kept, lastMonday, never, older, quietly, refuse, seeded, settle, waiting } from "./today-kit.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const DIR = String(flag("dir", process.env.PEEK_DIR ?? "/tmp/peek")).replace(/\/?$/, "/");
const OUT = String(flag("out", "today"));
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light")).split(",");
const COLS = Number(flag("cols", 6));
const LIST = flag("list", false);
const REDUCE = !!flag("reduce", false);
const DESK = !!flag("desk", false);

/** the row, a sheet, a key: pressed as a finger does */
const press = (sel, wait = 800) => async (page) => { await page.locator(sel).first().click({ timeout: 8000 }); await sleep(wait); };
const lessons = press(".up-next");
/** the row's own key: what can be done about it here */
const KEY = ".today-foot .key";
const shelf = async (page) => { await page.evaluate(() => document.querySelector("button.rc-gold").click()); await sleep(1500); };
/** so many ms into the next page, and no further */
const into = (sel, path, ms) => async (page) => { await hold(page); await page.locator(sel).first().click(); if (!(await crossed(page, path))) throw new Error("a plain change of page"); await at(page, ms); };
const talk = (ms) => ({ life: 12, run: into("button.rc-disc", "/rep", ms), wait: 0 });
const home = (ms) => ({ life: 12, run: async (page) => { await page.locator("button.rc-disc").click(); await page.waitForSelector("[data-record=start]", { timeout: 40000 }); await sleep(1200); await into(".key[data-under=not-now]", "/", ms)(page); }, wait: 0 });
/** The way in waits for the letters (components/SplashLift.tsx), and here they are held until it has had its picture. */
function heldUp() { let go; const held = new Promise((r) => { go = r; }), fonts = document.fonts, real = fonts.ready; window.__lift = go; Object.defineProperty(fonts, "ready", { configurable: true, get: () => Promise.all([real, held]).then(() => fonts) }); }
const wayIn = (lifts) => ({ life: 12, path: "/?splash", still: true, first: heldUp, wait: 0, run: async (page) => {
  const said = await page.waitForFunction(() => { const bars = [...document.querySelectorAll('html[data-splash="on"] .splash .line > i')]; return bars.length > 0 && bars.every((b) => b.getAnimations().every((a) => a.playState === "finished")); }, null, { timeout: 2400, polling: 16 }).then(() => true, () => false);
  if (!said) throw new Error("the way in had gone before its line was said");
  if (lifts) { await page.evaluate(() => window.__lift()); await page.waitForSelector('html[data-splash="out"]', { timeout: 5000 }); await sleep(40); }
} });
/** something already on the phone, then Today */
const after = (seed, more) => ({ seed, more });

const STATES = {
  day0: { life: 0 }, day1: { life: 1 }, day2: { life: 2 }, day3: { life: 3 }, day5: { life: 5 }, day9: { life: 9 }, day12: { life: 12 }, day38: { life: 38 },
  "day45-full": { life: 45 }, day46: { life: 46 }, day82: { life: 82 }, day311: { life: 311 },
  "before-lessons": { life: null },
  "spoken-part": { life: 12, spoke: "today" }, "spoken-done": { life: 12, spoke: "now", wait: 1200 }, "first-just-now": { life: 1, spoke: "now", wait: 1200 }, "two-minutes": { life: 12, spoke: "today", set: { "ethos.daily": "2" } },
  "back-after-a-gap": { life: 12, spoke: "4" },
  swapped: { life: 12, run: async (page) => { await press("[aria-label='Another topic']", 300)(page); } },
  pressed: { life: 12, run: async (page) => { const b = await page.locator("button.rc-disc").boundingBox(); await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.7); await page.mouse.down(); await sleep(250); }, wait: 0 },
  turned: { life: 38, run: async (page) => { const b = await page.locator("button.rc-disc").boundingBox(); await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.5); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.4, b.y + b.height * 0.2, { steps: 8 }); await sleep(120); }, wait: 0 },
  lessons: { life: 12, run: lessons }, "lessons-none": { life: 0, run: lessons }, "lessons-all": { life: 45, run: lessons }, "lessons-again": { life: 50, run: lessons }, "lessons-by-address": { life: 12, path: "/lessons", wait: 1500 },
  /* asked for by address before there is anything to put in them, or when it does not come: Today's own two states, and the lessons once it has */
  "lessons-reading": { life: 12, path: "/lessons", routes: { [`${REST}reps*`]: never }, still: true, wait: 900 }, "lessons-failed": { life: 12, path: "/lessons", routes: { [`${REST}reps*`]: refuse(500, { code: "XX000" }) }, wait: 1500 },
  shelf: { life: 311, run: shelf }, "shelf-one": { life: 82, run: shelf }, "shelf-with-the-full-one": { life: 90, run: shelf },
  "shelf-reading": { life: 311, routes: { [`${REST}reps*gte*`]: never }, run: shelf }, "shelf-failed": { life: 311, routes: { [`${REST}reps*gte*`]: refuse(500, { code: "XX000" }) }, run: shelf },
  reading: { life: 12, routes: { [`${REST}reps*`]: never }, still: true, wait: 900 },
  failed: { life: 12, routes: { [`${REST}reps*`]: refuse(500, { code: "XX000" }) }, wait: 1500 },
  "failed-kept": { life: 12, twice: { [`${REST}reps*`]: refuse(500, { code: "XX000" }) }, wait: 1500 },
  offline: { life: 12, run: async (page, context) => { await context.setOffline(true); await page.evaluate(() => window.dispatchEvent(new Event("offline"))); await sleep(900); } },
  /* the strip has said it and gone, and the row says what is left of it */
  "offline-after": { life: 12, run: async (page, context) => { await context.setOffline(true); await page.evaluate(() => window.dispatchEvent(new Event("offline"))); await sleep(6400); } },
  waiting: { life: 12, ...after(waiting) },
  "waiting-sending": { life: 12, routes: { "**/api/analyze": never }, ...after(older), wait: 4200 },
  "waiting-failed": { life: 12, routes: { "**/api/analyze": refuse(500, { error: "x" }) }, ...after(waiting, press(KEY, 2500)) },
  "waiting-offline": { life: 12, ...after(waiting, async (page, context) => { await context.setOffline(true); await page.evaluate(() => window.dispatchEvent(new Event("offline"))); await sleep(6400); }) },
  "waiting-needs-a-yes": { life: 12, routes: { "**/api/ai-consent*": refuse(200, { required: true, consent: false, version: 1 }) }, set: { "ethos.aiConsent": "" }, ...after(waiting) },
  /* pressed, and on its way: the key stays where it is, down */
  "waiting-pressed": { life: 12, routes: { "**/api/analyze": never }, ...after(waiting, press(KEY, 600)) },
  landed: { life: 12, routes: { "**/api/analyze": refuse(200, analyzeBody) }, ...after(older), wait: 4600 },
  "landed-two": { life: 12, routes: { "**/api/analyze": refuse(200, analyzeBody) }, seed: async (page) => { await older(page); await sleep(1100); await older(page); }, wait: 6500 },
  "landed-unscored": { life: 12, routes: { "**/api/analyze": refuse(200, { ...analyzeBody, scores: null, ethosIndex: null, scorable: false }) }, ...after(older), wait: 4600 },
  "landed-unreadable": { life: 12, routes: { "**/api/analyze": refuse(400, { error: "x" }) }, ...after(older), wait: 4600 },
  "landed-unheard": { life: 12, routes: { "**/api/analyze": refuse(422, { error: "x", unheard: true }) }, ...after(older), wait: 4600 },
  "kept-until-agreed": { life: 12, ...after(waiting), session: { "ethos.aiConsent.kept": "1" } },
  kept: { life: 12, ...after(kept) },
  "freeze-covered": { life: 12, spoke: "2", routes: { [`${REST}streak_freezes*`]: (route) => (route.request().method() === "GET" ? route.fulfill(json([])) : route.fulfill(json([{ id: "f1" }], 201))) }, wait: 1500 },
  "three-scored": { life: 12, spoke: "now", set: { "ethos.scored.left": () => JSON.stringify({ uid: "u1", day: new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Melbourne" }), left: 0 }) }, wait: 1200 },
  "boss-day": { life: 12, spoke: "3", clock: "monday" },
  /* said Later on "Put your name on it", so they may look (lib/account-gate.ts) */
  guest: { life: 1, spoke: "today", anon: true, set: { "ethos.first.scored": "2026-12-01T00:00:00Z", "ethos.first.later": "2026-12-01T00:00:00Z", "ethos.onboarding": JSON.stringify({ answers: { ageBand: "18_24", pains: ["fillers"] }, step: 9, done: true, synced: true }) } },
  "way-in": wayIn(false), "way-in-lifts": wayIn(true), "as-sent": { life: 12, still: true, asleep: true, wait: 900 },
  "talk-0": talk(0), "talk-80": talk(80), "talk-200": talk(200), "home-0": home(0), "home-80": home(80), "home-200": home(200),
  "a-tester": { life: 5, tester: true, clock: "test" }, "a-tester-asked": { life: 5, tester: true, clock: "test", run: lessons, wait: 1400 },
};

if (LIST) { console.log(Object.keys(STATES).join("\n")); process.exit(0); }
const wanted = argv.length ? Object.keys(STATES).filter((n) => argv.some((a) => new RegExp(`^${a.replace(/\*/g, ".*")}$`).test(n))) : Object.keys(STATES);
mkdirSync(DIR, { recursive: true });
const { chromium } = await playwright();
let browser = await chromium.launch(LAUNCH);
/* a machine short of memory shuts one down between pages */
const alive = async () => { if (!browser.isConnected()) browser = await chromium.launch(LAUNCH); return browser; };
const files = [];
let bad = 0;

async function take(name, [w, h], theme) {
  const s = STATES[name];
  const file = `${DIR}${OUT}-${name}-${w}x${h}-${theme}.png`;
  const clock = s.clock === "test" ? new Date("2026-11-05T01:00:00Z") : s.clock ? lastMonday() : null;
  repsMode.rows = s.life === null ? null : lifeRows(s.life, s.spoke, clock?.getTime());
  const set = Object.fromEntries(Object.entries(s.set ?? {}).map(([k, v]) => [k, typeof v === "function" ? v() : v]));
  testerMode.tester = !!s.tester;
  if (s.tester) set["ethos.tester"] = "1";
  if (s.anon) set["sb-supabase-auth-token"] = set["sb-supabase.local-auth-token"] = JSON.stringify({ ...session, user: { ...session.user, is_anonymous: true } });
  const { context, page, said } = await phone(await alive(), { w, h, theme, set, reduce: REDUCE, desk: DESK });
  let bad = null;
  try {
    await settle(context);
    await holdable(context);
    for (const [glob, how] of Object.entries(s.routes ?? {})) await context.route(glob, how);
    if (s.first) await context.addInitScript(s.first);
    if (s.asleep) await context.route("**/_next/static/chunks/**", (r) => (r.request().resourceType() === "script" ? r.abort() : r.fallback()));
    if (s.anon) await context.route("http://supabase.local/auth/v1/user*", (r) => r.fulfill(json({ ...session.user, is_anonymous: true })));
    if (clock) await page.clock.install({ time: clock });
    if (s.seed) await seeded(page, async (p) => { await s.seed(p); if (s.session) await p.evaluate((o) => Object.entries(o).forEach(([k, v]) => sessionStorage.setItem(k, v)), s.session); });
    if (s.still) await page.goto(`${BASE}${s.path ?? "/"}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    else await arrive(page, s.path ?? "/", said);
    if (s.twice) { await sleep(1200); for (const [glob, how] of Object.entries(s.twice)) await context.route(glob, how); await arrive(page, "/", said); }
    if (!s.asleep) await awake(page);
    if (!s.first) await sleep(500);
    await s.run?.(page, context);
    await s.more?.(page, context);
    await sleep(s.wait ?? 700);
  } catch (e) { bad = e.message.split("\n")[0]; }
  const fits = await page.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight - innerHeight })).catch(() => null);
  if (fits && fits.w > 1) said.push(`WIDER than the phone by ${fits.w}`);
  if (fits && fits.h > 1) said.push(`SCROLLS by ${fits.h}`);
  await page.screenshot({ path: file }).catch(() => {});
  await context.close().catch(() => {});
  if (bad) said.push(`FAILED ${bad}`);
  const heard = quietly(said);
  return { file, said: heard, again: heard.some((x) => BUSY.test(x)) };
}
for (const size of SIZES) for (const theme of THEMES) for (const name of wanted) {
  let got;
  for (let go = 0; go < 4; go++) { got = await take(name, size, theme); if (!got.again) break; forgetChunks(); await sleep(4000); }
  /* an answer refused on purpose is an HTTP line, and says nothing about the page */
  for (const s of got.said) { if (!/^HTTP/.test(s)) bad++; console.log(`${name} ${size.join("x")} ${theme}: ${s.slice(0, 240)}`); }
  files.push(got.file);
}
const cols = Math.min(COLS, files.length);
const sheet = await (await alive()).newPage({ viewport: { width: cols * 330 + 16, height: 900 }, deviceScaleFactor: 1 });
await sheet.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${files.map((f) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(f).toString("base64")}"><figcaption style="padding:4px 0">${f.slice(DIR.length + OUT.length + 1, -4)}</figcaption></figure>`).join("")}`);
await sheet.waitForTimeout(200);
await sheet.screenshot({ path: `${DIR}${OUT}.png`, fullPage: true });
await browser.close();
console.log(`${DIR}${OUT}.png  (${files.length} pictures${bad ? `, ${bad} to look into` : ""})`);
process.exit(bad ? 1 : 0);
