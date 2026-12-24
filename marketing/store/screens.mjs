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
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as F from "../../scripts/look-fixtures.mjs";
import { BASE, LAUNCH, open, phone, playwright, sleep } from "../../scripts/phone.mjs";
import { writeRoomWavs } from "../../scripts/room-wavs.mjs";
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
  const fillers = words.filter((w) => /^(um|uh)$/i.test(w.word)).map((w) => ({ word: w.word.toLowerCase(), t: w.start }));
  const of = (word) => fillers.filter((f) => f.word === word).length, a = (n) => Math.round((n / seconds) * 60);
  return { ...A, repId: "rep-live", transcript: text, words, ...over, metrics: { ...A.metrics, durationS: seconds, wordCount: words.length, wpm: a(words.length), fillerCount: fillers.length, fillers, fillersPerMin: a(fillers.length), fillerCounts: { um: of("um"), uh: of("uh") }, topFiller: "um", ...metrics } };
}

const ADVICE = "Um, so the most overrated advice is, um, follow your passion. At sixteen my passion was, um, lying down. Nobody was, uh, hiring for that. So, um, do what pays.";
const UNIVERSITY = "So I think university is worth the debt, because it pays off eventually. You meet people you would never have met, and you get three years to work out what you are for.";
const WEDDING = "Um, the wedding was really nice. My uncle gave a speech that went on for forty minutes, and he cried at the part about the dog. So everybody cried at the part about the dog. I was very tired by the end, and I would go again tomorrow.";
const PARKING = "The last time I laughed until it hurt was at my nan. She was trying to park. She got out to look at the gap, she said that will do, and she walked off and left the car in the road.";
/** The week's boss, as the topic's own notes have it (lib/cold-topics.ts), with the one thing in it everybody gets wrong. */
const MARSHMALLOW = "So the marshmallow test is from the early seventies, at Stanford. They put a kid in a room with one marshmallow and said, um, if you wait fifteen minutes you get two. Then they followed the kids for years, and the ones who waited did better at school. So basically, um, waiting for a marshmallow makes you successful. I had three on the way here, um, so you can see how that is going.";
const CHECKED = {
  score: 57, coverage: 0.75, covered: [0, 1, 2], missed: [], confidentlyWrong: 1,
  claims: [
    ...["the marshmallow test is from the early seventies, at Stanford", "if you wait fifteen minutes you get two", "the ones who waited did better at school"].map((quote, point) => ({ quote, verdict: "supported", hedged: false, why: "It is in the notes.", point })),
    { quote: "waiting for a marshmallow makes you successful", verdict: "contradicted", hedged: false, why: "A 2018 study found the link mostly fades once you allow for family background.", point: 3 },
  ],
};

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
/** Her recordings up to yesterday, `n` of them, one or two a day. */
const life = (n) => { F.repsMode.rows = F.lifeRows(n, "yesterday"); };
const answers = (context, body) => context.route("**/api/analyze", async (r) => { await sleep(500); await r.fulfill(F.json(body)); });
/** The same, and from then on it is one of her recordings, as it is once it is stored. */
const landsAs = (context, body, row) => context.route("**/api/analyze", async (r) => {
  await sleep(500); F.repsMode.rows = [...F.repsMode.rows, { ...F.reps.at(-1), id: "rep-live", client_id: "live", created_at: new Date().toISOString(), scorable: true, ...row }]; await r.fulfill(F.json(body));
});
/** From Stop to one of the screens that come after a recording, every one on the way gone through by its own key. */
async function until(page, step) {
  await page.waitForSelector("[data-results]", { timeout: 30_000 });
  const at = () => page.evaluate(() => document.querySelector("[data-results]")?.dataset.step ?? null);
  for (let i = 0; i < 9; i++) {
    const is = await at(); if (is === step) return;
    /* a tap brings all of it, and its key comes last */
    await sleep(700); await page.mouse.click(200, 14);
    await page.waitForFunction(() => { const k = document.querySelector(".flow .shelf .key"); return k && k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 9000 }).catch(() => {});
    await sleep(450);
    const keys = page.locator(".flow .shelf .key"), away = keys.filter({ hasText: /^(Not now|Later|Skip|Done for)/ });
    await ((await away.count()) ? away : keys).first().click({ timeout: 5000 });
    await page.waitForFunction((was) => document.querySelector("[data-results]")?.dataset.step !== was, is, { timeout: 15_000 });
  }
  throw new Error(`never got to ${step}`);
}

/* -------------------------------------------------------------- the screens */

/**
 * name: { does, scale, theme, places, reads, out }. `does` leaves the page on the moment. `places` are
 * what the picture is laid out round, and `reads` the numbers it says. Where he is `out`, he has
 * stepped out of the screen: the picture draws him bigger, with the app's own code, and one of
 * him is enough. Nothing else on a screen is ever touched.
 */
export const SCREENS = {
  /* He goes through it once more, for the ums, and has the last of them. */
  count: {
    does: async ({ page, context, said }) => {
      life(5); await answers(context, scored(ADVICE, 21, { metrics: { stars: 1, repairCount: 0 } }));
      await open(page, "/rep?lesson=closed-mouth&q=2", said); await talk(page, 21); await stop(page);
      await page.waitForSelector(".wait-words[data-pass] .catch", { timeout: 30_000 });
      await page.evaluate(() => window.__at(() => !document.querySelector(".wait-words[data-pass] .catch:not([data-caught])"), 230));
    },
    places: { him: ".perch .demos", words: "words .wait-words p", end: "words main .ends > :last-child" },
    reads: { ums: () => document.querySelectorAll(".wait-words[data-pass] [data-caught]").length },
    out: ".perch .demos",
  },
  /* The practice interview, as it opens. */
  pen: {
    room: true,
    does: async ({ page, said }) => {
      await open(page, "/interview", said); await page.waitForSelector("[data-room-enter]"); await sleep(1600); await page.locator("[data-room-enter]").tap();
      await page.waitForFunction(() => document.querySelector(".room-bubble-text")?.textContent === "Sell me this pen.", null, { timeout: 40_000 });
      await sleep(700); await hold(page);
    },
  },
  /* Her record, with the recording of the first picture just cut into it: the newest ring has the five ums he counted. It is drawn bigger than the phone, so it is photographed twice as fine. */
  record: {
    scale: 6,
    does: async ({ page, context, said }) => {
      const body = scored(ADVICE, 21, { metrics: { stars: 1, repairCount: 0 } }), m = body.metrics; life(20);
      await landsAs(context, body, { lesson_id: "lesson:closed-mouth:2", duration_s: 21, transcript: ADVICE, words: body.words, fillers: m.fillers, filler_count: m.fillerCount, stars: 1 });
      await open(page, "/rep?lesson=closed-mouth&q=2", said); await talk(page, 21); await stop(page); await until(page, "groove");
      /* what he says over it comes once it is cut */
      await page.waitForFunction(() => { const h = document.querySelector("[data-groove] h1"); return h && getComputedStyle(h).visibility === "visible"; }, null, { timeout: 30_000 }); await sleep(2600); await hold(page);
    },
    places: { disc: ".rc-disc", him: ".rc-him .demos" },
    reads: { recordings: () => Number(document.querySelector(".rc-disc b").textContent) },
  },
  /* Hostile Q&A: what he asked back about her opening, and her part of the way into an answer. */
  convince: {
    does: async ({ page, context, said }) => {
      await context.route("**/api/hostile", async (r) => { await sleep(600); await r.fulfill(F.json({ question: { quoted: "it pays off eventually", question: "Which year is eventually?" }, transcript: UNIVERSITY, fillersPerMin: 0, midSentencePauses: 0, wordCount: 34, finished: false })); });
      await answers(context, scored(UNIVERSITY, 44));
      await open(page, "/hostile", said); await page.waitForSelector('main [role="radio"]', { timeout: 25_000 });
      for (let i = 0; i < 40 && !/University/.test(await page.innerText("main h1")); i++) { await page.click('main [aria-label="Another claim"]'); await sleep(420); }
      await page.getByRole("radio", { name: "For", exact: true }).click(); await sleep(500);
      await talk(page, 44); await stop(page); await talk(page, 21); await hold(page);
    },
    places: { tip: "words main .tip", line: "main .line", marks: ".round-marks" },
    out: "main .demos",
  },
  /* The weekly boss, after its fact check. The coach had no shorter way to say any of it, as it often has not. */
  actually: {
    does: async ({ page, context, said }) => {
      life(12); await answers(context, scored(MARSHMALLOW, 72, { mode: "boss", accuracy: CHECKED, coach: { ...F.analyzeBody.coach, supply: null } }));
      await open(page, "/rep?boss=marshmallow-test", said); await talk(page, 72); await stop(page); await until(page, "heard"); await sleep(1700); await hold(page);
    },
    places: { card: "[data-heard] .flat" },
    out: "[data-heard] .demos",
  },
  /* A word pressed in yesterday's recording, and what to say instead. */
  word: {
    does: async ({ page, context, said }) => {
      const { words, metrics: m } = scored(WEDDING, 38);
      F.extraReps.push({ ...F.reps.at(-1), id: "s-word", client_id: null, lesson_id: "lesson:the-landing:2", created_at: F.dayIso(1, 18), duration_s: 38, transcript: WEDDING, words, wpm: m.wpm, filler_count: m.fillerCount, fillers: m.fillers, pauses: [], stars: 3, ethos_index: 671, audio_path: "reps/x.webm", scorable: true });
      await context.route("**/api/audio**", (r) => r.fulfill(/\/sound$/.test(r.request().url()) ? { body: quiet(38), contentType: "audio/wav" } : F.json({ url: `${BASE}/api/audio/sound` })));
      await context.route("**/api/words", (r) => r.fulfill(F.json({ v: 2, verdict: "swap", replaces: "very tired", alternatives: ["worn out", "shattered", "running on fumes"], note: "", source: "model" })));
      await open(page, "/rep/s-word", said); await page.waitForSelector("[data-stored]", { timeout: 20_000 }); await sleep(1300);
      await page.locator(".words .tw", { hasText: "tired" }).first().click(); await page.waitForSelector(".sheet-panel .text-link", { timeout: 9000 }); await sleep(1500); await hold(page);
    },
    places: { sheet: ".sheet-panel", last: "words .sheet-panel .text-link" },
  },
  /* The recorder, forty-one seconds into a minute. Its line is what the mic heard, so its clock is run at three times its speed and no faster: at `talk`'s eleven, a phrase is one bar. */
  minute: {
    scale: 6, theme: "dark",
    does: async ({ page, said }) => {
      life(12); await open(page, "/rep?topic=t241", said); await page.waitForSelector(RECORD, { timeout: 30_000 }); await sleep(1300); await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 30_000 });
      await page.evaluate(() => window.__pace(3)); await page.waitForFunction(() => document.querySelector("[data-clock][data-on]")?.textContent === "0:41", null, { timeout: 60_000 }); await hold(page);
    },
    places: { topic: "words main .topic", tip: "words main .tip", line: "main .line", key: STOP, him: "main .demos" },
    out: "main .demos",
  },
  /* The day's stripe, on the hundredth day in a row. */
  hundred: {
    does: async ({ page, context, said }) => {
      const body = scored(PARKING, 34, { ethosIndex: 812, metrics: { stars: 3, repairCount: 0 } }); life(115);
      await landsAs(context, body, { lesson_id: "lesson:the-cold-open:1", duration_s: 34, transcript: PARKING, words: body.words, stars: 3, ethos_index: 812 });
      await open(page, "/rep?lesson=the-cold-open&q=1", said); await talk(page, 34); await stop(page); await until(page, "stripe");
      await sleep(600); await page.mouse.click(200, 14); await sleep(2600); await hold(page);
    },
    reads: { days: () => Number(document.querySelector("[data-step=stripe] .huge").innerText) },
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
    const { context, page, said } = await phone(await browserFor(s.room ? hears.room : hears.her), { w, h, scale: s.scale ?? scale, theme: s.theme, ua: IPHONE.app });
    try {
      await context.addInitScript(holdable); await context.addInitScript(...(s.room ? [shell] : [stand, { app: true }]));
      await context.route("**/api/ai-consent*", (r) => r.fulfill(F.json({ required: false, consent: true, version: 1 })));
      await context.route("**/_vercel/**", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
      await s.does({ page, context, said });
      const at = await placesOf(page, { column: "main", ...s.places }), reads = {};
      for (const [k, f] of Object.entries(s.reads ?? {})) reads[k] = await page.evaluate(f);
      const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
      if (s.out) await page.locator(s.out).first().evaluate((e) => { e.style.visibility = "hidden"; });
      await page.screenshot({ path: `${dir}${name}.png` });
      writeFileSync(`${dir}${name}.json`, JSON.stringify({ w, h, at, reads, text, lines: await linesOf(page) }));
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
