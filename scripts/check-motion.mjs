/**
 * The motion layer, checked in a real browser (DECISIONS #221 to #230).
 *
 * Drives the built app through the first run, home, a sheet, a
 * recording and everything after it, and reads the computed animation of
 * each moment, or when it came: that the attribute is on <html> before
 * paint, that a sheet rises and plays its exit before it unmounts, that
 * he goes through a recording before anything is said about it, that the
 * stars, the number and the way on come one after another, that the
 * words over the record come once it is cut, that a day is one more on
 * his tail, and that the Settings switch collapses all of it. Supabase and the
 * scoring route are mocked in-page, so it runs against a build with
 * NEXT_PUBLIC_SUPABASE_URL=http://supabase.local (the host is never
 * resolved; Playwright answers it).
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npm run build && npx next start -p 3123
 *   node scripts/check-motion.mjs
 *
 * Writes findings.json, a screenshot and a 390px video of the run next
 * to itself under docs/devibe/motion-check/, or under CHECK_OUT (set it
 * to a folder outside the repo when the app is `next dev`).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { playwright } from "./phone.mjs";
const { chromium } = await playwright();

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
/* CHECK_OUT sends the video and the findings somewhere else. Against
   `next dev` it has to: the dev server watches the repo, a video being
   written into it is a change on every frame, and a page loaded during
   the rebuild that follows is handed a layout chunk cut off part way
   ("Invalid or unexpected token", an empty <main>). A built app has no
   watcher, so the default is fine there. */
const OUT = (process.env.CHECK_OUT ?? new URL("../docs/devibe/motion-check/", import.meta.url).pathname).replace(/\/?$/, "/");
mkdirSync(OUT, { recursive: true });
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Supabase mock -------------------------------------------------------
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;
/* An account, not a guest: since #410 a guest anywhere past the
   introduction is sent to sign up, so a guest's walk never reached Today. */
const jwt = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u1", aud: "authenticated", role: "authenticated", exp, is_anonymous: false, session_id: "s1" })}.sig`;
const user = { id: "u1", aud: "authenticated", role: "authenticated", email: "tim@example.com", is_anonymous: false, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
const session = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r1", user };
const reps = [];
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS", "Access-Control-Expose-Headers": "*" };
const json = (body, status = 200) => ({ status, headers: { ...cors, "Content-Type": "application/json" }, body: JSON.stringify(body) });

async function supabase(route) {
  const req = route.request();
  const url = new URL(req.url());
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  if (url.pathname.startsWith("/auth/v1/signup") || url.pathname.startsWith("/auth/v1/token")) return route.fulfill(json(session));
  if (url.pathname.startsWith("/auth/v1/user")) return route.fulfill(json(user));
  if (url.pathname.startsWith("/auth/v1/")) return route.fulfill(json({}));
  if (url.pathname.startsWith("/rest/v1/rpc/")) return route.fulfill(json(0));
  // fetchReps asks for the newest first (order=created_at.desc) and reverses.
  if (url.pathname.startsWith("/rest/v1/reps")) return route.fulfill(json(req.method() === "GET" ? [...reps].reverse() : []));
  if (url.pathname.startsWith("/rest/v1/")) return route.fulfill(json([]));
  if (url.pathname.startsWith("/storage/")) return route.fulfill(json({ signedURL: "/x.wav" }));
  return route.fulfill(json({}, 404));
}

// ---- The scoring mock ----------------------------------------------------
const dim = (score, moment) => ({ score, citedMoment: moment, improve: "Open with the claim, then the example." });
const analyze = {
  transcript: "So the thing about habits is, um, they compound. You do the small version every day and, like, the big version arrives on its own. Um, the mistake people make is waiting to feel ready. You know, ready is a feeling that shows up after you start, not before.",
  metrics: {
    durationS: 62, wordCount: 150, wpm: 145, fillerCount: 4, fillersPerMin: 3.9,
    fillers: [{ word: "um", t: 5.2 }, { word: "like", t: 18.4 }, { word: "um", t: 33.1 }, { word: "you know", t: 50.7 }],
    fillerCounts: { um: 2, like: 1, "you know": 1 }, topFiller: "um",
    repairCount: 1, repairsPerMin: 1, unvoicedHesitations: 1, disfluenciesPerMin: 4.8,
    pauses: [{ t: 2.1, len: 1.2, kind: "pre", verdict: "opening" }, { t: 20, len: 0.9, kind: "mid" }, { t: 41, len: 1.5, kind: "pre", verdict: "landing" }, { t: 58, len: 1.1, kind: "pre" }],
    heldPauses: 4, composedPauses: 3, midSentencePauses: 1, stars: 2,
    substance: { wordCount: 150, distinctRatio: 0.62, repeatShare: 0.05 },
  },
  tier1: { pause: 72, fillers: 55, repairs: 66, pace: 90, range: 64 },
  anchors: { hedgeCount: 2, restartCount: 1 },
  coach: {
    focus: "Kill 'um'. 2 of your 4 fillers.",
    strength: "Held the pause before 'the mistake people make'.",
    supply: { original: "a week nobody could really do", upgrade: "an impossible week", note: "It says the same in fewer words." },
    coachLine: "4 fillers in 62s. Tomorrow: kill 'um'.",
    dimensions: {
      structure: dim(64, '"the mistake people make is waiting to feel ready"'),
      credibility: dim(58, '"ready is a feeling that shows up after you start"'),
      engagement: dim(61, '"the big version arrives on its own"'),
      confidence: dim(66, '"you do the small version every day"'),
    },
  },
  /* the badge for 700: only a recording that won something has a page about the record it goes on (lib/groove-note.ts) */
  ethosIndex: 712, previousIndex: null, repId: "rep-1", scorable: true,
  pauseHeadline: "3 pauses between sentences.",
  accuracy: null, mode: "daily", mods: [], xpMultiplier: 1, captureMode: "voice",
  delivery: null, deliveryMoments: [], previousPresence: null,
  judged: { ran: true, unlimited: false, remaining: 2, capped: false },
};
const repRow = {
  id: "rep-1", lesson_id: "f1", created_at: new Date().toISOString(), duration_s: 62, transcript: analyze.transcript,
  wpm: 145, filler_count: 4, fillers: analyze.metrics.fillers, pauses: analyze.metrics.pauses, stars: 2,
  focus: analyze.coach.focus, strength: analyze.coach.strength, supply: analyze.coach.supply, ethos_index: 712, audio_path: null,
  dimensions: { tier1: analyze.tier1, anchors: analyze.anchors, tier2: analyze.coach.dimensions },
  mode: "daily", mods: [], xp_multiplier: 1, boss_topic_id: null, accuracy: null, capture_mode: "voice",
  delivery_metrics: null, presence_score: null, delivery_moments: null,
};

// ---- helpers --------------------------------------------------------------
const anim = (page, sel) => page.$eval(sel, (el) => { const cs = getComputedStyle(el); return { name: cs.animationName, duration: cs.animationDuration, delay: cs.animationDelay, easing: cs.animationTimingFunction, opacity: cs.opacity, transform: cs.transform }; });

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne",
  recordVideo: { dir: OUT + "video", size: { width: 390, height: 844 } },
});
await context.route("http://supabase.local/**", supabase);
await context.route("**/api/analyze", async (route) => { await sleep(1400); reps.push(repRow); await route.fulfill(json(analyze)); });
/*
 * The dev tools button is labelled "Next", so `getByRole("button", {
 * name: "Next" })` matches it as well as the carousel's own control and
 * the run dies on a strict-mode violation. Hiding the overlay also stops
 * its portal swallowing pointer events whenever a route fails to build.
 */
await context.addInitScript(() => {
  const css = document.createElement("style");
  css.textContent = "nextjs-portal{display:none!important}";
  document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
});
/* The account's session on the device, as a signed-in phone holds it:
   since #410 a device with no account that has been through the
   introduction is sent to sign up from Today. */
await context.addInitScript((s) => {
  localStorage.setItem("sb-supabase-auth-token", JSON.stringify(s));
  localStorage.setItem("sb-supabase.local-auth-token", JSON.stringify(s));
}, session);
const page = await context.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", page.url(), e.message.slice(0, 80)));

// 1. The first run: what you answer comes in from the right as what was there goes to the left, and the attribute is there before paint.
await page.goto(`${BASE}/welcome`);
await page.waitForSelector("main");
const rootVars = await page.evaluate(() => { const cs = getComputedStyle(document.documentElement); return { motion: document.documentElement.dataset.motion, easeOut: cs.getPropertyValue("--ease-out").trim(), dflt: cs.getPropertyValue("--default-transition-duration").trim(), base: cs.getPropertyValue("--duration-base").trim() }; });
ok("html[data-motion] is set", rootVars.motion === "full", rootVars.motion);
const norm = (v) => v.replace(/\s+/g, "").replace(/(^|[^\d])\./g, "$10.");
ok("--ease-out is the token", norm(rootVars.easeOut) === "cubic-bezier(0.25,1,0.5,1)", rootVars.easeOut);
ok("transition default is 120ms", /^(120ms|0?\.12s)$/.test(rootVars.dflt), rootVars.dflt);
ok("--duration-base is 200ms", /^(200ms|0?\.2s)$/.test(rootVars.base), rootVars.base);
/* A question, opened where a phone that was left on it opens (components/press/Walk.tsx). */
const leftOn = (step, done = false) => page.evaluate(([step, done]) => localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: { goal: "sharper", ageBand: "18_24", pains: [], level: null }, step, done, walk: 4 })), [step, done]);
/* the first thing he asks he says, and its answers come after it; every question after that is simply there (`data-whole`) */
await leftOn(3);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector("main .slide");
let a = await anim(page, "main .slide");
ok("the first answers slide in from the right", a.name === "slide-in" && a.duration === "0.4s", `${a.name} ${a.duration} ${a.delay}`);
await leftOn(5);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector("main .walk-scene[data-whole] .choice");
await sleep(600);
await page.locator("main .choice").nth(1).click();
await page.waitForFunction(() => document.querySelector("main .shelf .key")?.getAttribute("aria-disabled") !== "true");
await sleep(400);
/* The press, what leaves, and what comes, a frame at a time. Nobody waits: the one is gone as the other sets out, so they are never seen through each other, and there is nothing there for a frame or two and no longer (components/press/Walk.tsx). */
const crossing = async (key) => {
  await page.evaluate(() => {
    window.__seen = [];
    const at_ = (out) => document.querySelector(`main .walk-scene${out ? "[data-out]" : ":not([data-out])"} > .walk-body`), first = at_(false);
    document.addEventListener("pointerdown", () => {
      const from = performance.now(), how = (el) => { const s = getComputedStyle(el); return { x: Math.round(new DOMMatrixReadOnly(s.transform).m41), o: Number(s.opacity) }; };
      const look = () => {
        const old = at_(true), next = at_(false), t = Math.round(performance.now() - from);
        if (next !== first) window.__seen.push({ t, old: old ? how(old) : null, next: next ? how(next) : null });
        if (t < 1200) requestAnimationFrame(look);
      };
      look();
    }, { once: true, capture: true });
  });
  await key.click();
  await sleep(1400);
  const seen = await page.evaluate(() => window.__seen);
  const there = seen.findIndex((f) => f.next?.x === 0 && f.next.o > 0.99);
  return {
    out: Math.min(0, ...seen.map((f) => f.old?.x ?? 0)) + Math.max(0, ...seen.map((f) => f.old?.x ?? 0)),
    from: seen.find((f) => f.next)?.next.x ?? 0,
    there: there < 0 ? null : seen[there].t,
    empty: seen.filter((f) => Math.max(f.old?.o ?? 0, f.next?.o ?? 0) < 0.25).map((f) => f.t),
    left: seen.at(-1)?.old ?? null,
    /* a machine with too much to do drops the frames all of it is in, and then nothing can be said about it */
    seen: seen.filter((f) => f.old).length >= 3,
  };
};
const onward = page.locator("main .shelf .key").first(), backward = page.getByRole("button", { name: "Back" });
/** There and back again, until both were seen: three times at the most. */
let forth, backTo;
for (let go = 0; go < 3 && !(forth?.seen && backTo?.seen); go++) {
  forth = await crossing(onward);
  await sleep(400);
  backTo = await crossing(backward);
  await sleep(600);
}
ok("a press: what was there goes to the left, and what is next comes in from the right", forth.out < -15 && forth.from > 15 && forth.there !== null && !forth.left, JSON.stringify(forth));
ok("and back it is the other way about", backTo.out > 15 && backTo.from < -15 && backTo.there !== null && !backTo.left, JSON.stringify(backTo));
ok("and in between the page is empty for two frames at the most", forth.empty.length <= 2 && backTo.empty.length <= 2, JSON.stringify([forth.empty, backTo.empty]));

/* He is on the landing and on the page after it, and on no question (DECISIONS #998): he hops over from where he was, the change of pose does not take him off it, and the line he waits on goes from where it was. */
await page.evaluate(() => localStorage.removeItem("ethos.onboarding"));
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForFunction(() => !document.documentElement.hasAttribute("data-walk") && !!document.querySelector(".landing .demos"));
await sleep(3000);
await page.evaluate(() => {
  window.__stage = { gone: [], jumps: [], poses: new Set(), landing: null, first: null };
  let line = null;
  const look = () => {
    const him = document.querySelector(":is(.landing, .walk-him) .demos"), floor = document.querySelector(".flow .bare"), step = document.querySelector("main")?.dataset.step ?? "landing";
    if (him) {
      const r = him.getBoundingClientRect();
      if (him.closest(".landing")) window.__stage.landing = [r.left, r.top, r.width].map(Math.round);
      else window.__stage.first ??= [r.left, r.top, r.width].map(Math.round);
      window.__stage.poses.add(him.dataset.pose);
      const seen = Number(getComputedStyle(him.querySelector(".d-in")).opacity);
      if (seen < 1) window.__stage.gone.push(`${step} ${seen.toFixed(2)}`);
    }
    if (floor) {
      const r = floor.getBoundingClientRect();
      if (line !== null && r.width > 20 && Math.abs(r.top - line) > 6) window.__stage.jumps.push(`${step} ${Math.round(line)} to ${Math.round(r.top)}`);
      line = r.width > 20 ? r.top : null;
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});
await page.locator(".landing .shelf .key").first().click();
for (const [at, pick] of [["hello"], ["goal", 0], ["level", 1], ["pains", 0]]) {
  await page.waitForFunction((at) => document.querySelector("main")?.dataset.step === at, at);
  await sleep(900);
  if (pick !== undefined) await page.locator("main .choice").nth(pick).click();
  await page.waitForFunction(() => document.querySelector("main .shelf .key")?.getAttribute("aria-disabled") !== "true");
  /* a second press where the first one was, as the key comes up, is not for this page (components/press/second-tap.ts) */
  await sleep(400);
  await page.locator("main .shelf .key").first().click();
}
await sleep(900);
const him = await page.evaluate(() => ({ ...window.__stage, poses: [...window.__stage.poses] }));
ok("he hops onto the key from where he was on the landing", !!him.landing && !!him.first && him.landing.every((n, i) => Math.abs(n - him.first[i]) < 40), `${him.landing} to ${him.first}`);
ok("and between the two there is no frame he is gone from", him.poses.length >= 2 && him.gone.length === 0, him.gone.slice(0, 3).join(", ") || him.poses.join(" "));
ok("the line he waits on never jumps while it can be seen", him.jumps.length === 0, him.jumps.slice(0, 3).join(", "));
await leftOn(13, true);

// 2. Today: the record comes up once it is known; the lessons rise from under it, and leave.
await page.goto(`${BASE}/`);
await page.waitForSelector('main [data-look="today-row"]');
/* a tab lights the moment it is pressed, as a key goes down; its mark is what slides */
const navT = await page.evaluate(() => [getComputedStyle(document.querySelector("nav a small")).transitionDuration, getComputedStyle(document.querySelector("nav > i")).transitionDuration]);
ok("a tab lights at once, and its mark slides to it", navT[0] === "0s" && parseFloat(navT[1]) > 0.2, navT.join(" and "));
await sleep(700);
ok("the record is up", await page.$eval("button.rc-disc", (el) => !el.hasAttribute("data-low") && getComputedStyle(el).transform === "none"));
/* The scrim's material is the dialog's ::before, and only it fades (#415).
   It is read in the first frame the dialog is on the page, from a watch
   set before the tap: since #508 the paywall's code is fetched on its
   first tap when the phone has not yet been idle, so the dialog lands
   about 300 ms after the click returns, and the harness's own poll then
   saw it as late as 500 ms on, its 300 ms fade already over (the final
   pass of 18 Nov). The watch reads the fade while it runs, and that the
   dialog itself, the sheet's parent, has no fade of its own. */
await page.evaluate(() => {
  const t0 = performance.now();
  const look = () => {
    const d = document.querySelector("[role=dialog].sheet-scrim");
    if (d) {
      const all = d.getAnimations({ subtree: true });
      window.__scrimSeen = {
        name: all.find((x) => x.effect?.pseudoElement === "::before")?.animationName ?? null,
        own: all.filter((x) => x.effect?.target === d && !x.effect?.pseudoElement).map((x) => x.animationName),
      };
      return;
    }
    if (performance.now() - t0 < 5000) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});
const opener = await page.$eval('main [data-look="today-row"]', (el) => el.textContent.trim().slice(0, 12));
await page.click('main [data-look="today-row"]');
await page.waitForSelector("[role=dialog] .sheet-panel");
a = await anim(page, "[role=dialog] .sheet-panel");
const scrim = await page
  .waitForFunction(() => window.__scrimSeen, null, { timeout: 2000 })
  .then((h) => h.jsonValue())
  .catch(() => ({ name: null, own: [] }));
ok("sheet rises on the sheet spring", a.name === "sheet-in" && a.easing.startsWith("linear("), `${a.name} ${a.easing.slice(0, 20)}`);
ok("scrim fades on its own", scrim.name === "fade-in" && scrim.own.length === 0, `${scrim.name}; the dialog's own: ${scrim.own.join(",") || "none"}`);
await sleep(700);
/* The page keeps its own clock (C2): from the key to the dialog leaving
   the DOM. Timed from the harness, the same exit read 799 to 855ms with
   about 275ms of it being the press's round trip and the detach poll
   under video capture; in the page it is the base spring's 515ms plus
   one render. */
await page.evaluate(() => {
  const t = (window.__sheetExit = {});
  document.addEventListener("keydown", () => { t.key = performance.now(); }, { capture: true, once: true });
  const mo = new MutationObserver(() => {
    if (t.key !== undefined && !document.querySelector("[role=dialog]")) { t.gone = performance.now(); mo.disconnect(); }
  });
  mo.observe(document.body, { subtree: true, childList: true });
});
await page.keyboard.press("Escape");
await page.waitForSelector('[role=dialog] .sheet-panel[data-closing="true"]', { timeout: 500 });
// The exit is a script spring from the live position (lib/spring.ts).
const exiting = await page.$eval('[role=dialog] .sheet-panel[data-closing="true"]', (el) => el.getAnimations().some((x) => !("animationName" in x)));
ok("Escape plays the exit before unmount", exiting, String(exiting));
await page.waitForSelector("[role=dialog]", { state: "detached", timeout: 1000 });
const exitMs = await page.evaluate(() => Math.round(window.__sheetExit.gone - window.__sheetExit.key));
ok("sheet is gone after the exit", exitMs > 0 && exitMs < 800, `${exitMs}ms`);
const focused = await page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 12));
ok("focus returns to the opener", !!opener && focused === opener, `${focused}, opened from ${opener}`);
await sleep(400);

// 3. The recording: Record goes down and stays there, and what comes after it comes one thing at a time.
await page.goto(`${BASE}/rep`);
/* it lies down until it can be pressed */
await page.waitForSelector('button[data-record="start"]:not([aria-disabled="true"])');
await sleep(300);
const up = await anim(page, 'button[data-record="start"]');
ok("Record waits still: nothing on it moves by itself", up.name === "none" && up.transform === "none", `${up.name} ${up.transform}`);
await sleep(600);
await page.click('button[data-record="start"]');
await page.waitForSelector('button[data-record="stop"]');
await sleep(350);
const down = await anim(page, 'button[data-record="stop"]');
const lip = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('button[data-record="stop"]')).getPropertyValue("--depth")));
ok("the key latches half way down and stays there", lip > 0 && down.transform === `matrix(1, 0, 0, 1, 0, ${lip / 2})`, `${down.transform} of ${lip}`);
await sleep(3000);
/* The page keeps its own clock from here: when each thing first came, in ms. */
await page.evaluate(() => {
  const came = (window.__came = {});
  const see = (name, is) => { if (is && came[name] === undefined) came[name] = Math.round(performance.now()); };
  const look = () => {
    const flow = document.querySelector("main[data-results]");
    see("landed", flow);
    see("reading", document.querySelector("[data-glance] .reads"));
    for (const n of [1, 2, 3]) see(`star ${n}`, document.querySelector(`[data-star="${n}"]`));
    see("number", document.querySelector("[data-glance-score].land"));
    /* their words: up from the wait until he looks up, and each um in them caught with its pin on the line */
    if (flow && came.words === undefined) came.words = document.querySelector(".wait-words p") ? came.landed : -1;
    see("caught", document.querySelector(".wait-words [data-caught]"));
    see("pinned", flow?.querySelector(".line [data-um]"));
    const under = document.querySelector("[data-glance-score] .score-under");
    see("against", under && getComputedStyle(under).visibility !== "hidden");
    const key = flow?.querySelector(".shelf .key");
    const on = !!key && key.getAttribute("aria-disabled") !== "true" && getComputedStyle(key).visibility !== "hidden";
    see(`${flow?.dataset.step} way on`, on);
    if (flow?.dataset.step === "groove") { see("groove", true); see("groove says", document.querySelector("[data-groove] .rise")); }
    requestAnimationFrame(look);
  };
  look();
});
await page.click('button[data-record="stop"]');
/* since #472 only what he finds is the live region, so the wait is found by its own hook */
await page.waitForSelector('[data-scoring-wait]:has([role="status"])');
ok("scoring wait arrives", true);
const came = () => page.evaluate(() => window.__came);
const step = () => page.evaluate(() => document.querySelector("main[data-results]")?.dataset.step ?? null);
const wayOn = () => page.waitForFunction(() => { const k = document.querySelector("main[data-results] .shelf .key"); return !!k && k.getAttribute("aria-disabled") !== "true" && getComputedStyle(k).visibility !== "hidden"; }, null, { timeout: 15000 });
await page.waitForSelector("main[data-results]", { timeout: 15000 });
await wayOn();
let t = await came();
ok("he goes through it once before anything is said about it", t.reading !== undefined && t["star 1"] - t.landed >= 2400, `the first star ${t["star 1"] - t.landed}ms after it landed`);
ok("then two stars, the number, and the way on, one after another", t["star 2"] - t["star 1"] >= 380 && t["star 3"] === undefined && t.number > t["star 2"] && t["score way on"] > t.number, JSON.stringify(t));
ok("their words are still there when he goes through them, and each um is caught as its pin lands", t.words === t.landed && t.caught === t.pinned, JSON.stringify({ words: t.words - t.landed, caught: t.caught - t.landed, pinned: t.pinned - t.landed }));
/* as long as three places take to stop (lib/score-show.ts reelMs), less a frame or two of a slow machine */
ok("nothing is said about the number until it has stopped", t.against - t.number >= 380 - 20, `${t.against - t.number}ms after it`);
const number = await page.$eval("main [data-glance-score] .reel .sr-only", (el) => el.textContent);
ok("the number is the recording's", number === "712", number);
/* #480: nothing rises over the score. */
const over = await page.$$eval('[role="dialog"]', (els) => els.length);
ok("nothing rises over the score", over === 0, `${over} dialog(s)`);
/* What made it is behind it: a sheet like any other, and Escape goes back to the key that opened it. */
await page.locator("main [data-glance-door]").click();
const SHEET = '[role="dialog"]:has([data-look="every-number"])';
await page.waitForSelector(SHEET, { timeout: 5000 });
a = await anim(page, `${SHEET} > .sheet-panel`);
ok("what made it rises on the sheet spring", a.name === "sheet-in", a.name);
await sleep(900);
await page.screenshot({ path: OUT + "every-number.png" });
await page.keyboard.press("Escape");
await page.waitForSelector(SHEET, { state: "detached", timeout: 2000 });
const onDoor = await page.evaluate(() => !!document.activeElement?.matches("[data-glance-door]"));
ok("Escape closes the sheet and hands focus back to the key", onDoor);
/* What he heard, on the way out one more stripe and at most one thing asked, and then, since it won something, the record, which is Today's and so the last of it (lib/result-steps.ts HOME). The orange key goes on, but where it is another recording the quiet one does. */
const onTo = async (want) => {
  for (let i = 0; i < 6 && ![want, null].includes(await step()); i++) {
    await wayOn();
    const was = await step();
    const quiet = page.locator("main[data-results] .shelf .key[data-quiet-action]", { hasText: /^(Done for|Not now|Later)/ });
    await ((await quiet.count()) ? quiet : page.locator("main[data-results] .shelf .key").first()).click();
    await page.waitForFunction((x) => document.querySelector("main[data-results]")?.dataset.step !== x, was, { timeout: 6000 }).catch(() => {});
  }
};
await onTo("stripe");
ok("the stripe comes on the way out", (await step()) === "stripe", String(await step()));
await wayOn();
const moment = await page.evaluate(() => document.querySelector("main[data-results]").innerText.replace(/\s+/g, " ").trim());
ok("and it is day 1", /^1\b.*\bday\b/.test(moment), moment.slice(0, 60));
// STREAK_SHOT=path keeps a frame of it, landed, for the look loop.
if (process.env.STREAK_SHOT) await page.screenshot({ path: process.env.STREAK_SHOT });
await onTo("groove");
await wayOn();
await page.waitForFunction(() => window.__came["groove says"] !== undefined, null, { timeout: 6000 }).catch(() => {});
t = await came();
ok("the record is the last of it", (await step()) === "groove", String(await step()));
/* nobody waits for a record to be cut: the way on is up from the first frame, in its colour */
ok("the words over the record come once it has been cut, and the way on is there before any of it", t["groove says"] - t.groove >= 900 && t["groove way on"] - t.groove <= 60, JSON.stringify({ says: t["groove says"] - t.groove, on: t["groove way on"] - t.groove }));
/* It stays, with its key down, until the page it leaves for is there: nothing they have already seen comes back in between. */
await page.evaluate(() => {
  const seen = (window.__leaving = []);
  const look = () => { const now = document.querySelector("main[data-results]")?.dataset.step; if (now && seen.at(-1) !== now) seen.push(now); requestAnimationFrame(look); };
  look();
});
const pressed = Date.now();
/* a dev server may have to build Today first, and the line after this is the one that waits for it */
await page.locator("main[data-results] .shelf .key").first().click({ noWaitAfter: true });
await page.waitForFunction(() => !location.pathname.startsWith("/rep"), null, { timeout: 40000 }).catch(() => {});
const took = Date.now() - pressed;
ok("Continue goes on to where they were going", !new URL(page.url()).pathname.startsWith("/rep"), `${new URL(page.url()).pathname}, ${took}ms`);
const between = await page.evaluate(() => window.__leaving ?? null);
ok("and the record is the last thing seen before it", between === null || between.join() === "groove", JSON.stringify(between));
await sleep(800);

// 4. Reduced motion via the Settings switch reaches CSS at once.
await page.goto(`${BASE}/settings/appearance`);
await page.getByRole("switch", { name: /Fewer moving things/ }).click();
const reduced = await page.evaluate(() => document.documentElement.dataset.motion);
ok("Settings switch flips data-motion", reduced === "reduce", reduced);
await leftOn(3);
await page.goto(`${BASE}/welcome`);
await page.waitForSelector("main .slide");
a = await anim(page, "main .slide");
/* over before its first frame (app/globals.css) */
ok("under reduced motion the next question is simply there", a.duration === "0.001s" && a.delay === "-0.001s", `${a.duration} ${a.delay}`);
await page.evaluate(() => localStorage.removeItem("ethos.prefs"));

await page.close();
await context.close();
await browser.close();
writeFileSync(OUT + "findings.json", JSON.stringify(findings, null, 2));
const failed = findings.filter((f) => !f.pass).length;
console.log(`\n${findings.length - failed}/${findings.length} checks passed`);
process.exit(failed ? 1 : 0);
