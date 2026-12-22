/**
 * The recorder after Stop (the premium-states plan, P1; Tim Gabe's "The
 * Psychology of Premium Apps", Undertone's mic test): every outcome
 * shows the take, the cause and the next step, and the day's count
 * stands under Record. Each case is forced in a real browser with the
 * look fixtures, a fake mic and page.route, never production.
 *
 *   short        Stop at a second: still idle, the topic card where it
 *                was, the line under Record, no alert
 *   offline      the network gone at Stop: the kept take's panel, "Saved
 *                on this device", the tap reading "Waiting for a connection";
 *                back online it sends by itself
 *   500          five hundreds through the ladder: "failed 4 times", a
 *                live Send it again, Email us
 *   503          scoring down: its line, the same tap and links
 *   429-day      the day's practice limit: a waiting "Sends at 3:40 pm",
 *   429-hour     the hour's; no live Record
 *   401          signed out after the outbox's refresh: Sign in
 *   unheard      a 422 the mic barely heard: "No speech heard in 0:0N",
 *                Play what the mic caught
 *   413          an account's file over 25 MB: "Over 25 MB, more than one
 *                score takes", Record a shorter one, no Email us
 *   413-guest    a guest's file over 4 MB: kept, the server's line, Create
 *                an account to /signup
 *   idb-blocked  IndexedDB refuses every open (a private window, a full
 *                disk, Lockdown Mode) and the network goes at Stop: "Only
 *                on this screen", "Keep this screen open. It sends when
 *                you're back online.", nothing said of a later open
 *   idb-stall    IndexedDB refused and the send held open: the stalled
 *                wait says "Keep this screen open until it sends."
 *   delete       offline at Stop, then Delete this take: the take leaves
 *                the outbox, the toast says "Take deleted." with Undo, and
 *                Undo brings the take back to the outbox and the screen
 *   strip        a 400's outcome landing where the wait stood: frames at
 *                0, 80, 160, 240 and 400 ms, the panel's top held, the
 *                topic card never drawn, the tap under its words
 *   held         a stream held open: the wait stays, nothing fails
 *   lost         the mic's track ends at 0:05: the fact on the wait, the
 *                line on the glance
 *   meter-2      a free plan after a reply with 2 left, then Retake:
 *                "1 of 3 scored today"
 *   meter-0      with 0 left: "3 of 3 scored today" over "Ethos score
 *                back at midnight."
 *   meter-premium, meter-ready
 *                Premium, and the ready recorder: neither line
 *   capped       a capped take's glance: the meter under its hero
 *   lesson-short a lesson's practice too short to score: its segment
 *                stays open, the quiet link is Back to the lesson
 *
 * In every state: at most one filled tap (one where the state has a tap
 * that can work now), no band over 64 at 390x844, Record or the tap on
 * the first screen at 320x692, and none of the retired words. Every
 * outcome is said in the recorder's always-mounted live region and takes
 * the focus to its title; a take too short to send says its line there
 * and puts the focus on Record (the review of the premium-states round).
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 4521
 *   LOOK_BASE=http://localhost:4521 node scripts/check-take-outcomes.mjs [after|before]
 *
 * `before` shoots and asserts nothing (the look loop's before). Env:
 * ONLY=short,500,... picks legs; VARIANTS=app-light,app-dark,web-light,
 * web-dark (the default) picks shells and themes; LOOK_OUT where the
 * shots go; JOBS how many legs run at once (4). The 500 and 503 legs
 * wait out the ladder (2, 8 and 30 s), so a full run is a few minutes.
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(process.env.PLAYWRIGHT_MODULE)
  : (() => {
      try {
        return require("playwright");
      } catch {
        return require("/opt/node22/lib/node_modules/playwright");
      }
    })();
const F = await import("./look-fixtures.mjs");

const TAG = process.argv[2] ?? "after";
const CHECK = TAG !== "before";
const BASE = process.env.LOOK_BASE ?? "http://localhost:4521";
if (/speakethos\.com/.test(BASE)) throw new Error("never production");
const OUT = (process.env.LOOK_OUT ?? "/tmp/take-outcomes").replace(/\/?$/, "/");
mkdirSync(OUT, { recursive: true });
const ALL = ["short", "offline", "500", "503", "429-day", "429-hour", "401", "unheard", "413", "413-guest", "idb-blocked", "idb-stall", "delete", "strip", "held", "lost", "meter-2", "meter-0", "meter-premium", "meter-ready", "capped", "lesson-short"];
const LEGS = process.env.ONLY ? process.env.ONLY.split(",") : ALL;
const VARIANTS = (process.env.VARIANTS ?? "app-light,app-dark,web-light,web-dark").split(",");
/* The first-screen check (#451): an iPhone two text sizes up lays out 320x692. */
const SMALL = process.env.SMALL !== "0";
const JOBS = Number(process.env.JOBS ?? 4);
const APP_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const BANNED = /didn't score|Score it again|back tomorrow|about \d+ hours|60 to 90 seconds/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const ok = (name, pass, detail = "") => {
  results.push({ name, pass });
  if (CHECK || !pass) console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const cors = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" };
const reply = (status, body) => (route) => route.fulfill({ status, headers: cors, body: JSON.stringify(body) });

/* A take too short to score: five words, no Ethos score (lib/metrics.ts MIN_WORDS_TO_SCORE). */
const SHORT_WORDS = F.analyzeBody.words.slice(0, 5);
const SHORT = {
  ...F.analyzeBody,
  transcript: "So the thing about habits",
  words: SHORT_WORDS,
  metrics: {
    ...F.analyzeBody.metrics,
    durationS: 4,
    wordCount: 5,
    wpm: 75,
    fillerCount: 0,
    fillersPerMin: 0,
    fillers: [],
    fillerCounts: {},
    repairCount: 0,
    stars: 0,
    pauses: [],
    substance: { wordCount: 5, distinctRatio: 1, repeatShare: 0 },
  },
  coach: null,
  ethosIndex: null,
  scorable: false,
  judged: { ran: false, unlimited: false, remaining: 3, capped: false },
};
const CAPPED = { ...F.analyzeBody, coach: null, ethosIndex: null, judged: { ran: false, unlimited: false, remaining: 0, capped: true, counted: false } };
const LEFT = (n) => ({ ...F.analyzeBody, judged: { ran: true, unlimited: false, remaining: n, capped: false, counted: true } });

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});

/** The largest empty band on screen (scripts/look-bands.mjs's measure, the screen only). */
function bands() {
  const vh = innerHeight, vw = innerWidth;
  const out = [];
  const laid = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === "none" || c.visibility === "hidden") return false; } return true; };
  const shown = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === "none" || c.visibility === "hidden" || parseFloat(c.opacity) === 0) return false; } return true; };
  const add = (t, b, what) => { t = Math.max(0, t); b = Math.min(vh, b); if (b - t > 0.5) out.push([t, b, what]); };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const n = tw.currentNode; if (!n.textContent.trim()) continue;
    const el = n.parentElement; if (!el || el.closest(".sr-only") || !shown(el)) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) if (r.width > 0) add(r.top, r.bottom, "text:" + n.textContent.trim().slice(0, 24));
  }
  for (const img of document.images) {
    if (!laid(img) || !img.complete || !img.naturalWidth) continue;
    const r = img.getBoundingClientRect(); if (r.width < 8) continue;
    add(r.top, r.bottom, "img");
  }
  for (const svg of document.querySelectorAll("svg")) {
    if (svg.parentElement?.closest("svg") || !shown(svg)) continue;
    const r = svg.getBoundingClientRect(); if (r.width >= 4 && r.height >= 4) add(r.top, r.bottom, "svg");
  }
  for (const el of document.querySelectorAll("body *")) {
    if (["HTML", "BODY", "MAIN", "SCRIPT", "STYLE"].includes(el.tagName) || !shown(el)) continue;
    const c = getComputedStyle(el);
    const bg = c.backgroundColor !== "rgba(0, 0, 0, 0)" && c.backgroundColor !== "transparent";
    const bd = parseFloat(c.borderTopWidth) > 0 && c.borderTopStyle !== "none" && !/,\s*0\)$/.test(c.borderTopColor);
    const sh = c.boxShadow !== "none";
    if (!(bg || bd || sh)) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= vw * 0.98 && r.height >= vh * 0.9) continue;
    if (r.width < 4 || r.height < 4) continue;
    add(r.top, r.bottom, "box:" + (el.className?.toString?.().slice(0, 24) || el.tagName));
  }
  out.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [t, b, w] of out) { const m = merged[merged.length - 1]; if (m && t <= m[1] + 0.5) { if (b > m[1]) { m[1] = b; m[3] = w; } } else merged.push([t, b, w, w]); }
  let best = { gap: 0 };
  for (let i = 1; i < merged.length; i++) { const g = merged[i][0] - merged[i - 1][1]; if (g > best.gap) best = { gap: Math.round(g), after: merged[i - 1][3], before: merged[i][2] }; }
  return best;
}

/** What a state shows, read in the page. */
function read() {
  const shown = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
  };
  const filled = [...document.querySelectorAll(".tap, .tap-tonal")].filter(shown);
  const record = document.querySelector('main button[data-record="start"]');
  const card = document.querySelector('main section[aria-label="Your topic"]');
  return {
    text: document.querySelector("main")?.innerText ?? "",
    filled: filled.map((b) => (b.getAttribute("aria-label") || b.textContent || "").trim()),
    filledBottom: filled.map((b) => Math.round(b.getBoundingClientRect().bottom)),
    record: shown(record) ? Math.round(record.getBoundingClientRect().bottom) : null,
    alert: !!document.querySelector('main [role="alert"]'),
    cue: document.querySelector("main [data-record-cue]")?.textContent?.trim() ?? null,
    cueColour: (() => { const c = document.querySelector("main [data-record-cue]"); return c ? getComputedStyle(c).color : null; })(),
    allowance: document.querySelector("main [data-allowance]")?.textContent?.trim() ?? null,
    allowanceName: document.querySelector('main [data-allowance] [role="meter"]')?.getAttribute("aria-label") ?? null,
    card: card ? Math.round(card.getBoundingClientRect().height) : null,
    atRest: !!document.querySelector("main [data-take-at-rest]"),
    play: [...document.querySelectorAll("main [data-take-at-rest] button")].map((b) => b.getAttribute("aria-label") ?? b.textContent?.trim()),
    send: (() => {
      const b = document.querySelector("main [data-take-tap]");
      return b ? { text: b.textContent?.trim(), label: b.getAttribute("aria-label"), disabled: b.getAttribute("aria-disabled") === "true" || b.hasAttribute("disabled") } : null;
    })(),
    links: [...document.querySelectorAll("main [data-take-links] a, main [data-take-links] button")].map((a) => ({ text: a.textContent?.trim(), href: a.getAttribute("href") })),
    scoringWait: document.querySelector("main [data-scoring-wait]")?.innerText ?? null,
    /* What the recorder's live region says, and where the focus is. */
    said: document.querySelector("main [data-recorder-said]")?.textContent ?? null,
    focus: (() => {
      const a = document.activeElement;
      return a ? { tag: a.tagName, text: (a.textContent ?? "").trim().slice(0, 80), record: a.getAttribute("data-record") } : null;
    })(),
    ledger: (() => {
      const l = document.querySelector("main [data-take-ledger]");
      return l ? { title: l.querySelector("h2")?.textContent?.trim() ?? "", body: l.querySelector("p")?.textContent?.trim() ?? "" } : null;
    })(),
    topicShown: shown(document.querySelector('main section[aria-label="Your topic"]')),
    glance: !!document.querySelector("main [data-step-action]"),
    quiet: document.querySelector("main [data-quiet-action]")?.textContent?.trim() ?? null,
    segments: document.querySelector("main [data-segment-bar]")?.getAttribute("aria-label") ?? null,
    innerH: innerHeight,
  };
}

/** A context as look.mjs and the check scripts open one: an iPhone, the fixtures, a fake mic. */
async function open({ variant, w = 390, h = 844, analyze, plan = "free", left = null, refreshFails = false, idbBlocked = false, dpr = 2 }) {
  const [shell, theme] = variant.split("-");
  F.resetPlan(plan);
  const context = await browser.newContext({
    viewport: { width: w, height: h },
    /* An iPhone at 2x draws lite (lib/graphics.ts liteDevice): reduced motion. The strip shoots a 3x one, which springs. */
    deviceScaleFactor: dpr,
    isMobile: true,
    hasTouch: true,
    permissions: ["microphone"],
    locale: "en-AU",
    timezoneId: "Australia/Melbourne",
    colorScheme: theme,
    serviceWorkers: "block",
    ...(shell === "app" ? { userAgent: APP_UA } : {}),
  });
  await context.route("http://supabase.local/**", F.supabaseRoute);
  if (refreshFails) {
    await context.route("http://supabase.local/auth/v1/token**", (r) =>
      r.fulfill({ status: 400, headers: cors, body: JSON.stringify({ error: "invalid_grant", error_description: "Refresh Token Not Found" }) })
    );
  }
  await context.route("**/api/analyze", analyze ?? (async (route) => { await sleep(900); await route.fulfill(F.json(F.analyzeBody)); }));
  await context.route("**/api/push", (r) => r.fulfill(F.json({ ok: true })));
  await context.route("**/api/billing/*", F.billingApiRoute);
  await context.route("**/api/tester/collect", (r) => r.fulfill(F.json({ ok: true })));
  await context.addInitScript(F.seed, { theme, session: F.session, pose: F.POSE_PREF });
  await context.addInitScript(() => {
    const d = new Date();
    localStorage.setItem("ethos.reminder.asked", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
    /* The fake mic's tracks, so a leg can end them (`ended`, as iOS does when it takes the mic). */
    const md = navigator.mediaDevices;
    const gum = md.getUserMedia.bind(md);
    window.__streams = [];
    md.getUserMedia = async (c) => {
      const s = await gum(c);
      window.__streams.push(s);
      return s;
    };
    window.__loseMic = () => {
      for (const s of window.__streams) for (const t of s.getTracks()) { t.stop(); t.dispatchEvent(new Event("ended")); }
    };
  });
  if (idbBlocked) {
    /* IndexedDB refuses every open, as a private window, a full disk or Lockdown Mode does. */
    await context.addInitScript(() => {
      const refuse = () => {
        throw new DOMException("The operation failed for reasons unrelated to the database itself.", "UnknownError");
      };
      try {
        Object.defineProperty(IDBFactory.prototype, "open", { value: refuse, configurable: true });
      } catch {}
    });
  }
  if (shell === "app") {
    await context.addInitScript(() => {
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
    });
  }
  if (left !== null) {
    await context.addInitScript((n) => {
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      localStorage.setItem("ethos.scored.left", JSON.stringify({ uid: "u1", day, left: n }));
    }, left);
  }
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  return { context, page, errors };
}

async function ready(page, url = "/rep?lesson=h4") {
  await page.goto(`${BASE}${url}`);
  await page.waitForSelector('main button[data-record="start"]', { timeout: 30000 });
  await sleep(1500);
}

/** Record for `ms`, then Stop. */
async function take(page, ms, before) {
  await page.click('main button[data-record="start"]', { force: true });
  await page.waitForSelector('button[aria-label="Stop and score this recording"]', { timeout: 15000 });
  await sleep(ms);
  if (before) await before();
  await page.click('button[aria-label="Stop and score this recording"]', { force: true });
}

const atRest = (page, timeout = 20000) =>
  page.waitForSelector(CHECK ? "main [data-take-at-rest]" : 'main [role="alert"], main [data-take-at-rest]', { timeout }).catch(() => null);

/*
 * The idle recorder's own band between its tactics and Record is 78 at
 * 390x844 on HEAD with a one-line cue (the column centres the card and
 * tactics over Record): the idle states hold it to that, so the line
 * under Record never widens it; every other state is held to 64.
 */
const IDLE_BAND = 78;

/** The rules every state keeps (i). `glanceShort`: a glance whose Demos line is lib/glance.ts's (P3's). */
async function every(page, at, { taps = 1, idle = false, glanceShort = false } = {}) {
  const r = await page.evaluate(read);
  const banned = r.text.match(BANNED);
  if (banned && glanceShort && /60 to 90 seconds/.test(banned[0])) {
    console.log(`NOTE  ${at}: "60 to 90 seconds" is lib/glance.ts unscoredReason, P3's package`);
  } else {
    ok(`${at}: none of the retired words`, !banned, banned?.[0] ?? "");
  }
  ok(`${at}: ${taps === 0 ? "no filled tap" : "one filled tap"}`, r.filled.length === taps, JSON.stringify(r.filled));
  const w = page.viewportSize()?.width ?? 390;
  if (w === 390) {
    const b = await page.evaluate(bands);
    const most = idle ? IDLE_BAND : 64;
    ok(`${at}: no band over ${most}`, b.gap <= most, `${b.gap} between ${b.after} | ${b.before}`);
  }
  return r;
}

/** The outcome said once in the live region, and the focus on its title (DESIGN rule 10). */
function announced(at, r) {
  ok(`${at}: said in the recorder's live region`, !!r.ledger && r.said === `${r.ledger.title}. ${r.ledger.body}`, JSON.stringify({ said: r.said, ledger: r.ledger }));
  ok(`${at}: the focus on the outcome's title`, !!r.focus && r.focus.tag === "H2" && !!r.ledger && r.focus.text === r.ledger.title, JSON.stringify(r.focus));
  ok(`${at}: the topic card stays off, as on the wait`, r.topicShown === false);
}

/** The take's ids in the outbox, read in the page. */
const outboxIds = (page) =>
  page.evaluate(
    () =>
      new Promise((res) => {
        const r = indexedDB.open("ethos-outbox", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("reps", { keyPath: "id" });
        r.onerror = () => res(null);
        r.onsuccess = () => {
          const g = r.result.transaction("reps", "readonly").objectStore("reps").getAllKeys();
          g.onsuccess = () => {
            res(g.result);
            r.result.close();
          };
          g.onerror = () => res(null);
        };
      })
  );

/** On the first screen at 320x692: Record or the state's tap. */
async function firstScreen(page, at) {
  const r = await page.evaluate(read);
  const bottoms = [...r.filledBottom, ...(r.record !== null ? [r.record] : [])];
  const tap = await page.evaluate(() => {
    const b = document.querySelector("main [data-take-tap]");
    return b ? Math.round(b.getBoundingClientRect().bottom) : null;
  });
  if (tap !== null) bottoms.push(tap);
  ok(`${at}: Record or the tap on the first screen`, bottoms.length > 0 && Math.min(...bottoms) <= r.innerH, JSON.stringify({ bottoms, h: r.innerH }));
  /* A kept take's cause stands whole over the shelf, never under it. */
  const ledger = await page.evaluate(() => {
    const p = document.querySelector("main [data-take-ledger] p");
    const shelf = document.querySelector("main [data-take-outcome] [data-footer-shelf]");
    return p && shelf ? { bottom: Math.round(p.getBoundingClientRect().bottom), shelf: Math.round(shelf.getBoundingClientRect().top) } : null;
  });
  if (ledger) ok(`${at}: the cause whole over the shelf`, ledger.bottom <= ledger.shelf + 1, JSON.stringify(ledger));
}

async function leg(name, variant, size) {
  const small = size === "small";
  const at = `${name} ${variant}${small ? " 320x692" : ""}`;
  const dims = small ? { w: 320, h: 692 } : {};
  const shot = async (page, what = "") => {
    await sleep(400);
    await page.screenshot({ path: `${OUT}${TAG}-${name}${what ? `-${what}` : ""}-${variant}${small ? "-320" : ""}.png` });
  };
  const done = async (page) => {
    if (small) await firstScreen(page, at);
  };
  let ctx;
  try {
    if (name === "short") {
      ctx = await open({ variant, ...dims });
      const { page } = ctx;
      await ready(page);
      const before = await page.evaluate(read);
      await take(page, 700);
      await sleep(1800);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at, { idle: true });
      ok(`${at}: still idle, Record back`, r.record !== null && !r.atRest && r.scoringWait === null);
      /* At 390x844; at 320 the line under Record runs a line deeper than the cue it replaced, and the card gives it that. */
      if (!small) ok(`${at}: the topic card where it was`, before.card !== null && r.card !== null && Math.abs(before.card - r.card) <= 2, `${before.card} then ${r.card}`);
      ok(`${at}: the line under Record`, /^Stopped at 0:0\d, so nothing was sent\. A score needs 20 words\.$/.test(r.cue ?? ""), r.cue ?? "none");
      ok(`${at}: no alert`, !r.alert);
      ok(`${at}: the line said in the live region`, r.said === r.cue, JSON.stringify(r.said));
      ok(`${at}: the focus on Record, the next thing to do`, r.focus?.record === "start", JSON.stringify(r.focus));
      await done(page);
      /* The next Record clears it. */
      await take(page, 700);
      await sleep(1500);
      const again = await page.evaluate(read);
      ok(`${at}: a second short take says it again, measured`, /^Stopped at 0:0\d/.test(again.cue ?? ""), again.cue ?? "none");
      return;
    }
    if (name === "offline") {
      let sends = 0;
      /* A routed request is fulfilled even offline (Playwright), so the
         route itself drops the send while the network is off. */
      let off = false;
      ctx = await open({
        variant,
        ...dims,
        analyze: async (route) => {
          if (off) return route.abort("internetdisconnected");
          sends++;
          await sleep(600);
          await route.fulfill(F.json(F.analyzeBody));
        },
      });
      const { page, context } = ctx;
      await ready(page);
      await take(page, 3000, async () => {
        off = true;
        await context.setOffline(true);
        await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      });
      await atRest(page);
      await shot(page);
      if (CHECK) {
        const r = await every(page, at, { taps: 0 });
        ok(`${at}: the take at rest, its length and Play`, r.atRest && /0:0\d/.test(r.text) && r.play.some((p) => /^Play/.test(p ?? "")), JSON.stringify(r.play));
        ok(`${at}: Saved on this device`, r.text.includes("Saved on this device") && r.text.includes("You're offline. It sends itself when you're back, then lands in your Log."));
        ok(`${at}: the tap waits for a connection, in its words and its name`, !!r.send && r.send.text === "Waiting for a connection" && r.send.disabled && (r.send.label === null || r.send.label === "Waiting for a connection"), JSON.stringify(r.send));
        ok(`${at}: Record a new one, and Delete this take`, r.links.some((l) => l.text === "Record a new one") && r.links.some((l) => l.text === "Delete this take"), JSON.stringify(r.links));
        if (!small) announced(at, r);
        await done(page);
      }
      off = false;
      await context.setOffline(false);
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      const landed = await page.waitForSelector("main [data-step-action]", { timeout: 20000 }).then(() => true, () => false);
      if (CHECK) ok(`${at}: back online it sends by itself and lands`, landed && sends >= 1, `sends ${sends}`);
      return;
    }
    if (name === "500" || name === "503") {
      let sends = 0;
      ctx = await open({
        variant,
        ...dims,
        analyze: async (route) => {
          sends++;
          await route.fulfill(
            name === "500"
              ? { status: 500, body: "<html>bad gateway</html>", headers: { "Content-Type": "text/html" } }
              : { status: 503, headers: cors, body: JSON.stringify({ error: "Scoring is offline" }) }
          );
        },
      });
      const { page } = ctx;
      await ready(page);
      await take(page, 3000);
      await atRest(page, 70000);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at);
      ok(`${at}: Saved on this device`, r.text.includes("Saved on this device"));
      if (name === "500") ok(`${at}: failed 4 times`, r.text.includes("The scoring server failed 4 times. Send it again now, or it sends itself next time Ethos opens.") && sends === 4, `sends ${sends}`);
      else ok(`${at}: scoring is down`, r.text.includes("Scoring is down right now. Send it again, or it sends itself next time Ethos opens."));
      if (!small) announced(at, r);
      ok(`${at}: a live Send it again`, !!r.send && r.send.text === "Send it again" && !r.send.disabled, JSON.stringify(r.send));
      ok(`${at}: Email us opens a mail`, r.links.some((l) => l.text === "Email us" && /^mailto:/.test(l.href ?? "")), JSON.stringify(r.links));
      ok(`${at}: Record a new one`, r.links.some((l) => l.text === "Record a new one"));
      ok(`${at}: the take at rest`, r.atRest && r.play.some((p) => /^Play/.test(p ?? "")));
      await done(page);
      return;
    }
    if (name === "429-day" || name === "429-hour") {
      const day = name === "429-day";
      ctx = await open({
        variant,
        ...dims,
        analyze: reply(429, {
          error: day ? "That's the practice limit for today. It resets in about 40 minutes." : "That's a lot of practice in one hour. The floor reopens in about 40 minutes.",
          rateLimited: true,
          retryAfterS: 2400,
        }),
      });
      const { page } = ctx;
      await ready(page);
      const sentAt = await page.evaluate(() => Date.now());
      await take(page, 3000);
      await atRest(page);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at, { taps: 0 });
      /* The time the window opens, on the device's clock, up to a minute later. */
      const times = await page.evaluate((t0) => {
        const f = (ms) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(Math.ceil(ms / 60000) * 60000));
        return [f(t0 + 2400_000), f(t0 + 2460_000), f(t0 + 2520_000)];
      }, sentAt);
      ok(`${at}: a waiting "Sends at"`, !!r.send && r.send.disabled && times.some((t) => r.send.text === `Sends at ${t}`), `${JSON.stringify(r.send)} ${JSON.stringify(times)}`);
      const lead = day ? "That's today's practice limit." : "That's a lot of practice in one hour.";
      ok(`${at}: why, and when it opens`, r.text.includes(lead) && times.some((t) => r.text.includes(`Scoring opens again at ${t}.`)));
      ok(`${at}: no live Record`, r.record === null && !r.links.some((l) => /Record/.test(l.text ?? "")), JSON.stringify(r.links));
      ok(`${at}: Back to Today`, r.links.some((l) => l.text === "Back to Today"), JSON.stringify(r.links));
      await done(page);
      return;
    }
    if (name === "401") {
      ctx = await open({ variant, ...dims, analyze: reply(401, { error: "Unauthorized" }), refreshFails: true });
      const { page } = ctx;
      await ready(page);
      await take(page, 3000);
      await atRest(page);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at);
      ok(`${at}: signed out, sends once signed in`, r.text.includes("You're signed out. This recording sends once you sign in again."));
      ok(`${at}: Sign in, with the address`, !!r.send && r.send.text === "Sign in" && !r.send.disabled, JSON.stringify(r.send));
      const href = await page.evaluate(() => document.querySelector("main [data-take-tap]")?.getAttribute("href"));
      ok(`${at}: to /signin`, /^\/signin(\?email=tim%40example\.com)?$/.test(href ?? ""), href ?? "none");
      await done(page);
      return;
    }
    if (name === "unheard" || name === "413") {
      ctx = await open({
        variant,
        ...dims,
        analyze: name === "unheard" ? reply(422, { error: "unheard", unheard: true }) : reply(413, { error: "too large" }),
      });
      const { page } = ctx;
      await ready(page);
      await take(page, 3000);
      await atRest(page);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at);
      if (name === "unheard") {
        ok(`${at}: No speech heard in its length`, /No speech heard in 0:0\d/.test(r.text));
        ok(`${at}: the body`, r.text.includes("Play it back. If it's silent here too, the mic may be muted or in use by another app."));
        ok(`${at}: Play what the mic caught`, r.play.some((p) => /Play what the mic caught/.test(p ?? "")), JSON.stringify(r.play));
      } else {
        ok(`${at}: over 25 MB, said as that`, r.text.includes("Over 25 MB, more than one score takes") && r.text.includes("Play it back, then record a shorter take."), r.text.slice(0, 200));
        ok(`${at}: no person to email: the file's size is no fault`, !r.links.some((l) => l.text === "Email us"), JSON.stringify(r.links));
        ok(`${at}: Record a shorter one`, r.send?.text === "Record a shorter one", JSON.stringify(r.send));
      }
      ok(`${at}: Record is the tap`, r.filled.length === 1 && /Record/.test(r.filled[0]), JSON.stringify(r.filled));
      if (!small) announced(at, r);
      await done(page);
      return;
    }
    if (name === "413-guest") {
      ctx = await open({ variant, ...dims, analyze: reply(413, { error: "Without an account, a recording can be up to 4 MB. Create an account to send a longer one.", tooBig: true }) });
      const { page } = ctx;
      await ready(page);
      await take(page, 3000);
      await atRest(page);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at);
      ok(`${at}: too long without an account, in the server's words`, r.text.includes("Too long to send without an account") && r.text.includes("Without an account, a recording can be up to 4 MB. Create an account to send a longer one."), r.text.slice(0, 200));
      const href = await page.evaluate(() => document.querySelector("main [data-take-tap]")?.getAttribute("href"));
      ok(`${at}: Create an account, to /signup`, r.send?.text === "Create an account" && href === "/signup", `${JSON.stringify(r.send)} ${href}`);
      const ids = await outboxIds(page);
      ok(`${at}: kept in the outbox, to send once there is an account`, Array.isArray(ids) && ids.length === 1, JSON.stringify(ids));
      await done(page);
      return;
    }
    if (name === "idb-blocked") {
      let off = false;
      ctx = await open({
        variant,
        ...dims,
        idbBlocked: true,
        analyze: async (route) => {
          if (off) return route.abort("internetdisconnected");
          await route.fulfill(F.json(F.analyzeBody));
        },
      });
      const { page, context } = ctx;
      await ready(page);
      await take(page, 3000, async () => {
        off = true;
        await context.setOffline(true);
        await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      });
      await atRest(page);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at, { taps: 0 });
      ok(`${at}: Only on this screen`, r.ledger?.title === "Only on this screen", JSON.stringify(r.ledger));
      ok(`${at}: keep it open, it sends when back online`, r.ledger?.body === "Keep this screen open. It sends when you're back online.", r.ledger?.body);
      ok(`${at}: nothing a later open or the outbox would have to keep`, !/next time Ethos opens|lands in your Log|[Ss]aved on this device/.test(r.text), r.text.slice(0, 240));
      ok(`${at}: no Record a new one (it would let the take go unsaid); Delete this take`, !r.links.some((l) => l.text === "Record a new one") && r.links.some((l) => l.text === "Delete this take"), JSON.stringify(r.links));
      if (!small) announced(at, r);
      await done(page);
      return;
    }
    if (name === "idb-stall") {
      ctx = await open({ variant, ...dims, idbBlocked: true, analyze: async (route) => { await sleep(30000); await route.fulfill(F.json(F.analyzeBody)).catch(() => {}); } });
      const { page } = ctx;
      await ready(page);
      await take(page, 3000);
      await page.waitForSelector('main [data-in-transit="stalled"]', { timeout: 25000 }).catch(() => {});
      await sleep(600);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at, { taps: 0 });
      ok(`${at}: the stalled wait says to keep the screen open, never "saved on this device"`, /Still sending, 0:1\d so far\.\s*Keep this screen open until it sends\./.test(r.scoringWait ?? "") && !/saved on this device/.test(r.scoringWait ?? ""), (r.scoringWait ?? "").slice(-160));
      return;
    }
    if (name === "delete") {
      let off = false;
      ctx = await open({
        variant,
        ...dims,
        analyze: async (route) => {
          if (off) return route.abort("internetdisconnected");
          await route.fulfill(F.json(F.analyzeBody));
        },
      });
      const { page, context } = ctx;
      await ready(page);
      await take(page, 3000, async () => {
        off = true;
        await context.setOffline(true);
        await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      });
      await atRest(page);
      if (!CHECK) return;
      const held = await outboxIds(page);
      ok(`${at}: the take is in the outbox`, Array.isArray(held) && held.length === 1, JSON.stringify(held));
      await page.click("main [data-take-delete]");
      await sleep(700);
      const gone = await page.evaluate(read);
      const toast = await page.locator(".toast").first().innerText().catch(() => "");
      ok(`${at}: Delete this take: back to Record, the toast says so with Undo`, gone.record !== null && !gone.atRest && /^Take deleted\.\s*Undo/.test(toast.trim()), `${toast} / record ${gone.record}`);
      ok(`${at}: and the take left the outbox`, JSON.stringify(await outboxIds(page)) === "[]");
      /* The recorder has no tab bar: the toast docks under the screen bar, clear of the way back, Record and every tap. */
      const clash = await page.evaluate(() => {
        const t = document.querySelector(".toast")?.getBoundingClientRect();
        if (!t) return "no toast";
        const hit = [...document.querySelectorAll("main button, main a")].filter((el) => !el.closest(".toast")).find((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && !(r.bottom <= t.top || r.top >= t.bottom || r.right <= t.left || r.left >= t.right);
        });
        return hit ? (hit.textContent ?? "").trim().slice(0, 40) || hit.getAttribute("aria-label") : null;
      });
      ok(`${at}: the toast covers no tap, the way back and Record above all`, clash === null, String(clash));
      await shot(page, "deleted");
      await page.locator(".toast button", { hasText: "Undo" }).click();
      await page.waitForSelector("main [data-take-ledger]", { timeout: 5000 }).catch(() => {});
      await sleep(500);
      const back = await page.evaluate(read);
      ok(`${at}: Undo puts it back: the take at rest, and in the outbox again`, back.atRest && back.ledger?.title === "Saved on this device" && JSON.stringify(await outboxIds(page)) === JSON.stringify(held), JSON.stringify(back.ledger));
      await shot(page, "undone");
      return;
    }
    if (name === "strip") {
      /* A 400 answers at once: the outcome lands where the wait stood. */
      let answer;
      const answered = new Promise((r) => (answer = r));
      ctx = await open({ variant, ...dims, dpr: 3, analyze: async (route) => { await answered; await route.fulfill({ status: 400, headers: cors, body: JSON.stringify({ error: "Missing or empty `audio` field." }) }); } });
      const { page } = ctx;
      await ready(page);
      await take(page, 3000);
      await page.waitForSelector("main [data-take-panel=wait]", { timeout: 10000 });
      await sleep(1200);
      const frames = [];
      const panelTop = () => page.evaluate(() => Math.round(document.querySelector("main [data-take-panel]")?.getBoundingClientRect().top ?? -1));
      const tops = [];
      await page.screenshot({ path: `${OUT}${TAG}-strip-0-${variant}${small ? "-320" : ""}.png` });
      tops.push(await panelTop());
      const t0 = Date.now();
      answer();
      for (const at2 of [80, 160, 240, 400]) {
        await sleep(Math.max(0, t0 + at2 - Date.now()));
        await page.screenshot({ path: `${OUT}${TAG}-strip-${at2}-${variant}${small ? "-320" : ""}.png` });
        tops.push(await panelTop());
        frames.push(at2);
      }
      await sleep(800);
      if (!CHECK) return;
      const r = await every(page, at);
      ok(`${at}: one panel from the wait to the outcome, its top held`, tops.every((t) => t >= 0 && Math.abs(t - tops[0]) <= 2), JSON.stringify(tops));
      ok(`${at}: no topic card at any frame`, r.topicShown === false);
      const order = await page.evaluate(() => {
        const l = document.querySelector("main [data-take-ledger]");
        const shelf = document.querySelector("main [data-take-outcome] [data-footer-shelf]");
        return l && shelf ? { ledger: getComputedStyle(l).animationDelay, shelf: getComputedStyle(shelf.parentElement).animationDelay } : null;
      });
      ok(`${at}: the tap lands after its words`, !!order && parseFloat(order.shelf) > parseFloat(order.ledger), JSON.stringify(order));
      return;
    }
    if (name === "held") {
      ctx = await open({ variant, ...dims, analyze: async (route) => { await sleep(15000); await route.fulfill(F.json(F.analyzeBody)).catch(() => {}); } });
      const { page } = ctx;
      await ready(page);
      await take(page, 3000);
      await sleep(5000);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at, { taps: 0 });
      ok(`${at}: the wait stays, nothing fails`, r.scoringWait !== null && !r.alert && !r.atRest);
      return;
    }
    if (name === "lost") {
      ctx = await open({ variant, ...dims, analyze: async (route) => { await sleep(3000); await route.fulfill(F.json(F.analyzeBody)); } });
      const { page } = ctx;
      await ready(page);
      await page.click('main button[data-record="start"]', { force: true });
      await page.waitForSelector('button[aria-label="Stop and score this recording"]', { timeout: 15000 });
      await sleep(5300);
      await page.evaluate(() => window.__loseMic());
      await sleep(900);
      await shot(page, "wait");
      const wait = await page.evaluate(read);
      if (CHECK) ok(`${at}: the fact on the wait`, /The mic cut out at 0:0[45]\./.test(wait.scoringWait ?? ""), (wait.scoringWait ?? "").slice(0, 120));
      await page.waitForSelector("main [data-step-action]", { timeout: 20000 });
      await sleep(2500);
      await shot(page, "glance");
      if (!CHECK) return;
      const r = await every(page, at);
      ok(`${at}: the line on the glance`, /The mic cut out at 0:0[45]\./.test(r.text));
      await done(page);
      return;
    }
    if (name.startsWith("meter-")) {
      const n = name === "meter-2" ? 2 : 0;
      const premium = name === "meter-premium";
      const readyUrl = name === "meter-ready";
      ctx = await open({
        variant,
        ...dims,
        plan: premium ? "code" : "free",
        left: premium || readyUrl ? 0 : null,
        analyze: async (route) => { await sleep(700); await route.fulfill(F.json(LEFT(n))); },
      });
      const { page } = ctx;
      await ready(page, readyUrl ? "/rep?lesson=f1&ready=1" : "/rep?lesson=f1");
      if (!premium && !readyUrl) {
        await take(page, 2500);
        await page.waitForSelector("main [data-step-action]", { timeout: 20000 });
        await sleep(1500);
        /* Retake where the quiet link is Retake; else the recorder opened again, as Today's Start would. */
        const quiet = await page.evaluate(() => document.querySelector("main [data-quiet-action]")?.textContent?.trim());
        if (quiet === "Retake") await page.click("main [data-quiet-action]");
        else await page.goto(`${BASE}/rep?lesson=f1`);
        await page.waitForSelector('main button[data-record="start"]', { timeout: 20000 });
        await sleep(1500);
      } else {
        await sleep(1500);
      }
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at, { idle: true });
      if (premium || readyUrl) {
        ok(`${at}: no count`, r.allowance === null && !/scored today|back at midnight/.test(r.text), r.allowance ?? "");
      } else if (n === 2) {
        ok(`${at}: 1 of 3 scored today`, r.allowance === "1 of 3 scored today" && !/back at midnight/.test(r.text), r.allowance ?? "none");
        ok(`${at}: the count is in its name`, /1 of 3 scored today/.test(r.allowanceName ?? ""), r.allowanceName ?? "");
      } else {
        ok(`${at}: both cap lines`, /^3 of 3 scored today\s*Ethos score back at midnight\.$/.test(r.allowance ?? ""), r.allowance ?? "none");
      }
      await done(page);
      return;
    }
    if (name === "capped") {
      ctx = await open({ variant, ...dims, analyze: async (route) => { await sleep(700); await route.fulfill(F.json(CAPPED)); } });
      const { page } = ctx;
      await ready(page, "/rep?lesson=f1");
      await take(page, 2500);
      await page.waitForSelector("main [data-step-action]", { timeout: 20000 });
      await sleep(2500);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at);
      ok(`${at}: the meter under the hero`, /3 of 3 scored today/.test(r.text) && r.text.includes("Ethos score back at midnight."), r.text.slice(0, 200));
      ok(`${at}: no "or go Premium"`, !/or go Premium/.test(r.text));
      await done(page);
      return;
    }
    if (name === "lesson-short") {
      ctx = await open({ variant, ...dims, analyze: async (route) => { await sleep(700); await route.fulfill(F.json(SHORT)); } });
      const { page } = ctx;
      await ready(page, "/rep?lesson=the-cold-open&q=1");
      await take(page, 2500);
      await page.waitForSelector("main [data-step-action]", { timeout: 20000 });
      await sleep(2500);
      await shot(page);
      if (!CHECK) return;
      const r = await every(page, at, { glanceShort: true });
      ok(`${at}: the quiet link is Back to the lesson`, r.quiet === "Back to the lesson", r.quiet ?? "none");
      const open0 = await page.evaluate(() => document.querySelectorAll("main [data-segment][data-done]").length);
      ok(`${at}: the practice's segment stays open`, open0 === 0, `done segments ${open0}`);
      await done(page);
      return;
    }
    throw new Error(`no leg ${name}`);
  } catch (e) {
    ok(`${at}: ran`, false, String(e.message ?? e).split("\n")[0]);
  } finally {
    if (ctx?.errors.length) ok(`${at}: no page errors`, false, ctx.errors.join(" | "));
    await ctx?.context.close().catch(() => {});
  }
}

const jobs = [];
for (const name of LEGS) {
  for (const v of VARIANTS) jobs.push([name, v, "phone"]);
  if (SMALL) jobs.push([name, "app-light", "small"]);
}
/* The fixtures' plan is one module's state (resetPlan), so Premium's legs
   run on their own, after the free ones. */
const free = jobs.filter(([n]) => n !== "meter-premium");
let next = 0;
await Promise.all(
  Array.from({ length: Math.max(1, JOBS) }, async () => {
    while (next < free.length) {
      const [n, v, s] = free[next++];
      await leg(n, v, s);
    }
  })
);
for (const [n, v, s] of jobs.filter(([n]) => n === "meter-premium")) await leg(n, v, s);
await browser.close();
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
