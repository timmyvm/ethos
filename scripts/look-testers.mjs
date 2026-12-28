/**
 * The look loop's camera for TESTER MODE (migration 0020, docs/testers.md):
 * every screen a tester meets and the ones a non-tester must meet
 * unchanged, against the mocked Supabase of scripts/look-fixtures.mjs.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   node scripts/look-testers.mjs after                 # /tmp/look-testers/, or LOOK_OUT
 *   node scripts/look-testers.mjs after consent results  # a subset
 *   LOOK_WIDTH=320 LOOK_THEMES=light node scripts/look-testers.mjs after consent results
 *
 * Scenes: code (empty), code-wrong, code-right (four digits in, Continue up),
 * consent, consent-full (the whole list, to its foot), consent-fail (the
 * agree tap refused), consent-saving (and while it is on its way), joined, tester-copied (the
 * number just copied), stop, stop-fail, stopped, stop-away and stop-away-fail (the tester page's
 * way out, asked twice), renew (a
 * tester on consent version 2 opening the app: the new consent, asked
 * once), settings (a non-tester's row), settings-tester, settings-renew
 * (a version 2 tester's row: Agree again), tester-page (Settings' door
 * for a tester), felt (the one tap before the score), results (the
 * direction question, unanswered), results-right (About right),
 * results-low (Too low, the note open and typed), results-fail (the
 * answer refused, its retry), results-plain (a non-tester's results:
 * nothing new, the score first), log (a stored recording's page, the
 * answer reopened), results-paused and log-paused (a tester on consent
 * version 2 who said Not now: testing is paused, with Agree again,
 * where the question would be), privacy (the Testers section). The direction is
 * asked on the results' last step, so those scenes answer how it felt
 * and walk there first. /api/tester is answered here as the route
 * would: 1234 right, anything else wrong, and no code only for a tester
 * agreeing again; /api/tester/collect takes every batch.
 *
 * It leaves with 1 when a screen could not be reached, or a page threw or said an error.
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
import {
  supabaseRoute as supabase,
  analyzeBody as analyze,
  collectRoute,
  json,
  session,
  testerMode,
  seed,
  POSE_PREF,
} from "./look-fixtures.mjs";

const [, , TAG = "after", ...ONLY] = process.argv;
const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const OUT = (process.env.LOOK_OUT ?? "/tmp/look-testers/").replace(/\/?$/, "/");
mkdirSync(OUT, { recursive: true });
const WIDTH = Number(process.env.LOOK_WIDTH ?? 390) || 390;
/* LOOK_HEIGHT: a short phone (667 an iPhone SE, 568 the 320 one, 664 a
   390 in Safari with its bars showing), where the shelves matter. */
const HEIGHT = Number(process.env.LOOK_HEIGHT ?? 844) || 844;
const WSUFFIX = `${WIDTH === 390 ? "" : `-${WIDTH}`}${HEIGHT === 844 ? "" : `x${HEIGHT}`}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** The returning account's id: a uuid, so its tester number reads "0B5E 7A21". */
const RETURNING_ID = "0b5e7a21-6c3d-4f8e-8a1b-2d9c4e6f7a10";
const want = (name) => ONLY.length === 0 || ONLY.includes(name);
let bad = 0;
const wrong = (...said) => { bad++; console.log(...said); };

/* LOOK_AUDIO: a WAV the fake microphone plays, so a take's wave has a
   voice's shape rather than the default device's once-a-second beep. */
const browser = await chromium.launch({
  args: [
    "--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required",
    ...(process.env.LOOK_AUDIO ? [`--use-file-for-fake-audio-capture=${process.env.LOOK_AUDIO}`] : []),
  ],
});

async function context(theme, { returning = true, hint = false, asked = 0 } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne",
    colorScheme: theme, serviceWorkers: "block",
  });
  await ctx.route("http://supabase.local/**", supabase);
  await ctx.route("**/_vercel/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await ctx.route("**/api/analyze", async (route) => { await sleep(600); await route.fulfill(json(analyze)); });
  await ctx.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await ctx.route("**/api/tester/collect", collectRoute);
  await ctx.route("**/api/tester", async (route) => {
    await sleep(350);
    const body = route.request().postDataJSON() ?? {};
    const renewing = body.code === undefined && body.agree !== undefined && testerMode.tester;
    if (!renewing && body.code !== "1234") return route.fulfill(json({ error: "That code doesn’t match. Check it and try again." }, 403));
    if (body.agree === undefined) return route.fulfill(json({ ok: true }));
    testerMode.tester = true;
    testerMode.consentVersion = body.agree;
    return route.fulfill(json({ ok: true, tester: { consent_version: body.agree, consented_at: new Date().toISOString() } }));
  });
  // A real account id (the fixture's is "u1"), so the tester number has
  // something to show once a fresh phone's anonymous session is minted.
  await ctx.route("http://supabase.local/auth/v1/signup**", (route) =>
    route.fulfill(json({ ...session, user: { ...session.user, id: "3f9a1c2e-0d4a-4c1e-9a77-3b2f5e8d1c40", is_anonymous: true, email: null } })));
  /* A returning tester's account id is a uuid, as Supabase's are, so
     the tester number on Settings' Testing Ethos page has something to
     show (the fixture's own id, "u1", has no number and drew a blank). */
  if (returning) await ctx.addInitScript(seed, { theme, session: { ...session, user: { ...session.user, id: RETURNING_ID } }, pose: POSE_PREF, tester: hint });
  else
    await ctx.addInitScript((t) => {
      localStorage.setItem("ethos.prefs", JSON.stringify({ theme: t, reducedMotion: false, haptics: false }));
    }, theme);
  // A tester already asked once on this device (the open's ask, TesterLayer).
  if (asked) await ctx.addInitScript((v) => localStorage.setItem("ethos.tester.asked", String(v)), asked);
  await ctx.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = 'nextjs-portal{display:none!important} body{position:relative} nav[aria-label="Sections"]{position:absolute!important}';
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  const page = await ctx.newPage();
  /* A dev server under load now and then hands over half a script and the page never wakes: ask again. */
  const go = page.goto.bind(page);
  page.goto = async (url, opts) => {
    for (let i = 0; ; i++) {
      let broke = false;
      const on = () => { broke = true; };
      page.on("pageerror", on);
      const answer = await go(url, opts).catch(() => { broke = true; return null; });
      await page.waitForFunction(() => window.__press === true, null, { timeout: 12000 }).catch(() => { broke = true; });
      page.off("pageerror", on);
      if (!broke || i === 4) return answer;
      await sleep(2500);
    }
  };
  page.on("pageerror", (e) => wrong("PAGEERROR", page.url(), e.message.slice(0, 160)));
  /* an answer that is refused on purpose is a line in the console, and says nothing about the page */
  page.on("console", (m) => { if (m.type() === "error" && !/CERT_AUTHORITY|Failed to load resource/.test(m.text())) wrong("CONSOLE", page.url(), m.text().slice(0, 200)); });
  return { ctx, page };
}

async function shootTheme(theme) {
  const shot = async (page, name, { fullPage = true, settle = 700 } = {}) => {
    await page.mouse.move(0, 0).catch(() => {});
    await sleep(settle);
    await page.screenshot({ path: `${OUT}${name}${WSUFFIX}-${TAG}-${theme}.png`, fullPage });
    console.log(`shot  ${name}${WSUFFIX}-${TAG}-${theme}`);
  };
  const step = async (names, fn) => {
    if (!names.some(want)) return;
    try { await fn(); } catch (e) { wrong("STEP-FAILED", theme, names[0], String(e.message ?? e).split("\n").slice(0, 6).join(" / ")); }
  };

  // From the code to testing: code, consent, joined.
  await step(["code", "code-wrong", "code-right", "consent", "consent-full", "consent-fail", "consent-saving", "joined"], async () => {
    testerMode.tester = false;
    const { ctx, page } = await context(theme, { returning: false });
    await page.goto(`${BASE}/tester?from=welcome`);
    const field = page.getByLabel("Tester code");
    await field.waitFor({ timeout: 15000 });
    if (want("code")) await shot(page, "code", { fullPage: false });
    await field.fill("1111");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByText("That code doesn’t match.").waitFor({ timeout: 5000 }).catch(() => {});
    if (want("code-wrong")) await shot(page, "code-wrong", { fullPage: false, settle: 400 });
    await field.fill("1234");
    if (want("code-right")) await shot(page, "code-right", { fullPage: false, settle: 300 });
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "I agree" }).waitFor({ timeout: 8000 });
    if (want("consent")) await shot(page, "consent", { fullPage: false, settle: 900 });
    if (want("consent-full")) await shot(page, "consent-full", { fullPage: true, settle: 300 });
    if (want("consent-fail")) {
      await page.route("**/api/tester", (route) => route.fulfill(json({ error: "Testing didn’t switch on. Try again in a minute." }, 502)), { times: 1 });
      await page.getByRole("button", { name: "I agree" }).click();
      await page.getByRole("alert").waitFor({ timeout: 8000 });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await shot(page, "consent-fail", { fullPage: false, settle: 400 });
    }
    if (want("consent-saving")) await page.route("**/api/tester", async (route) => { await sleep(2600); testerMode.tester = true; testerMode.consentVersion = 3; await route.fulfill(json({ ok: true, tester: { consent_version: 3, consented_at: new Date().toISOString() } })); }, { times: 1 });
    await page.getByRole("button", { name: "I agree" }).click();
    if (want("consent-saving")) await shot(page, "consent-saving", { fullPage: false, settle: 900 });
    await page.getByText("You’re testing Ethos").first().waitFor({ timeout: 8000 });
    if (want("joined")) await shot(page, "joined", { fullPage: false, settle: 1500 });
    await ctx.close();
  });

  // A tester on consent version 2 opens the app: the new consent, once.
  await step(["renew"], async () => {
    testerMode.tester = true;
    testerMode.consentVersion = 2;
    const { ctx, page } = await context(theme, { hint: true });
    await page.goto(`${BASE}/`);
    await page.waitForURL(/\/tester\?from=open/, { timeout: 20000 });
    await page.getByRole("button", { name: "I agree" }).waitFor({ timeout: 8000 });
    await shot(page, "renew", { fullPage: false, settle: 900 });
    testerMode.consentVersion = 3;
    await ctx.close();
  });

  // Stop testing (#416): asked on the sheet everything is asked twice on, refused once, then done.
  await step(["stop", "stop-fail", "stopped"], async () => {
    testerMode.tester = true;
    const { ctx, page } = await context(theme, { hint: true });
    await page.route("**/api/tester", (route) => ((route.request().postDataJSON() ?? {}).stop ? route.fulfill(json({ ok: true })) : route.fallback()));
    await page.goto(`${BASE}/tester?from=settings`);
    const open = page.getByRole("button", { name: "Stop testing" }).first();
    await open.waitFor({ timeout: 20000 });
    /* A key answers nothing in its first third of a second (components/press/Key.tsx). */
    await sleep(700);
    await open.click();
    const sheet = page.locator('[data-look="stop-testing"]');
    await sheet.waitFor({ timeout: 8000 });
    await shot(page, "stop", { fullPage: false, settle: 900 });
    if (want("stop-fail")) {
      await page.route("**/api/tester", (route) => route.fulfill(json({ error: "Testing didn’t stop. Try again in a minute." }, 502)), { times: 1 });
      await sheet.getByRole("button", { name: "Stop testing" }).click();
      await sheet.getByRole("alert").waitFor({ timeout: 8000 });
      await shot(page, "stop-fail", { fullPage: false, settle: 400 });
    }
    await sheet.getByRole("button", { name: "Stop testing" }).click();
    await page.getByRole("heading", { name: "You’ve stopped testing" }).waitFor({ timeout: 8000 });
    if (want("stopped")) await shot(page, "stopped", { fullPage: false, settle: 900 });
    await ctx.close();
  });

  // The sheet put away while the server is still answering: the page says how it went.
  for (const [name, answer, says] of [["stop-away", { ok: true }, "You’ve stopped testing"], ["stop-away-fail", { error: "Testing didn’t stop. Try again in a minute." }, "Testing didn’t stop. Try again in a minute."]]) {
    await step([name], async () => {
      testerMode.tester = true;
      const { ctx, page } = await context(theme, { hint: true });
      await page.route("**/api/tester", async (route) => {
        if (!(route.request().postDataJSON() ?? {}).stop) return route.fallback();
        await sleep(2000);
        return route.fulfill(json(answer, answer.ok ? 200 : 502));
      });
      await page.goto(`${BASE}/tester?from=settings`);
      const open = page.getByRole("button", { name: "Stop testing" }).first();
      await open.waitFor({ timeout: 20000 });
      await sleep(700);
      await open.click();
      const sheet = page.locator('[data-look="stop-testing"]');
      await sheet.waitFor({ timeout: 8000 });
      await sleep(700);
      await sheet.getByRole("button", { name: "Stop testing" }).click();
      await page.keyboard.press("Escape");
      await sheet.waitFor({ state: "detached", timeout: 4000 });
      await page.getByText(says).waitFor({ timeout: 8000 });
      await shot(page, name, { fullPage: false, settle: 900 });
      await ctx.close();
    });
  }

  // Settings, as a non-tester and as a tester, and the tester's door.
  for (const [name, isTester, version] of [["settings", false, 3], ["settings-tester", true, 3], ["settings-renew", true, 2], ["tester-page", true, 3], ["tester-copied", true, 3]]) {
    await step([name], async () => {
      testerMode.tester = isTester;
      testerMode.consentVersion = version;
      // A version 2 tester who already said Not now to the open's ask.
      const { ctx, page } = await context(theme, { hint: isTester, asked: version < 3 ? 3 : 0 });
      if (name === "tester-page") {
        await page.goto(`${BASE}/tester?from=settings`);
        await page.getByRole("heading", { name: "You’re testing Ethos" }).waitFor({ timeout: 20000 });
        await shot(page, name, { settle: 900 });
      } else if (name === "tester-copied") {
        /* it is said for two seconds, beside the key */
        await ctx.grantPermissions(["clipboard-write", "clipboard-read"]);
        await page.goto(`${BASE}/tester?from=settings`);
        await page.getByRole("heading", { name: "You’re testing Ethos" }).waitFor({ timeout: 20000 });
        await sleep(900);
        await page.getByRole("button", { name: /^(Copy|Send)/ }).first().click();
        await shot(page, name, { fullPage: false, settle: 500 });
      } else {
        await page.goto(`${BASE}/settings`);
        await page.waitForSelector("main .go-row", { timeout: 20000 });
        await shot(page, name, { settle: 1300 });
      }
      testerMode.consentVersion = 3;
      await ctx.close();
    });
  }

  // Results: record a take on the floor, stop, wait out the celebration.
  const results = async (page) => {
    await page.goto(`${BASE}/rep?lesson=h4`);
    await page.waitForSelector('button[data-record="start"]', { timeout: 20000 });
    // pressed before the page has woken, it does nothing
    for (let k = 0; k < 9 && !(await page.$('button[data-record="stop"]')); k++) { await page.evaluate(() => document.querySelector('button[data-record="start"]')?.click()); await sleep(900); }
    await page.waitForSelector('button[aria-label="Stop and score this recording"]');
    await sleep(2500);
    await page.click('button[aria-label="Stop and score this recording"]', { force: true });
    await page.waitForSelector("main[data-results]", { timeout: 15000 });
    await sleep(900);
  };
  /* How it felt comes first, one tap; then the score; and whether it was right is the screen after it. */
  const toQuestion = async (page, felt = "Okay") => {
    const pick = page.locator("main[data-results][data-step=felt] .choice", { hasText: felt });
    if (await pick.count()) {
      await pick.click();
      await sleep(700);
    }
    await onward(page);
    await page.getByText(/feel right\?/).first().waitFor({ timeout: 8000 }).catch(() => {});
    await sleep(900);
  };
  // The one tap before the score shows.
  await step(["felt"], async () => {
    testerMode.tester = true;
    testerMode.feedback = "ok";
    const { ctx, page } = await context(theme);
    await results(page);
    await page.getByText("How did that feel?").waitFor({ timeout: 8000 });
    await shot(page, "felt", { settle: 400, fullPage: false });
    await ctx.close();
  });

  const scenes = [
    ["results", { tester: true }],
    ["results-right", { tester: true, pick: "About right" }],
    ["results-low", { tester: true, pick: "Too low", note: "Felt slower than 145 a minute." }],
    ["results-fail", { tester: true, pick: "Too high", feedback: "fail" }],
    ["results-plain", { tester: false }],
  ];
  for (const [name, o] of scenes) {
    await step([name], async () => {
      testerMode.tester = o.tester;
      testerMode.feedback = o.feedback ?? "ok";
      testerMode.answers.length = 0;
      const { ctx, page } = await context(theme);
      await results(page);
      if (o.tester) await toQuestion(page, o.felt ?? "Okay");
      else { await page.mouse.click(WIDTH / 2, 14); await up(page); }
      if (o.pick) {
        await page.getByRole("radio", { name: o.pick, exact: true }).click();
        await sleep(500);
      }
      if (o.note) {
        await page.getByLabel("What felt off?").fill(o.note);
      }
      await shot(page, name, { settle: 600, fullPage: false });
      if (testerMode.answers.length) console.log("  sent", JSON.stringify(testerMode.answers.at(-1)).slice(0, 240));
      testerMode.feedback = "ok";
      await ctx.close();
    });
  }

  // A tester on consent version 2 who said Not now to the open's ask:
  // where the question would be, testing is paused (review D1).
  await step(["results-paused", "log-paused"], async () => {
    testerMode.tester = true;
    testerMode.consentVersion = 2;
    testerMode.feedback = "ok";
    if (want("results-paused")) {
      const { ctx, page } = await context(theme, { hint: true, asked: 3 });
      await results(page);
      /* on the screen after the score, where the question would be */
      await onward(page);
      await page.getByText(/^Testing is paused/).waitFor({ timeout: 8000 });
      await shot(page, "results-paused", { settle: 600, fullPage: false });
      await ctx.close();
    }
    if (want("log-paused")) {
      const { ctx, page } = await context(theme, { hint: true, asked: 3 });
      await page.goto(`${BASE}/rep/rep-3`);
      const line = page.getByText(/^Testing is paused/);
      await line.waitFor({ timeout: 20000 });
      await sleep(1200);
      await line.scrollIntoViewIfNeeded();
      await shot(page, "log-paused", { fullPage: false, settle: 500 });
      await ctx.close();
    }
    testerMode.consentVersion = 3;
  });

  // The Log: a stored recording's page asks too, and an answer given
  // there reopens as it was left.
  await step(["log"], async () => {
    testerMode.tester = true;
    testerMode.feedback = "ok";
    testerMode.stored = {};
    const { ctx, page } = await context(theme);
    await page.goto(`${BASE}/rep/rep-3`);
    const q = page.getByText(/feel right\?/);
    await q.waitFor({ timeout: 20000 });
    await page.getByRole("radio", { name: "Too high", exact: true }).click();
    await page.getByLabel("What felt off?").fill("The pauses felt longer than that.");
    await page.getByRole("button", { name: "Save note" }).click();
    await sleep(600);
    await page.reload();
    await q.waitFor({ timeout: 20000 });
    await sleep(1200);
    await q.scrollIntoViewIfNeeded();
    await shot(page, "log", { fullPage: false, settle: 500 });
    await ctx.close();
  });

  // Privacy's Testers section, cut from the page.
  await step(["privacy"], async () => {
    const { ctx, page } = await context(theme, { returning: false });
    await page.goto(`${BASE}/privacy`);
    await page.waitForSelector("main h1");
    await sleep(700);
    const section = page.locator("#testers");
    if (await section.count()) {
      // Page coordinates: a full-page clip is measured from the document's top.
      const top = await section.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      const height = await section.evaluate((el) => el.getBoundingClientRect().height);
      const clip = { x: 0, y: Math.max(0, top - 24), width: WIDTH, height: Math.min(2400, height + 48) };
      await page.screenshot({ path: `${OUT}privacy${WSUFFIX}-${TAG}-${theme}.png`, clip, fullPage: true });
      console.log(`shot  privacy${WSUFFIX}-${TAG}-${theme}`);
    } else {
      await shot(page, "privacy", { settle: 300 });
    }
    await ctx.close();
  });
}

/** The way on can be pressed: the last thing to come on every screen after a recording, so all of it is there. */
const up = (page) => page.waitForFunction(() => { const k = document.querySelector("main[data-results] .shelf .key"); return !!k && k.getAttribute("aria-disabled") !== "true" && getComputedStyle(k).visibility !== "hidden"; }, null, { timeout: 15000 }).catch(() => {});
const onward = async (page) => {
  await up(page);
  await page.locator("main[data-results] .shelf .key").first().click();
  await sleep(700);
};
for (const theme of (process.env.LOOK_THEMES ?? "light,dark").split(",")) await shootTheme(theme);
await browser.close();
console.log(`done → ${OUT}${bad ? `, ${bad} to look into` : ""}`);
process.exit(bad ? 1 : 0);
