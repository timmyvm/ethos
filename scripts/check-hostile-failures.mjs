/**
 * The worst moments off the recorder (the premium-states plan, P4), held
 * at 390x844 in the iPhone app's shell (its user agent and a stand-in
 * `window.Capacitor`, as scripts/look-native.mjs draws it), with a fake
 * mic. Every failure says what happened and what is safe, offers the one
 * thing that can work now, and a person to email; never the network's
 * own words ("Failed to fetch").
 *
 *   hostile-offline   Hostile Q&A's take sent with no connection: "Not
 *                     sent", the claim still the title, the take still on
 *                     the screen, no "Failed to fetch", Send it again
 *                     aria-disabled and saying it waits for a connection;
 *                     back online, Send it again sends the same take once
 *                     and the round goes on
 *   hostile-500       the take answered with a 500: the server's failure
 *                     in words, Send it again live, Email us a mailto, and
 *                     Record a new take
 *   hostile-verdict   the verdict answered with a 500: "The verdict didn't
 *                     come back", the answers still there; Get the verdict
 *                     posts phase=verdict, and no answer is sent again
 *   signin            an auth 500 and no connection on /signin and /signup
 *                     say Ethos's lines, and a failure it can't name says
 *                     the default line with "email us" as a mailto
 *   reads             Settings with the profile's read failing says "Name
 *                     didn't load", Profile's field is shut with a dash and
 *                     an ErrorLine offers Try again, and Say it better says
 *                     lib/load.ts readFailure's words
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
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import * as F from "./look-fixtures.mjs";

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
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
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
const turn = (n) => ({ transcript: "Remote work makes teams worse because teams lose the hallway conversation.", fillersPerMin: 3, midSentencePauses: 1, question: QUESTIONS[n] ?? null, finished: !QUESTIONS[n] });

/** Record for a moment and stop: the take or an answer. */
async function record(page, label, ms = 1600) {
  await page.getByRole("button", { name: label }).click({ timeout: 15000 });
  await page.getByRole("button", { name: /^Done/ }).waitFor({ timeout: 10000 });
  await sleep(ms);
  await page.getByRole("button", { name: /^Done/ }).click();
}

const retry = (page) => page.locator('[data-look="hostile-retry"]');

// ---------------------------------------------------------------------------
// Hostile Q&A: the take sent with no connection

if (want("hostile-offline")) {
  const what = "hostile, offline at Send";
  const { context, page, errors } = await open();
  let down = false;
  // Every take answered with the first question: the aborted send counts as a post too.
  const posts = await hostileServer(context, (route) => (down ? route.abort("internetdisconnected") : route.fulfill(F.json(turn(0)))));
  await page.goto(`${BASE}/hostile`);
  await sleep(2000);
  // The claim on the lobby's card: the failure keeps it as the screen's title.
  const claim = straight(await page.locator('section[aria-label="The claim"] .text-title').first().innerText());
  await page.getByRole("button", { name: /Record my take/ }).click({ timeout: 15000 });
  await page.getByRole("button", { name: /^Done/ }).waitFor({ timeout: 10000 });
  await sleep(2200);
  // The connection goes while the take is recorded, so its send never leaves.
  down = true;
  await context.setOffline(true);
  await page.getByRole("button", { name: /^Done/ }).click();
  await page.waitForSelector('[data-look="hostile-failure"]', { timeout: 10000 }).catch(() => {});
  const text = await mainText(page);
  ok(`${what}: "Not sent"`, /Not sent/.test(text), text.slice(0, 200));
  ok(`${what}: the claim stays the screen's title`, straight(await page.locator("main h1").first().innerText().catch(() => "")) === claim, claim);
  ok(`${what}: says it is offline and that the take is still here`, text.includes("You're offline. Your take is still on this screen, so send it again once you're back."), text.slice(0, 240));
  ok(`${what}: never the network's words`, !RAW.test(text), (text.match(RAW) ?? [""])[0]);
  const held = straight(await page.locator('[data-look="hostile-held"] [data-take-panel]').innerText().catch(() => ""));
  ok(`${what}: the take, kept, as the recorder holds one: "Recorded", its length, Play`, /^RECORDED \d:\d\d Play$/i.test(held), held);
  const r = retry(page);
  ok(`${what}: Send it again is aria-disabled and says it waits for a connection`, (await r.getAttribute("aria-disabled")) === "true" && straight(await r.innerText()) === "Waiting for a connection", straight(await r.innerText()));
  ok(`${what}: the waiting tap is the recorder's waiting shape (bordered, never the ink fill)`, await r.evaluate((b) => !b.classList.contains("tap") && b.classList.contains("border")));
  const a11y = await page.evaluate(() => ({ focus: document.activeElement?.tagName + ":" + (document.activeElement?.textContent ?? "").trim(), said: document.querySelector("[data-hostile-said]")?.textContent ?? "" }));
  ok(`${what}: the focus on "Not sent", and the failure said in the live region`, a11y.focus === "H2:Not sent" && a11y.said.startsWith("Not sent. You're offline."), JSON.stringify(a11y));
  ok(`${what}: offline, nobody is offered by email for what is the phone's`, (await page.locator('[data-look="hostile-email"]').count()) === 0);
  ok(`${what}: Record a new take is there`, straight(await page.locator('[data-look="hostile-again"]').innerText().catch(() => "")) === "Record a new take");
  const sentBefore = posts.length;
  await r.click({ timeout: 3000 }).catch(() => {});
  await sleep(600);
  ok(`${what}: a tap while offline sends nothing`, posts.length === sentBefore, `${posts.length - sentBefore} sent`);
  // Back online: the tap is live again, and sends the same take, once.
  await context.setOffline(false);
  down = false;
  await sleep(500);
  ok(`${what}: back online, Send it again is live`, (await r.getAttribute("aria-disabled")) === null && straight(await r.innerText()) === "Send it again", straight(await r.innerText()));
  const before = posts.filter((p) => p.phase === "question").length;
  const size = posts.filter((p) => p.phase === "question").at(-1)?.size ?? null;
  await r.click({ timeout: 3000 });
  await page.getByText(QUESTIONS[0].question).first().waitFor({ timeout: 10000 }).catch(() => {});
  const after = posts.filter((p) => p.phase === "question");
  ok(`${what}: Send it again sends the take once more, and the round goes on`, after.length === before + 1 && (size === null || Math.abs(after.at(-1).size - size) < 64) && (await page.getByText(QUESTIONS[0].question).count()) > 0, `${after.length - before} sent`);
  ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---------------------------------------------------------------------------
// Hostile Q&A: the take answered with a 500

if (want("hostile-500")) {
  const what = "hostile, a 500 at Send";
  const { context, page, errors } = await open();
  let fail = true;
  const posts = await hostileServer(context, (route, phase, n) => (fail ? route.fulfill(F.json({ error: "Transcription failed." }, 500)) : route.fulfill(F.json(turn(0)))));
  await page.goto(`${BASE}/hostile`);
  await sleep(2000);
  await record(page, /Record my take/);
  await page.waitForSelector('[data-look="hostile-failure"]', { timeout: 10000 }).catch(() => {});
  const text = await mainText(page);
  ok(`${what}: "Not sent", and the server's failure in Ethos's words: it answered, so it failed`, text.includes("Not sent") && text.includes("Ethos's server failed. Send it again, or record a new take."), text.slice(0, 240));
  const a11y = await page.evaluate(() => ({ focus: document.activeElement?.tagName + ":" + (document.activeElement?.textContent ?? "").trim(), said: document.querySelector("[data-hostile-said]")?.textContent ?? "" }));
  ok(`${what}: the focus on its title, and said once in the live region`, a11y.focus === "H2:Not sent" && a11y.said === "Not sent. Ethos's server failed. Send it again, or record a new take.", JSON.stringify(a11y));
  ok(`${what}: never the server's own words`, !/Transcription failed/.test(text) && !RAW.test(text));
  const mail = await page.locator('[data-look="hostile-email"]').getAttribute("href").catch(() => null);
  ok(`${what}: Email us, a mail to Ethos that says where it came from`, !!mail && mail.startsWith("mailto:hello@speakethos.com?") && decodeURIComponent(mail).includes("Hostile Q&A, not sent"), mail ?? "(none)");
  ok(`${what}: Send it again is live`, (await retry(page).getAttribute("aria-disabled")) === null && straight(await retry(page).innerText()) === "Send it again");
  fail = false;
  await retry(page).click({ timeout: 3000 });
  await page.getByText(QUESTIONS[0].question).first().waitFor({ timeout: 10000 }).catch(() => {});
  ok(`${what}: Send it again goes through once the server answers`, posts.filter((p) => p.phase === "question").length === 2 && (await page.getByText(QUESTIONS[0].question).count()) > 0);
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
    if (phase === "verdict") return verdictDown ? route.fulfill(F.json({ error: "The verdict didn't come back. The answers were still real practice." }, 500)) : route.fulfill(F.json({ verdict: VERDICT }));
    return route.fulfill(F.json(turn(n - 1)));
  });
  await page.goto(`${BASE}/hostile`);
  await sleep(2000);
  await record(page, /Record my take/);
  await page.getByRole("button", { name: /Record my answer/ }).waitFor({ timeout: 15000 });
  await record(page, /Record my answer/);
  await page.getByText(QUESTIONS[1].question).first().waitFor({ timeout: 15000 }).catch(() => {});
  await record(page, /Record my answer/);
  await page.waitForSelector('[data-look="hostile-failure"]', { timeout: 15000 }).catch(() => {});
  const text = await mainText(page);
  ok(`${what}: "The verdict didn't come back"`, text.includes("The verdict didn't come back"), text.slice(0, 200));
  ok(`${what}: the answers are still on the screen, and it says so`, text.includes("Your answers are still on this screen.") && /Your take \d:\d\d.*Answer 1 \d:\d\d.*Answer 2 \d:\d\d/i.test(straight(await page.locator('[data-look="hostile-held"]').innerText().catch(() => ""))), straight(await page.locator('[data-look="hostile-held"]').innerText().catch(() => "")));
  const vfocus = await page.evaluate(() => document.activeElement?.tagName + ":" + (document.activeElement?.textContent ?? "").trim());
  ok(`${what}: the focus on its title`, vfocus === "H2:The verdict didn't come back", vfocus);
  ok(`${what}: never the server's words, nor the network's`, !/real practice/.test(text) && !RAW.test(text));
  const mail = await page.locator('[data-look="hostile-email"]').getAttribute("href").catch(() => null);
  ok(`${what}: Email us, from the verdict`, !!mail && decodeURIComponent(mail).includes("Hostile Q&A, verdict"), mail ?? "(none)");
  ok(`${what}: no new recording offered: the answers stand`, (await page.locator('[data-look="hostile-again"]').count()) === 0);
  ok(`${what}: the one tap is Get the verdict`, straight(await retry(page).innerText()) === "Get the verdict");
  const questionsBefore = posts.filter((p) => p.phase === "question").length;
  const verdictsBefore = posts.filter((p) => p.phase === "verdict").length;
  verdictDown = false;
  await retry(page).click({ timeout: 3000 });
  await page.getByText("The verdict").first().waitFor({ timeout: 15000 }).catch(() => {});
  await sleep(800);
  ok(`${what}: Get the verdict posts phase=verdict, once`, posts.filter((p) => p.phase === "verdict").length === verdictsBefore + 1, posts.map((p) => p.phase).join(","));
  ok(`${what}: no answer is sent again (the round counts once)`, posts.filter((p) => p.phase === "question").length === questionsBefore, `${posts.filter((p) => p.phase === "question").length} vs ${questionsBefore}`);
  ok(`${what}: the verdict lands`, (await page.locator("main", { hasText: "Held the claim" }).count()) + (await page.locator("main", { hasText: "The verdict" }).count()) > 0);
  ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---------------------------------------------------------------------------
// Sign-in's failures: Ethos's words, never the auth server's

if (want("signin")) {
  const fill = async (page) => {
    await page.locator('input[type="email"]').first().fill("tim@example.com");
    const pw = page.locator('input[type="password"]').first();
    if (await pw.count()) await pw.fill("a long enough password 1");
  };
  const formError = async (page) => {
    await page.waitForSelector("#form-error", { timeout: 8000 }).catch(() => {});
    return straight(await page.locator("#form-error").innerText().catch(() => ""));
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
      ok(`${what}: "Ethos's sign-in server failed. Try again in a minute."`, line === "Ethos's sign-in server failed. Try again in a minute.", line);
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
    ok(`${what}: the default line`, line === "Ethos couldn't sign you in. Try again, or email us.", line);
    const mail = await page.locator('#form-error a[href^="mailto:"]').getAttribute("href").catch(() => null);
    ok(`${what}: "email us" is a mailto from sign-in`, !!mail && mail.startsWith("mailto:hello@speakethos.com?") && decodeURIComponent(mail).includes("(Sent from sign in)") && straight(await page.locator("#form-error a").innerText()) === "email us", mail ?? "(none)");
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
    await page.waitForSelector('[data-look="settings-name-unknown"]', { timeout: 10000 }).catch(() => {});
    const slot = straight(await page.locator('[data-look="settings-profile"]').innerText().catch(() => ""));
    ok(`${what}: "Name didn't load", never "Add your name"`, slot.includes("Name didn't load") && !slot.includes("Add your name"), slot);
    const href = await page.locator('[data-look="settings-profile"]').getAttribute("href");
    ok(`${what}: the row still opens Profile`, href === "/settings/profile", href ?? "");
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  {
    const what = "Profile, the profile's read failing";
    const { context, page, errors } = await open();
    let down = true;
    await context.route(/supabase\.local\/rest\/v1\/profiles/, (r) => (down ? r.fulfill({ status: 500, headers: F.cors, body: "{}" }) : r.fallback()));
    await page.goto(`${BASE}/settings/profile`);
    await page.getByText("Your profile didn't load.").waitFor({ timeout: 12000 }).catch(() => {});
    const field = page.locator('input[name="displayName"]');
    ok(`${what}: the name field is shut, empty, and drawn as unknown, never the placeholder nor a dash`, (await field.isDisabled()) && (await field.inputValue()) === "" && !(await field.getAttribute("placeholder")) && (await page.locator('[data-unknown][aria-label="Name didn\'t load"]').count()) === 1, `${await field.inputValue()} / ${await field.getAttribute("placeholder")}`);
    const goal = await page.locator('main a:has-text("Goal") [data-unknown]').getAttribute("aria-label").catch(() => null);
    ok(`${what}: Goal is drawn as unknown, named "Goal didn't load", never a dash`, goal === "Goal didn't load" && !/—/.test(await mainText(page)), String(goal));
    ok(`${what}: "Your profile didn't load." with Try again`, (await page.locator('[role="alert"]', { hasText: "Your profile didn't load." }).count()) === 1 && (await page.getByRole("button", { name: "Try again" }).count()) === 1);
    down = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await sleep(1500);
    ok(`${what}: Try again reads it afresh, and the field opens`, !(await field.isDisabled()) && (await page.locator("[data-unknown]").count()) === 0 && (await page.getByText("Your profile didn't load.").count()) === 0, await field.inputValue());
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
    ok(`${what}: readFailure's words for a server that failed`, alert.includes("Say it better didn't load") && alert.includes("The server didn't answer. Your recordings are safe.") && !/Check your connection/.test(alert), alert);
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

await browser.close();
console.log(failed ? `\n${failed} failure(s)` : "\nevery check passed");
process.exit(failed ? 1 : 0);
