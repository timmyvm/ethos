/**
 * The worst moments off the recorder (the premium-states plan, P4), held
 * at 390x844 in the iPhone app's shell (its user agent and a stand-in
 * `window.Capacitor`, as scripts/look-native.mjs draws it), with a fake
 * mic. Every failure says what happened and what is safe and offers the one
 * thing that can work now; never the network's own words ("Failed to fetch").
 *
 *   hostile-offline   Hostile Q&A's opening sent with no connection: it
 *                     "isn't sent yet" and is only here, playable, the key down
 *                     and saying it waits for a signal; back online it goes
 *                     by itself, the same recording, once, and the round goes on
 *   hostile-500       the opening answered with a 500: what is so and nobody's
 *                     fault, Send it now live, and Record a new one
 *   hostile-verdict   the verdict answered with a 500: "The verdict didn't
 *                     come back"; Get the verdict posts phase=verdict, and no
 *                     answer is sent again
 *   hostile-capped    turned away for a round this phone had not counted: he
 *                     says until when, and that it is not kept; it plays, there is
 *                     no microphone to press, and the key goes back to Games
 *   hostile-held      a round that was judged is as they left it, by Back from
 *                     their opening and by the cross, until another claim
 *   hostile-leave     the way out while the mic is hot: it asks, the recorder
 *                     waits, Keep talking goes on with the same recording, and
 *                     Leave sends nothing
 *   hidden-mic        thought better of it while the phone is still opening its mic
 *                     (the way out in Hostile Q&A, Skip in Say it better's test):
 *                     it is let go as it opens, and nobody is recorded behind a sheet
 *                     or the next sentence. lib/use-take.test.ts has every other moment
 *   taken-away        the phone put away while the sheet asks whether they are
 *                     leaving, in both: what it said would go has gone, the sheet
 *                     with it, and nothing is sent
 *   signin            an auth 500 and no connection on /signin and /signup
 *                     say Ethos's lines, and a failure it can't name says
 *                     the default line with "write to me" as a mailto
 *   reads             Settings with the profile's read failing says it "Didn't
 *                     load", Profile's field is shut and empty with Try again
 *                     under it, and Say it better's list says lib/load.ts
 *                     readFailure's words
 *
 * The server is the fixtures' (scripts/look-fixtures.mjs); /api/hostile
 * and the failures are this script's. A routed request is answered even
 * offline, so offline legs abort it as the network would. Never
 * production.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3124
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3124 node scripts/check-hostile-failures.mjs
 *
 * ONLY=hostile-offline,signin runs a subset.
 */
import { byEmail } from "./auth-form.mjs";
import * as F from "./look-fixtures.mjs";
import { playwright } from "./phone.mjs";
import { VOICE, mic } from "./voice.mjs";
const { chromium } = await playwright();

const BASE = process.env.LOOK_BASE ?? "http://localhost:3124";
if (/speakethos\.com/.test(BASE)) throw new Error("never production");
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const want = (leg) => !ONLY || ONLY.has(leg);
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const straight = (s) => (s ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
/** The network's own words, which no screen of Ethos's may say. */
const RAW = /failed to fetch|load failed|networkerror|database error|upstream|gotrue/i;

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", mic(VOICE)],
});

async function open({ signedOut = false } = {}) {
  F.resetPlan("free");
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: "light", serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", F.supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(F.json({ ok: true })));
  await context.route("**/api/tester/collect", F.collectRoute);
  await context.route("**/api/analyze", (route) => route.fulfill(F.json({ ...F.analyzeBody, mode: "daily" })));
  await context.addInitScript(F.seed, { theme: "light", session: signedOut ? null : F.session, pose: F.POSE_PREF });
  await context.addInitScript(() => {
    // What the shell injects before the page's first script.
    window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, errors };
}

const mainText = async (page) => straight(await page.locator("main").innerText().catch(() => ""));
const phaseOf = (body) => /name="phase"\r\n\r\n(\w+)/.exec(body ?? "")?.[1] ?? null;

/** /api/hostile, answered by `answer(phase, n)` (n counts each phase's posts from 1); every post is kept. */
async function hostileServer(context, answer) {
  const posts = [];
  const count = { question: 0, verdict: 0 };
  await context.route("**/api/hostile", async (route) => {
    const body = route.request().postData() ?? "";
    const phase = phaseOf(body);
    count[phase] = (count[phase] ?? 0) + 1;
    posts.push({ phase, size: body.length });
    await sleep(250);
    return answer(route, phase, count[phase]);
  });
  return posts;
}

const QUESTIONS = [
  { question: "You said teams lose the hallway conversation. Which team?", quoted: "teams lose the hallway conversation" },
  { question: "If a remote team ships faster, does your claim fall?", quoted: "ships faster" },
];
const VERDICT = {
  held: { score: 74, citedMoment: "“teams lose the hallway conversation”", improve: "Name one team that proves it." },
  answered: { score: 61, citedMoment: "“that depends on the company”", improve: "Answer yes or no before the reason." },
  composed: { score: 68, citedMoment: "a 1.4s pause before your second answer", improve: "Hold the pause, then speak." },
  coachLine: "You held the claim. The second answer dodged the question.",
};
const turn = (n) => ({ transcript: "Remote work makes teams worse because teams lose the hallway conversation.", fillersPerMin: 3, midSentencePauses: 1, wordCount: 40, question: QUESTIONS[n] ?? null, finished: !QUESTIONS[n] });

const START = 'main button[data-record="start"]:not([aria-disabled])';
const STOP = 'main button[data-record="stop"]';
const KEPT = "main [data-take-outcome]";
const TAP = "main [data-take-tap]";
/** On the first screen, with a side taken. */
async function lobby(page) {
  await page.goto(`${BASE}/hostile`);
  await page.click('main [data-pair="a"]', { timeout: 40000 });
  await page.waitForSelector(START, { timeout: 10000 });
  await sleep(500);
}
/** Talk for a moment and stop: the opening or an answer. */
async function record(page, ms = 2200, before = async () => {}) {
  await page.click(START, { timeout: 20000 });
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(ms);
  await before();
  await page.click(STOP);
}
/** The one key at the foot. A key that has only just come up takes no press (components/press/Key.tsx), so a finger waits for it. */
const press = async (page) => { await sleep(700); await page.click(TAP); };
/** The one key, or what is news where there is nothing to press (components/ui/OnItsWay.tsx `News`). */
const tapOf = async (page) => ({ down: (await page.locator(TAP).getAttribute("aria-disabled")) === "true", key: await page.locator(TAP).evaluate((e) => e.matches("a, button")), words: straight(await page.locator(TAP).innerText()) });
const heard = (page) => page.evaluate(() => ({ focus: `${document.activeElement?.tagName}:${(document.activeElement?.textContent ?? "").trim()}`, said: document.querySelector("[data-hostile-said]")?.textContent ?? "" })).then((h) => ({ focus: straight(h.focus), said: straight(h.said) }));
const asked = (page, n) => page.waitForFunction((q) => (document.querySelector("main h1")?.textContent ?? "").replace(/[‘’]/g, "'").includes(q), QUESTIONS[n].question, { timeout: 15000 }).then(() => true, () => false);
const of = (posts, phase) => posts.filter((p) => p.phase === phase);

// ---------------------------------------------------------------------------
// Hostile Q&A: the opening sent with no connection

if (want("hostile-offline")) {
  const what = "hostile, offline at Stop";
  const { context, page, errors } = await open();
  let down = false;
  const posts = await hostileServer(context, (route) => (down ? route.abort("internetdisconnected") : route.fulfill(F.json(turn(0)))));
  await lobby(page);
  // The connection goes while they talk, so what they said never leaves.
  await record(page, 2200, async () => { down = true; await context.setOffline(true); });
  await page.waitForSelector(KEPT, { timeout: 40000 }).catch(() => {});
  const text = await mainText(page);
  ok(`${what}: it has not gone, and is nowhere else: it says both`, /Your 0:0\d isn't sent yet/.test(text) && /It's only on this screen, so keep it open\. It sends when you're online\./.test(text), text.slice(0, 200));
  ok(`${what}: never the network's words`, !RAW.test(text), (text.match(RAW) ?? [""])[0]);
  ok(`${what}: it is still here to play`, (await page.locator("main [data-player] .play-key").count()) === 1);
  let tap = await tapOf(page);
  ok(`${what}: it says that it waits for a signal, and there is no key for that`, !tap.key && tap.words === "Waiting for a signal", JSON.stringify(tap));
  /* it is still the room it was made in, and the lamp is out */
  ok(`${what}: the lamp is out`, (await page.locator('main[data-room="hostile"] .hq-lamp').count()) > 0 && (await page.locator("main .hq-lamp[data-on]").count()) === 0);
  const a11y = await heard(page);
  ok(`${what}: the focus on what happened, and it is said in the live region`, /^H1:Your 0:0\d isn't sent yet$/.test(a11y.focus) && /^Your 0:0\d isn't sent yet\. It's only on this screen/.test(a11y.said), JSON.stringify(a11y));
  ok(`${what}: offline, nobody is offered by email for what is the phone's`, (await page.locator('main a[href^="mailto:"]').count()) === 0);
  ok(`${what}: Record a new one is there`, straight(await page.locator("main [data-take-links]").innerText().catch(() => "")) === "Record a new one");
  const sentBefore = posts.length;
  await page.locator(TAP).click({ timeout: 3000, force: true }).catch(() => {});
  await sleep(600);
  ok(`${what}: a press while offline sends nothing`, posts.length === sentBefore, `${posts.length - sentBefore} sent`);
  // Back online it goes by itself: the same recording, once.
  const size = of(posts, "question").at(-1)?.size ?? null;
  down = false;
  await context.setOffline(false);
  const on = await asked(page, 0);
  await sleep(1200);
  const after = of(posts, "question");
  ok(`${what}: back online it goes by itself, once, and the round goes on`, on && after.length === sentBefore + 1 && (size === null || Math.abs(after.at(-1).size - size) < 64), `${after.length - sentBefore} sent`);
  ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---------------------------------------------------------------------------
// Hostile Q&A: the opening answered with a 500

if (want("hostile-500")) {
  const what = "hostile, a 500 at Stop";
  const { context, page, errors } = await open();
  let fail = true;
  const posts = await hostileServer(context, (route) => (fail ? route.fulfill(F.json({ error: "Transcription failed." }, 500)) : route.fulfill(F.json(turn(0)))));
  await lobby(page);
  await record(page);
  await page.waitForSelector(KEPT, { timeout: 30000 }).catch(() => {});
  const text = await mainText(page);
  ok(`${what}: not sent, only on this screen, and nothing about whose fault it was`, /Your 0:0\d isn't sent yet/.test(text) && text.includes("It's only on this screen, so keep it open and send it again.") && !/server/i.test(text), text.slice(0, 240));
  const a11y = await heard(page);
  ok(`${what}: the focus on what happened, and it is said once in the live region`, /^H1:Your 0:0\d isn't sent yet$/.test(a11y.focus) && /^Your 0:0\d isn't sent yet\. /.test(a11y.said), JSON.stringify(a11y));
  ok(`${what}: never the server's own words`, !/Transcription failed/.test(text) && !RAW.test(text));
  const tap = await tapOf(page);
  ok(`${what}: Send it now is live`, !tap.down && tap.words === "Send it now", JSON.stringify(tap));
  fail = false;
  await press(page);
  ok(`${what}: Send it now goes through once the server answers`, (await asked(page, 0)) && of(posts, "question").length === 2, `${of(posts, "question").length} sent`);
  ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---------------------------------------------------------------------------
// Hostile Q&A: the verdict answered with a 500

if (want("hostile-verdict")) {
  const what = "hostile, the verdict's 500";
  const { context, page, errors } = await open();
  let verdictDown = true;
  const posts = await hostileServer(context, (route, phase, n) => {
    if (phase === "verdict") return verdictDown ? route.fulfill(F.json({ error: "The verdict didn’t come back. The answers were still real practice." }, 500)) : route.fulfill(F.json({ verdict: VERDICT }));
    return route.fulfill(F.json(turn(n - 1)));
  });
  await lobby(page);
  await record(page);
  await asked(page, 0);
  await record(page);
  await asked(page, 1);
  await record(page);
  await page.waitForSelector(KEPT, { timeout: 40000 }).catch(() => {});
  const text = await mainText(page);
  ok(`${what}: "The verdict didn't come back", and everything they said is still here`, text.includes("The verdict didn't come back") && text.includes("Your opening and both answers are still on this screen."), text.slice(0, 200));
  const a11y = await heard(page);
  ok(`${what}: the focus on its title`, a11y.focus === "H1:The verdict didn't come back", a11y.focus);
  ok(`${what}: never the server's words, nor the network's`, !/real practice/.test(text) && !RAW.test(text));
  ok(`${what}: no new recording offered: the answers stand`, (await page.locator("main [data-take-links]").count()) === 0);
  const tap = await tapOf(page);
  ok(`${what}: the one key is Get the verdict`, !tap.down && tap.words === "Get the verdict", JSON.stringify(tap));
  const [questionsBefore, verdictsBefore] = [of(posts, "question").length, of(posts, "verdict").length];
  verdictDown = false;
  await press(page);
  await page.waitForSelector("main [data-verdict]", { timeout: 20000 }).catch(() => {});
  ok(`${what}: Get the verdict posts phase=verdict, once`, of(posts, "verdict").length === verdictsBefore + 1, posts.map((p) => p.phase).join(","));
  ok(`${what}: no answer is sent again (the round counts once)`, of(posts, "question").length === questionsBefore && questionsBefore === 3, `${of(posts, "question").length} vs ${questionsBefore}`);
  ok(`${what}: the verdict lands`, (await page.locator('main [data-verdict="held"]').count()) === 1);
  ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---------------------------------------------------------------------------
// Hostile Q&A: turned away for a round this phone had not counted

if (want("hostile-capped")) {
  const what = "hostile, turned away";
  const { context, page, errors } = await open();
  const posts = await hostileServer(context, (route) => route.fulfill(F.json({ capped: true, error: "All 3 free rounds are used. The next one opens within 15 hours.", retryAfterS: 54_000 }, 429)));
  await lobby(page);
  await record(page);
  await page.waitForSelector("main [data-no-round='away']", { timeout: 30000 }).catch(() => {});
  const text = await mainText(page);
  ok(`${what}: it says until when, and that it is not kept`, /I can't hear this one until (tomorrow at )?\d+:\d\d [ap]m, and it isn't kept\./.test(text), text.slice(0, 200));
  ok(`${what}: what they said is still here, and it plays`, (await page.locator("main [data-player] .play-key").count()) === 1);
  ok(`${what}: there is no microphone that cannot be pressed`, (await page.locator("main button[data-record]").count()) === 0);
  ok(`${what}: nobody is asked to keep a screen open`, !/keep this screen open/i.test(text));
  ok(`${what}: it was sent once`, posts.length === 1, `${posts.length} sent`);
  await sleep(700);
  await page.getByRole("link", { name: "Back to Games" }).click();
  ok(`${what}: the key goes back to Games`, await page.waitForURL((u) => u.pathname === "/games", { timeout: 20000 }).then(() => true, () => false), page.url());
  ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---------------------------------------------------------------------------
// Hostile Q&A: the verdict is where they left it

if (want("hostile-held")) {
  const what = "hostile, a round already judged";
  const { context, page, errors } = await open();
  await hostileServer(context, (route, phase, n) => route.fulfill(F.json(phase === "verdict" ? { verdict: VERDICT } : turn(n - 1))));
  await lobby(page);
  for (const next of [() => asked(page, 0), () => asked(page, 1), () => page.waitForSelector("main [data-verdict]", { timeout: 20000 })]) { await record(page); await next(); }
  await page.waitForSelector('main [data-verdict][data-told] > .key:not([aria-disabled])', { timeout: 15000 });
  await sleep(600);
  const notes = await mainText(page);
  ok(`${what}: under the number is the one thing to do, and it is all one page`, /out of 100[^]*Answer yes or no before the reason\.[^]*Holding your side/.test(notes), notes.slice(0, 160));
  await sleep(900);
  await page.locator("main a[href^='/rep/']").click();
  await page.waitForURL((u) => u.pathname.startsWith("/rep/"), { timeout: 20000 }).catch(() => {});
  await sleep(1200);
  await page.goBack();
  ok(`${what}: Back from their opening is the verdict, as it was`, await page.waitForSelector("main [data-verdict][data-told]", { timeout: 20000 }).then(async () => (await mainText(page)) === notes, () => false), (await mainText(page)).slice(0, 120));
  await sleep(700);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  /* whatever the opening is owed is on the way: a page each, and a key on it */
  for (let i = 0; i < 3 && !new URL(page.url()).pathname.startsWith("/games"); i++) { await sleep(3200); await page.getByRole("button", { name: "Continue" }).click({ timeout: 800 }).catch(() => {}); await sleep(900); }
  await page.waitForURL((u) => u.pathname === "/games", { timeout: 20000 }).catch(() => {});
  await page.locator("a[href='/hostile'], a[href^='/hostile?']").first().click({ timeout: 20000 });
  ok(`${what}: and so is the way back in from Games`, await page.waitForSelector("main [data-verdict][data-told]", { timeout: 20000 }).then(() => true, () => false), page.url());
  await sleep(700);
  await page.getByRole("button", { name: "Another claim" }).click();
  ok(`${what}: Another claim is another claim, and a side to take`, await page.waitForSelector('main [data-pair="a"]:not([aria-disabled])', { timeout: 10000 }).then(() => true, () => false));
  ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---------------------------------------------------------------------------
// Hostile Q&A: the way out while the mic is hot

if (want("hostile-leave")) {
  const what = "hostile, leaving while they talk";
  const { context, page, errors } = await open();
  await context.addInitScript(() => {
    window.__recorders = [];
    const Real = window.MediaRecorder;
    window.MediaRecorder = class extends Real { constructor(...a) { super(...a); window.__recorders.push(this); } };
  });
  const posts = await hostileServer(context, (route) => route.fulfill(F.json(turn(0))));
  await lobby(page);
  await page.click(START);
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(2600);
  const state = () => page.evaluate(() => window.__recorders.map((r) => r.state).join());
  await page.click('main button[aria-label="Leave"]');
  const sheet = await page.waitForSelector("[data-look=leave]", { timeout: 5000 }).catch(() => null);
  ok(`${what}: it asks, and the recorder waits`, !!sheet && (await state()) === "paused", await state());
  ok(`${what}: it says what goes`, /This recording goes\./.test(straight(await sheet?.innerText())), straight(await sheet?.innerText()));
  await sleep(1200);
  const clock = () => page.locator("main [data-clock]").innerText();
  const [then] = [await clock()];
  await page.getByRole("button", { name: "Keep talking" }).click();
  await sleep(500);
  ok(`${what}: Keep talking goes on with the same recording`, (await state()) === "recording" && (await page.locator(STOP).count()) === 1, await state());
  ok(`${what}: and its clock did not run while it waited`, Number((await clock()).split(":")[1]) - Number(then.split(":")[1]) <= 1, `${then} to ${await clock()}`);
  await sleep(700);
  await page.click('main button[aria-label="Leave"]');
  await page.locator("[data-leave]").click({ timeout: 5000 });
  await page.waitForURL((u) => !/\/hostile/.test(u.pathname), { timeout: 20000 }).catch(() => {});
  ok(`${what}: Leave leaves, and nothing was sent`, !/\/hostile/.test(page.url()) && posts.length === 0, `${page.url()}, ${posts.length} sent`);
  ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---------------------------------------------------------------------------
// The mic, and somebody who has changed their mind

/** Say it better's test, on its first sentence. */
async function sayTest(page) {
  Object.assign(F.sayMode, { on: true, dry: false, empty: false, table: "ok", written: [] });
  F.savedWordsMode.rows = F.SAY_SAVED.map((r) => ({ ...r }));
  await page.goto(`${BASE}/say/test`);
  await page.waitForSelector("[data-say-sentence]", { timeout: 40000 });
  await page.waitForSelector(START, { timeout: 10000 });
  await sleep(900);
}
/** Every mic this page is given, and how long the phone takes over it. */
const watchMic = (context) => context.addInitScript(() => {
  window.__mics = []; window.__slow = 0;
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { await new Promise((r) => setTimeout(r, window.__slow)); const s = await real(c); window.__mics.push(...s.getTracks()); return s; };
});
const openMics = (page) => page.evaluate(() => window.__mics.filter((t) => t.readyState === "live").length);
/** what a sheet says, or nothing once it has gone */
const wordsOf = async (el) => straight(await el?.innerText().catch(() => ""));
const slowly = (page) => page.evaluate(() => { window.__slow = 1200; });

if (want("hidden-mic")) {
  {
    const what = "hostile, the cross while the phone opens its mic";
    const { context, page, errors } = await open();
    await watchMic(context);
    const posts = await hostileServer(context, (route) => route.fulfill(F.json(turn(0))));
    await lobby(page);
    await record(page);
    await asked(page, 0);
    await sleep(900);
    await slowly(page);
    await page.click(START);
    await sleep(300);
    await page.click('main button[aria-label="Leave"]');
    const sheet = await page.waitForSelector("[data-look=leave]", { timeout: 5000 }).catch(() => null);
    const said = await wordsOf(sheet);
    await sleep(2200);
    ok(`${what}: it asks, and nothing is open behind the sheet`, !!sheet && (await openMics(page)) === 0 && (await page.locator(STOP).count()) === 0, `${await openMics(page)} open`);
    ok(`${what}: and the sheet goes on saying what it said`, (await wordsOf(sheet)) === said && /Stay/.test(said), said);
    ok(`${what}: only the opening was sent`, posts.length === 1, `${posts.length} sent`);
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  {
    const what = "say it better, Skip while the phone opens its mic";
    const { context, page, errors } = await open();
    await watchMic(context);
    const posts = [];
    await context.route("**/api/say", (r) => { posts.push(1); return r.fulfill(F.json({ heard: false, old: false, text: "nobody", at: null })); });
    await sayTest(page);
    await slowly(page);
    await page.click(START);
    await sleep(300);
    await page.getByRole("button", { name: "Skip" }).click();
    await sleep(2200);
    ok(`${what}: the next one is up, and nothing is open behind it`, (await mainText(page)).includes("2 of 3") && (await openMics(page)) === 0, `${await openMics(page)} open`);
    ok(`${what}: and it waits to be asked`, (await page.locator(START).count()) === 1 && (await page.locator(STOP).count()) === 0 && posts.length === 0, `${posts.length} sent`);
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

if (want("taken-away")) {
  const away = (page) => page.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
  const back = (page) => page.evaluate(() => { delete document.visibilityState; document.dispatchEvent(new Event("visibilitychange")); });
  const rooms = {
    "hostile": { enter: lobby, api: "**/api/hostile", cross: 'main button[aria-label="Leave"]', says: "This recording goes. You keep the round.", then: /That was 0:0\d\. Nothing was sent\./ },
    "say it better": { enter: sayTest, api: "**/api/say", cross: 'main button[aria-label="Stop here"]', says: "This phrase stays on your list.", then: /The mic cut out\. Say it again\./ },
  };
  for (const [name, room] of Object.entries(rooms)) {
    const what = `${name}, the phone put away under the sheet`;
    const { context, page, errors } = await open();
    await watchMic(context);
    const posts = [];
    await context.route(room.api, (r) => { posts.push(1); return r.fulfill(F.json({ ...turn(0), heard: false, old: false, text: "x", at: null })); });
    await room.enter(page);
    await page.click(START);
    await page.waitForSelector(STOP, { timeout: 15000 });
    await sleep(3200);
    await page.click(room.cross);
    const sheet = await page.waitForSelector("[data-look=leave]", { timeout: 5000 }).catch(() => null);
    ok(`${what}: it says what goes`, (await wordsOf(sheet)).includes(room.says), await wordsOf(sheet));
    await away(page);
    await sleep(1200);
    await back(page);
    await sleep(900);
    ok(`${what}: it has gone, the sheet with it, and the mic is let go`, (await page.locator("[data-look=leave]").count()) === 0 && (await openMics(page)) === 0, `${await openMics(page)} open`);
    ok(`${what}: nothing was sent`, posts.length === 0, `${posts.length} sent`);
    const text = await mainText(page);
    ok(`${what}: and it says so, with Record ready`, room.then.test(text) && (await page.locator(START).count()) === 1, text.slice(0, 220));
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

// ---------------------------------------------------------------------------
// Sign-in's failures: Ethos's words, never the auth server's

if (want("signin")) {
  const fill = async (page) => {
    await (await byEmail(page)).fill("tim@example.com");
    const pw = page.locator('input[type="password"]').first();
    if (await pw.count()) await pw.fill("a long enough password 1");
  };
  const formError = async (page) => {
    /* it stands under the field it is about, where the terms are when nothing is wrong (components/AuthForm.tsx) */
    for (let i = 0; i < 40; i++) {
      const said = (await page.locator('.said-here, main [role="alert"]').allInnerTexts().catch(() => [])).map((t) => straight(t).trim()).find((t) => t && !/^By creating an account/.test(t));
      if (said) return said;
      await sleep(200);
    }
    return "";
  };
  for (const path of ["/signin", "/signup"]) {
    {
      const what = `sign-in ${path}, the auth server's 500`;
      const { context, page, errors } = await open({ signedOut: true });
      await context.route(/supabase\.local\/auth\/v1\/(token|signup)/, (r) =>
        r.fulfill({ status: 500, headers: F.cors, body: JSON.stringify({ code: 500, error_code: "unexpected_failure", msg: "Database error querying schema" }) })
      );
      await page.goto(`${BASE}${path}`);
      await sleep(1500);
      await fill(page);
      await page.locator('form button[type="submit"]').first().click();
      const line = await formError(page);
      ok(`${what}: "Ethos didn't answer. Try again in a minute."`, line === "Ethos didn't answer. Try again in a minute.", line);
      ok(`${what}: never the server's words`, !RAW.test(await mainText(page)));
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
    {
      const what = `sign-in ${path}, offline`;
      const { context, page, errors } = await open({ signedOut: true });
      await page.goto(`${BASE}${path}`);
      await sleep(1500);
      await fill(page);
      await context.route(/supabase\.local\/auth\/v1\//, (r) => r.abort("internetdisconnected"));
      await context.setOffline(true);
      await page.locator('form button[type="submit"]').first().click();
      const line = await formError(page);
      ok(`${what}: "You're offline. Connect, then try again."`, line === "You're offline. Connect, then try again.", line);
      ok(`${what}: never "Failed to fetch"`, !RAW.test(await mainText(page)));
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  }
  {
    const what = "sign-in /signin, a failure Ethos can't name";
    const { context, page, errors } = await open({ signedOut: true });
    await context.route(/supabase\.local\/auth\/v1\/token/, (r) =>
      r.fulfill({ status: 400, headers: F.cors, body: JSON.stringify({ code: 400, error_code: "something_odd", msg: "Something odd happened in GoTrue" }) })
    );
    await page.goto(`${BASE}/signin`);
    await sleep(1500);
    await fill(page);
    await page.locator('form button[type="submit"]').first().click();
    const line = await formError(page);
    ok(`${what}: the default line`, line === "I couldn't sign you in. Try again, or write to me.", line);
    const mail = await page.locator('main [data-look="auth-email-us"]').getAttribute("href").catch(() => null);
    ok(`${what}: "write to me" is a mailto from sign-in`, !!mail && mail.startsWith("mailto:hello@speakethos.com?") && decodeURIComponent(mail).includes("(Sent from sign in)") && straight(await page.locator('main [data-look="auth-email-us"]').innerText()) === "write to me", mail ?? "(none)");
    ok(`${what}: never the auth server's words`, !RAW.test(await mainText(page)));
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

// ---------------------------------------------------------------------------
// Reads that failed: unknown is never drawn as empty (S6)

if (want("reads")) {
  const profile500 = (context) => context.route(/supabase\.local\/rest\/v1\/profiles/, (r) => r.fulfill({ status: 500, headers: F.cors, body: "{}" }));
  {
    const what = "Settings, the profile's read failing";
    const { context, page, errors } = await open();
    await profile500(context);
    await page.goto(`${BASE}/settings`);
    const row = page.locator('[data-look="settings-them"]');
    await row.getByText("Your account").waitFor({ timeout: 15000 }).catch(() => {});
    const says = straight(await row.innerText().catch(() => ""));
    ok(`${what}: the first row says what it opens, and never asks for a name they may have given`, /^Your account/.test(says) && !/Add your name|Your name|—/.test(says), says);
    ok(`${what}: and it opens Your account`, (await row.getAttribute("href")) === "/settings/account");
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  {
    const what = "Your account, the profile's read failing";
    const { context, page, errors } = await open();
    let down = true;
    await context.route(/supabase\.local\/rest\/v1\/profiles/, (r) => (down ? r.fulfill({ status: 500, headers: F.cors, body: "{}" }) : r.fallback()));
    await page.goto(`${BASE}/settings/account`);
    const lost = page.getByText("Your name didn’t load."), name = page.locator('textarea[name="displayName"]');
    await lost.waitFor({ timeout: 15000 }).catch(() => {});
    ok(`${what}: "Your name didn’t load." with Try again, and nowhere to write one that would go over theirs`, (await lost.count()) === 1 && (await name.count()) === 0 && (await page.getByRole("button", { name: "Try again" }).count()) === 1 && !/—/.test(await mainText(page)));
    down = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await name.waitFor({ timeout: 15000 }).catch(() => {});
    ok(`${what}: Try again reads it afresh, and the name is there to write on`, (await name.count()) === 1 && (await name.inputValue()) !== "" && (await lost.count()) === 0);
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  {
    const what = "Say it better, its read failing";
    const { context, page, errors } = await open();
    await context.route(/supabase\.local\/rest\/v1\/(lexicon|say_better)/, (r) => r.fulfill({ status: 500, headers: F.cors, body: "{}" }));
    await page.goto(`${BASE}/say`);
    await page.waitForSelector('[role="alert"]', { timeout: 12000 }).catch(() => {});
    const alert = straight(await page.locator('[role="alert"]').first().innerText().catch(() => ""));
    ok(`${what}: readFailure's words for a server that failed`, alert.includes("Your list didn't load") && /Every phrase on it is safe\./.test(alert) && !/server|Check your connection/.test(alert), alert);
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

await browser.close();
console.log(failed ? `\n${failed} failure(s)` : "\nevery check passed");
process.exit(failed ? 1 : 0);
