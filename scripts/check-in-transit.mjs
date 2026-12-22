/**
 * A take in transit, in a real browser (the premium-states plan, S4;
 * L1-10, B09, B15, B02, L1-05, B05, L1-06).
 *
 * The video's rule: the person always knows what just happened, what is
 * safe and what to do next. A recording the wait calls "saved on this
 * device" never leaves view until it lands, and a failure says what it
 * is where the person is looking.
 *
 *   a. /api/analyze held with no bytes: at 15 s the foot reads "Still
 *      sending, 0:15 so far" with Back to Today, and the clock moves; at
 *      90 s the request is cut and sent again under the same clientId.
 *   b. 500, 500, then 200: "Try 1 of 4 didn't go through. Next try in
 *      0:0N" counts down, and Send now sends at once.
 *   c. Left at "Still sending": Today has the Waiting to send row, and
 *      the Log's first row (reached by the tab bar, so the send stays
 *      out) is the take with its dot, in Today's words.
 *   e. Offline: the row reads "Sends itself when you're online".
 *   d. The route back to 200 and the network back: the row goes, and the
 *      toast says the score once.
 *   f. A take held for the yes reads "Needs your yes to send", and the
 *      toast offers Agree, which asks and sends it.
 *   g. Supabase 500 on Today: the line sits under the greeting on the
 *      first screen, the chip shows a dash, and the name is kept.
 *   h. A stored row too short to score says "Too short" in the Log.
 *   i. Offline at Stop, Record a new one, then Today: the row says
 *      "Sends itself when you're online"; the network back 10 s after
 *      Stop (inside the flush's 20 s age rule), the take still sends
 *      itself and the toast says its score (the review of the
 *      premium-states round: it waited for the next app open).
 *   j. Delete on Today's waiting row: the row goes, "Take deleted." with
 *      Undo, and Undo brings the row back; the Log's row says Today's
 *      line for its state, and its name starts with what the tap does.
 *
 * In the app shell (EthosApp/1.0) at 390x844, light and dark.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3123 node scripts/check-in-transit.mjs
 *   SHOTS=/tmp/in-transit node scripts/check-in-transit.mjs   # frames as it goes
 *   CHECK_THEMES=light node scripts/check-in-transit.mjs     # one theme
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
import * as F from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/?$/, "/") : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const THEMES = (process.env.CHECK_THEMES ?? "light,dark").split(",").filter(Boolean);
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
async function open(theme, { analyze, rest500 = false, consent = null, onboardingName = null } = {}) {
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
  await context.addInitScript(F.seed, { theme, session: F.session, pose: F.POSE_PREF });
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
async function today(page) {
  await page.goto(`${BASE}/`);
  await page.waitForSelector("main .arrive", { timeout: 30000 }).catch(() => {});
  await sleep(1200);
}
/** Today's Start, a take of `s` seconds, then Stop. */
async function take(page, s) {
  await today(page);
  await page.locator('main a[href^="/rep"], main button:has-text("Start")').first().click();
  await page.waitForSelector('button[data-record="start"]', { timeout: 30000 });
  await sleep(900);
  await page.click('button[data-record="start"]', { force: true });
  await page.waitForSelector('button[aria-label="Stop and score this recording"]', { timeout: 20000 });
  await sleep(s * 1000);
  await page.click('button[aria-label="Stop and score this recording"]', { force: true });
  return Date.now();
}
const foot = (page) =>
  page.evaluate(() => {
    const el = document.querySelector("[data-in-transit]");
    return el
      ? {
          kind: el.getAttribute("data-in-transit"),
          text: [...el.querySelectorAll("p")].map((p) => p.textContent).join(" ").replace(/\s+/g, " ").trim(),
          timer: el.querySelector('[role="timer"]')?.textContent ?? null,
          links: [...el.querySelectorAll("a, button")].map((a) => a.textContent.trim()),
          inStatus: !!el.closest('[role="status"]'),
        }
      : null;
  });
const waitingRow = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('main [data-mode="waiting"]');
    if (!el) return null;
    return {
      name: el.querySelector(".home-mode-name")?.textContent ?? "",
      subject: el.querySelector(".home-mode-subject")?.textContent?.trim() ?? "",
      line: el.querySelector(".home-mode-line")?.textContent?.trim() ?? "",
      label: el.getAttribute("aria-label"),
      tag: el.tagName,
      first: (el.parentElement?.matches(".home-modes") ? el : el.parentElement) === document.querySelector("main .home-modes")?.firstElementChild,
      del: !!el.parentElement?.querySelector("[data-waiting-delete]"),
    };
  });

for (const theme of THEMES) {
  console.log(`\n--- ${theme} ---`);

  // ---- a. a send that hears nothing ----------------------------------------
  {
    const { context, page, wire } = await open(theme, { analyze: (route, n) => (n === 1 ? undefined : route.fulfill(F.json(F.analyzeBody))) });
    const stopped = await take(page, 6);
    await sleep(3000);
    const early = await foot(page);
    ok(`${theme} a. no stall said in the first seconds`, early === null, JSON.stringify(early));
    const panelLine = await page.evaluate(() => document.querySelector(".scoring-panel p")?.textContent ?? null);
    ok(`${theme} a. Demos claims no work before the take is received`, panelLine === null, String(panelLine));
    await sleep(Math.max(0, stopped + 15_400 - Date.now()));
    const at15 = await foot(page);
    ok(
      `${theme} a. at 15 s: "Still sending, 0:15 so far" with the take saved and Back to Today`,
      !!at15 && at15.kind === "stalled" && /^Still sending, 0:1[5-6] so far\. Your recording is saved on this device\.$/.test(at15.text) && at15.links.includes("Back to Today") && at15.inStatus,
      JSON.stringify(at15)
    );
    await shot(page, `a-stalled-15s-${theme}`);
    await sleep(2000);
    const at17 = await foot(page);
    ok(`${theme} a. and its clock moves`, !!at17 && !!at15 && at17.timer !== at15.timer && /^0:1[7-8]$/.test(at17.timer ?? ""), `${at15?.timer} then ${at17?.timer}`);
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
      await page.waitForSelector("main .arrive-x", { timeout: 20000 }).catch(() => {});
      ok(`${theme} a. the retry lands on the result`, new URL(page.url()).pathname === "/rep" && (await page.locator("[data-in-transit]").count()) === 0);
    }
    await context.close();
  }

  // ---- b. the ladder ------------------------------------------------------------
  {
    const { context, page, wire } = await open(theme, {
      analyze: (route, n) => (n <= 2 ? route.fulfill(F.json({ error: "check: 500" }, 500)) : route.fulfill(F.json(F.analyzeBody))),
    });
    await take(page, 5);
    await page.waitForSelector('[data-in-transit="failed"]', { timeout: 10000 }).catch(() => {});
    const first = await foot(page);
    ok(
      `${theme} b. "Try 1 of 4 didn't go through. Next try in 0:0N."`,
      !!first && /^Try 1 of 4 didn't go through\. Next try in 0:0[12]\.$/.test(first.text),
      first?.text
    );
    await page.waitForFunction(() => /Try 2 of 4 didn't go through/.test(document.querySelector("[data-in-transit]")?.textContent ?? ""), null, { timeout: 10000 }).catch(() => {});
    const a = await foot(page);
    await sleep(1300);
    const b = await foot(page);
    ok(
      `${theme} b. it counts down`,
      !!a && !!b && /0:0[78]/.test(a.timer ?? "") && Number(b.timer?.slice(-1)) < Number(a.timer?.slice(-1)),
      `${a?.timer} then ${b?.timer}`
    );
    ok(`${theme} b. with Send now and the way off`, !!b && b.links.includes("Send now") && b.links.includes("Back to Today"), JSON.stringify(b?.links));
    await shot(page, `b-ladder-${theme}`);
    const before = wire.sends.length;
    const t0 = Date.now();
    await page.locator("[data-send-now]").click();
    while (wire.sends.length === before && Date.now() - t0 < 5000) await sleep(50);
    const took = Date.now() - t0;
    ok(`${theme} b. Send now sends at once`, wire.sends.length === before + 1 && took < 1500, `${took} ms, ${wire.sends.length} sends`);
    await page.waitForSelector("main .arrive-x", { timeout: 20000 }).catch(() => {});
    ok(`${theme} b. and the take lands`, (await page.locator("[data-in-transit]").count()) === 0);
    await context.close();
  }

  // ---- c, e, d. left mid-send: Today and the Log, offline, then it lands ---------
  {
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
    await page.waitForSelector('[data-in-transit="stalled"]', { timeout: 25000 }).catch(() => {});
    await page.locator('[data-in-transit] a:has-text("Back to Today")').click();
    await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 10000 }).catch(() => {});
    await page.waitForSelector('main [data-mode="waiting"]', { timeout: 10000 }).catch(() => {});
    await sleep(600);
    const row = await waitingRow(page);
    ok(
      `${theme} c. Today: the first row under the card is the take, "Waiting to send", "0:12 of Today's practice"`,
      !!row && row.first && row.name === "Waiting to send" && /^0:1[12] of Today's practice$/.test(row.subject) && row.tag === "BUTTON",
      JSON.stringify(row)
    );
    ok(`${theme} c. and it says it is sending now, while the wait's own send runs`, row?.line === "Sending now", row?.line);
    const chip = await page.evaluate(() => [...document.querySelectorAll(".sr-only")].map((e) => e.textContent ?? "").find((t) => /^Streak/.test(t)) ?? null);
    ok(`${theme} c. the streak chip keeps its count and says when today counts`, /^Streak \d+\. Today counts once it's sent$/.test(chip ?? ""), chip);
    await shot(page, `c-today-waiting-${theme}`);
    /* By the tab bar, not a reload: a reload ends the wait's own send, and
       the row would rightly say "Send it now". */
    await page.locator('nav a[href="/history"]').first().click();
    await page.waitForURL((u) => new URL(u).pathname === "/history", { timeout: 10000 }).catch(() => {});
    await page.waitForSelector("main [data-log-waiting]", { timeout: 20000 }).catch(() => {});
    await sleep(800);
    const logRow = await page.evaluate(() => {
      const el = document.querySelector("main [data-log-waiting]");
      if (!el) return null;
      const head = document.querySelector("#log-recordings");
      const dot = el.querySelector(".size-1\\.5");
      const r = dot?.getBoundingClientRect();
      return {
        label: el.getAttribute("aria-label"),
        meta: el.querySelector(".text-caption")?.textContent ?? "",
        aboveHead: !!head && el.getBoundingClientRect().bottom <= head.getBoundingClientRect().top,
        dot: r ? { w: Math.round(r.width), h: Math.round(r.height), bg: getComputedStyle(dot).backgroundColor } : null,
      };
    });
    /* Today's words for the same take (lib/home-modes.ts waitingState): the wait's own send is still out, so "Sending now". */
    ok(
      `${theme} c. the Log: a first row over "Recordings N", titled by its topic, in Today's words, its name starting with them`,
      !!logRow && logRow.aboveHead && logRow.meta === "Sending now" && /^Sending now, 0:1[12] of Today's practice\. /.test(logRow.label ?? ""),
      JSON.stringify(logRow)
    );
    ok(`${theme} c. with a 6px dot in the number's slot`, logRow?.dot?.w === 6 && logRow?.dot?.h === 6, JSON.stringify(logRow?.dot));
    await shot(page, `c-log-waiting-${theme}`);
    await today(page);
    await page.waitForSelector('main [data-mode="waiting"]', { timeout: 10000 }).catch(() => {});
    ok(`${theme} c. back on Today, still there, and its tap is Send it now`, (await waitingRow(page))?.line === "Send it now", (await waitingRow(page))?.line);
    ok(`${theme} c. with Delete at the row's end`, (await waitingRow(page))?.del === true);
    // e. offline
    await context.setOffline(true);
    await sleep(700);
    const off = await waitingRow(page);
    ok(`${theme} e. offline: "Sends itself when you're online"`, off?.line === "Sends itself when you're online", off?.line);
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
    await page.waitForSelector("[data-outbox-landed]", { timeout: 20000 }).catch(() => {});
    const toast = await page.locator("[data-outbox-landed]").textContent().catch(() => null);
    ok(
      `${theme} d. the take lands by itself and the toast says its score`,
      wire.sends.length === before + 1 &&
        new RegExp(`^Your 0:1[12] recording scored ${F.analyzeBody.ethosIndex}\\. It's in your Log\\.$`).test((toast ?? "").trim()),
      `${wire.sends.length - before} send, "${toast}"`
    );
    ok(`${theme} d. sent under the take's own key`, wire.sends.at(-1)?.clientId === wire.sends[0]?.clientId, JSON.stringify(wire.sends.map((s) => s.clientId)));
    await page.waitForSelector('main a[href="/rep/rep-live"]', { timeout: 10000 }).catch(() => {});
    const landedRow = await page.evaluate(() => {
      const a = document.querySelector('main a[href="/rep/rep-live"]');
      return a ? { arrive: a.classList.contains("arrive"), first: a === document.querySelector("main .log-row") } : null;
    });
    ok(`${theme} d. on the Log its row goes, and the stored take arrives first in the list`, (await page.locator("main [data-log-waiting]").count()) === 0 && !!landedRow?.arrive && !!landedRow?.first, JSON.stringify(landedRow));
    await shot(page, `d-log-landed-${theme}`);
    await sleep(7000);
    ok(`${theme} d. the toast leaves by itself`, (await page.locator("[data-outbox-landed]").count()) === 0);
    await today(page);
    await sleep(1500);
    ok(`${theme} d. said once: not again on Today, where the row has gone`, (await page.locator("[data-outbox-landed]").count()) === 0 && (await page.locator('main [data-mode="waiting"]').count()) === 0);
    F.extraReps.length = 0;
    await context.close();
  }

  // ---- g. Today's failed read -------------------------------------------------
  {
    const { context, page } = await open(theme, { rest500: true, onboardingName: "Timothy" });
    await page.goto(`${BASE}/`);
    await page.waitForSelector('main [role="alert"]', { timeout: 25000 }).catch(() => {});
    await sleep(800);
    const g = await page.evaluate(() => {
      const alert = document.querySelector('main [role="alert"]');
      const h1 = document.querySelector("main h1");
      const card = document.querySelector(".home-hero");
      const chip = document.querySelector("[data-streak-unknown]");
      const r = alert?.getBoundingClientRect();
      return {
        text: alert?.textContent?.replace(/\s+/g, " ").trim() ?? null,
        top: r ? Math.round(r.top) : null,
        bottom: r ? Math.round(r.bottom) : null,
        underTitle: !!alert && !!h1 && r.top >= h1.getBoundingClientRect().bottom - 1,
        overCard: !!alert && !!card && r.bottom <= card.getBoundingClientRect().top + 1,
        name: h1?.textContent ?? null,
        chip: chip ? chip.querySelector(".sr-only")?.textContent ?? "" : null,
        cards: [...document.querySelectorAll('main .card[role="alert"]')].length,
        alerts: [...document.querySelectorAll('main [role="alert"]')].length,
      };
    });
    ok(
      `${theme} g. "Your numbers didn't load." with Try again and Email us, You's words, under the greeting, over the card`,
      g.text === "Your numbers didn't load. Try again Email us" && g.underTitle && g.overCard,
      JSON.stringify(g)
    );
    ok(`${theme} g. on the first screen at 390x844`, g.bottom !== null && g.bottom < 844 - 100, `bottom ${g.bottom}`);
    ok(`${theme} g. said once: no card at the foot`, g.cards === 0 && g.alerts === 1, `${g.cards} cards, ${g.alerts} alerts`);
    ok(`${theme} g. the chip stays, with a dash, named "Streak didn't load"`, g.chip === "Streak didn't load", String(g.chip));
    ok(`${theme} g. the name is kept`, g.name === "Hi, Timothy", String(g.name));
    await shot(page, `g-today-failed-${theme}`);
    await context.close();
  }

  // ---- h. a stored take too short to score ----------------------------------------
  {
    F.extraReps.length = 0;
    F.extraReps.push({
      ...F.reps[F.reps.length - 1], id: "rep-short", client_id: "k-short",
      created_at: new Date(Date.now() - 3600_000).toISOString(), ethos_index: null, stars: 0,
      transcript: "Okay so the thing is", words: [], scorable: false, word_count: 5, distinct_words: 5,
    });
    const { context, page } = await open(theme);
    await page.goto(`${BASE}/history`);
    await page.waitForSelector("main .log-row", { timeout: 20000 }).catch(() => {});
    await sleep(1200);
    const h = await page.evaluate(() => {
      const row = document.querySelector('main a[href="/rep/rep-short"]');
      return row ? { slot: row.children[1]?.textContent ?? "", label: row.getAttribute("aria-label") } : null;
    });
    ok(`${theme} h. the Log says "Too short" in its number's slot`, h?.slot === "Too short" && /too short to score$/.test(h?.label ?? ""), JSON.stringify(h));
    await shot(page, `h-log-short-${theme}`);
    await context.close();
    F.extraReps.length = 0;
  }
}

// ---- i. back online inside the flush's 20 s age rule ---------------------------------
{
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
  await page.locator('main a[href^="/rep"], main button:has-text("Start")').first().click();
  await page.waitForSelector('button[data-record="start"]', { timeout: 30000 });
  await sleep(900);
  await page.click('button[data-record="start"]', { force: true });
  await page.waitForSelector('button[aria-label="Stop and score this recording"]', { timeout: 20000 });
  await sleep(6000);
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await page.click('button[aria-label="Stop and score this recording"]', { force: true });
  const stopped = Date.now();
  await page.waitForSelector("main [data-take-ledger]", { timeout: 15000 }).catch(() => {});
  await page.locator("main [data-take-links] button", { hasText: "Record a new one" }).click({ timeout: 5000 }).catch(() => {});
  await sleep(500);
  const cue = await page.evaluate(() => document.querySelector("main [data-record-cue]")?.textContent?.trim() ?? null);
  ok(`i. Record a new one says the first take still sends, under Record`, cue === "Your first take still sends. It waits on Today until then.", String(cue));
  await page.locator("main a", { hasText: "Today" }).first().click();
  await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 10000 }).catch(() => {});
  await page.waitForSelector('main [data-mode="waiting"]', { timeout: 10000 }).catch(() => {});
  await sleep(600);
  ok(`i. offline, the row says it sends itself when online`, (await waitingRow(page))?.line === "Sends itself when you're online", (await waitingRow(page))?.line);
  await sleep(Math.max(0, stopped + 10_000 - Date.now()));
  net = "on";
  const before = wire.sends.length;
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.waitForSelector("[data-outbox-landed]", { timeout: 25000 }).catch(() => {});
  const toast = await page.locator("[data-outbox-landed]").textContent().catch(() => null);
  const landedAfter = Math.round((Date.now() - stopped) / 1000);
  ok(
    `i. back online 10 s after Stop, it sends itself once it is of age, and the toast says its score`,
    wire.sends.length > before && /^Your 0:0\d recording scored \d+\. It's in your Log\.$/.test((toast ?? "").trim()),
    `${wire.sends.length - before} sends, ${landedAfter}s after Stop, "${toast}"`
  );
  await shot(page, "i-today-landed-light");
  await context.close();
  F.extraReps.length = 0;
}

// ---- j. Delete on the waiting row, and its Undo ---------------------------------------
{
  F.extraReps.length = 0;
  const { context, page } = await open("light", { analyze: (route) => route.fulfill(F.json({ error: "Scoring is offline right now." }, 503)) });
  await page.goto(`${BASE}/about`);
  await page.evaluate(async () => {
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
  await today(page);
  await page.waitForSelector('main [data-mode="waiting"]', { timeout: 10000 }).catch(() => {});
  await sleep(4500);
  await page.locator("main [data-waiting-delete]").click({ timeout: 5000 }).catch(() => {});
  await sleep(800);
  const toast = (await page.locator(".toast").first().innerText().catch(() => "")).trim();
  ok(`j. Delete: the row goes, "Take deleted." with Undo`, (await page.locator('main [data-mode="waiting"]').count()) === 0 && /^Take deleted\.\s*Undo/.test(toast), toast);
  await shot(page, "j-today-deleted-light");
  await page.locator(".toast button", { hasText: "Undo" }).click({ timeout: 3000 }).catch(() => {});
  await page.waitForSelector('main [data-mode="waiting"]', { timeout: 8000 }).catch(() => {});
  ok(`j. Undo brings the row back`, (await page.locator('main [data-mode="waiting"]').count()) === 1);
  await page.goto(`${BASE}/history`);
  await page.waitForSelector("main [data-log-waiting]", { timeout: 20000 }).catch(() => {});
  await sleep(4500);
  const log = await page.evaluate(() => {
    const el = document.querySelector("main [data-log-waiting]");
    return el ? { meta: el.querySelector(".text-caption")?.textContent ?? "", label: el.getAttribute("aria-label") ?? "", del: !!el.parentElement?.querySelector("[data-waiting-delete]") } : null;
  });
  ok(`j. the Log's row in Today's words, its name starting with what its tap does, with Delete`, !!log && log.meta === "Send it now" && /^Send it now, /.test(log.label) && log.del, JSON.stringify(log));
  await shot(page, "j-log-waiting-light");
  await context.close();
}

// ---- f. a take held for the yes (light: the sheet is check-ai-consent's) ------------
{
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
  const { context, page, wire } = await open("light", {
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
  });
  await take(page, 6);
  await page.waitForSelector("[data-ai-consent]", { timeout: 15000 }).catch(() => {});
  await sleep(600);
  await page.locator("[data-ai-consent-not-now]").click();
  await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 10000 }).catch(() => {});
  await page.waitForSelector('main [data-mode="waiting"]', { timeout: 15000 }).catch(() => {});
  await sleep(1200);
  const row = await waitingRow(page);
  ok(`f. a take held for the yes reads "Needs your yes to send"`, row?.line === "Needs your yes to send", JSON.stringify(row));
  const agree = page.locator("[data-ai-consent-kept-agree]");
  ok(`f. and the toast offers Agree`, (await agree.count()) === 1 && (await page.locator("[data-ai-consent-kept]").textContent())?.includes("Recording kept until you agree"));
  await shot(page, "f-today-consent-light");
  await agree.click();
  await page.waitForSelector("[data-ai-consent]", { timeout: 8000 }).catch(() => {});
  ok(`f. Agree opens the gate`, (await page.locator("[data-ai-consent]").count()) === 1);
  const before = wire.sends.length;
  await page.locator("[data-ai-consent-agree]").click();
  await page.waitForSelector("[data-outbox-landed]", { timeout: 15000 }).catch(() => {});
  ok(
    `f. and Agree there sends the take, which lands`,
    wire.sends.length > before && consented(wire.sends.at(-1)?.auth) && (await page.locator("[data-outbox-landed]").count()) === 1,
    `${wire.sends.length - before} sends`
  );
  await sleep(800);
  ok(`f. the row has gone`, (await page.locator('main [data-mode="waiting"]').count()) === 0);
  await context.close();
}

await browser.close();
console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
