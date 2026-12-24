/**
 * Stale-while-revalidate, in a real browser (#433, lib/held.ts).
 *
 * A tab opened by moving through the app draws what the visit last read
 * in its first frame, and reads it again behind that. This walks the tab
 * bar twice with a slow backend (every Supabase answer held back
 * LATENCY ms, so a skeleton would be on screen for at least that long)
 * and checks, on each arrival, in the frame after the page mounts:
 *
 *   1. no skeleton stands where held numbers can be drawn (the plan's
 *      own card on You is the named exception: a price is read, never
 *      remembered);
 *   2. tab to tab, a read held less than a minute is not asked again
 *      (#467: it used to be read again behind every arrival); the plan
 *      and the session check are asked every time, never remembered;
 *   3. nothing on it replays its arrival: what comes in is for content
 *      that lands over a skeleton;
 *   4. a cold open of every tab still hydrates clean and shows its
 *      skeleton first, exactly as before;
 *   5. Say it better's row on You (#507) is read by Today only
 *      once Today is drawn (#508's deferral), and You opened directly
 *      reads it itself: it never waits on a draw that never comes (the
 *      final pass of 18 Nov).
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-held.mjs
 *   SHOTS=docs/look/ux20 node scripts/check-held.mjs   # a frame 80ms after each tap
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import { mkdirSync } from "node:fs";
import { json, seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const LATENCY = Number(process.env.LATENCY ?? 350);
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/?$/, "/") : null;
const TAG = process.env.TAG ?? "after";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const TABS = [
  // nothing on Games is read first, so it has nothing to wait for
  { name: "Games", href: "/games", ready: true },
  { name: "Log", href: "/history" },
  { name: "You", href: "/you" },
  { name: "Today", href: "/" },
];

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

async function open(theme = "light") {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme, serviceWorkers: "block",
  });
  const asked = { n: 0, data: 0 };
  await context.route("http://supabase.local/**", async (route) => {
    if (route.request().method() !== "OPTIONS") {
      asked.n += 1;
      // Rows only: the session check (/auth) and the plan are asked every time.
      const url = route.request().url();
      // The plan (the billing row and, since plan C1, the App Store row) is read on every mount by design (#468).
      if (url.includes("/rest/v1/") && !url.includes("/rest/v1/billing") && !url.includes("/rest/v1/apple_subscriptions")) asked.data += 1;
    }
    await sleep(LATENCY);
    return supabaseRoute(route);
  });
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.addInitScript(seed, { theme, session });
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  page.on("console", (m) => {
    if (m.type() === "error" && /hydrat|did not match|#418|#423|#425/i.test(m.text())) errors.push(m.text().slice(0, 160));
  });
  return { context, page, asked, errors };
}

/** Skeleton bones a person would see in the page, outside the plan's own card. */
const bones = (page) =>
  page.evaluate(() => {
    const seen = [...document.querySelectorAll("main .skeleton")].filter((el) => {
      if (el.closest("[data-look='plan-slot'], [data-plan-skeleton]")) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
    });
    return seen.length;
  });

/** What is coming in on the page, by the name of its move: content drawn from what was held has none. What goes on by itself (him breathing) never arrives. */
const arriving = (page) =>
  page.evaluate(() =>
    document.getAnimations()
      .filter((a) => a.playState === "running" && a.animationName && Number.isFinite(a.effect.getComputedTiming().endTime) && a.effect.target.closest("main"))
      .map((a) => `${a.animationName} on ${a.effect.target.tagName.toLowerCase()}.${String(a.effect.target.className?.baseVal ?? a.effect.target.className).split(" ")[0]}`)
  );

const settled = async (page) => {
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 15000 }).catch(() => {});
  await sleep(250);
};

/* When Today's first frame without a skeleton came, and when the page
   first asked for Say it better's table, on the page's own clock. */
const drawnAndAsked = () => {
  window.__sayAskedAt = null;
  window.__todayDrawnAt = null;
  const real = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : input?.url ?? String(input);
    if (window.__sayAskedAt === null && url.includes("/rest/v1/say_better")) window.__sayAskedAt = performance.now();
    return real.call(this, input, init);
  };
  const tick = () => {
    if (location.pathname === "/" && document.querySelector("main button.rc-disc") && !document.querySelector("main .skeleton")) {
      window.__todayDrawnAt = performance.now();
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

// ---- 1. the walk -----------------------------------------------------------
{
  const { context, page, asked, errors } = await open();
  await page.addInitScript(drawnAndAsked);
  await page.goto(`${BASE}/`);
  await page.waitForSelector("main");
  // Once its numbers are drawn and the phone is idle, Today reads You's
  // XP into what the visit holds (#508, lib/warm-you.ts).
  const xpRead = page.waitForRequest((r) => r.url().includes("/rest/v1/xp_events"), { timeout: 15000 }).then(() => true, () => false);
  const coldBones = await bones(page);
  ok("a cold open of Today still shows its skeleton first", coldBones > 0, `${coldBones} bones`);
  await settled(page);
  ok("Today, once drawn, reads You's XP for it (#508)", await xpRead);
  await page.waitForFunction(() => window.__sayAskedAt !== null, null, { timeout: 15000 }).catch(() => {});
  const when = await page.evaluate(() => ({ drawn: window.__todayDrawnAt, say: window.__sayAskedAt }));
  ok(
    "Today reads Say it better's card for You only once its own numbers are drawn (#507, #508)",
    when.drawn !== null && when.say !== null && when.say >= when.drawn,
    `drawn ${Math.round(when.drawn ?? -1)} ms, asked ${Math.round(when.say ?? -1)} ms`
  );
  await sleep(LATENCY * 3 + 300);

  for (const round of [1, 2]) {
    for (const tab of TABS) {
      const before = asked.n;
      const beforeData = asked.data;
      await page.locator(`nav a[href="${tab.href}"]`).click({ force: true });
      await page.waitForURL((u) => new URL(u).pathname === tab.href);
      await page.waitForSelector("main");
      // One frame after the page mounts: what a person sees on arrival.
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const n = await bones(page);
      /* the first time, Demos comes up over the boss's key, once; the second he is there already */
      const moving = (await arriving(page)).filter((m) => round > 1 || !m.startsWith("d-arrive"));
      if (SHOTS) {
        await sleep(40);
        await page.screenshot({ path: `${SHOTS}held-${TAG}-${round}-${tab.name.toLowerCase()}.png` });
      }
      /* Held is only what was read. You is the one screen that reads the
         XP, and Today now reads it for You once its own numbers are drawn
         (#508 fix 12; until #508 You's level lines waited on their first
         visit), so every tab, You's first visit too, was read by a screen
         before it. */
      ok(`${tab.name}, visit ${round}: opens on its numbers, no skeleton`, n === 0, `${n} bones`);
      ok(`${tab.name}, visit ${round}: nothing replays its arrival`, moving.length === 0, moving.slice(0, 4).join(", "));
      await sleep(LATENCY * 3 + 300);
      if (round === 2) {
        ok(`${tab.name}, visit 2: asks again for nothing it read a moment ago`, asked.data === beforeData, `${asked.data - beforeData} reads`);
      }
      await settled(page);
    }
  }
  ok("the walk threw nothing and hydrated clean", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 2. every tab, opened cold, is the page the server sent -----------------
for (const tab of TABS) {
  const { context, page, errors } = await open();
  await page.goto(`${BASE}${tab.href}`);
  await page.waitForSelector("main");
  const n = await bones(page);
  await settled(page);
  ok(`${tab.name} cold: ${tab.ready ? "there at once" : "skeleton first, then its numbers"}, no hydration error`, (tab.ready ? n === 0 : n > 0) && errors.length === 0, `${n} bones${errors.length ? `, ${errors[0]}` : ""}`);
  if (tab.href === "/you") {
    /* No Today drew in this visit: the row reads for itself (#507). */
    const landed = await page
      .waitForFunction(() => /\d saved|Better words for what you said/.test(document.querySelector("[data-look='say-door']")?.textContent ?? ""), null, { timeout: 15000 })
      .then(() => true, () => false);
    ok("You cold: Say it better's row reads for itself and lands, with no Today drawn", landed);
  }
  await context.close();
}

// ---- 3. a read that fails behind a drawn screen leaves the screen ----------
{
  const { context, page } = await open();
  await page.goto(`${BASE}/`);
  await settled(page);
  await page.locator('nav a[href="/history"]').click({ force: true });
  await page.waitForURL((u) => new URL(u).pathname === "/history");
  await settled(page);
  // The backend goes away; Today is opened again from what the visit holds.
  await context.unroute("http://supabase.local/**");
  await context.route("http://supabase.local/**", (route) => route.abort("failed"));
  await page.locator('nav a[href="/"]').click({ force: true });
  await page.waitForURL((u) => new URL(u).pathname === "/");
  await sleep(1200);
  const state = await page.evaluate(() => ({
    error: !!document.querySelector("main [role='alert']"),
    retry: [...document.querySelectorAll("main button")].some((b) => /try again/i.test(b.textContent ?? "")),
    card: !!document.querySelector("main button.rc-disc") && !document.querySelector(".rc[data-reading]"),
    bones: document.querySelectorAll("main .skeleton").length,
  }));
  ok("offline behind a drawn Today: the screen stands, no error card, no skeleton", state.card && !state.retry && state.bones === 0, JSON.stringify(state));
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass);
console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
process.exit(failed.length ? 1 : 0);
