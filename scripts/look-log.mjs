/**
 * The Log in every state it has (docs/duo/audit/CHECKLIST.md, 216 to 230): both
 * sides, in both themes, on one sheet.
 *
 *   npx next dev -p 3123      (with NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon)
 *   node scripts/look-log.mjs                                    every scene at 393x852
 *   node scripts/look-log.mjs one none waiting --theme light
 *   node scripts/look-log.mjs many foot --size 320x568,430x932
 *   node scripts/look-log.mjs long --time                        and how a year of recordings scrolls on a slow phone
 *   node scripts/look-log.mjs many long --size 1280x800 --desk   on a computer
 *   LOOK_TODAY=2027-01-01 node scripts/look-log.mjs sixty three  on another day: the first of a month, the last of a year
 *
 * One page at a time: the recordings a page is given are one list in
 * look-fixtures.mjs, so two scenes at once would be shown each other's.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { LOOK_TODAY, UNASKED, analyzeBody, dayIso, extraReps, gamesMode, json, reps, repsMode, resetPlan, supabaseRoute, testerMode } from "./look-fixtures.mjs";
import { BASE, LAUNCH, open, phone, playwright, sleep } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const DIR = String(flag("dir", process.env.PEEK_DIR ?? "/tmp/peek")).replace(/\/?$/, "/");
const OUT = flag("out", "log"), COLS = Number(flag("cols", 0)), TIME = !!flag("time", false), DESK = !!flag("desk", false);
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
/** Somebody getting better, as people do, through the skills one after another. */
const SKILLS = ["the-cold-open", "the-landing", "finish-it", "one-gear-down", "name-it-once"];
const life = (n) => Array.from({ length: n }, (_, i) => take(n - 1 - i, { id: `life-${i}`, client_id: `life-${i}`, ethos_index: Math.round(561 + 210 * (1 - Math.exp(-i / 60)) + 26 * Math.sin(i * 2.3) + 14 * Math.sin(i * 0.7)), lesson_id: i % 7 === 6 ? `topic:t${10 + (i % 40)}` : `lesson:${SKILLS[Math.floor(i / 5) % 5]}:${1 + (i % 3)}` }));

/** So many days in a row, the last of them yesterday. */
const upTo = (n) => Array.from({ length: n }, (_, i) => take(n - i, { id: `up-${i}`, client_id: `up-${i}`, ethos_index: 600 + ((i * 37) % 90), lesson_id: `lesson:${SKILLS[i % 5]}:${1 + (i % 3)}` }));

/* games, as they are stored (lib/round.ts), won and lost */
const round = (game, level, cap, durationS, over = {}) => ({ v: 1, game, level, cap, durationS, stoppedBy: "you", lastWord: durationS - 0.6, stars: 3, scorable: true, counted: true, best: null, ...over });
const cutIn = (gap, verdict, word = null) => [{ at: 13, line: "Says who?", gap, gapFrom: 13.2, gapTo: 13.2 + (gap ?? 0), verdict, fillerAt: word ? 14 : null, fillerWord: word, cleanAfter: 24, spokeAfter: 24 }];
const played = (n, k, id, over) => take(n, { id: `played-${k}`, client_id: `played-${k}`, lesson_id: id, ...over });
const held74 = (score) => ({ v: 1, game: "hostile", claimId: "zoos", verdict: { held: { score, citedMoment: "kept the claim", improve: "Name the cost." }, answered: { score: 64, citedMoment: "answered it", improve: "Shorter." }, composed: { score: 70, citedMoment: "steady", improve: "Slow down." }, coachLine: "You held it." }, questions: [] });
const PLAYED = {
  beat: (n, k) => played(n, k, "game:rush:ru1", { round: round("rush", 1, 45, 40, { spare: 5, landed: true }) }),
  clock: (n, k) => played(n, k, "game:rush:ru4", { round: round("rush", 1, 45, 45, { stoppedBy: "clock", lastWord: 45, spare: 0, landed: false, counted: false }) }),
  held: (n, k) => played(n, k, "game:qa:qa14", { round: round("qa", 1, 90, 49, { cutIns: cutIn(1.2, "held") }) }),
  um: (n, k) => played(n, k, "game:qa:qa9", { round: round("qa", 1, 90, 49, { counted: false, cutIns: cutIn(1.4, "filled", "um") }) }),
  over: (n, k) => played(n, k, "game:qa:qa2", { round: round("qa", 1, 90, 49, { counted: false, cutIns: cutIn(null, "through") }) }),
  onTime: (n, k) => played(n, k, "game:interview:iv3", { round: round("interview", 1, 90, 74, { firstWord: 0.6, inWindow: true, numberAtEnd: null, cutIns: [] }) }),
  tooShort: (n, k) => played(n, k, "game:interview:iv5", { round: round("interview", 1, 90, 48.6, { counted: false, firstWord: 0.6, inWindow: false, numberAtEnd: null, cutIns: [] }) }),
  boss: (topic, share, index) => (n, k) => played(n, k, `boss:${topic}`, { mode: "boss", stars: 2, ethos_index: index, accuracy: { score: 80, coverage: share, covered: [], missed: [], confidentlyWrong: 0, claims: [] } }),
  hostile: (score) => (n, k) => played(n, k, "hostile-take", { round: held74(score) }),
  /* left before the verdict: nobody knows what it was about */
  left: (n, k) => played(n, k, "hostile-take", { round: null }),
};
const P = PLAYED, playedBy = (list) => list.map(([make, n], k) => make(n, k));
const FORTNIGHTS = playedBy([[P.boss("placebo-effect", 0.25, 590), 23], [P.over, 21], [P.clock, 20], [P.um, 18], [P.beat, 16], [P.boss("great-vowel-shift", 0.75, 621), 15], [P.held, 13], [P.tooShort, 12], [P.hostile(58), 10], [P.boss("dunning-kruger", 1, 648), 8], [P.onTime, 6], [P.held, 3], [P.beat, 2], [P.hostile(82), 1]]);

/** A take on the phone that has not been sent (lib/rep-outbox.ts), made ten minutes from now, so that nothing sends it while a slow machine is still opening the page. */
const hold = (page, { lesson = "lesson:the-cold-open:2", ...over } = {}) => page.evaluate(async ({ lesson, over }) => {
  const db = await new Promise((ok) => { const r = indexedDB.open("ethos-outbox", 1); r.onupgradeneeded = () => r.result.createObjectStore("reps", { keyPath: "id" }); r.onsuccess = () => ok(r.result); });
  const levels = Array.from({ length: 34 * 20 }, (_, i) => (i % 90 < 70 ? 0.5 : 0.02));
  const tx = db.transaction("reps", "readwrite");
  tx.objectStore("reps").put({ id: `${Date.now()}-held`, createdAt: Date.now() + 600_000, audio: new Blob(["x"], { type: "audio/webm" }), filename: "take.webm", owner: "u1", fields: { lessonId: lesson, mode: lesson.startsWith("boss:") ? "boss" : "daily", recordedAt: String(Date.now()), envelope: JSON.stringify({ rate: 20, levels }), clientId: "held" }, ...over });
  await new Promise((ok) => { tx.oncomplete = ok; });
  db.close();
}, { lesson, over });
const held = async ({ page }) => { await page.locator("[data-log-waiting]").waitFor({ timeout: 9000 }); };

/** A finger put down on the line, `at` of the way along it, and left there; then lifted. */
const thumb = async ({ page, context }, at, lift = false) => {
  const b = await page.locator(".log-line[role=slider]").boundingBox(), x = b.x + b.width * at, y = b.y + b.height * 0.6;
  if (DESK) { await page.mouse.move(x, y); await page.mouse.down(); if (lift) await page.mouse.up(); }
  else {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await sleep(200);
    if (lift) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  await sleep(400);
};
const openHeld = async (o) => { await held(o); await o.page.locator("[data-log-waiting] .on-its-way-press").click(); await o.page.locator("[role=dialog] [data-player]").waitFor(); };

const scroll = (page, y) => page.evaluate((y) => window.scrollTo(0, y === "end" ? document.body.scrollHeight : y), y);
const end = async ({ page }) => { await scroll(page, "end"); };

/** name: { rows (null is look-fixtures' three weeks), path, before (the page is not open yet), then } */
const SCENES = {
  many: {},
  foot: { then: end },
  /* everything on it: the whole month, and day one's key in it */
  all: { plan: premium, then: async ({ page }) => scroll(page, 520) },
  dayone: { plan: premium, then: end },
  one: { rows: [take(0)] },
  few: { rows: [take(4, { ethos_index: 604 }), take(3, { ethos_index: 598 }), take(1, { ethos_index: 631 })] },
  twelve: { rows: life(12), plan: premium },
  /* the first days of a month (lib/log-calendar.ts `firstDays`), with LOOK_TODAY: sixty days in a row behind them, and three, and nothing yet today. `foot` is the month itself. */
  sixty: { rows: upTo(60) },
  sixtyfoot: { rows: upTo(60), then: end },
  sixtyall: { rows: upTo(60), plan: premium, then: end },
  three: { rows: upTo(3) },
  threefoot: { rows: upTo(3), then: end },
  sixtyreading: { rows: upTo(60), net: "slow", then: end },
  /* a record's worth: the first there is a bar in every place for */
  full: { rows: life(45), plan: premium },
  /* a year that climbs, and then a fortnight of it that did not */
  cliff: { rows: YEAR.map((r, i) => (i > 352 ? { ...r, ethos_index: 706 - (i - 352) * 2 } : r)), plan: premium },
  fallen: { rows: [690, 684, 677, 681, 669, 662, 655].map((v, i) => take(7 - i, { ethos_index: v })) },
  level: { rows: [take(2, { ethos_index: 640 }), take(1, { ethos_index: 655 }), take(0, { ethos_index: 640 })] },
  /* a thumb on the line; let go of; on the first there ever was; and on one the free plan holds back */
  thumb: { plan: premium, then: (o) => thumb(o, 0.4) },
  chosen: { rows: life(45), plan: premium, then: (o) => thumb(o, 0.3, true) },
  first: { rows: YEAR, plan: premium, then: (o) => thumb(o, 0.003, true) },
  shut: { then: (o) => thumb(o, 0.3, true) },
  /* a best, one too short, one that has stars and no score, the longest topic there is, and the most a score can be */
  kinds: { rows: [take(6, { ethos_index: 611 }), take(5, short), take(3, { ethos_index: null, stars: 2 }), take(2, { ethos_index: 1000, lesson_id: "topic:t83" }), take(1, { ethos_index: 987, lesson_id: "lesson:the-cold-open:1" }), take(0, short)] },
  /* the rest of those: a best of 1000, one with stars, and day one */
  kindsfoot: { rows: [take(6, { ethos_index: 611 }), take(5, short), take(3, { ethos_index: null, stars: 2 }), take(2, { ethos_index: 1000, lesson_id: "topic:t83" }), take(1, { ethos_index: 987, lesson_id: "lesson:the-cold-open:1" }), take(0, short)], then: end },
  /* a good morning, and three games after it: the score is the morning's, and it is dark on the line */
  since: { rows: [...life(9).map((r) => ({ ...r, created_at: dayIso(1 + 9 - Number(r.id.slice(5))) })), PLAYED.hostile(74)(0, 1), PLAYED.boss("dunning-kruger", 1, 648)(0, 2), PLAYED.beat(0, 3)], plan: premium },
  /* the free plan, and nothing in the last seven days: the newest, day one, and what is held back */
  lapsed: { rows: Array.from({ length: 14 }, (_, i) => take(40 - i, { ethos_index: 600 + ((i * 7) % 40) })), then: end },
  short: { rows: [take(1, short), take(0, short)] },
  none: { rows: [] },
  long: { rows: YEAR, plan: premium },
  /* a month of it, a year in: every day a key, and the way back along the months */
  longlist: { rows: YEAR, plan: premium, then: async ({ page }) => { await page.waitForFunction(() => document.querySelectorAll("button.log-day[data-spoken]").length > 5, null, { timeout: 15000 }); await scroll(page, "end"); await sleep(700); } },
  /* opened at one of them, from a full record on Today */
  at: { rows: YEAR, plan: premium, path: "/history?at=log-150", then: async ({ page }) => { await page.locator("[data-look=log-day]").waitFor({ timeout: 15000 }); await sleep(500); } },
  waiting: { before: async ({ page }) => hold(page), then: held },
  offline: { before: async ({ page }) => hold(page), then: async ({ page, context }) => { await held({ page }); await context.setOffline(true); await sleep(900); } },
  /* a round of a game or of the boss is sent from here; anything else goes to the recorder, and has its wait there (lib/late-show.ts) */
  failed: { before: async ({ page, context }) => { await context.route("**/api/analyze", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" })); await hold(page, { lesson: "boss:dunning-kruger" }); }, then: async ({ page }) => { await page.locator("[data-log-waiting] .key").first().click(); await sleep(1500); } },
  consent: { set: UNASKED, before: async ({ page, context }) => { await context.route("**/api/ai-consent*", (r) => r.fulfill(json({ required: true, consent: false }))); await hold(page); }, then: held },
  sending: { before: async ({ page, context }) => { await context.route("**/api/analyze", async (r) => { await sleep(9000); await r.abort().catch(() => {}); }); await hold(page, { lesson: "boss:dunning-kruger" }); }, then: async ({ page }) => { await page.locator("[data-log-waiting] .key").first().click(); await sleep(500); } },
  /* its sheet: to hear it, send it, or let it go; and the question that asks */
  heldsheet: { before: async ({ page }) => hold(page), then: openHeld },
  heldaway: { before: async ({ page }) => hold(page), then: async (o) => { await held(o); await o.context.setOffline(true); await openHeld(o); } },
  heldask: { before: async ({ page }) => hold(page), then: async (o) => { await openHeld(o); await o.page.getByRole("button", { name: "Delete this recording" }).click(); await sleep(500); } },
  /* the very first one, and nothing else on the Log: it is the page. It can be sent, it needs their yes, it needs a signal, or it did not go. */
  firstheld: { rows: [], before: async ({ page }) => hold(page), then: held },
  firstconsent: { rows: [], set: UNASKED, before: async ({ page, context }) => { await context.route("**/api/ai-consent*", (r) => r.fulfill(json({ required: true, consent: false }))); await hold(page); }, then: async (o) => { await held(o); await o.page.getByRole("button", { name: "Read and agree" }).waitFor({ timeout: 9000 }); } },
  firstoffline: { rows: [], before: async ({ page }) => hold(page), then: async (o) => { await held(o); await o.context.setOffline(true); await sleep(900); } },
  /* one that goes by itself while they are looking: its row arrives (sent by hand, it has the recorder's show, scripts/look-recorder.mjs) */
  landed: {
    before: async ({ page, context }) => {
      await context.route("**/api/analyze", async (r) => { extraReps.push(take(0, { id: "rep-live", ethos_index: analyzeBody.ethosIndex, lesson_id: "lesson:the-cold-open:2", created_at: new Date().toISOString() })); await r.fulfill(json(analyzeBody)); });
      await hold(page, { createdAt: Date.now() - 60_000 });
    },
    then: async ({ page }) => { await page.locator("[data-arriving]").first().waitFor({ timeout: 20000 }); await sleep(650); },
  },
  deleted: { before: async ({ page }) => hold(page), then: async (o) => { await openHeld(o); await o.page.getByRole("button", { name: "Delete this recording" }).click(); await sleep(1200); await o.page.getByRole("button", { name: "Delete it" }).click(); await o.page.locator(".toast").waitFor(); await sleep(500); } },
  reading: { net: "slow" },
  didnt: { net: "fail" },
  /* no network: what the phone kept is all here, and says when it is from */
  away: { again: true },
  games: { rows: FORTNIGHTS, path: "/history?view=games" },
  gamesone: { rows: playedBy([[P.beat, 0]]), path: "/history?view=games" },
  gamesfew: { rows: playedBy([[P.boss("dunning-kruger", 0.5, 602), 3], [P.um, 2], [P.beat, 1], [P.hostile(74), 0]]), path: "/history?view=games" },
  gamesthumb: { rows: FORTNIGHTS, path: "/history?view=games", then: (o) => thumb(o, 0.42, true) },
  /* further down it, and nobody has won one yet */
  gamesfoot: { rows: FORTNIGHTS, path: "/history?view=games", then: async ({ page }) => scroll(page, 700) },
  gameslost: { rows: playedBy([[P.boss("dunning-kruger", 0.5, 602), 3], [P.um, 2], [P.over, 1], [P.left, 0]]), path: "/history?view=games" },
  /* a boss still standing, and one they beat */
  gamesboss: { rows: playedBy([[P.boss("dunning-kruger", 1, 648), 8], [P.boss("great-vowel-shift", 0.5, 602), 1]]), path: "/history?view=games" },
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
    if (await page.locator("#log-recordings").waitFor({ state: "attached", timeout: 12000 }).then(() => true, () => false)) return;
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
  const { context, page, said } = await phone(browser, { w, h, theme, desk: DESK, set: s.set });
  if (LOOK_TODAY) await page.clock.setFixedTime(new Date(dayIso(0, 9)));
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
