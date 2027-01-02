/**
 * The screens inside the App Store pictures: the app itself, open on a phone of the size
 * Apple asks for, photographed at that phone's own width and scale. Nothing in here draws
 * anything. marketing/store/render.mjs is the command; this is its camera.
 *
 * It is the iPhone app and not a browser: a browser offers a camera, the app does not, and a
 * picture of one would be of something nobody gets. Whoever is on it is made up and on the
 * free plan (scripts/look-fixtures.mjs), with a first name of her own. What she says in each
 * recording, and what comes back about it, is written here, inside what the servers may
 * answer. The page's server is this file, as it is for the look loop's cameras, so nothing
 * is sent anywhere and no key is needed.
 *
 * Every picture is of a moment, and some last a tenth of a second (the last um being caught).
 * So a page can be told to hold still: its clocks stop, its animations stop where they are,
 * and it is photographed at leisure.
 */
import { AWAY, moved } from "./day.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as F from "../../scripts/look-fixtures.mjs";
import { BASE, LAUNCH, open, phone, playwright, sleep } from "../../scripts/phone.mjs";
import { writeRoomWavs } from "../../scripts/room-wavs.mjs";
import { STORE_SESSION, withStore } from "../../scripts/app-store-stub.mjs";
import { IPHONE, VOICE, mic, stand } from "../../scripts/voice.mjs";

F.profile.display_name = "Mina";
F.session.user.email = "mina@example.com";

/* ------------------------------------------------------------- holding still */

/** In the page, before anything of the app's: `__hold()` stops it where it is, `__at(is, ms)` stops it so long after the frame `is` comes true, and `__pace(k)` runs its clocks at k times their speed. */
function holdable() {
  const perf = performance.now.bind(performance), date = Date.now.bind(Date);
  let pace = 1, was = [perf(), date()], is = [...was];
  performance.now = () => is[0] + (perf() - was[0]) * pace;
  Date.now = () => Math.round(is[1] + (date() - was[1]) * pace);
  window.__pace = (k) => { is = [performance.now(), Date.now()]; was = [perf(), date()]; pace = k; };
  const later = window.setTimeout.bind(window), every = window.setInterval.bind(window), frame = window.requestAnimationFrame.bind(window);
  let held = false;
  const run = (f, a) => { if (!held && typeof f === "function") f(...a); };
  window.setTimeout = (f, ms, ...a) => later(() => run(f, a), ms);
  window.setInterval = (f, ms, ...a) => every(() => run(f, a), ms);
  window.requestAnimationFrame = (f) => frame((t) => run(f, [t]));
  window.__hold = () => { held = true; for (const a of document.getAnimations()) { try { a.pause(); } catch { /* it has just ended */ } } };
  window.__at = (is, then) => new Promise((yes) => { const look = () => (is() ? later(() => { window.__hold(); yes(); }, then) : frame(look)); look(); });
}
const hold = (page) => page.evaluate(() => window.__hold());
/** The app's own shell, with nothing plugged into it. (scripts/voice.mjs `stand` is one too, with a clock that can be run on; the room has a microphone of its own.) */
function shell() {
  window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
}

/* ------------------------------------------------------------- what she says */

/** Words with the times a transcript has them at, spread over so many seconds as somebody talks: a breath at a comma, more at a full stop. */
function timed(text, seconds) {
  const raw = text.split(/\s+/).filter(Boolean);
  const long = raw.map((w) => 0.6 + w.length * 0.09 + (/[.?!]$/.test(w) ? 2.6 : /,$/.test(w) ? 0.7 : 0));
  const k = (seconds - 0.7) / long.reduce((a, b) => a + b, 0), r = (n) => Math.round(n * 100) / 100;
  let t = 0.35;
  return raw.map((w, i) => { const start = t; t += long[i] * k; return { word: w.replace(/[^\p{L}\p{N}'’]/gu, ""), start: r(start), end: r(start + Math.min(0.42, long[i] * k * 0.8)) }; });
}

/** What the scoring server answers for a recording of these words. */
function scored(text, seconds, { metrics, ...over } = {}) {
  const A = F.analyzeBody, words = timed(text, seconds);
  const fillers = words.filter((w) => /^(um|uh|like)$/i.test(w.word)).map((w) => ({ word: w.word.toLowerCase(), t: w.start }));
  const of = (word) => fillers.filter((f) => f.word === word).length, a = (n) => Math.round((n / seconds) * 60);
  return { ...A, repId: "rep-live", transcript: text, words, ...over, metrics: { ...A.metrics, durationS: seconds, wordCount: words.length, wpm: a(words.length), fillerCount: fillers.length, fillers, fillersPerMin: a(fillers.length), fillerCounts: { um: of("um"), uh: of("uh"), like: of("like") }, topFiller: "um", ...metrics } };
}

/* Heard by the app's own counter (lib/metrics.ts) as five: um, um, like, uh, um. It is read by people of sixteen, so nothing in it has a second meaning. */
const ADVICE = "Um, so the most overrated advice is, um, follow your passion. My passion is, like, naps. Nobody is, uh, hiring for naps. So, um, do what pays.";
/* What she says in it that there is a better word for is a sentence of three words, so what it turns into goes on one line. */
const WEDDING = "Um, the wedding was really nice. My uncle gave a speech that went on for forty minutes, and he cried at the part about the dog. So everybody cried at the part about the dog. I was very tired.";

/** Her first week, a day at a time: what each recording came to. Every picture's numbers are from it, and the free plan opens all of it. */
const WEEK = [[611, 628], [619, 637], [642, 631, 655], [648, 660], [639, 664], [671, 690, 653], [676, 662]];
/** Her recordings as far as the one that came to `until`, and not that one; or all of them. */
function week(until) {
  const made = WEEK.flatMap((day, i) => day.map((score, j) => ({ score, at: F.dayIso(WEEK.length - 1 - i, [8, 18, 18.5][j] - (i % 3) * 0.4) }))), rows = F.lifeRows(made.length);
  F.repsMode.rows = rows.map((r, i) => ({ ...r, created_at: made[i].at, ethos_index: made[i].score })).slice(0, until === undefined ? undefined : made.findIndex((m) => m.score === until));
}

/** So many seconds of nothing, for a key that plays something. */
function quiet(seconds) {
  const n = seconds * 8000, b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  return b;
}

/* ------------------------------------------------------------- doing things */

const RECORD = 'main button[data-record="start"]:not([aria-disabled])', STOP = 'main button[data-record="stop"]';
/** Press Record and talk, the recording's own clock run on to `s` seconds. */
async function talk(page, s) {
  await page.waitForSelector(RECORD, { timeout: 30_000 }); await sleep(1300);
  await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 30_000 }); await sleep(1800);
  await page.evaluate((s) => window.__fast(s), s); await page.waitForFunction(() => !window.__going, null, { timeout: 30_000 }); await sleep(400);
}
const stop = (page) => page.click(STOP);
const answers = (context, body) => context.route("**/api/analyze", async (r) => { await sleep(500); await r.fulfill(F.json(body)); });
/* -------------------------------------------------------------- the screens */

/**
 * name: { does, scale, theme, places, reads, off }. `does` leaves the page on the moment, `places` are
 * what the picture is laid out round, and `reads` the numbers it says. What a picture draws itself, bigger,
 * is taken `off` its screen: what the man with the pen says, and the needle, where the line in the picture is
 * what it was cutting. Nothing else on a screen is ever touched.
 */
export const SCREENS = {
  /* He goes through it once more, for the ums, and has the last of them: what she said, and her line with each one numbered. */
  count: {
    does: async ({ page, context, said }) => {
      week(664); await answers(context, scored(ADVICE, 21, { metrics: { stars: 2, repairCount: 0 } }));
      await open(page, "/rep?lesson=closed-mouth&q=2", said); await talk(page, 21); await stop(page);
      await page.waitForSelector(".wait-words[data-pass] .catch", { timeout: 30_000 });
      await page.evaluate(() => window.__at(() => !document.querySelector(".wait-words[data-pass] .catch:not([data-caught])"), 230));
    },
    places: { booth: "main .booth", says: "words main .booth .wait-words" }, off: "main .booth .topic",
    reads: { ums: () => document.querySelectorAll(".wait-words[data-pass] [data-caught]").length, likes: () => [...document.querySelectorAll(".wait-words[data-pass] [data-caught]")].filter((e) => /like/i.test(e.textContent)).length },
  },
  /* The one he has just gone through, scored: the same five, where they were along it, and her best so far. On a phone a little shorter, so that there is room for what he says of it. */
  score: {
    h: 846,
    does: async ({ page, context, said }) => {
      const A = F.analyzeBody, { transcript, words, metrics: { fillers, fillerCount, fillerCounts, topFiller, fillersPerMin } } = scored(ADVICE, 62);
      week(664); await answers(context, { ...A, repId: "rep-live", ethosIndex: 664, previousIndex: 639, transcript, words, metrics: { ...A.metrics, fillers, fillerCount, fillerCounts, topFiller, fillersPerMin, disfluenciesPerMin: fillersPerMin, repairCount: 0, repairsPerMin: 0 } });
      await open(page, "/rep?topic=t2&back=%2F", said); await talk(page, 62); await stop(page); await page.waitForSelector("[data-results]", { timeout: 30_000 });
      await sleep(2500); await page.mouse.click(200, 14); await page.waitForFunction(() => { const k = document.querySelector(".flow .shelf .key"); return k && k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 15_000 }); await sleep(1500);
    },
    places: { booth: "main .score-booth", last: "main .score .pane" },
  },
  /* The practice interview, as it opens. */
  pen: {
    room: true,
    does: async ({ page, said }) => {
      await open(page, "/interview", said); await page.waitForSelector("[data-room-enter]"); await sleep(1600); await page.locator("[data-room-enter]").tap();
      await page.waitForFunction(() => document.querySelector(".room-bubble-text")?.textContent === "Sell me this pen.", null, { timeout: 40_000 });
      await sleep(700); await hold(page);
    },
    off: ".room-bubble, main button:has(svg)",
  },
  /* Hostile Q&A, before anybody has said a word. */
  argue: {
    does: async ({ page, said }) => {
      await open(page, "/hostile", said); await page.waitForSelector(".pair .key", { timeout: 25_000 });
      for (let i = 0; i < 60 && !/University/.test(await page.innerText("main h1")); i++) { await page.click('main [aria-label*="nother"]'); await sleep(700); }
      await sleep(900); await hold(page);
    },
    places: { keys: ".pair" }, off: ".hq-head, .flow-bar",
  },
  /* The recorder, forty-one seconds into a minute. Its line is what the mic heard, so its clock is run at three times its speed and no faster: at `talk`'s eleven, a phrase is one bar. */
  minute: {
    h: 888,
    theme: "dark",
    does: async ({ page, said }) => {
      week(662); await open(page, "/rep?topic=t35", said); await page.waitForSelector(RECORD, { timeout: 30_000 }); await sleep(1300); await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 30_000 });
      await page.evaluate(() => window.__pace(3)); await page.waitForFunction(() => document.querySelector("[data-clock][data-on]")?.textContent === "0:41", null, { timeout: 60_000 }); await hold(page);
    },
    places: { topic: "words main .topic", booth: "main .booth", key: STOP },
  },
  /* A word pressed in yesterday's recording, and what to say instead. */
  word: {
    does: async ({ page, context, said }) => {
      const { words, metrics: m } = scored(WEDDING, 38);
      F.extraReps.push({ ...F.reps.at(-1), id: "s-word", client_id: null, lesson_id: "lesson:the-landing:2", created_at: F.dayIso(1, 18), duration_s: 38, transcript: WEDDING, words, wpm: m.wpm, filler_count: m.fillerCount, fillers: m.fillers, pauses: [], stars: 3, ethos_index: 671, audio_path: "reps/x.webm", scorable: true });
      await context.route("**/api/audio**", (r) => r.fulfill(/\/sound$/.test(r.request().url()) ? { body: quiet(38), contentType: "audio/wav" } : F.json({ url: `${BASE}/api/audio/sound` })));
      await context.route("**/api/words", (r) => r.fulfill(F.json({ v: 2, verdict: "swap", replaces: "very tired", alternatives: ["running on fumes", "dead on my feet"], note: "", source: "model" })));
      await open(page, "/rep/s-word", said); await page.waitForSelector("[data-stored]", { timeout: 20_000 }); await sleep(1300);
      await page.locator(".words [data-better]", { hasText: "very" }).first().click(); await page.waitForSelector(".sheet-panel .text-link", { timeout: 9000 });
      /* it says the word as it opens, and its key is a key again once it has been told that will do */
      await sleep(1700); const key = page.locator(".sheet-panel .hear-it[aria-pressed=true]"); if (await key.count()) await key.click(); await page.mouse.move(2, 2); await sleep(900); await hold(page);
    },
    places: { sheet: ".sheet-panel", last: "words .sheet-panel .text-link", said: ".sheet-panel .key:not(.hear-it)" },
  },
  /* Her first week of it, on a phone a little shorter: the chart gives way, and there is air over it. */
  log: {
    h: 850,
    does: async ({ page, said }) => { week(); await open(page, "/history", said); await page.waitForSelector("main .log-top"); await sleep(1900); await hold(page); },
    places: { booth: "main .log-top" },
    /* the foot of every week of the month, as far down as the phone goes */
    reads: { weeks: () => [...new Set([...document.querySelectorAll("main .log-cal .log-day")].map((e) => Math.round(e.getBoundingClientRect().bottom)))].filter((y) => y > 0).sort((a, b) => a - b), up: () => Number(/\+(\d+)\s*since day 1/.exec(document.querySelector("main .log-top").innerText.replace(/\s+/g, " "))[1]) },
  },
  /* The record on Today, four short of gold. It is drawn bigger than the phone, so it is photographed twice as fine. */
  record: {
    finer: 2,
    does: async ({ page, said }) => { F.repsMode.rows = F.lifeRows(41, "yesterday"); await open(page, "/", said); await page.waitForSelector("button.rc-disc"); await sleep(3200); await hold(page); },
    places: { disc: "button.rc-disc" }, off: ".rc-arm",
  },
  /* Premium's page, as the app has it with Apple's own prices. It is in none of the eight: App Store Connect wants it beside each of the three plans. */
  plans: {
    store: { storefront: "AU", notify: "granted", intro: "trial" },
    does: async ({ page, said }) => { await open(page, "/settings/plan?paywall=1", said); await page.waitForSelector('[role="dialog"] .sell', { timeout: 25_000 }); await sleep(3200); await hold(page); },
  },
};

/* --------------------------------------------------------------- the camera */

/** Where things are, in the phone's own points: [left, top, width, height]. "words …" is only as big as the words in it that can be seen: the app keeps room for others that may stand there. */
const placesOf = (page, wanted) => page.evaluate((wanted) => Object.fromEntries(Object.entries(wanted).map(([name, q]) => {
  const only = q.startsWith("words "), sel = only ? q.slice(6) : q;
  const el = [...document.querySelectorAll(sel)].findLast((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== "hidden"; });
  if (!el) throw new Error(`there is no ${sel} on the screen`);
  const all = [];
  if (only) for (const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); walk.nextNode(); ) { if (getComputedStyle(walk.currentNode.parentElement).visibility === "hidden") continue; const r = document.createRange(); r.selectNodeContents(walk.currentNode); all.push(...[...r.getClientRects()].filter((x) => x.width > 1)); }
  else all.push(el.getBoundingClientRect());
  const l = Math.min(...all.map((r) => r.left)), t = Math.min(...all.map((r) => r.top));
  return [name, [l, t, Math.max(...all.map((r) => r.right)) - l, Math.max(...all.map((r) => r.bottom)) - t].map((n) => Math.round(n * 100) / 100)];
})), wanted);

/** Every line of words that can be read on it, and where: [words, left, top, width, height]. Behind a sheet nothing can. */
const linesOf = (page) => page.evaluate(() => {
  const all = [], r = document.createRange();
  for (const walk = document.createTreeWalker([...document.querySelectorAll(".sheet-panel")].at(-1) ?? document.body, NodeFilter.SHOW_TEXT); walk.nextNode(); ) {
    const said = walk.currentNode.textContent.trim(), by = walk.currentNode.parentElement; if (!said || by.closest("script, style, .sr-only") || !by.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    r.selectNodeContents(walk.currentNode); for (const b of r.getClientRects()) if (b.width > 3 && b.height > 3) all.push([said, b.left, b.top, b.width, b.height]);
  }
  return all;
});

/**
 * Photograph `names` on a phone `w` by `h` points at `scale`, each into `${dir}${name}.png`, and
 * what is where on it and what it says into `${name}.json`. One at a time: a picture of a busy
 * machine is of the wrong moment. Gives back the names it could not get to in three goes.
 */
export async function shoot(names, { w, h, scale = 3, dir, log = console.log }) {
  mkdirSync(dir, { recursive: true });
  const { chromium } = await playwright(), browsers = {}, failed = [];
  const hears = { room: writeRoomWavs(join(tmpdir(), "ethos-room-wavs")).speaking, her: VOICE };
  const browserFor = async (file) => (browsers[file] ??= await chromium.launch({ args: [...LAUNCH.args, mic(file)] }));
  for (const name of names) for (let go = 1; go; go++) {
    const s = SCREENS[name];
    F.resetPlan(); F.repsMode.rows = null; F.extraReps.length = 0;
    const high = s.h ?? h, { context, page, said } = await phone(await browserFor(s.room ? hears.room : hears.her), { w, h: high, scale: (s.finer ?? 1) * scale, theme: s.theme, ua: IPHONE.app });
    try {
      await context.addInitScript(moved, AWAY); await context.addInitScript(() => localStorage.setItem("ethos.welcomed", new Date(Date.now() - 6.4 * 86_400_000).toISOString())); await context.addInitScript(holdable);
      if (s.store) { await context.addInitScript((who) => { for (const k of ["sb-supabase-auth-token", "sb-supabase.local-auth-token"]) localStorage.setItem(k, JSON.stringify(who)); }, STORE_SESSION); await withStore(context, s.store); }
      else await context.addInitScript(...(s.room ? [shell] : [stand, { app: true }]));
      await context.route("**/api/ai-consent*", (r) => r.fulfill(F.json({ required: false, consent: true, version: 1 })));
      await context.route("**/_vercel/**", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
      await s.does({ page, context, said });
      const at = await placesOf(page, { column: "main", ...s.places }), reads = {};
      for (const [k, f] of Object.entries(s.reads ?? {})) reads[k] = await page.evaluate(f);
      const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
      if (s.off) await page.locator(s.off).evaluateAll((all) => all.forEach((e) => { e.style.visibility = "hidden"; }));
      await page.screenshot({ path: `${dir}${name}.png` });
      writeFileSync(`${dir}${name}.json`, JSON.stringify({ w, h: high, at, reads, text, lines: await linesOf(page) }));
      const heard = [...new Set(said)].filter((x) => !/_vercel/.test(x));
      log(`${name} ${w}x${h}${heard.length ? `, and the page said: ${heard.join(" | ")}` : ""}`);
      go = -1;
    } catch (e) {
      await page.screenshot({ path: `${dir}${name}.stuck.png` }).catch(() => {});
      log(`${name} ${w}x${h}: ${e.message.split("\n")[0]}${go < 3 ? ", again" : ""}`);
      if (go === 3) { failed.push(name); go = -1; }
    }
    await context.close().catch(() => {});
  }
  for (const b of Object.values(browsers)) await b.close();
  return failed;
}
