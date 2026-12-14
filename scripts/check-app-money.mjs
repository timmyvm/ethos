/**
 * Money inside the iPhone app (plan P1, lib/app-money.ts; App Review
 * 3.1.1, 3.1.3): against a production build, with the shell stub
 * scripts/look-native.mjs uses (the app's user agent and a stand-in
 * `window.Capacitor`), and without it.
 *
 * In the app: the Premium sheet, opened from Today, Practice, the Log,
 * You, the boss and Settings, Plan, holds no price, no ladder, no "drops",
 * no code field and nothing "soon", and no tap in it reaches Stripe or
 * /api/redeem; You's plan card, the manage sheet and Settings' row say no
 * price and offer no card, receipts or Keep my plan in any plan state;
 * the month's price drop never opens; a return from Stripe neither syncs
 * nor celebrates; Terms says no price, before or after hydration, and
 * never flashes the ladder; /api/redeem refuses the shell's agent. On the
 * web every one of those is as it was.
 *
 * Run it on a build with checkout off and again on one with
 * NEXT_PUBLIC_CHECKOUT_OPEN=1 (the web's launch switch, STATE.md): it
 * tells the two apart from the web's Start, and the app's legs must pass
 * on both.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3124
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3124 node scripts/check-app-money.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { billingApiRoute, billingMode, json, resetPlan, seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3124";
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

/** What the app must never say about money: a price, the ladder, a drop, a code, soon, a card. */
const PRICED = /A\$|\$\s?\d|\d\.\d\d\b/;
const DROP = /\bdrop(s|ped)?\b(?! in value)/i;
const CODE = /\bcodes?\b/i;
const SOON = /\bsoon\b/i;
const PAYING = /Card and receipts|Update card|Receipts|Keep my plan|Stripe/;
/** Any request that would sell, bill or unlock outside the App Store. */
const OUTSIDE = /\/api\/billing\/(checkout|portal|resume)|\/api\/redeem|stripe\.(com|test)/;

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

async function open({ app, plan = "free", seen = null, w = 390, h = 844, watchMain = false }) {
  resetPlan(plan);
  billingMode.checkout = "account";
  const context = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: "light", serviceWorkers: "block",
    ...(app ? { userAgent: UA } : {}),
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/billing/**", billingApiRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.route(/stripe\.(com|test)/, (route) => route.fulfill({ status: 200, body: "stripe" }));
  await context.addInitScript(seed, { theme: "light", session, seen });
  if (app) {
    await context.addInitScript(() => {
      // What the shell injects before the page's first script.
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
    });
  }
  if (watchMain) {
    // Every text main ever held, from the first parse: a ladder drawn for
    // one frame and taken away again is still caught.
    await context.addInitScript(() => {
      window.__everSaid = "";
      const look = () => {
        const m = document.querySelector("main");
        if (m) window.__everSaid += `\n${m.textContent}`;
      };
      new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true });
    });
  }
  const page = await context.newPage();
  const errors = [];
  const outside = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  page.on("request", (r) => {
    if (OUTSIDE.test(r.url())) outside.push(new URL(r.url()).pathname);
  });
  return { context, page, errors, outside };
}

const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 15000 }).catch(() => {});
  await sleep(700);
};

/** Everything a person or a screen reader is given inside `sel`: its text and its labels. */
const said = (page, sel) =>
  page.evaluate((s) => {
    const root = document.querySelector(s);
    if (!root) return null;
    const labels = [...root.querySelectorAll("[aria-label],[aria-valuetext],[title],[placeholder]")].map((n) =>
      ["aria-label", "aria-valuetext", "title", "placeholder"].map((a) => n.getAttribute(a) ?? "").join(" ")
    );
    return `${root.textContent ?? ""}\n${labels.join("\n")}`.replace(/\s+/g, " ");
  }, sel);

const SHEET = '[role="dialog"][aria-label="Premium"]';

// ---------------------------------------------------------------------------
// The Premium sheet from every opener

/** Each surface that opens the sheet, and how: its own `?paywall=1`, or Settings, Plan's See Premium. */
const OPENERS = [
  ["Today", "/?paywall=1"],
  ["Practice", "/games?paywall=1"],
  ["Log", "/history?paywall=1"],
  ["You", "/you?paywall=1"],
  ["the boss", "/boss?paywall=1"],
  ["Settings, Plan", "/settings/plan", async (page) => page.getByRole("link", { name: "See Premium" }).click()],
];

let checkoutOpen = null;
for (const app of [true, false]) {
  const shell = app ? "app" : "web";
  for (const [name, path, walk] of OPENERS) {
    const { context, page, errors, outside } = await open({ app });
    await page.goto(`${BASE}${path}`);
    await settle(page);
    if (walk) await walk(page);
    const up = await page.waitForSelector(SHEET, { timeout: 12000 }).then(() => true, () => false);
    ok(`${shell}, ${name}: the Premium sheet opens`, up);
    if (!up) {
      await context.close();
      continue;
    }
    await sleep(900);
    const text = (await said(page, SHEET)) ?? "";
    const stair = await page.locator(`${SHEET} .stair`).count();
    const field = await page.locator(`${SHEET} input`).count();
    if (app) {
      ok(`${shell}, ${name}: no price, no ladder and no drop`, !PRICED.test(text) && !DROP.test(text) && stair === 0, text.slice(0, 140));
      ok(`${shell}, ${name}: no code and nothing soon`, !CODE.test(text) && !SOON.test(text) && field === 0);
      ok(`${shell}, ${name}: says this version sells nothing`, text.includes("Premium can't be bought in this version of the app."));
      const taps = (await page.locator(`${SHEET} button, ${SHEET} a`).allInnerTexts()).map((t) => t.trim()).filter(Boolean);
      ok(`${shell}, ${name}: its one tap is Done`, taps.join("|") === "Done", taps.join("|"));
      // Every other tap the sheet offers, in turn: none may reach Stripe or the code.
      for (const t of taps.filter((t) => t !== "Done" && t !== "Not yet")) {
        await page.locator(`${SHEET} button, ${SHEET} a`).filter({ hasText: t }).first().click({ timeout: 3000 }).catch(() => {});
        await sleep(900);
      }
      ok(`${shell}, ${name}: nothing went to Stripe or the code`, outside.length === 0, outside.join(", "));
      const done = page.locator(`${SHEET} button`, { hasText: /^Done$/ });
      const closes = (await done.count()) === 1 && (await done.click().then(() => true, () => false));
      const gone = closes && (await page.waitForSelector(SHEET, { state: "detached", timeout: 5000 }).then(() => true, () => false));
      ok(`${shell}, ${name}: Done closes it`, gone);
    } else {
      ok(`${shell}, ${name}: the ladder is there`, /A\$\s?12\.99/.test(text) && /price drops/.test(text) && stair === 1, text.slice(0, 120));
      if (name === "You") {
        await page.locator(`${SHEET} button`, { hasText: /^Start at/ }).click();
        await sleep(1200);
        const code = await page.locator(`${SHEET} #premium-code`).count();
        const asked = outside.some((p) => p.endsWith("/checkout"));
        checkoutOpen = asked;
        ok(
          `${shell}: Start ${asked ? "asks Checkout (checkout on)" : "opens the code (checkout off)"}`,
          asked ? code === 0 : code === 1 && /Checkout opens soon/.test((await said(page, SHEET)) ?? "")
        );
      }
    }
    ok(`${shell}, ${name}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}
console.log(`(this build: checkout ${checkoutOpen ? "on" : "off"})`);

// The app's sheet on the smallest phone: the line and Done both on the screen.
{
  const { context, page } = await open({ app: true, w: 320, h: 568 });
  await page.goto(`${BASE}/you?paywall=1`);
  await settle(page);
  await page.waitForSelector(SHEET, { timeout: 12000 });
  await sleep(900);
  const box = (sel) => page.locator(`${SHEET} ${sel}`).boundingBox({ timeout: 3000 }).catch(() => null);
  const done = await box('[data-look="paywall-done"]');
  const line = await box('[data-look="paywall-app-line"]');
  ok("app 320x568: the line and Done are whole on the screen", !!done && !!line && done.y + done.height <= 568 && line.y >= 0, JSON.stringify({ done, line }));
  ok("app 320x568: Done is 48 tall", !!done && done.height >= 48);
  await context.close();
}

// ---------------------------------------------------------------------------
// The plan: You's card, the manage sheet, Settings' row, in every state

const PLANS = ["active3", "floor", "ending", "pastdue", "pastdueending", "unpaid", "unpaidending", "incomplete"];
const CANCELS = new Set(["active3", "floor", "pastdue", "unpaid"]);
const MANAGE = '[role="dialog"][aria-label="Manage plan"]';
for (const plan of PLANS) {
  {
    const { context, page, errors, outside } = await open({ app: true, plan });
    await page.goto(`${BASE}/you`);
    await settle(page);
    const card = page.locator('[data-look="plan-card"]');
    const has = (await card.count()) === 1;
    ok(`app, ${plan}: You draws the plan card`, has);
    if (has) {
      const text = (await said(page, '[data-look="plan-card"]')) ?? "";
      const stair = await card.locator(".stair").count();
      ok(`app, ${plan}: the card says no price, ladder month, drop or card`, !PRICED.test(text) && !DROP.test(text) && !/Month \d/.test(text) && !/\bcard\b/i.test(text) && stair === 0, text.slice(0, 160));
      await card.click({ timeout: 3000 }).catch(() => {});
      const up = await page.waitForSelector(MANAGE, { timeout: 6000 }).then(() => true, () => false);
      ok(`app, ${plan}: the manage sheet opens`, up);
      await sleep(700);
      const sheet = (await said(page, MANAGE)) ?? "";
      ok(`app, ${plan}: the sheet says no price and offers nothing that pays`, !PRICED.test(sheet) && !PAYING.test(sheet) && !/\bcard\b/i.test(sheet) && (await page.locator(`${MANAGE} .stair`).count()) === 0, sheet.slice(0, 160));
      const cancel = page.locator(`${MANAGE} [data-look="cancel-plan"]`);
      ok(`app, ${plan}: Cancel plan ${CANCELS.has(plan) ? "stays" : "has nothing to cancel"}`, (await cancel.count()) === (CANCELS.has(plan) ? 1 : 0));
      if (CANCELS.has(plan) && (await cancel.count())) {
        await cancel.click();
        await sleep(600);
        const confirm = (await said(page, MANAGE)) ?? "";
        ok(`app, ${plan}: the confirm says no price`, /Cancel your plan\?/.test(confirm) && !PRICED.test(confirm), confirm.slice(0, 160));
        await page.locator(`${MANAGE} button`, { hasText: /^Cancel plan$/ }).last().click({ timeout: 3000 }).catch(() => {});
        await sleep(500);
        const beat = (await said(page, MANAGE)) ?? "";
        ok(`app, ${plan}: the cancel's answer says no price`, /Cancelled/.test(beat) && !PRICED.test(beat), beat.slice(0, 160));
      }
    }
    ok(`app, ${plan}: nothing went to Stripe`, outside.length === 0, outside.join(", "));
    ok(`app, ${plan}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  {
    const { context, page } = await open({ app: true, plan });
    await page.goto(`${BASE}/settings/plan`);
    await settle(page);
    const row = page.locator('[data-look="manage-plan"]');
    const text = (await row.count()) ? await row.innerText() : "";
    ok(`app, ${plan}: Settings' row says no price`, !!text && !PRICED.test(text) && !/Month \d/.test(text) && !/\bcard\b/i.test(text), text.replace(/\s+/g, " "));
    await context.close();
  }
}
// The web keeps its board.
{
  const { context, page } = await open({ app: false, plan: "active3" });
  await page.goto(`${BASE}/you`);
  await settle(page);
  const text = (await said(page, '[data-look="plan-card"]')) ?? "";
  ok("web, active3: the card keeps its prices and stair", /A\$/.test(text) && (await page.locator('[data-look="plan-card"] .stair').count()) === 1, text.slice(0, 100));
  await page.locator('[data-look="plan-card"]').click({ timeout: 3000 }).catch(() => {});
  await page.waitForSelector(MANAGE, { timeout: 6000 }).catch(() => {});
  await sleep(600);
  ok("web, active3: the sheet keeps Card and receipts", /Card and receipts/.test((await said(page, MANAGE)) ?? ""));
  await context.close();
}

// ---------------------------------------------------------------------------
// The month's price drop, and a return from Stripe

for (const app of [true, false]) {
  const shell = app ? "app" : "web";
  for (const path of ["/", "/you"]) {
    const { context, page } = await open({ app, plan: "drop4", seen: 3 });
    await page.goto(`${BASE}${path}`);
    await settle(page);
    await sleep(1500);
    const text = await page.evaluate(() => document.body.textContent ?? "");
    const dropped = /Your price dropped/.test(text);
    ok(`${shell}, ${path === "/" ? "Today" : "You"}: the month's price drop ${app ? "never opens" : "opens"}`, app ? !dropped : dropped);
    await context.close();
  }
  {
    const { context, page } = await open({ app, plan: "month1" });
    const syncs = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/billing/sync")) syncs.push(r.url());
    });
    await page.goto(`${BASE}/you?checkout=done`);
    await settle(page);
    await sleep(1500);
    const text = await page.evaluate(() => document.body.textContent ?? "");
    const left = await page.evaluate(() => location.search);
    if (app) {
      ok(`${shell}: a Stripe return neither syncs nor celebrates`, syncs.length === 0 && !/Premium is on\. This is your first step\./.test(text), `${syncs.length} syncs`);
      ok(`${shell}: the return's flag leaves the address`, !/checkout=/.test(left), left);
    } else {
      ok(`${shell}: a Stripe return syncs once`, syncs.length === 1, `${syncs.length} syncs`);
    }
    await context.close();
  }
}

// ---------------------------------------------------------------------------
// Terms

{
  const html = await (await fetch(`${BASE}/terms`)).text();
  ok("terms: the server's HTML holds no price and no drop", !/A\$/.test(html) && !/price drops/.test(html), (html.match(/A\$[\d.]+|price drops/) ?? [""])[0]);
  ok("terms: the server's HTML keeps the section and the free loop", /Premium and billing/.test(html) && /The core loop is free\./.test(html));
}
for (const app of [true, false]) {
  const shell = app ? "app" : "web";
  const { context, page, errors } = await open({ app, watchMain: true });
  await page.goto(`${BASE}/terms`);
  await settle(page);
  const where = await page.getAttribute("[data-terms-billing]", "data-terms-billing", { timeout: 3000 }).catch(() => null);
  const main = (await said(page, "main")) ?? "";
  const ever = await page.evaluate(() => window.__everSaid ?? "");
  if (app) {
    ok(`${shell}, terms: drawn for the app`, where === "app", where);
    ok(`${shell}, terms: no price or drop after hydration`, !PRICED.test(main) && !/price drops/.test(main), (main.match(/A\$[\d.]+|price drops/) ?? [""])[0]);
    ok(`${shell}, terms: the ladder never showed, not for a frame`, !/A\$/.test(ever) && !/price drops/.test(ever));
    ok(`${shell}, terms: says this version sells nothing`, main.includes("Premium can't be bought in this version of the app."));
  } else {
    ok(`${shell}, terms: drawn for the web`, where === "web", where);
    ok(`${shell}, terms: the ladder and its terms are there`, /A\$12\.99/.test(main) && /A\$6\.99/.test(main) && /price drops each month/.test(main) && /Stripe charges your card/.test(main));
  }
  ok(`${shell}, terms: coins, stars, streaks and scores are never for sale`, /never for sale/.test(main));
  ok(`${shell}, terms: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---------------------------------------------------------------------------
// /api/redeem refuses the shell, before anything else

{
  const post = (agent) =>
    fetch(`${BASE}/api/redeem`, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": agent, authorization: "Bearer tok_none" },
      body: JSON.stringify({ code: "anything" }),
    });
  const fromApp = await post(UA);
  const body = await fromApp.json().catch(() => ({}));
  ok("redeem: the app's agent is refused, 403", fromApp.status === 403 && /can't be used in the app/.test(body.error ?? ""), `${fromApp.status} ${body.error}`);
  const fromWeb = await post("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1");
  ok("redeem: a browser reaches the session check, 401", fromWeb.status === 401, String(fromWeb.status));
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
