/**
 * The Log in every state it has (docs/duo/audit/CHECKLIST.md, 216 to 230): both
 * sides, in both themes, on one sheet.
 *
 *   npx next dev -p 3123      (with NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon)
 *   node scripts/look-log.mjs                                    every scene at 393x852
 *   node scripts/look-log.mjs one none waiting --theme light
 *   node scripts/look-log.mjs many foot --size 320x568,430x932
 *   node scripts/look-log.mjs long --time                        and how a year of recordings scrolls on a slow phone
 *
 * One page at a time: the recordings a page is given are one list in
 * look-fixtures.mjs, so two scenes at once would be shown each other's.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { analyzeBody, dayIso, extraReps, gamesMode, json, reps, repsMode, resetPlan, supabaseRoute, testerMode } from "./look-fixtures.mjs";
import { BASE, LAUNCH, open, phone, playwright, sleep } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const DIR = String(flag("dir", process.env.PEEK_DIR ?? "/tmp/peek")).replace(/\/?$/, "/");
const OUT = flag("out", "log"), COLS = Number(flag("cols", 0)), TIME = !!flag("time", false);
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light,dark")).split(",");
mkdirSync(DIR, { recursive: true });

/* ---------------------------------------------------------------- whose Log it is */
const base = reps[reps.length - 1];
const every = ["the-cold-open", "closed-mouth", "the-landing", "inside-or-after", "change-gear", "one-gear-down"].flatMap((l) => [1, 2, 3].map((n) => `lesson:${l}:${n}`));
/** One recording, `n` days ago. */
const take = (n, over = {}) => ({ ...base, id: `log-${n}`, client_id: `log-${n}`, created_at: dayIso(n), lesson_id: every[n % every.length], ...over });
const short = { transcript: "Um, so, I think that", ethos_index: null, fillers: [{ word: "um", t: 0.4 }], filler_count: 1, duration_s: 6, pauses: [], stars: 0 };
const ums = (k, seconds) => Array.from({ length: k }, (_, i) => ({ word: "um", t: 2 + ((i * 7.7) % (seconds - 4)) }));
/** A year of it: most days, getting better, slower towards the end. */
const YEAR = Array.from({ length: 372 }, (_, i) => {
  const ago = 390 - i;
  const seconds = 48 + ((i * 7) % 26);
  return take(ago, { ethos_index: Math.round(548 + 300 * (1 - Math.exp(-i / 150)) + 22 * Math.sin(i * 1.7) + 9 * Math.sin(i * 0.31)), lesson_id: i % 9 === 4 ? `topic:t${1 + (i % 40)}` : every[Math.floor(i / 9) % 6 * 3 + (i % 3)], duration_s: seconds, fillers: ums(Math.max(0, 9 - Math.floor(i / 40) + (i % 3)), seconds), pauses: Array.from({ length: 1 + (i % 5) }, (_, k) => ({ t: 6 + k * 10, len: 0.9 + ((i + k) % 4) * 0.5, kind: "pre" })) });
});
const premium = () => resetPlan("code");

/** A take on the phone that has not been sent (lib/rep-outbox.ts), made ten minutes from now, so that nothing sends it while a slow machine is still opening the page. */
const hold = (page, over = {}) => page.evaluate(async (over) => {
  const db = await new Promise((ok) => { const r = indexedDB.open("ethos-outbox", 1); r.onupgradeneeded = () => r.result.createObjectStore("reps", { keyPath: "id" }); r.onsuccess = () => ok(r.result); });
  const levels = Array.from({ length: 34 * 20 }, (_, i) => (i % 90 < 70 ? 0.5 : 0.02));
  const tx = db.transaction("reps", "readwrite");
  tx.objectStore("reps").put({ id: `${Date.now()}-held`, createdAt: Date.now() + 600_000, audio: new Blob(["x"], { type: "audio/webm" }), filename: "take.webm", owner: "u1", fields: { lessonId: "lesson:the-cold-open:2", mode: "daily", recordedAt: String(Date.now()), envelope: JSON.stringify({ rate: 20, levels }), clientId: "held" }, ...over });
  await new Promise((ok) => { tx.oncomplete = ok; });
  db.close();
}, over);
const held = async ({ page }) => { await page.locator("[data-log-waiting]").waitFor({ timeout: 9000 }); };

const scroll = (page, y) => page.evaluate((y) => window.scrollTo(0, y === "end" ? document.body.scrollHeight : y), y);
const end = async ({ page }) => { await scroll(page, "end"); };

/** name: { rows (null is look-fixtures' three weeks), path, before (the page is not open yet), then } */
const SCENES = {
  many: {},
  foot: { then: end },
  /* everything on it, and the way to day one */
  all: { plan: premium, then: async ({ page }) => scroll(page, 430) },
  dayone: { plan: premium, then: async ({ page }) => { await page.getByRole("button", { name: "Go to day 1" }).click(); await sleep(1200); } },
  one: { rows: [take(0)] },
  few: { rows: [take(4, { ethos_index: 604 }), take(3, { ethos_index: 598 }), take(1, { ethos_index: 631 })] },
  fallen: { rows: [690, 684, 677, 681, 669, 662, 655].map((v, i) => take(7 - i, { ethos_index: v })) },
  level: { rows: [take(2, { ethos_index: 640 }), take(1, { ethos_index: 655 }), take(0, { ethos_index: 640 })] },
  /* a best, one too short, one with no number, the longest topic there is, and the most a number can be */
  kinds: { rows: [take(6, { ethos_index: 611 }), take(5, short), take(3, { ethos_index: null }), take(2, { ethos_index: 1000, lesson_id: "topic:t83" }), take(1, { ethos_index: 987, lesson_id: "lesson:the-cold-open:1" }), take(0, short)] },
  /* the rest of those: a best of 1000, one with no number, and day one */
  kindsfoot: { rows: [take(6, { ethos_index: 611 }), take(5, short), take(3, { ethos_index: null }), take(2, { ethos_index: 1000, lesson_id: "topic:t83" }), take(1, { ethos_index: 987, lesson_id: "lesson:the-cold-open:1" }), take(0, short)], then: end },
  /* the free plan, and nothing in the last seven days: the newest, what is held back, and day one */
  lapsed: { rows: Array.from({ length: 14 }, (_, i) => take(40 - i, { ethos_index: 600 + ((i * 7) % 40) })) },
  short: { rows: [take(1, short), take(0, short)] },
  none: { rows: [] },
  long: { rows: YEAR, plan: premium },
  longlist: { rows: YEAR, plan: premium, then: async ({ page }) => scroll(page, 9000) },
  longend: { rows: YEAR, plan: premium, then: async ({ page }) => { await page.getByRole("button", { name: "Go to day 1" }).click(); await sleep(1600); } },
  waiting: { before: async ({ page }) => hold(page), then: held },
  offline: { before: async ({ page }) => hold(page), then: async ({ page, context }) => { await held({ page }); await context.setOffline(true); await sleep(300); } },
  failed: { before: async ({ page, context }) => { await context.route("**/api/analyze", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" })); await hold(page); }, then: async ({ page }) => { await page.locator("[data-log-waiting] .key").first().click(); await sleep(1500); } },
  consent: { before: async ({ page, context }) => { await context.route("**/api/ai-consent*", (r) => r.fulfill(json({ required: true, consent: false }))); await hold(page); }, then: held },
  sending: { before: async ({ page, context }) => { await context.route("**/api/analyze", async (r) => { await sleep(9000); await r.abort().catch(() => {}); }); await hold(page); }, then: async ({ page }) => { await page.locator("[data-log-waiting] .key").first().click(); await sleep(500); } },
  firstheld: { rows: [], before: async ({ page }) => hold(page), then: held },
  landed: {
    before: async ({ page, context }) => {
      await context.route("**/api/analyze", async (r) => { extraReps.push(take(0, { id: "rep-live", ethos_index: analyzeBody.ethosIndex, lesson_id: "lesson:the-cold-open:2", created_at: new Date().toISOString() })); await r.fulfill(json(analyzeBody)); });
      await hold(page);
    },
    then: async ({ page }) => { await page.locator("[data-log-waiting] .key").first().click(); await page.locator("[data-arriving]").first().waitFor({ timeout: 6000 }); await sleep(650); },
  },
  deleted: { before: async ({ page }) => hold(page), then: async ({ page }) => { await page.locator("[data-waiting-delete]").click(); await sleep(500); } },
  reading: { net: "slow" },
  didnt: { net: "fail" },
  /* no network: what the phone kept is all here, and says when it is from */
  away: { again: true },
  games: { games: true, path: "/history?view=games" },
  gamesfoot: { games: true, path: "/history?view=games", then: async ({ page }) => { await page.getByRole("button", { name: "5 more" }).click(); await end({ page }); } },
  gamesnone: { path: "/history?view=games" },
  gamesreading: { path: "/history?view=games", net: "slow" },
  gamesdidnt: { path: "/history?view=games", net: "fail" },
};
const names = argv.length ? argv : Object.keys(SCENES);
for (const n of names) if (!SCENES[n]) { console.error(`no scene ${n}: ${Object.keys(SCENES).join(" ")}`); process.exit(1); }

/** Open it, and again if the page came in broken: a dev server that is half way through somebody else's edit serves half a file, or nothing. */
async function openWell(page, path, said) {
  for (let i = 0; i < 5; i++) {
    said.length = 0;
    try { await open(page, path, said); } catch (e) { if (i === 4) throw e; said.push(`THREW ${e.message}`); }
    if (!said.some((x) => /THREW|ChunkLoadError|HTTP 404|HTTP 500|still loading/.test(x))) return;
    await sleep(3000);
  }
}
/** And for one that is opened again with no network, on what the phone kept of the last time. */
async function openAway(page, said) {
  testerMode.repsFail = true;
  for (let i = 0; i < 5; i++) {
    said.length = 0;
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.evaluate(() => { Object.defineProperty(navigator, "onLine", { get: () => false }); window.dispatchEvent(new Event("offline")); });
    if (await page.locator("#log-recordings").waitFor({ timeout: 12000 }).then(() => true, () => false)) return;
    if (!said.some((x) => /THREW|HTTP 404|HTTP 500/.test(x))) throw new Error("what the phone kept is not there");
    await sleep(3000);
  }
}
/** The same for a page that is meant to be caught reading. */
async function openSlow(page, path) {
  for (let i = 0; i < 5; i++) {
    try { await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" }); await page.locator(".skeleton").first().waitFor({ timeout: 15000 }); return; }
    catch (e) { if (i === 4) throw e; await sleep(3000); }
  }
}

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const shots = [];
for (const [w, h] of SIZES) for (const theme of THEMES) for (const name of names) {
  const s = SCENES[name];
  const { context, page, said } = await phone(browser, { w, h, theme });
  page.setDefaultNavigationTimeout(60_000);
  repsMode.rows = s.rows ?? null; extraReps.length = 0; gamesMode.on = !!s.games; testerMode.repsFail = s.net === "fail";
  s.plan?.();
  if (s.net === "slow") await context.route("http://supabase.local/rest/v1/reps*", async (r) => { await sleep(5000); return supabaseRoute(r).catch(() => {}); });
  const path = s.path ?? "/history?view=daily";
  const file = `${OUT}-${name}-${w}x${h}-${theme}`;
  try {
    if (s.before) { await page.goto(`${BASE}/robots.txt`); await s.before({ page, context }); }
    if (s.net === "slow") { await openSlow(page, path); await sleep(900); }
    else await openWell(page, path, said);
    if (s.again) await openAway(page, said);
    await page.waitForFunction(() => document.querySelector("main h1"));
    if (path.includes("games")) await page.locator("[role=radio][aria-checked=true]", { hasText: "Games" }).waitFor({ timeout: 15000 });
    await sleep(500);
    await s.then?.({ page, context });
    await sleep(500);
    await page.screenshot({ path: `${DIR}${file}.png` });
    if (TIME) console.log(`${name} ${w}x${h}: ${await time(page, context)}`);
  } catch (e) { said.push(`FAILED ${e.message.split("\n")[0]}`); await page.screenshot({ path: `${DIR}${file}.png` }).catch(() => {}); }
  shots.push(file);
  for (const x of new Set(said)) if (!/repsFail|HTTP 500/.test(x)) console.log(`${name} ${w}x${h} ${theme}: ${x}`);
  await context.close();
}

/**
 * From the top to the bottom, 90 a frame, which is a hard flick: what the page
 * asked of the main thread, in the processor's own time and not the clock's, so it
 * says the same on a busy machine. An old phone is about six times slower, and has
 * sixteen milliseconds a frame.
 */
async function time(page, context) {
  const cdp = await context.newCDPSession(page);
  await scroll(page, 0);
  await sleep(400);
  await cdp.send("Performance.enable", { timeDomain: "threadTicks" });
  const read = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const a = await read();
  const frames = await page.evaluate(() => new Promise((done) => {
    let n = 0;
    const step = () => { n++; window.scrollBy(0, 90); if (window.scrollY + innerHeight >= document.body.scrollHeight - 2 || n > 600) done(n); else requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }));
  const b = await read();
  const per = (k) => (((b[k] - a[k]) * 1000) / frames).toFixed(2);
  return `${frames} frames, ${per("TaskDuration")}ms each (script ${per("ScriptDuration")}, style ${per("RecalcStyleDuration")}, layout ${per("LayoutDuration")}), ${b.Nodes} nodes`;
}

if (shots.length > 1) {
  const cols = COLS || Math.min(6, shots.length);
  const page = await browser.newPage({ viewport: { width: cols * 330 + 16, height: 900 }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${shots.map((s) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(`${DIR}${s}.png`).toString("base64")}"><figcaption style="padding:4px 0">${s}</figcaption></figure>`).join("")}`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${DIR}${OUT}.png`, fullPage: true });
}
console.log(`${DIR}${shots.length > 1 ? OUT : shots[0]}.png  (${shots.length} pictures)`);
await browser.close();
