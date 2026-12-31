/**
 * Every state of Games, the week's boss, Upload and the camera check, side by side,
 * and whether every topic the boss has fits its place.
 *
 *   node scripts/look-games.mjs                            all of them, both themes, 393x852
 *   node scripts/look-games.mjs boss upload-done --size 320x568 --theme dark --dir /tmp/x
 *   node scripts/look-games.mjs fit                        52 topics at five widths: two lines at most, none cut, the
 *                                                          same lines on the first screen, the reading and the recorder,
 *                                                          and all of its facts on the reading at once
 *
 * A name is the start of a state's name below ("boss" is all of the boss's). For one
 * screen use scripts/peek.mjs; this reaches what it can't: a week already taken, every
 * round spent, what the server says to an upload. The camera check needs the model that
 * reads a body, which comes from outside: LOOK_POSE_MODEL=<dir with pose_landmarker_lite.task>
 * (scripts/fetch-pose-assets.mjs has its address). Without it, it stops at a camera that
 * won't open. Nobody stands in front of a fake camera, so what the four takes came to is
 * put there by hand.
 *
 * It exits 1 when a state could not be reached, a page threw, or a topic does not fit.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv.splice(i, 2)[1]; };
const DIR = flag("dir", process.env.PEEK_DIR ?? "/tmp/peek").replace(/\/?$/, "/");
const SIZES = flag("size", "393x852").split(",").map((s) => s.split("x").map(Number));
const THEMES = flag("theme", "light,dark").split(",");
const { LAUNCH, open, phone, playwright, sheet, sleep } = await import("./phone.mjs");
const { analyzeBody, extraReps, gamesMode, reps, resetPlan, session } = await import("./look-fixtures.mjs");
const { withStore } = await import("./app-store-stub.mjs");
mkdirSync(DIR, { recursive: true });

/* ---- the recordings some of them need ---- */
const ago = (hours) => new Date(Date.now() - hours * 3_600_000).toISOString();
const take = (id, over) => ({ id, client_id: id, mode: "daily", duration_s: 80, wpm: 140, filler_count: 2, fillers: [], pauses: [], transcript: "x", stars: 2, ethos_index: 655, created_at: ago(1), ...over });
/* their last boss, whose number is the one to beat, and this week's: not beaten, or beaten */
const LAST = take("boss-last", { lesson_id: "boss:crispr", boss_topic_id: "crispr", mode: "boss", ethos_index: 648, created_at: ago(24 * 9), accuracy: { score: 75, coverage: 0.75, covered: [0, 1, 2], missed: [], confidentlyWrong: 0, claims: [] } });
const TAKEN = { ...LAST, id: "boss-now", client_id: "boss-now", lesson_id: "boss:great-vowel-shift", boss_topic_id: "great-vowel-shift", ethos_index: 602, created_at: ago(1), accuracy: { ...LAST.accuracy, score: 40, coverage: 0.5, covered: [0, 1] } };
const BEATEN = { ...TAKEN, ethos_index: 675, accuracy: LAST.accuracy };
const BEATEN_ALL = { ...BEATEN, accuracy: { ...LAST.accuracy, score: 96, coverage: 1, covered: [0, 1, 2, 3] } };
/* the check of its points never came back */
const UNCHECKED = { ...TAKEN, accuracy: null };
const THREE_ROUNDS = [1, 3, 5].map((h) => take(`round-${h}`, { lesson_id: "hostile-take", created_at: ago(h) }));
/* the day's three scores, used */
const TODAY = [0.02, 0.04, 0.06].map((h) => take(`today-${h}`, { lesson_id: "topic:t1", ethos_index: 640, created_at: ago(h) }));
const THREE_STARS = take("three-now", { lesson_id: "f1", stars: 3 });

/* ---- something to upload: `seconds` of a voice that stops for breath ---- */
function wav(seconds, rate = 8000) {
  const n = seconds * rate; const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const t = i / rate; b.writeInt16LE(Math.round((t % 9.5 < 7.6 ? 0.2 + 0.2 * Math.abs(Math.sin(t * 5.1)) : 0.002) * Math.sin(2 * Math.PI * 170 * t) * 32767), 44 + i * 2); }
  return b;
}
/** a file chosen before the page has woken up is chosen from nobody */
const choose = async (page, buffer, mimeType = "audio/wav") => { await page.waitForFunction(() => Object.keys(document.querySelector("#upload-file") ?? {}).some((k) => k.startsWith("__reactProps"))); await page.setInputFiles("#upload-file", { name: "memo.wav", mimeType, buffer }); };
const upload = async (page) => { await page.locator("text=Choose a file").waitFor(); await choose(page, wav(41)); };
/** the scoring server, answering for this state */
const answers = (status, body) => (context) => context.route("**/api/analyze", (r) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) }));
/** the server as the recorder and an upload hear it, a line at a time: nothing until `__open()`, and then what `__say()` is given */
const held = (context) => context.addInitScript(() => {
  const real = window.fetch.bind(window), enc = new TextEncoder();
  window.fetch = (input, init) => (/\/api\/analyze\b/.test(typeof input === "string" ? input : (input.url ?? input.href)) ? new Promise((resolve) => { window.__open = () => resolve(new Response(new ReadableStream({ start(c) { window.__say = (line) => c.enqueue(enc.encode(JSON.stringify(line) + "\n")); } }), { status: 200, headers: { "Content-Type": "application/x-ndjson" } })); }) : real(input, init));
});
const early = (({ transcript, words, metrics: m }) => ({ transcript, words, durationS: m.durationS, wordCount: m.wordCount, wpm: m.wpm, fillerCount: m.fillerCount, fillers: m.fillers, scorable: true, reads: true }))(analyzeBody);

const see = (text) => (page) => page.locator(`text=${text}`).first().waitFor();
/** a key that has only just come takes no notice of a tap, in case it is the second half of the one before (components/press/still.ts NEW_MS) */
const NEW = 450;
const press = async (page, text) => { await sleep(NEW); await page.locator(`text=${text}`).first().click(); await sleep(500); };
/** the page has the phone's own week, so a press is answered */
const awake = (page) => page.waitForFunction(() => /^Explain/.test(document.querySelector(".boss-ask")?.textContent ?? ""));
const foot = async (page) => { await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(250); };
const hold = async (page, selector) => { const b = await page.locator(selector).first().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); };
const lobby = see("Start reading");
/** one of the topics, looked for and chosen */
const picked = async (page, word, title) => { await lobby(page); await press(page, "Pick a topic"); await page.fill("#boss-search", word); await press(page, title); await page.locator("[role=dialog]").waitFor({ state: "detached" }); };
const camera = async (page, n) => { await page.waitForFunction(() => Object.keys(document.querySelector("main .key") ?? {}).some((k) => k.startsWith("__reactProps"))); await sleep(900); for (const key of ["Let’s go", "They’re there", "It’s propped"].slice(0, n)) await press(page, key); };
/** the model that reads a body, and the engine it runs on, from this machine */
const MODEL = process.env.LOOK_POSE_MODEL; const POSE = !!MODEL && existsSync(join(MODEL, "pose_landmarker_lite.task"));
const WASM = new URL("../node_modules/@mediapipe/tasks-vision/wasm/", import.meta.url).pathname;
const reads = (context) => context.route("**/pose/**", (r) => { const f = new URL(r.request().url()).pathname.split("/").pop(); const p = f.endsWith(".task") ? join(MODEL, f) : join(WASM, f); return existsSync(p) ? r.fulfill({ body: readFileSync(p), contentType: f.endsWith(".js") ? "text/javascript" : f.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" }) : r.fulfill({ status: 404, body: "" }); });
const filmed = async (p) => { await camera(p, 3); await press(p, "Start the camera"); await p.locator("text=I’m in it").waitFor({ timeout: 60_000 }); await sleep(600); };
/** four takes made, which takes a body: the page's own state, set through React's */
const measured = (p) => p.evaluate(() => {
  const of = (gestureRate, postureDrift, headStability, eyeLinePct, headLift, neckGap, presenceScore) => ({ metrics: { gestureRate, postureDrift, headStability, eyeLinePct, headLift, neckGap, presenceScore }, usableFrames: 118, scorable: true });
  const takes = [["composed", of(21, 0.018, 0.021, 88, 1.42, 0.46, 82)], ["slouch", of(9, 0.061, 0.055, 71, 1.18, 0.29, 47)], ["look-away", of(12, 0.024, 0.038, 9, 1.37, 0.43, 41)], ["hands-hidden", of(0, 0.02, 0.024, 84, 1.4, 0.45, 58)]].map(([label, result]) => ({ label, result, frames: [] }));
  const main = document.querySelector("main"); let at = main[Object.keys(main).find((k) => k.startsWith("__reactFiber"))];
  while (at && at.type?.name !== "CalibratePage" && !(at.memoizedState?.queue && at.memoizedState.memoizedState === 3)) at = at.return;
  const hooks = []; for (let h = at.memoizedState; h; h = h.next) if (h.queue?.dispatch) hooks.push(h.queue.dispatch);
  /* first, camera, take, left, done, in the order the page has them */
  hooks[4](takes); hooks[2](null);
});
/** both of this week's spins gone: the week is the phone's own */
const spentSpins = (context) => context.addInitScript(() => { const d = new Date(); const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); localStorage.setItem("ethos.boss.spins", JSON.stringify({ week: monday.toISOString().slice(0, 10), used: 2 })); });

/** this week's has been deleted: it took the week all the same (lib/spent.ts) */
const deletedBoss = (context) => context.addInitScript(() => localStorage.setItem("ethos.spent", JSON.stringify([{ id: "gone", lesson_id: "boss:el-nino", created_at: new Date().toISOString(), of: null }])));

/** a guest who has had their one recording, and said Later */
const signs = (context) => context.addInitScript((session) => {
  for (const k of ["sb-supabase-auth-token", "sb-supabase.local-auth-token"]) localStorage.setItem(k, JSON.stringify({ ...session, user: { ...session.user, is_anonymous: true, email: "" } }));
  localStorage.setItem("ethos.first.scored", "2026-12-01T00:00:00Z"); localStorage.setItem("ethos.first.later", "2026-12-01T00:00:00Z");
  localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: { ageBand: "18_24", pains: ["fillers"] }, step: 9, done: true, synced: true }));
}, session);

/** name, path, then what makes it so: rows (as well as the fixture's, which have no boss in them), plan, played, net, context, and what to do there */
const STATES = [
  ["games", "/games", { rows: [LAST], then: see("648 to beat") }],
  ["games-first", "/games", { then: see("Level 1") }],
  ["games-two-left", "/games", { rows: TODAY.slice(0, 1), then: see("2 scores left today") }],
  ["games-stars-only", "/games", { rows: TODAY, then: see("Stars only until midnight") }],
  ["games-premium", "/games", { rows: [LAST], plan: "code", played: true, then: see("Mastered") }],
  ["games-end", "/games", { then: async (p) => { await see("Level 1")(p); await foot(p); } }],
  ["games-pressed", "/games", { then: async (p) => { await see("Level 1")(p); await hold(p, ".boss-face"); }, settle: 0 }],
  ["games-waiting", "/games", { net: [["**/rest/v1/reps**", "slow"]], then: async (p) => { await awake(p); await press(p, "I cut in"); } }],
  /* everything a day has, had */
  ["games-spent", "/games", { rows: [LAST, TAKEN, ...THREE_ROUNDS], played: true, then: see("Some points were missed") }],
  ["games-spent-end", "/games", { rows: [TAKEN, ...THREE_ROUNDS], played: true, then: async (p) => { await see("Opens on")(p); await foot(p); } }],
  /* beaten on the score, with a point missed: it never says that all of them were covered */
  ["games-beaten", "/games", { rows: [LAST, BEATEN], then: see("Won on score") }],
  ["games-beaten-all", "/games", { rows: [LAST, BEATEN_ALL], then: see("All points covered") }],
  ["games-unchecked", "/games", { rows: [LAST, UNCHECKED], then: see("Done this week") }],
  ["games-premium-end", "/games", { plan: "code", played: true, then: async (p) => { await see("Mastered")(p); await foot(p); } }],
  /* where Premium is for sale, what is not free today is up, and says so */
  ["games-sold-end", "/games", { store: true, played: true, then: async (p) => { await p.locator(".pk-fact.text-royal-ink").nth(1).waitFor(); await foot(p); } }],
  /* no account, and the one recording that needs none is made */
  ["games-wall", "/games", { context: signs, then: see("need an account") }],
  ["games-wall-end", "/games", { context: signs, then: async (p) => { await see("need an account")(p); await foot(p); } }],
  /* their rounds are on the other side of the Log, and one press from here (#491) */
  ["games-scores", "/games", { played: true, then: async (p) => { await press(p, "Your game scores"); await p.waitForURL(/\/history\?view=games$/); await p.locator("main .log-row, main .log-game").first().waitFor(); } }],
  ["games-no-levels", "/games", { net: [["**/rest/v1/reps**", "500"]], then: see("levels didn’t load") }],
  ["games-no-plan-end", "/games", { net: [["**/rest/v1/profiles**", "500"]], then: async (p) => { await see("plan didn’t load")(p); await foot(p); } }],
  ["games-offline", "/games", { then: async (p, c) => { await see("Level 1")(p); await c.setOffline(true); } }],
  ["boss", "/boss", { rows: [LAST], then: see("or beat the score") }],
  ["boss-first", "/boss", { then: see("2 more topics") }],
  ["boss-long", "/boss", { rows: [LAST], plan: "code", then: (p) => picked(p, "cosmic", "The cosmic microwave background") }],
  ["boss-turning", "/boss", { then: async (p) => { await see("2 more topics")(p); await sleep(NEW); await p.locator('[aria-label^="Another topic"]').click(); await sleep(380); }, settle: 0 }],
  /* the topic they had is one press away, and costs nothing */
  ["boss-spun", "/boss", { then: async (p) => { await see("2 more topics")(p); await sleep(NEW); await p.locator('[aria-label^="Another topic"]').click(); await see("Back to El Niño")(p); await see("1 more topic")(p); } }],
  ["boss-reading", "/boss", { then: async (p) => { await see("2 more topics")(p); await press(p, "Start reading"); } }],
  ["boss-reading-most", "/boss", { plan: "code", then: async (p) => { await picked(p, "position", "The Global Positioning System"); await press(p, "Start reading"); } }],
  ["boss-late", "/boss", { fast: true, then: async (p) => { await see("2 more topics")(p); await press(p, "Start reading"); await p.locator("text=/^0:0[5-9]$/").waitFor(); }, settle: 0 }],
  ["boss-earned", "/boss", { rows: [THREE_STARS], then: see("3 more topics") }],
  ["boss-no-spins", "/boss", { context: spentSpins, then: see("One go a week") }],
  ["boss-no-check", "/boss", { rows: TODAY, then: see("Read it anyway") }],
  ["boss-no-spins-sold", "/boss", { store: true, context: spentSpins, then: see("Premium") }],
  ["boss-taken", "/boss", { rows: [LAST, TAKEN], then: see("Some points were missed") }],
  ["boss-beaten", "/boss", { rows: [LAST, BEATEN], then: see("Won on score") }],
  ["boss-beaten-all", "/boss", { rows: [LAST, BEATEN_ALL], then: see("All points covered") }],
  ["boss-unchecked", "/boss", { rows: [LAST, UNCHECKED], then: see("See how it went") }],
  ["boss-deleted", "/boss", { context: deletedBoss, then: see("Back to Games") }],
  ["boss-taken-sold", "/boss", { store: true, rows: [LAST, TAKEN], then: see("Another one with Premium") }],
  ["boss-another", "/boss", { rows: [LAST, TAKEN], plan: "code", then: see("Take another one") }],
  ["boss-topics", "/boss", { plan: "code", then: async (p) => { await lobby(p); await press(p, "Pick a topic"); } }],
  ["boss-topics-down", "/boss", { plan: "code", then: async (p) => { await lobby(p); await press(p, "Pick a topic"); await p.locator(".topic-list").evaluate((el) => el.scrollTo(0, 1300)); } }],
  ["boss-topics-found", "/boss", { plan: "code", then: async (p) => { await lobby(p); await press(p, "Pick a topic"); await p.fill("#boss-search", "internet"); } }],
  ["boss-topics-none", "/boss", { plan: "code", then: async (p) => { await lobby(p); await press(p, "Pick a topic"); await p.fill("#boss-search", "pancakes"); } }],
  ["boss-no-plan", "/boss", { net: [["**/rest/v1/profiles**", "500"]], then: see("plan didn’t load") }],
  ["boss-offline", "/boss", { then: async (p, c) => { await see("2 more topics")(p); await c.setOffline(true); } }],
  ["upload", "/upload", { then: see("Choose a file") }],
  ["upload-listening", "/upload", { context: held, then: async (p) => { await upload(p); await see("Got it")(p); await sleep(900); } }],
  /* and then as the server says it, a stage at a time: their words stand up out of the dots */
  ["upload-words", "/upload", { context: held, then: async (p) => { await upload(p); await see("Got it")(p); await p.waitForFunction(() => window.__open); await sleep(600); await p.evaluate((early) => { window.__open(); window.__say({ stage: "received" }); window.__say({ stage: "measured", early }); }, early); await see("Timing your pauses")(p); } }],
  ["upload-again", "/upload", { context: answers(502, null), then: async (p) => { await upload(p); await see("Trying again")(p); }, settle: 300 }],
  ["upload-done", "/upload", { then: async (p) => { await upload(p); await see("Another file")(p); await sleep(900); } }],
  /* the first one under the new scoring of pauses, over one from before it: how much of the jump is that, said once, in the row it is about (#491, lib/pause-rules.ts) */
  ["upload-new-rules", "/upload", { context: answers(200, { ...analyzeBody, pauseRules: 476, tier1: { ...analyzeBody.tier1, pause: 96 } }), then: async (p) => { await upload(p); await see("Another file")(p); await p.locator(".take-rows button", { hasText: "Pausing" }).first().click(); const was = Math.round(reps.at(-1).dimensions.tier1.pause); await see(`went ${was} to 96`)(p); if ((await p.evaluate(() => localStorage.getItem("ethos.pauseRules.told"))) !== "476") throw new Error("it was not marked as told"); await sleep(900); } }],
  /* words the support line comes up for (#562): the number, and nothing asked for */
  ["upload-support", "/upload", { context: answers(200, { ...analyzeBody, transcript: "Some days I want to, um, kill myself and I do not know who to tell about it, so I talk to my phone in the car instead." }), then: async (p) => { await upload(p); await p.locator("[data-look=support-sheet] .key").last().click(); await sleep(900); if (await p.locator("text=Another file").count() || await p.locator("[data-um], .stars").count()) throw new Error("something is asked for, or marked, after words like those"); } }],
  ["upload-too-big", "/upload", { then: async (p) => { await see("Choose a file")(p); await choose(p, Buffer.alloc(12 * 1024 * 1024)); await see("4 is the most")(p); } }],
  ["upload-too-long", "/upload", { then: async (p) => { await see("Choose a file")(p); await choose(p, wav(552, 3000)); await see("That one’s 9:12")(p); } }],
  ["upload-limit", "/upload", { context: answers(429, { error: "That’s the practice limit for today. It resets in about 3 hours.", retryAfterS: 10800 }), then: async (p) => { await upload(p); await see("today’s limit")(p); } }],
  ["upload-hour", "/upload", { context: answers(429, { error: "That’s a lot of practice in one hour. It opens again in about 40 minutes.", retryAfterS: 2400 }), then: async (p) => { await upload(p); await see("a lot in one hour")(p); } }],
  ["upload-guest", "/upload", { context: answers(429, { error: "Ethos is full of guests right now. Create an account to keep going.", guestFull: true, retryAfterS: 3600 }), then: async (p) => { await upload(p); await see("Full for now")(p); } }],
  ["upload-unheard", "/upload", { context: answers(422, { error: "x", unheard: true }), then: async (p) => { await upload(p); await see("Nobody’s talking")(p); } }],
  ["upload-wont-open", "/upload", { context: answers(422, { error: "The audio couldn’t be read." }), then: async (p) => { await upload(p); await see("won’t open")(p); } }],
  ["upload-slow", "/upload", { context: answers(504, null), then: async (p) => { await upload(p); await see("It took too long")(p); } }],
  ["upload-failed", "/upload", { context: answers(500, { error: null }), then: async (p) => { await upload(p); await see("Send it again")(p); } }],
  ["upload-offline", "/upload", { then: async (p, c) => { await see("Choose a file")(p); await c.setOffline(true); } }],
  ["upload-held", "/upload", { context: answers(500, { error: null }), then: async (p, c) => { await upload(p); await see("Send it again")(p); await c.setOffline(true); } }],
  /* with a mouse, a file held over the page */
  ["upload-over", "/upload", { then: async (p) => { await see("Choose a file")(p); await p.locator("main").dispatchEvent("dragover"); await see("Drop it here")(p); } }],
  ["camera-1", "/calibrate", {}],
  ["camera-2", "/calibrate", { then: (p) => camera(p, 1) }],
  ["camera-3", "/calibrate", { then: (p) => camera(p, 2) }],
  ["camera-frame", "/calibrate", { then: (p) => camera(p, 3) }],
  ["camera-on", "/calibrate", { pose: true, context: reads, then: filmed }],
  ["camera-take", "/calibrate", { pose: true, context: reads, then: async (p) => { await filmed(p); await press(p, "I’m in it"); await see("Record 20 seconds")(p); } }],
  ["camera-counting", "/calibrate", { pose: true, context: reads, then: async (p) => { await filmed(p); await press(p, "I’m in it"); await press(p, "Record 20 seconds"); await p.locator(".frame-left").waitFor(); await sleep(2200); }, settle: 0 }],
  ["camera-warned", "/calibrate", { pose: true, context: reads, fast: true, then: async (p) => { await filmed(p); await press(p, "I’m in it"); await press(p, "Record 20 seconds"); await p.locator(".frame-note").waitFor(); } }],
  ["camera-measured", "/calibrate", { pose: true, context: reads, then: async (p) => { await filmed(p); await measured(p); await see("What it measured")(p); } }],
  ["camera-refused", "/calibrate", { then: async (p) => { await camera(p, 3); await p.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error("no")); }); await press(p, "Start the camera"); await see("didn’t start")(p); } }],
];

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0;
const wanted = STATES.filter(([name, , s]) => (!argv.length || argv.some((a) => a !== "fit" && name.startsWith(a))) && (!s.pose || POSE || console.log(`skip ${name}: no pose model (LOOK_POSE_MODEL)`)));
for (const [w, h] of SIZES) for (const theme of THEMES) {
  const shots = [];
  for (const [name, path, state] of wanted) {
    extraReps.push(...(state.rows ?? []));
    Object.assign(gamesMode, { on: !!state.played, playedToday: !!state.played });
    const { context, page, said } = await phone(browser, { w, h, theme, net: state.net ?? [] });
    /* a page that is reading bodies has little time for anybody else */
    page.setDefaultTimeout(state.pose ? 60_000 : 15_000);
    /* somebody else's edit is not sent to the page: it put a state back to its beginning half way to its picture */
    await context.routeWebSocket(/webpack-hmr/, () => {});
    if (state.plan) resetPlan(state.plan);
    /* the iPhone app, where Premium is for sale: a browser sells nothing until Checkout is open */
    if (state.store) await withStore(context, { storefront: "AU" });
    await state.context?.(context);
    if (state.fast) await context.addInitScript(() => { const every = window.setInterval; window.setInterval = (f, ms, ...a) => every(f, ms >= 900 ? ms / 14 : ms, ...a); });
    const file = `${DIR}${name}-${w}x${h}-${theme}.png`;
    try {
      await open(page, path, said);
      await sleep(500);
      await state.then?.(page, context);
      await sleep(state.settle ?? 700);
    } catch (e) { said.push(`FAILED ${e.message.split("\n")[0]}`); }
    await page.screenshot({ path: file }).catch(() => {});
    shots.push({ file, name });
    for (const s of new Set(said)) { if (/^(FAILED|THREW)/.test(s)) bad++; if (!/^HTTP|still loading/.test(s)) console.log(`${name} ${w}x${h} ${theme}: ${s}`); }
    await context.close();
    extraReps.length = 0;
  }
  Object.assign(gamesMode, { on: false, playedToday: false });
  if (shots.length) { const out = `${DIR}all-${w}x${h}-${theme}.png`; await sheet(browser, shots, out); console.log(`${out}  (${shots.length} pictures)`); }
}

/* ---- every topic, in the title's own place and in its own size, and then where the reading and the recorder have it; all of its facts; and its line in the sheet they are picked from ---- */
if (!argv.length || argv.includes("fit")) {
  const file = (name) => readFileSync(new URL(`../lib/${name}.ts`, import.meta.url), "utf8");
  const written = [...file("cold-topics").matchAll(/^\s*title: (".*?"),?\s[^]*?told: \[([^]*?)\]/gm)].map((m) => ({ title: JSON.parse(m[1]), truth: JSON.parse(`[${m[2].trim().replace(/,$/, "")}]`) }));
  const topics = written.map((t) => t.title), lines = [...file("boss-topics").matchAll(/^ {4}"?[\w-]+"?: "(.*?)",$/gm)].map((m) => m[1]);
  if (lines.length !== topics.length) { bad++; console.log(`✗ ${topics.length} topics and ${lines.length} lines to go with them`); }
  for (const [w, h] of [[430, 932], [393, 852], [375, 667], [360, 640], [320, 568]]) {
    const { context, page, said } = await phone(browser, { w, h });
    await open(page, "/boss", said);
    await lobby(page);
    const { over, moved, long } = await page.evaluate(({ all, lines }) => {
      const head = document.querySelector(".boss-head"), flow = head.parentElement, wide = head.querySelector(".boss-title").getBoundingClientRect().width;
      /* the reading has a room of its own, and so does the sheet */
      const room = (name, style) => { const el = document.createElement("div"); el.className = name; el.style.cssText = style; flow.append(el); return el; };
      const reads = room("boss-reads", "position:absolute;left:0;right:0;top:0"), sheet = room("topic-list", "position:absolute;left:0;right:0;top:0;margin:0;visibility:hidden");
      /** its size, and where each of its words starts */
      const set = (t, into, name, at) => {
        const one = document.createElement("h1"); one.className = name; if (name === "topic") one.dataset.boss = "";
        if (t.length > 30) one.dataset.long = "very"; else if (t.length > 24) one.dataset.long = ""; /* as lib/cold-topics.ts longTopic has it */
        one.style.cssText = `position:absolute;visibility:hidden;${at}`; one.textContent = t; into.append(one);
        const box = one.getBoundingClientRect(), size = parseFloat(getComputedStyle(one).fontSize), r = document.createRange();
        const starts = [...t.matchAll(/\S+/g)].map((m) => { r.setStart(one.firstChild, m.index); r.setEnd(one.firstChild, m.index + 1); const c = r.getBoundingClientRect(); return [c.left - box.left, c.top - box.top]; });
        const is = { size, starts, lines: Math.round(box.height / (size * 1.22)), cut: one.scrollWidth > box.width + 1 }; one.remove(); return is;
      };
      const same = (a, b) => a.size === b.size && a.starts.every(([x, y], i) => Math.abs(x - b.starts[i][0]) <= 1 && Math.abs(y - b.starts[i][1]) <= 1);
      const full = "left:var(--gutter);right:var(--gutter)"; const [over, moved] = [[], []];
      for (const t of all) {
        const first = set(t, head, "boss-title", `width:${wide}px`);
        if (first.lines > 2 || first.cut) over.push(t);
        if (![set(t, reads, "topic", full), set(t, flow, "topic", full)].every((there) => same(first, there))) moved.push(t);
      }
      const long = lines.filter((line) => { const row = document.createElement("div"); row.className = "go-row"; row.innerHTML = "<span class='min-w-0 flex-1'><small></small></span>"; const small = row.querySelector("small"); small.textContent = line; sheet.append(row); const lh = parseFloat(getComputedStyle(small).lineHeight); return small.getBoundingClientRect().height > lh * 1.5; });
      reads.remove(); sheet.remove();
      return { over, moved, long };
    }, { all: topics, lines });
    if (long.length) { bad++; console.log(`✗ ${w}: a line in the sheet of topics that is two: ${long.join(", ")}`); }
    /* and all of its facts are on the phone at once: there is a clock on them. The page makes room for them by itself, as it does when the phone is turned */
    await page.waitForFunction(() => { if (document.querySelector(".facts")) return true; document.querySelector(".shelf .key")?.click(); return false; }, null, { polling: 500 }).catch(() => said.push("the reading never opened"));
    const { below, alone } = await page.evaluate((all) => {
      const [title, list] = [document.querySelector("main:not(.last-page *) .boss-reads .topic"), document.querySelector("main:not(.last-page *) .facts")]; if (!list) return { below: ["the reading"], alone: [] };
      const li = list.firstElementChild, box = list.parentElement, him = box.parentElement.querySelector(".stands-him"), [below, alone] = [[], []];
      for (const t of all) {
        title.textContent = t.title; if (t.title.length > 30) title.dataset.long = "very"; else if (t.title.length > 24) title.dataset.long = ""; else delete title.dataset.long;
        list.replaceChildren(...t.truth.map((fact) => { const one = li.cloneNode(true); one.lastElementChild.textContent = fact; return one; }));
        window.dispatchEvent(new Event("resize"));
        if (box.scrollHeight > box.clientHeight + 1) below.push(t.title);
        if (him.getBoundingClientRect().height < 40) alone.push(t.title);
      }
      return { below, alone };
    }, written);
    if (below.length) { bad++; console.log(`✗ ${w}: facts that are not all on the reading at once: ${below.join(", ")}`); }
    if (over.length || moved.length || !topics.length) bad++;
    console.log(`${over.length || moved.length ? "✗" : "✓"} ${w}: ${topics.length} topics${over.length ? `, these do not fit: ${over.join(", ")}` : ", each on two lines at most"}${moved.length ? `, and these are set differently on the reading or the recorder: ${moved.join(", ")}` : ", and set the same on the reading and the recorder"}. He has a place to watch from on ${topics.length - alone.length} of them.`);
    await context.close();
  }
}
await browser.close();
process.exit(bad ? 1 : 0);
