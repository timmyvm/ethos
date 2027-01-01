/**
 * A take in transit, in a real browser (the premium-states plan, S4;
 * L1-10, B09, B15, B02, L1-05, B05, L1-06).
 *
 * The video's rule: the person always knows what just happened, what is
 * safe and what to do next. A recording the wait calls "saved on this
 * device" never leaves view until it lands, and a failure says what it
 * is where the person is looking.
 *
 *   a. /api/analyze held with no bytes: the wait says what it knows, "Sending it",
 *      and after twelve seconds that they can go, under the same title; at 90 s the
 *      request is cut and sent again under the same clientId.
 *   b. 500, 500, then 200: "Your 0:05 is safe", "My end is having trouble. Trying again
 *      in N." counts down with nothing said of how many tries there are, and Try now sends
 *      at once.
 *   c. Left while it is sending, by the cross: it has the row under Today's record, and
 *      the first thing in the Log's list (reached by the tab bar, so the
 *      send stays out) is the take with its dots, in Today's words.
 *   e. Offline: the row reads "It sends itself when you’re online", and nothing says it twice.
 *   d. The route back to 200 and the network back: the row goes, and on the
 *      Log, where the recording has just come in, nothing says it again.
 *   f. Not now stays with the recording, which is safe and says what it needs; Today's row says
 *      it needs their yes, and pressing that asks for it and sends it from the recorder, with
 *      its whole show. With no signal nobody who has not said yes is told that one sends itself,
 *      they can say it there and then, and once there is a signal it goes.
 *   o. The same with no signal from Stop on, from the page itself to its score.
 *   n. One that landed by itself on Today: the strip has its score, and pressing that
 *      is its show, once; after that the recording opens on its own page.
 *   g. Supabase 500 on Today: the record is still the key, and its row
 *      says it didn't load; no days in a row and no number are made up.
 *   h. A stored row too short to score says so in the Log, with no number.
 *   i. Offline at Stop, Record a new one, then Today: the row says
 *      "It sends itself when you’re online"; the network back 10 s after
 *      Stop (inside the flush's 20 s age rule), the take still sends
 *      itself and the toast says its score (the review of the
 *      premium-states round: it waited for the next app open).
 *   j. Today's waiting row deletes nothing and leads to the Log, where the box
 *      has one key, that sends it. Deleting it is on the box's own sheet, and is
 *      asked: the box goes, "Recording deleted" with Undo, and Undo brings it back.
 *
 *   k. A waiting take the server will never take (nobody was heard in it):
 *      Today's row says so until it is pressed, and that opens the recorder.
 *   l. No signal, on pages that cannot open without one: each says so itself, and no
 *      strip lies over the key it stands on, however long its read took to give up.
 *
 *   m. The page gone in the middle of a recording, with nobody asked: a tab shut, an app
 *      swiped away. Today has what was said up to then, and it is scored once. Stopped, or
 *      let go of, there is no copy left of it to offer.
 *
 * In the app shell (EthosApp/1.0) at 390x844, light and dark.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3123
 *   LOOK_BASE=http://localhost:3123 node scripts/check-in-transit.mjs
 *   SHOTS=/tmp/in-transit node scripts/check-in-transit.mjs   # frames as it goes
 *   CHECK_THEMES=light node scripts/check-in-transit.mjs     # one theme
 *   ONLY=i,k CHECK_THEMES=light node scripts/check-in-transit.mjs   # these legs
 */
import { mkdirSync } from "node:fs";
import * as F from "./look-fixtures.mjs";
import { answering, playwright } from "./phone.mjs";
const { chromium } = await playwright();

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/?$/, "/") : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const THEMES = (process.env.CHECK_THEMES ?? "light,dark").split(",").filter(Boolean);
/** ONLY=i,k runs those legs and no others. */
const ONLY = process.env.ONLY?.split(",");
const want = (leg) => !ONLY || ONLY.includes(leg);
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
let passed = 0;
const ok = (name, pass, detail = "") => {
  if (pass) passed++;
  else failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const field = (buf, name) => {
  const m = new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`).exec(buf?.toString("latin1") ?? "");
  return m ? m[1] : null;
};

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});

/**
 * One phone. `analyze(route, n)` answers the nth send (from 1); returning
 * nothing leaves it hanging. `rest500` refuses every Supabase read.
 */
async function open(theme, { analyze, rest500 = false, consent = null, onboardingName = null, session = F.session } = {}) {
  const wire = { sends: [], failed: [] };
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme,
    serviceWorkers: "block", userAgent: UA,
  });
  await context.route("http://supabase.local/**", (route) => {
    if (rest500 && route.request().url().includes("/rest/v1/")) {
      return route.fulfill(F.json({ code: "XX000", message: "check: refused" }, 500));
    }
    return F.supabaseRoute(route);
  });
  if (consent) await consent(context);
  await context.route("**/api/push", (r) => r.fulfill(F.json({ ok: true })));
  await context.route("**/api/tester/collect", F.collectRoute);
  await context.route("**/api/analyze", (route) => {
    const req = route.request();
    wire.sends.push({ at: Date.now(), clientId: field(req.postDataBuffer(), "clientId"), auth: req.headers()["authorization"] ?? null });
    return analyze ? analyze(route, wire.sends.length) : route.fulfill(F.json(F.analyzeBody));
  });
  await context.addInitScript(F.seed, { theme, session, pose: F.POSE_PREF });
  await context.addInitScript(
    ({ name }) => {
      const css = document.createElement("style");
      css.textContent = "nextjs-portal{display:none!important}";
      document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
      if (name) {
        const raw = JSON.parse(localStorage.getItem("ethos.onboarding") ?? "{}");
        raw.answers = { ...(raw.answers ?? {}), name };
        localStorage.setItem("ethos.onboarding", JSON.stringify(raw));
      }
    },
    { name: onboardingName }
  );
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 160)));
  page.on("requestfailed", (r) => {
    if (/\/api\/analyze/.test(r.url())) wire.failed.push({ at: Date.now(), error: r.failure()?.errorText ?? "" });
  });
  return { context, page, wire };
}
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}${name}.png` });
};
/** A dev server that is compiling, or starting itself over, is asked again: what is held here is the app. */
async function steady(what) {
  for (let i = 0; ; i++) { try { return await what(); } catch (e) { if (i === 3) throw e; await answering(); } }
}
async function today(page) {
  await steady(() => page.goto(`${BASE}/`));
  await page.waitForSelector('main [data-look="today-row"]', { timeout: 30000 }).catch(() => {});
  await sleep(1200);
}
/** The record on Today, a take of `s` seconds, then Stop. */
async function take(page, s) {
  await steady(async () => {
    await today(page);
    await page.locator("main button.rc-disc").click();
    await page.waitForSelector('button[data-record="start"]:not([aria-disabled])', { timeout: 30000 });
    await sleep(900);
    await page.click('button[data-record="start"]');
    await page.waitForSelector('button[data-record="stop"]', { timeout: 20000 });
  });
  await sleep(s * 1000);
  await page.click('button[data-record="stop"]', { force: true });
  return Date.now();
}
/** What the wait after Stop says (components/rep/Wait.tsx): its title, its one small line, and whether it is between two tries. */
const foot = (page) =>
  page.evaluate(() => {
    const el = document.querySelector("main [data-scoring-wait]");
    const plain = (x) => (x?.textContent ?? "").replace(/’/g, "'").replace(/\s+/g, " ").trim();
    return el ? { between: el.getAttribute("data-in-transit"), title: plain(el.querySelector("h1")), line: plain(el.querySelector(".wait-says p")), off: !!document.querySelector("main button[aria-label^='Back to'], main button[aria-label^='Go to']") } : null;
  });
/** Back from the wait: the score, or whatever it came to. */
const landed = (page) => page.waitForSelector("main[data-results]", { timeout: 20000 }).then(() => true, () => false);
/** the one row under Today's record (components/home/Row.tsx), when a recording has it */
const WAITS = 'main [data-row="waiting"]';
/** A score that landed by itself, on the strip over the tabs (components/ui/Strip.tsx). */
const STRIP = "[data-strip=landed] .toast";
const waitingRow = (page) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    return {
      title: el.querySelector("b")?.textContent ?? "",
      line: (el.querySelector("small")?.textContent ?? "").replace(/’/g, "'"),
      to: el.getAttribute("href"),
      alone: document.querySelectorAll('main [data-look="today-row"]').length === 1,
      key: document.querySelector(".today-foot .key")?.innerText.trim() ?? null,
      busy: document.querySelector(".today-foot .key")?.getAttribute("aria-busy") === "true",
      del: !!document.querySelector('main [aria-label="Delete this recording"]'),
    };
  }, WAITS);

for (const theme of THEMES) {
  console.log(`\n--- ${theme} ---`);

  // ---- a. a send that hears nothing ----------------------------------------
  if (want("a")) {
    const { context, page, wire } = await open(theme, { analyze: (route, n) => (n === 1 ? undefined : route.fulfill(F.json(F.analyzeBody))) });
    const stopped = await take(page, 6);
    await sleep(3000);
    const early = await foot(page);
    ok(`${theme} a. he has it, and says that it is being sent and no more`, early?.title === "Scoring your recording" && early.line === "Sending it" && early.between === null, JSON.stringify(early));
    await page.waitForFunction(() => /^Go if you like/.test(document.querySelector(".wait-says p")?.textContent ?? ""), null, { timeout: 18000 }).catch(() => {});
    const late = await foot(page);
    ok(`${theme} a. a while in, that they can go and where it will be, under the same title, with the way off there`, late?.title === "Scoring your recording" && late.line === "Go if you like. It'll be in your Log" && late.off, JSON.stringify(late));
    ok(`${theme} a. at the moment that was promised, and not before`, Date.now() - stopped > 11_500 && Date.now() - stopped < 21_000, `${Math.round((Date.now() - stopped) / 100) / 10}s`);
    await shot(page, `a-go-if-you-like-${theme}`);
    if (theme === THEMES[0]) {
      await sleep(Math.max(0, stopped + 92_500 - Date.now()));
      const cut = wire.failed[0];
      const cutAfter = cut ? Math.round((cut.at - wire.sends[0].at) / 1000) : null;
      ok(`${theme} a. at 90 s with nothing heard, the send is cut`, cutAfter !== null && cutAfter >= 89 && cutAfter <= 92, `cut after ${cutAfter}s, ${cut?.error}`);
      ok(
        `${theme} a. and sent again under the same clientId`,
        wire.sends.length >= 2 && !!wire.sends[0].clientId && wire.sends[1].clientId === wire.sends[0].clientId,
        JSON.stringify(wire.sends.map((s) => s.clientId))
      );
      ok(`${theme} a. the retry lands on the result`, (await landed(page)) && new URL(page.url()).pathname === "/rep");
    }
    await context.close();
  }

  // ---- b. the ladder ------------------------------------------------------------
  if (want("b")) {
    const { context, page, wire } = await open(theme, {
      analyze: (route, n) => (n <= 2 ? route.fulfill(F.json({ error: "check: 500" }, 500)) : route.fulfill(F.json(F.analyzeBody))),
    });
    await take(page, 5);
    await page.waitForSelector('[data-in-transit="failed"]', { timeout: 10000 }).catch(() => {});
    const first = await foot(page);
    ok(`${theme} b. it is safe, whose trouble it is, and when it is tried again`, /^Your 0:0\d is safe$/.test(first?.title ?? "") && /^My end is having trouble\. Trying again in [12]\. Try now$/.test(first.line), JSON.stringify(first));
    await page.waitForFunction(() => /Trying again in [78]\./.test(document.querySelector(".wait-says p")?.textContent ?? ""), null, { timeout: 10000 }).catch(() => {});
    const a = await foot(page);
    await sleep(1300);
    const b = await foot(page);
    const secs = (x) => Number(/in (\d+)\./.exec(x?.line ?? "")?.[1]);
    ok(`${theme} b. it counts down`, secs(b) < secs(a), `${a?.line} then ${b?.line}`);
    ok(`${theme} b. with nothing about how many tries, no server, and the way off there`, !!b && !/ of \d|server/i.test(b.line) && b.off, JSON.stringify(b));
    await shot(page, `b-again-${theme}`);
    const before = wire.sends.length;
    const t0 = Date.now();
    await page.locator("[data-send-now]").click();
    while (wire.sends.length === before && Date.now() - t0 < 5000) await sleep(50);
    const took = Date.now() - t0;
    ok(`${theme} b. Try now sends at once`, wire.sends.length === before + 1 && took < 1500, `${took} ms, ${wire.sends.length} sends`);
    ok(`${theme} b. and the take lands`, await landed(page));
    await context.close();
  }

  // ---- c, e, d. left mid-send: Today and the Log, offline, then it lands ---------
  if (want("c")) {
    F.extraReps.length = 0;
    /* The recorder's own send hangs (the stall); every later send, the
       background flush's, answers 503 (scoring off) until the route is
       back, so nothing else is in flight while the row is read. */
    let mode = "down";
    const { context, page, wire } = await open(theme, {
      analyze: (route, n) => {
        if (n === 1) return undefined;
        if (mode === "down") return route.fulfill(F.json({ error: "Scoring is offline right now." }, 503));
        F.extraReps.length = 0;
        F.extraReps.push({ ...F.reps[F.reps.length - 1], id: "rep-live", client_id: "k-live", created_at: new Date().toISOString(), ethos_index: F.analyzeBody.ethosIndex });
        return route.fulfill(F.json(F.analyzeBody));
      },
    });
    await take(page, 12);
    await page.waitForSelector("main [data-scoring-wait]", { timeout: 25000 }).catch(() => {});
    await sleep(1500);
    await page.click("main .flow-bar .ico");
    await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 30000 }).catch(() => {});
    await page.waitForSelector(WAITS, { timeout: 10000 }).catch(() => {});
    await sleep(600);
    const row = await waitingRow(page);
    ok(
      `${theme} c. Today: it has the one row under the record, "Your 0:12 recording is safe", and it leads to the Log`,
      !!row && row.alone && /^Your 0:1[12] recording is safe$/.test(row.title) && row.to === "/history",
      JSON.stringify(row)
    );
    ok(`${theme} c. and it says it is being sent while the wait's own send runs`, row?.line === "Sending it now" && !row.del, JSON.stringify(row));
    const run = await page.evaluate(() => document.querySelector(".today-days")?.getAttribute("aria-label")?.replace(/’/g, "'") ?? null);
    ok(`${theme} c. the days in a row are what they were, and say when today counts`, /^\d+ days? in a row\. Today counts once it's sent$/.test(run ?? ""), run);
    await shot(page, `c-today-waiting-${theme}`);
    /* By the tab bar, not a reload: a reload ends the wait's own send, and
       the row would rightly say that it has not been sent. */
    await page.locator('nav a[href="/history"]').first().click();
    await page.waitForURL((u) => new URL(u).pathname === "/history", { timeout: 10000 }).catch(() => {});
    await page.waitForSelector("main [data-log-waiting]", { timeout: 20000 }).catch(() => {});
    await sleep(800);
    const logRow = await page.evaluate(() => {
      const el = document.querySelector("main [data-log-waiting]");
      if (!el) return null;
      const box = el.getBoundingClientRect();
      const number = document.querySelector("main .log-top")?.getBoundingClientRect();
      const row = document.querySelector("main .log-day")?.getBoundingClientRect();
      return {
        says: el.innerText.replace(/\s+/g, " ").trim(),
        state: el.getAttribute("data-state"),
        first: (!number || box.bottom <= number.top + 1) && (!row || box.bottom <= row.top + 1),
        key: el.querySelector(".key")?.textContent ?? null,
        red: !!el.querySelector("[data-danger], [data-tone=bad]"),
      };
    });
    ok(
      `${theme} c. the Log: it is the first thing there is, over the number, and says that it is on its way`,
      !!logRow && logRow.first && logRow.state === "sending" && /Your 0:1[12] is safe/.test(logRow.says) && /Sending it now\./.test(logRow.says),
      JSON.stringify(logRow)
    );
    ok(`${theme} c. with nothing to press on it while it is, and nothing red`, logRow?.key === null && !logRow?.red, JSON.stringify(logRow));
    await shot(page, `c-log-waiting-${theme}`);
    await today(page);
    await page.waitForSelector(WAITS, { timeout: 10000 }).catch(() => {});
    const again = await waitingRow(page);
    ok(`${theme} c. back on Today, still there, and it has not been sent`, again?.line === "I'll keep trying" && again.to === "/history", JSON.stringify(again));
    ok(`${theme} c. and nothing on Today deletes it`, again?.del === false);
    // e. offline
    await context.setOffline(true);
    /* past the moment the strip would have come (components/OfflineNote.tsx) */
    await sleep(3600);
    const off = await waitingRow(page);
    ok(`${theme} e. offline: "It sends itself when you’re online", and no strip says it over it`, off?.line === "It sends itself when you're online" && off.key === null && (await page.locator(".toast").count()) === 0, JSON.stringify(off));
    await shot(page, `e-today-offline-${theme}`);
    // d. the route answers again, and the network comes back, with the Log open
    await context.setOffline(false);
    await page.goto(`${BASE}/history`);
    await page.waitForSelector("main [data-log-waiting]", { timeout: 20000 }).catch(() => {});
    await sleep(3800);
    mode = "ok";
    const before = wire.sends.length;
    await context.setOffline(true);
    await sleep(300);
    await context.setOffline(false);
    /* the Log is a month of days (DECISIONS #987): it lands on today's */
    await page.waitForSelector("main .log-cell[data-today] .log-day[data-spoken]", { timeout: 20000 }).catch(() => {});
    ok(`${theme} d. the take lands by itself, sent once under its own key`, wire.sends.length === before + 1 && wire.sends.at(-1)?.clientId === wire.sends[0]?.clientId, JSON.stringify(wire.sends.map((s) => s.clientId)));
    const landedRow = await page.evaluate(() => {
      const a = document.querySelector("main .log-cell[data-today] .log-day[data-spoken]");
      return a ? { arrive: a.hasAttribute("data-arriving"), last: a === [...document.querySelectorAll("main .log-day[data-spoken]")].at(-1) } : null;
    });
    ok(`${theme} d. on the Log its row goes, and the stored take arrives on today`, (await page.locator("main [data-log-waiting]").count()) === 0 && !!landedRow?.arrive && !!landedRow?.last, JSON.stringify(landedRow));
    await shot(page, `d-log-landed-${theme}`);
    await sleep(3000);
    ok(`${theme} d. and no strip says it again over it, where it can be seen`, (await page.locator(".toast").count()) === 0);
    await today(page);
    await sleep(1500);
    ok(`${theme} d. said once: not again on Today, where the row has gone`, (await page.locator(STRIP).count()) === 0 && (await page.locator(WAITS).count()) === 0);
    F.extraReps.length = 0;
    await context.close();
  }

  // ---- l. no signal, where a page needs one ------------------------------------
  /* 25 Dec, on a small phone: “You’re offline” came up 300 ms before the page said it needed a signal, and lay on its “Try again” for six seconds. */
  if (want("l")) {
    const { context, page } = await open(theme, {});
    await context.addInitScript(() => Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false }));
    await context.route("http://supabase.local/**", (route) => route.abort("internetdisconnected"));
    for (const at of ["/rep/rep-22", "/history", "/say", "/settings/plan", "/shop"]) {
      await steady(() => page.goto(`${BASE}${at}`));
      await page.waitForSelector("main .key", { timeout: 30000 }).catch(() => {});
      /* looked at all the way through, because the strip came and went */
      const lay = await page.evaluate(async () => {
        const over = [];
        let strip = false;
        for (let ms = 0; ms < 6000; ms += 200) {
          const wide = [...document.querySelectorAll("main .key")].find((k) => k.getBoundingClientRect().width > innerWidth / 2);
          const r = wide?.getBoundingClientRect();
          const top = r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (top?.closest(".toast")) over.push(ms);
          strip ||= !!document.querySelector(".toast");
          await new Promise((done) => setTimeout(done, 200));
        }
        return { over, key: [...document.querySelectorAll("main .key")].map((k) => k.textContent.trim()).join(" | "), says: !!document.querySelector("[data-says=offline]"), strip };
      });
      ok(`${theme} l. ${at}: nothing lies over its key`, lay.over.length === 0 && lay.key.length > 0, JSON.stringify(lay));
      if (at !== "/shop") ok(`${theme} l. ${at}: and it says so itself, and nothing else does`, lay.says && !lay.strip, JSON.stringify(lay));
      await shot(page, `l-${at.split("/").filter(Boolean).join("-")}-${theme}`);
    }
    await context.close();
  }

  // ---- g. Today's failed read -------------------------------------------------
  if (want("g")) {
    const { context, page } = await open(theme, { rest500: true });
    await page.goto(`${BASE}/`);
    await page.waitForSelector('main [data-row="failed"]', { timeout: 25000 }).catch(() => {});
    await sleep(800);
    const g = await page.evaluate(() => {
      const row = document.querySelector('main [data-row="failed"]');
      const disc = document.querySelector("main button.rc-disc");
      return {
        text: row?.innerText.replace(/\s+/g, " ").replace(/’/g, "'").trim() ?? null,
        key: document.querySelector(".today-foot .key")?.innerText.trim() ?? null,
        rows: document.querySelectorAll('main [data-look="today-row"]').length,
        bottom: row ? Math.round(row.getBoundingClientRect().bottom) : null,
        talks: disc?.getAttribute("aria-label") ?? "", down: disc?.hasAttribute("data-low"),
        head: document.querySelector(".today-top")?.innerText.trim() ?? "",
      };
    });
    ok(`${theme} g. the one row says it, and that nothing is lost, with the way to try again`, g.text === "Your record didn't load It's safe. Try again" && g.rows === 1, JSON.stringify(g));
    ok(`${theme} g. on the first screen at 390x844`, g.bottom !== null && g.bottom < 844 - 60, `bottom ${g.bottom}`);
    ok(`${theme} g. the record is still the key, and still up`, /^Talk for a minute/.test(g.talks) && !g.down, JSON.stringify(g));
    ok(`${theme} g. no number and no days in a row are made up`, /^ethos\s+([SMTWF]\s*){7}$/.test(g.head), g.head);
    await shot(page, `g-today-failed-${theme}`);
    await context.close();
  }

  // ---- h. a stored take too short to score ----------------------------------------
  if (want("h")) {
    F.extraReps.length = 0;
    F.extraReps.push({
      ...F.reps[F.reps.length - 1], id: "rep-short", client_id: "k-short",
      /* on a day with nothing else on it: today's key is still today's until something counts */
      created_at: F.dayIso(7), ethos_index: null, stars: 0,
      transcript: "Okay so the thing is", words: [], scorable: false, word_count: 5, distinct_words: 5,
    });
    const { context, page } = await open(theme);
    await page.goto(`${BASE}/history`);
    await page.waitForSelector("main .log-day[data-short]", { timeout: 20000 }).catch(() => {});
    await sleep(1200);
    await page.locator("main .log-day[data-short]").first().click({ timeout: 8000 }).catch(() => {});
    await page.waitForSelector('[data-look=log-day] a[href^="/rep/rep-short"]', { timeout: 8000 }).catch(() => {});
    const h = await page.evaluate(() => {
      const row = document.querySelector('[data-look=log-day] a[href^="/rep/rep-short"]');
      return row ? { day: document.querySelector("main .log-day[data-short]")?.getAttribute("aria-label"), says: row.querySelector("small")?.textContent ?? "", number: !!row.querySelector(".log-n"), label: row.getAttribute("aria-label") } : null;
    });
    ok(`${theme} h. the Log says "too short to score" of its day and of it, and gives it no number`, /, too short to score$/.test(h?.day ?? "") && h?.number === false && /too short to score$/.test(h?.label ?? ""), JSON.stringify(h));
    await shot(page, `h-log-short-${theme}`);
    await context.close();
    F.extraReps.length = 0;
  }
}

// ---- i. back online inside the flush's 20 s age rule ---------------------------------
if (want("i")) {
  F.extraReps.length = 0;
  let net = "off";
  const { context, page, wire } = await open("light", {
    analyze: (route) => {
      if (net === "off") return route.abort("internetdisconnected");
      F.extraReps.length = 0;
      F.extraReps.push({ ...F.reps[F.reps.length - 1], id: "rep-young", client_id: "k-young", created_at: new Date().toISOString(), ethos_index: F.analyzeBody.ethosIndex });
      return route.fulfill(F.json(F.analyzeBody));
    },
  });
  await today(page);
  await page.locator("main button.rc-disc").click();
  await page.waitForSelector('button[data-record="start"]', { timeout: 30000 });
  await sleep(900);
  await page.click('button[data-record="start"]', { force: true });
  await page.waitForSelector('button[data-record="stop"]', { timeout: 20000 });
  await sleep(6000);
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await page.click('button[data-record="stop"]', { force: true });
  const stopped = Date.now();
  await page.waitForSelector("main [data-take-outcome]", { timeout: 15000 }).catch(() => {});
  await sleep(500);
  await page.locator("main [data-take-links]", { hasText: "Record a new one" }).click({ timeout: 5000 }).catch(() => {});
  await sleep(700);
  const said = await page.evaluate(() => { const news = document.querySelector("main [data-news=last]"), head = news?.querySelector("b")?.textContent; return [head?.replace(/\.$/, "") ?? null, news ? news.textContent.slice(head.length).replace(/\s+/g, " ").trim() : null]; });
  ok(`i. Record a new one says that the last one is safe, and where, under its topic`, said.join(" | ") === "Your last one is safe | It’s on Today until it’s sent.", String(said));
  await page.click("main .flow-bar .ico");
  await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 10000 }).catch(() => {});
  await page.waitForSelector(WAITS, { timeout: 10000 }).catch(() => {});
  await sleep(600);
  ok(`i. offline, the row says it sends itself when online`, (await waitingRow(page))?.line === "It sends itself when you're online", (await waitingRow(page))?.line);
  await sleep(Math.max(0, stopped + 10_000 - Date.now()));
  net = "on";
  const before = wire.sends.length;
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.waitForSelector(STRIP, { timeout: 25000 }).catch(() => {});
  await sleep(1200);
  const toast = await page.locator(STRIP).innerText().catch(() => null);
  const landedAfter = Math.round((Date.now() - stopped) / 1000);
  ok(
    `i. back online 10 s after Stop, it sends itself once it is of age, and the strip says its score`,
    wire.sends.length > before && /\d+\s+Your 0:0\d from just now$/.test((toast ?? "").trim()),
    `${wire.sends.length - before} sends, ${landedAfter}s after Stop, "${toast}"`
  );
  await shot(page, "i-today-landed-light");
  await context.close();
  F.extraReps.length = 0;
}

/** A take already waiting to be sent, a minute old. */
const seed = (page) =>
  page.evaluate(async () => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open("ethos-outbox", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("reps", { keyPath: "id" });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const at = Date.now() - 60_000;
    await new Promise((res) => {
      const tx = db.transaction("reps", "readwrite");
      tx.objectStore("reps").put({ id: `${at}-h4-seeded`, createdAt: at, audio: new Blob([new Uint8Array(2000)], { type: "audio/webm" }), filename: "rep.webm", fields: { lessonId: "h4", recordedAt: String(at) }, owner: "u1" });
      tx.oncomplete = res;
    });
    db.close();
  });

// ---- k. a waiting take that is let go for good ----------------------------------------
if (want("k")) {
  F.extraReps.length = 0;
  const { context, page } = await open("light", { analyze: (route) => route.fulfill(F.json({ error: "unheard", unheard: true }, 422)) });
  await page.goto(`${BASE}/about`);
  await seed(page);
  await today(page);
  /* it is Today's own row, and not a strip over it (lib/landed.ts) */
  const row = page.locator("[data-row=unheard]");
  await row.waitFor({ timeout: 25000 }).catch(() => {});
  const said = (await row.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  ok(`k. it says what happened, and offers it again`, /^I couldn’t hear (your \d:\d\d|that one) Say it again and it counts$/.test(said), said);
  await sleep(7500);
  ok(`k. and it waits to be seen, with nothing over it`, (await row.count()) === 1 && (await page.locator(".toast").count()) === 0);
  await shot(page, "k-today-lost-light");
  await row.click({ timeout: 3000 }).catch(() => {});
  ok(`k. pressing it opens the recorder`, await page.waitForSelector('button[data-record="start"]', { timeout: 30000 }).then(() => new URL(page.url()).pathname === "/rep", () => false), page.url());
  await context.close();
}

// ---- j. the waiting row's key, and Delete and its Undo on the Log ---------------------
if (want("j")) {
  F.extraReps.length = 0;
  const { context, page } = await open("light", { analyze: (route) => route.fulfill(F.json({ error: "Scoring is offline right now." }, 503)) });
  await page.goto(`${BASE}/about`);
  await seed(page);
  await today(page);
  await page.waitForSelector(WAITS, { timeout: 10000 }).catch(() => {});
  /* it is sent once by itself, three seconds in, and refused */
  await sleep(4500);
  const here = await waitingRow(page);
  ok(`j. Today's row says it has not been sent, and nothing there deletes it`, here?.line === "I'll keep trying" && !here.del, JSON.stringify(here));
  await page.locator(WAITS).click({ timeout: 5000 }).catch(() => {});
  await page.waitForURL((u) => new URL(u).pathname === "/history", { timeout: 20000 }).catch(() => {});
  await page.waitForSelector("main [data-log-waiting]", { timeout: 20000 }).catch(() => {});
  await sleep(1500);
  const log = await page.evaluate(() => {
    const el = document.querySelector("main [data-log-waiting]");
    const key = el?.querySelector(".key");
    return el ? { says: el.innerText.replace(/\s+/g, " ").trim(), key: key?.textContent ?? "", red: !!el.querySelector("[data-danger], [data-tone=bad]") } : null;
  });
  ok(`j. on the Log it says so, with a key to send it, and nothing red beside it`, !!log && /is safe/.test(log.says) && log.key === "Send it" && !log.red, JSON.stringify(log));
  await shot(page, "j-log-waiting-light");
  /* deleting it is on its own sheet, and is asked */
  await page.locator("main [data-log-waiting] .on-its-way-press").click({ timeout: 5000 }).catch(() => {});
  await page.locator("[role=dialog] button", { hasText: "Delete this recording" }).click({ timeout: 8000 }).catch(() => {});
  await sleep(1200); /* a red key takes no press in its first second (components/press/second-tap.ts) */
  await page.locator("[role=dialog] .key[data-tone=bad], [role=alertdialog] .key[data-tone=bad]").click({ timeout: 8000 }).catch(() => {});
  await sleep(1200);
  const toast = (await page.locator(".toast").first().innerText().catch(() => "")).trim();
  ok(`j. Delete there: the row goes, "Recording deleted" with Undo`, (await page.locator("main [data-log-waiting]").count()) === 0 && /^Recording deleted\s*Undo/.test(toast), toast);
  await shot(page, "j-log-deleted-light");
  await page.locator(".toast button", { hasText: "Undo" }).click({ timeout: 3000 }).catch(() => {});
  await page.waitForSelector("main [data-log-waiting]", { timeout: 8000 }).catch(() => {});
  ok(`j. Undo brings the row back`, (await page.locator("main [data-log-waiting]").count()) === 1);
  await context.close();
}

/** Somebody who has not said yes to the two services, and a server that keeps their answer and refuses what comes without one. */
function unasked() {
  const VERSION = 1;
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
  const tokenFor = (meta, n) =>
    `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u1", aud: "authenticated", role: "authenticated", exp, is_anonymous: false, session_id: "s1", n, user_metadata: meta })}.sig`;
  const consented = (header) => {
    try {
      return JSON.parse(Buffer.from(String(header ?? "").replace(/^Bearer /, "").split(".")[1], "base64url").toString("utf8"))?.user_metadata?.ai_consent?.v === VERSION;
    } catch {
      return false;
    }
  };
  const account = { meta: {}, refreshes: 0 };
  return {
    account,
    consented,
    phone: {
      session: { ...F.session, user: { ...F.session.user, user_metadata: {} } },
      consent: async (ctx) => {
        await ctx.route("http://supabase.local/auth/v1/**", async (route) => {
          const req = route.request();
          const url = new URL(req.url());
          if (req.method() === "OPTIONS") return route.fallback();
          const user = { ...F.session.user, user_metadata: { ...account.meta } };
          if (url.pathname.startsWith("/auth/v1/user")) {
            if (req.method() === "PUT") Object.assign(account.meta, JSON.parse(req.postData() ?? "{}").data ?? {});
            return route.fulfill(F.json({ ...F.session.user, user_metadata: { ...account.meta } }));
          }
          if (url.pathname.startsWith("/auth/v1/token")) {
            account.refreshes += 1;
            return route.fulfill(F.json({ ...F.session, access_token: tokenFor(account.meta, account.refreshes), refresh_token: `r${account.refreshes + 1}`, user }));
          }
          return route.fallback();
        });
        await ctx.route("**/api/ai-consent", (route) =>
          route.fulfill(F.json({ required: true, consent: consented(route.request().headers()["authorization"]), version: VERSION }))
        );
      },
      analyze: (route) =>
        consented(route.request().headers()["authorization"])
          ? route.fulfill(F.json(F.analyzeBody))
          : route.fulfill(F.json({ error: "Ethos needs your yes before it scores this.", aiConsent: true, version: VERSION }, 428)),
    },
  };
}

// ---- f. a take held for the yes (light: the sheet is check-ai-consent's) ------------
if (want("f")) {
  const { consented, phone } = unasked();
  const { context, page, wire } = await open("light", phone);
  await take(page, 6);
  await page.waitForSelector("[data-ai-consent]", { timeout: 15000 }).catch(() => {});
  await sleep(600);
  await page.locator("[data-ai-consent-not-now]").click();
  await page.waitForSelector("main [data-take-outcome=consent]", { timeout: 10000 }).catch(() => {});
  await sleep(500);
  const stays = (await page.locator("main [data-take-outcome]").innerText()).replace(/\s+/g, " ").trim();
  ok("f. Not now stays with it: it is safe, what it needs, and the way to it", new URL(page.url()).pathname === "/rep" && /^Your 0:0\d is safe It needs your yes before it can go\. Read and agree$/.test(stays), stays);
  await shot(page, "f-not-now-light");
  await page.click("main .flow-bar .ico");
  await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 10000 }).catch(() => {});
  await page.waitForSelector(WAITS, { timeout: 15000 }).catch(() => {});
  await sleep(1200);
  const row = await waitingRow(page);
  ok(`f. a take held for the yes says so in Today's row`, /^It needs your yes/.test(row?.line ?? ""), JSON.stringify(row));
  ok(`f. and nothing says it again over it`, (await page.locator(".toast").count()) === 0);
  await shot(page, "f-today-consent-light");
  await page.locator(WAITS).click();
  await page.waitForSelector("[data-ai-consent]", { timeout: 8000 }).catch(() => {});
  ok(`f. pressing it opens the question`, (await page.locator("[data-ai-consent]").count()) === 1);
  const before = wire.sends.length;
  await page.locator("[data-ai-consent-agree]").click();
  await page.waitForSelector("[data-results]", { timeout: 30000 }).catch(() => {});
  ok(
    `f. and Agree there sends it, once, from the recorder, where its whole show is (three judges had only small print, 25 Dec)`,
    wire.sends.length === before + 1 && consented(wire.sends.at(-1)?.auth) && new URL(page.url()).pathname === "/rep" && (await page.locator("[data-glance]").count()) === 1,
    `${wire.sends.length - before} sends, on ${new URL(page.url()).pathname}`
  );
  await today(page);
  await sleep(1200);
  ok(`f. the row has gone, and nothing says it again`, (await page.locator(WAITS).count()) === 0 && (await page.locator(STRIP).count()) === 0);
  await context.close();
}

// ---- o. no signal, and nobody has said yes ("I would put the phone away and wait for something that is waiting for me.", 25 Dec)
if (want("o")) {
  const { account, consented, phone } = unasked();
  const { context, page, wire } = await open("light", { ...phone, analyze: (route) => (off ? route.abort("internetdisconnected") : phone.analyze(route)) });
  let off = false;
  const said = async () => (await page.locator("main [data-take-outcome]").innerText()).replace(/\s+/g, " ").trim();
  await steady(async () => {
    await today(page);
    await page.locator("main button.rc-disc").click();
    await page.waitForSelector('button[data-record="start"]:not([aria-disabled])', { timeout: 30000 });
    await sleep(900);
    await page.click('button[data-record="start"]');
    await page.waitForSelector('button[data-record="stop"]', { timeout: 20000 });
  });
  await sleep(12_000);
  off = true;
  await context.setOffline(true);
  await page.click('button[data-record="stop"]', { force: true });
  await page.waitForSelector("main [data-take-outcome]", { timeout: 40000 }).catch(() => {});
  await sleep(700);
  const first = await said();
  ok("o. it is not said that it sends itself, but what it waits for, and there is a key to it", /^Your 0:1\d is safe It needs your yes before it can go\. Read and agree$/.test(first), first);
  await shot(page, "o-unasked-light");
  await page.click("main [data-take-tap]");
  await page.waitForSelector("[data-ai-consent-agree]", { timeout: 8000 }).catch(() => {});
  await sleep(700);
  await page.click("[data-ai-consent-agree]");
  await page.waitForSelector("main [data-take-outcome=offline]", { timeout: 8000 }).catch(() => {});
  await sleep(900);
  const then = await said();
  ok("o. a yes counts with no signal, and from then on it does send itself, and says so", /^Your 0:1\d is safe You’re offline\. It sends itself when you’re online\. Waiting for a signal Record a new one$/.test(then), then);
  ok("o. and to somebody who hears the page", /It sends itself when you’re online/.test(await page.locator("main [data-take-said]").textContent()), await page.locator("main [data-take-said]").textContent());
  await shot(page, "o-agreed-light");
  off = false;
  await context.setOffline(false);
  const there = await landed(page);
  ok("o. and it does: the yes is on the account, and it is scored, once", there && account.meta.ai_consent?.v === 1 && wire.sends.filter((s) => consented(s.auth)).length === 1, `${there}, ${JSON.stringify(account.meta)}, ${wire.sends.map((s) => consented(s.auth)).join(" ")}`);
  await context.close();
}

/* ---------------------------------------------------------------- n. its show, late */
if (want("n")) {
  F.extraReps.length = 0;
  let net = "off";
  const { context, page, wire } = await open("light", {
    analyze: (route) => {
      if (net === "off") return route.abort("internetdisconnected");
      F.extraReps.length = 0;
      F.extraReps.push({ ...F.reps[F.reps.length - 1], id: F.analyzeBody.repId, client_id: "k-late", created_at: new Date().toISOString(), ethos_index: F.analyzeBody.ethosIndex });
      return route.fulfill(F.json(F.analyzeBody));
    },
  });
  await take(page, 12);
  await page.waitForSelector("main [data-take-outcome]", { timeout: 60000 }).catch(() => {});
  await page.click("main .flow-bar .ico");
  await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 10000 }).catch(() => {});
  await sleep(21_000);
  net = "on";
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.waitForSelector(STRIP, { timeout: 25000 }).catch(() => {});
  const sent = wire.sends.length;
  await page.locator(STRIP).click({ timeout: 5000 }).catch(() => {});
  await page.waitForSelector("[data-glance]", { timeout: 20000 }).catch(() => {});
  await sleep(6000);
  const told = await page.evaluate(() => document.querySelector("[data-glance]")?.textContent ?? "");
  ok("n. the strip opens its show, and nothing is sent again", new URL(page.url()).pathname === "/rep" && told.includes(String(F.analyzeBody.ethosIndex)) && wire.sends.length === sent, `${new URL(page.url()).pathname}, ${wire.sends.length - sent} sent again`);
  await page.goBack();
  await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 10000 }).catch(() => {});
  await sleep(1500);
  /* by the tab, not a reload: what is still owed is only known to the page that is open. The row on Today may be the boss's that day, so it is the Log that is asked. */
  await page.locator('nav a[href="/history"]').first().click();
  await page.locator("main .log-cell[data-today] .log-day[data-spoken]").click({ timeout: 20000 }).catch(() => {});
  await page.waitForSelector(`[data-look=log-day] a[data-rep="${F.analyzeBody.repId}"]`, { timeout: 8000 }).catch(() => {});
  await sleep(600);
  const links = await page.evaluate(() => [...document.querySelectorAll("[data-look=log-day] a")].map((a) => a.getAttribute("href")).filter((h) => /late=|^\/rep\/[\w-]+/.test(h ?? "")));
  await shot(page, "n-after");
  ok("n. once: after that it is a recording like any other", links.length > 0 && links.every((h) => !/late=/.test(h)), links.join(" "));
  await context.close();
}

/* ---------------------------------------------------------------- m. gone half way */
if (want("m")) {
  F.extraReps.length = 0;
  const { context, page, wire } = await open("light", { analyze: (route) => route.fulfill(F.json(F.analyzeBody)) });
  const talk = async (ms) => {
    await today(page);
    await page.locator("main button.rc-disc").click();
    await page.waitForSelector('button[data-record="start"]', { timeout: 30000 });
    await sleep(900);
    await page.click('button[data-record="start"]', { force: true });
    await page.waitForSelector('button[data-record="stop"]', { timeout: 20000 });
    await sleep(ms);
  };
  const kept = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open("ethos-kept", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes", { keyPath: "id" }); r.onerror = () => res(-1); r.onsuccess = () => { const all = r.result.transaction("takes").objectStore("takes").getAll(); all.onsuccess = () => { r.result.close(); res(all.result.map((t) => Math.floor(t.seconds))); }; }; }));
  await talk(8000);
  ok("m. under ten seconds nothing is written down", (await kept()).length === 0, String(await kept()));
  await sleep(8500);
  await page.goto(`${BASE}/about`);
  const was = await kept();
  await today(page);
  await sleep(1200);
  const row = (await page.locator(".today-foot").innerText()).replace(/\s+/g, " ");
  /* as long as what was kept is, however slow the machine was to get here */
  const long = `${Math.floor(was[0] / 60)}:${String(was[0] % 60).padStart(2, "0")}`;
  ok("m. shut half way, Today has it, and says how long it is", was.length === 1 && was[0] >= 12 && row.startsWith(`Your ${long} recording is still here Score it by midnight`), `${was}s, ${row}`);
  const before = wire.sends.length;
  await page.locator('.today-foot [data-row="kept"], .today-foot a, .today-foot button').first().click();
  await page.waitForSelector("[data-results]", { timeout: 30000 }).catch(() => {});
  ok("m. and it is scored, once, and offered no more", wire.sends.length === before + 1 && (await kept()).length === 0, `${wire.sends.length - before} sent, ${(await kept()).length} left`);
  await talk(15_000);
  const during = (await kept()).length;
  await page.click('button[data-record="stop"]', { force: true });
  await page.waitForSelector("[data-results]", { timeout: 30000 }).catch(() => {});
  ok("m. one that is stopped leaves no copy", during === 1 && (await kept()).length === 0, `${during} while they talked`);
  await context.close();
}

await browser.close();
console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
