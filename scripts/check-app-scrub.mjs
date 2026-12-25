/**
 * What App Review would read as unfinished, scrubbed from the iPhone app
 * (the App Store plan's P3, and P5's reminder lines; App Review 2.1(a):
 * "placeholder text ... and other temporary content should be scrubbed
 * before submission"). Against a production build, with the shell stub
 * scripts/look-native.mjs uses (the app's user agent and a stand-in
 * `window.Capacitor`), and without it.
 *
 *   bench      Settings, Practice draws no "Calibrate the camera score"
 *              in the app: not on an iPhone, and not where the app would
 *              offer Video (a stub whose agent is not an iPhone's), so
 *              the app's own rule hides it, not only today's Video rule.
 *              A browser that offers Video keeps the row.
 *   workbench  every board under app/workbench answers 404 to the app's
 *              agent, and its page to a browser's (the founder's boards
 *              and the sound wave's audition are unchanged).
 *   reminders  the app says nothing "later": Settings' Reminder row
 *              holds no "Not yet", and Reminder and Help's answers hold
 *              no "later update".
 *   sweep      every tab, what each opens, every Settings page and Help's
 *              answers hold no placeholder, roadmap or developer words in
 *              the app.
 *   about      Help's "What Ethos is" in the app opens About with no
 *              sign-up ask (the reader has an account), no word of Video
 *              (the app offers none), no other product named and no price
 *              but Apple's; a stranger's browser keeps the ask, twice, and
 *              says the web's price, or nothing of Premium at all on a build
 *              whose checkout is shut (review fix F3). The stub here carries
 *              no App Store, so the app's About says nothing of it either.
 *   browser    in the app, Privacy and Settings, Account say where data
 *              lives without "your browser" or a browser tab (F8).
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3124
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3124 node scripts/check-app-scrub.mjs
 *
 * ONLY=bench,workbench,reminders,sweep,about,browser runs a subset.
 */
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import { json, seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3124";
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const want = (leg) => !ONLY || ONLY.has(leg);
/** The shell on an iPhone, as look-native.mjs and check-app-money.mjs send it. */
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
/** The shell on a phone that would be offered Video (not an iPhone or iPad). */
const VIDEO_APP =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 EthosApp/1.0";
/** A browser that is offered Video, without the shell. */
const VIDEO_WEB =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

/** Words that read as unfinished, a roadmap, or a developer's bench. */
const UNFINISHED =
  /later update|future update|coming soon|opens soon|coming to the app|lorem ipsum|placeholder|\bTODO\b|\bFIXME\b|Copy for lib|lib\/[\w-]+\.tsx?\b|Proposed constants|workbench/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

async function open({ app, ua }) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: "light", serviceWorkers: "block",
    ...(ua ? { userAgent: ua } : {}),
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.addInitScript(seed, { theme: "light", session });
  if (app) {
    await context.addInitScript(() => {
      // What the shell injects before the page's first script.
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
    });
  }
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, errors };
}

/* Not networkidle anywhere: a dev server's own socket never is, and a page is read once its placeholders have gone. */
const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => window.__press === true, null, { timeout: 12000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(700);
};

/** Everything main holds, read or not (Help's closed answers included), in one line. */
const mainText = (page) => page.evaluate(() => (document.querySelector("main")?.textContent ?? "").replace(/\s+/g, " "));

/** Settings, Practice (the top of Settings itself; the old address lands there): whether anything opens the camera bench, a tool for whoever tunes the camera and not a setting. */
async function bench(page) {
  await page.goto(`${BASE}/settings/practice`);
  await settle(page);
  return page.evaluate(() => ({
    link: !!document.querySelector('main a[href="/calibrate"]'),
    words: /Calibrate/.test(document.querySelector("main")?.textContent ?? ""),
    switches: [...document.querySelectorAll('main [role="switch"]')].map((s) => s.querySelector(".go-words > span")?.textContent ?? ""),
  }));
}

// ---- bench -----------------------------------------------------------------
if (want("bench")) {
  for (const [name, ua] of [["an iPhone", IPHONE], ["a phone that would be offered Video", VIDEO_APP]]) {
    const { context, page, errors } = await open({ app: true, ua });
    const got = await bench(page);
    ok(`app, ${name}: Settings, Practice has no camera bench`, !got.link && !got.words, JSON.stringify(got));
    ok(`app, ${name}: Practice threw nothing`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  {
    const { context, page } = await open({ app: false, ua: VIDEO_WEB });
    const got = await bench(page);
    ok("browser that offers Video: no camera bench there either, and Half a minute to think is", !got.link && !got.words && got.switches.includes("Half a minute to think"), JSON.stringify(got));
    await context.close();
  }
}

// ---- workbench -------------------------------------------------------------
if (want("workbench")) {
  const boards = readdirSync(path.resolve("app/workbench"))
    .filter((d) => statSync(path.resolve("app/workbench", d)).isDirectory())
    .sort();
  ok("the workbench's boards are found", boards.length >= 1, boards.join(", "));
  const app = await open({ app: true, ua: IPHONE });
  const web = await open({ app: false, ua: null });
  for (const b of boards) {
    const inApp = await app.page.goto(`${BASE}/workbench/${b}`, { waitUntil: "domcontentloaded" });
    const appStatus = inApp?.status();
    const appText = await mainText(app.page).catch(() => "");
    ok(`app: /workbench/${b} is not found`, appStatus === 404, `${appStatus}, ${appText.slice(0, 60)}`);
    const inWeb = await web.page.goto(`${BASE}/workbench/${b}`, { waitUntil: "domcontentloaded" });
    ok(`browser: /workbench/${b} is the board`, inWeb?.status() === 200, String(inWeb?.status()));
  }
  /* A client-side visit reaches the same answer: the layout reads every
     request, and the data a visit fetches carries Next's 404 (the status
     of that fetch is 200 either way; the boundary is in its body). */
  const rscOf = async (page) => {
    await page.goto(`${BASE}/settings`);
    await settle(page);
    return page.evaluate(async () => (await (await fetch("/workbench/sound", { headers: { RSC: "1" } })).text()).includes("NEXT_HTTP_ERROR_FALLBACK;404"));
  };
  ok("app: a client-side visit to a board gets the 404 too", await rscOf(app.page));
  ok("browser: a client-side visit to a board gets the board", !(await rscOf(web.page)));
  {
    await web.page.goto(`${BASE}/workbench/sound`);
    await settle(web.page);
    ok("browser: the sound audition draws its list", (await web.page.locator("main button").count()) > 5);
  }
  await app.context.close();
  await web.context.close();
}

// ---- reminders ---------------------------------------------------------------
if (want("reminders")) {
  const { context, page, errors } = await open({ app: true, ua: IPHONE });
  await page.goto(`${BASE}/settings`);
  await settle(page);
  const row = (await page.locator('a[href="/settings/notifications"]').count())
    ? (await page.locator('a[href="/settings/notifications"]').innerText()).replace(/\s+/g, " ")
    : "(no row)";
  ok("app: Settings' Reminder row says nothing is to come", !/Not yet|later/i.test(row), row);
  await page.goto(`${BASE}/settings/notifications`);
  await settle(page);
  const notes = await mainText(page);
  ok("app: Reminder promises no later update", !/later update|in a later|Not yet/i.test(notes), notes.slice(0, 140));
  await page.goto(`${BASE}/settings/help`);
  await settle(page);
  const help = await mainText(page);
  const at = help.search(/later update/i);
  ok("app: Help's answers promise no later update", at < 0, at < 0 ? "" : help.slice(Math.max(0, at - 90), at + 20));
  ok("app: the reminder pages threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- sweep -----------------------------------------------------------------
if (want("sweep")) {
  const { context, page, errors } = await open({ app: true, ua: IPHONE });
  const screens = [
    "/", "/lessons", "/games", "/history", "/you", "/shop", "/say", "/boss", "/hostile", "/interview", "/upload", "/lessons/the-cold-open", "/practice/pause", "/settings",
    "/settings/practice/goal", "/settings/account", "/settings/account/email", "/settings/account/password", "/settings/notifications", "/settings/plan",
    "/settings/practice/daily", "/settings/practice/focus", "/settings/appearance", "/settings/data", "/settings/data/stored", "/settings/help",
  ];
  for (const where of screens) {
    /* Not networkidle: You keeps a clip streaming. */
    await page.goto(`${BASE}${where}`, { waitUntil: "load" });
    await settle(page);
    await sleep(500);
    const text = await mainText(page);
    const hit = text.match(UNFINISHED);
    ok(`app: ${where} reads as finished`, text.length > 20 && !hit, hit ? `"${text.slice(Math.max(0, hit.index - 60), hit.index + 40)}"` : text.length > 20 ? "" : `only "${text}" on it`);
  }
  ok("app: the sweep threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- about (F3) ---------------------------------------------------------------
if (want("about")) {
  const SIGNUP = /Get started|Sign in|your turn/;
  const NEVER = /\bvideo\b|\bcamera\b|Yoodli|Duolingo|Toastmasters/i;
  const DOLLARS = /A?\$\s?\d/;
  const PREMIUM = /Premium|invite code/i;
  const from = async (page, path) => {
    await page.goto(`${BASE}${path}`);
    await settle(page);
    /* What Premium costs is said once the page knows it is in a browser, and only where it is sold (about/Plans.tsx). */
    await page.waitForFunction(() => { const plans = document.querySelector(".about-plans"); return !!plans && (!plans.hasAttribute("data-sells") || !!document.querySelector(".about-price")?.textContent); }, null, { timeout: 12000 }).catch(() => {});
    return mainText(page);
  };
  {
    const { context, page, errors } = await open({ app: true, ua: IPHONE });
    await page.goto(`${BASE}/settings/help`);
    await settle(page);
    await page.locator('main a[href="/about?from=settings-help"]').click();
    await page.waitForURL((u) => u.pathname === "/about", { timeout: 20000 }).catch(() => {});
    await settle(page);
    const text = await mainText(page);
    ok("app: Help's What Ethos is opens About", new URL(page.url()).pathname === "/about", page.url());
    ok("app, About from Help: no sign-up ask for someone with an account", !SIGNUP.test(text), text.match(SIGNUP)?.[0] ?? "");
    ok("app, About: no Video, and no other product named", !NEVER.test(text), text.match(NEVER)?.[0] ?? "");
    ok("app, About: no price of ours, and where nothing is sold nothing of Premium", !DOLLARS.test(text) && !PREMIUM.test(text), text.match(DOLLARS)?.[0] ?? text.match(PREMIUM)?.[0] ?? "");
    ok("app, About: the back goes to Help", (await page.locator('main a[href="/settings/help"]').count()) === 1);
    ok("app: About threw nothing", errors.length === 0, errors.join(" | "));
    await context.close();
  }
  {
    const { context, page } = await open({ app: false });
    const text = await from(page, "/about");
    const keys = await page.locator('main a.key[data-tone="go"]').evaluateAll((all) => all.map((a) => `${a.textContent} ${a.getAttribute("href")}`));
    ok("browser, a stranger's About: Get started, top and foot, and a way in for somebody who has been", keys.length === 2 && keys.every((k) => k === "Get started /welcome#hello") && (await page.locator('main a[href="/signin"]').count()) === 1, keys.join(" | "));
    const [sold, named] = [DOLLARS.test(text), PREMIUM.test(text)];
    ok("browser, a stranger's About: the web's price, or not a word about Premium", sold === named, `${sold ? "a price" : "no price"}, ${named ? "Premium is named" : "Premium is not named"}`);
    ok("browser, a stranger's About: no other product named", !NEVER.test(text), text.match(NEVER)?.[0] ?? "");
    ok("browser, About from Settings: no sign-up ask", !SIGNUP.test(await from(page, "/about?from=settings-help")));
    await context.close();
  }
}

// ---- browser (F8) -------------------------------------------------------------
if (want("browser")) {
  const { context, page } = await open({ app: true, ua: IPHONE });
  const BROWSERISH = /in your browser|browser tab|your browser gives|browser&apos;s own storage|your browser's own storage|in the app or (in )?your browser|phone and browser/i;
  for (const where of ["/privacy?from=settings-data", "/settings/account"]) {
    await page.goto(`${BASE}${where}`);
    await settle(page);
    const text = await mainText(page);
    const hit = text.match(BROWSERISH);
    ok(`app: ${where} says where data lives without a browser`, !hit, hit ? `"${text.slice(Math.max(0, hit.index - 50), hit.index + 30)}"` : "");
  }
  await context.close();
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
