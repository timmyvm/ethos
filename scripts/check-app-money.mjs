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
 * Those legs run on the stand-in bridge with no plugin behind it: a build
 * without the App Store's purchase (5.1 and 7 on TestFlight), whose sheet
 * says "Premium can't be bought in this version of the app." The App
 * Store's legs (plan C1) add capgo's NativePurchases to the bridge, priced
 * "US$9.99" by a fake StoreKit so the price on screen is provably
 * StoreKit's and never lib/pricing.ts's, and answer
 * /api/billing/apple/verify per leg: the sheet's disclosures (3.1.2: the
 * name and length, the price as its largest figure, the renewal, Restore,
 * the Terms of Use and Privacy), four benefits in the app and five on the
 * web, a purchase verified before it is finished, an unlocked account's
 * "You're in", the plan on another account named masked, Restore with
 * nothing to restore, the 320x568 fit, Terms' App Store section, Settings'
 * Restore purchases, and an App Store plan on You, the manage sheet and
 * Settings in each of Apple's states.
 *
 * Run it on a build with checkout off and again on one with
 * NEXT_PUBLIC_CHECKOUT_OPEN=1 (the web's launch switch, STATE.md): it
 * tells the two apart from the web's Start, and the app's legs must pass
 * on both.
 *
 * The golden (paywall v2 plan, WP4): with NEXT_PUBLIC_APP_PAYWALL_V2
 * unset, the App Store sheet must be v1's byte for byte. Its normalised
 * outerHTML in each of v1's twelve states, at 320x568 and 390x844, is
 * held against scripts/golden/paywall-app-v1/, and so is the ready state
 * with an introductory offer on the product (v1 ignores it).
 * GOLDEN_WRITE=1 captures the files again instead of comparing.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3124
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3124 node scripts/check-app-money.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { billingApiRoute, billingMode, json, profile, resetPlan, seed, session, supabaseRoute } from "./look-fixtures.mjs";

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

async function open({ app, plan = "free", seen = null, w = 390, h = 844, watchMain = false, store = null, anon = false }) {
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
  // A Supabase account id is a UUID, which StoreKit's appAccountToken must be; the fixtures' is "u1".
  await context.addInitScript(seed, { theme: "light", session: anon ? ANON_SESSION : store ? STORE_SESSION : session, seen });
  if (app && !store) {
    await context.addInitScript(() => {
      // What the shell injects before the page's first script.
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
    });
  }
  if (app && store) await withStore(context, store);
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
const STORE_SESSION = { ...session, user: { ...session.user, id: "6f1d2c3a-0b4e-4f5a-9c8d-7e6f5a4b3c2d" } };
/**
 * A guest's anonymous session (`open({ anon: true })`) whose email account
 * is on its way (`new_email`), so the account gate lets it in
 * (lib/account-gate.ts) and there is still no account a plan can bind to:
 * Subscribe asks for one.
 */
const ANON_SESSION = { ...STORE_SESSION, user: { ...STORE_SESSION.user, email: "", is_anonymous: true, new_email: "guest@example.com" } };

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
// The App Store's sheet (plan C1): capgo's plugin on the bridge, StoreKit faked

const DAY = 86_400_000;
const isoIn = (d) => new Date(Date.now() + d * DAY).toISOString();
/** App Store rows as migration 0042 keeps them, by Apple's state. */
const APPLE_ROWS = {
  renews: { status: 1, expires_at: isoIn(21), grace_until: null, auto_renew: true, billing_retry: false, revoked_at: null },
  ending: { status: 1, expires_at: isoIn(21), grace_until: null, auto_renew: false, billing_retry: false, revoked_at: null },
  grace: { status: 4, expires_at: isoIn(-2), grace_until: isoIn(14), auto_renew: true, billing_retry: true, revoked_at: null },
  retry: { status: 3, expires_at: isoIn(-20), grace_until: isoIn(-4), auto_renew: true, billing_retry: true, revoked_at: null },
  ended: { status: 2, expires_at: isoIn(-9), grace_until: null, auto_renew: false, billing_retry: false, revoked_at: null },
};

/**
 * The shell's bridge with capgo's NativePurchases on it (its methods as
 * capacitor's PluginHeaders list them), a fake StoreKit behind it that
 * records every call, and the server's App Store routes. `store`:
 * `{ verify: "ok" | "other" | "down", purchase: "ok" | "pending", owned: bool, apple: state | null }`.
 *
 * Modes added for the v1 golden (paywall v2 plan, WP4), each off unless a
 * leg names it, so every leg above draws what it always drew:
 *   - `products`: "ok" (the default), "none" (StoreKit knows no such
 *     product) or "hang" (it never answers: the sheet stays loading);
 *   - `intro`: null (the default, as StoreKit answers today), or an
 *     introductory offer on the product: "trial" (a free week, eligible),
 *     "used" (the same week, ineligible) or "unknown" (eligibility 0);
 *   - `purchase`: also "fail" (StoreKit refuses with its own error);
 *   - `verify`: also "testOnly" (422, a sandbox purchase on an account not
 *     meant to test with);
 *   - `restore`: "ok" (the default) or "hang" (Apple's sync never answers:
 *     the sheet stays restoring).
 */
async function withStore(context, store) {
  await context.addInitScript((store) => {
    const methods = ["getProducts", "purchaseProduct", "finishTransaction", "getPurchases", "restorePurchases", "manageSubscriptions", "getUnfinishedTransactions", "removeListener"];
    const np = (window.__np = { calls: [], listeners: {} });
    window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
    window.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => "ios",
      Plugins: {},
      PluginHeaders: [{ name: "NativePurchases", methods: [...methods.map((name) => ({ name, rtype: "promise" })), { name: "addListener", rtype: "callback" }] }],
      nativePromise(plugin, method, options) {
        np.calls.push({ plugin, method, options: JSON.parse(JSON.stringify(options ?? {})), t: performance.now() });
        if (plugin !== "NativePurchases") return Promise.reject({ code: "UNIMPLEMENTED", message: "not in this stub" });
        const tx = { transactionId: "2000000999000002", productIdentifier: "com.speakethos.app.premium.monthly", purchaseDate: new Date().toISOString(), jwsRepresentation: "eyJ.check.jws", willCancel: false };
        if (method === "getProducts") {
          if (store.products === "hang") return new Promise(() => {});
          if (store.products === "none") return Promise.resolve({ products: [] });
          // capgo's iOS mapping of a StoreKit introductory offer (Product+CapacitorPurchasesPlugin.swift): a free week.
          const week = { identifier: "", type: 0, price: 0, priceString: "US$0.00", currencySymbol: "$", currencyCode: "USD", paymentMode: 0, numberOfPeriods: 1, subscriptionPeriod: { numberOfUnits: 1, unit: 1, unitString: "week" } };
          const intro = { trial: [week, 2], used: [week, 1], unknown: [week, 0] }[store.intro];
          return Promise.resolve({ products: [{ identifier: "com.speakethos.app.premium.monthly", title: "Ethos Premium", description: "", price: 9.99, priceString: "US$9.99", currencyCode: "USD", currencySymbol: "$", subscriptionPeriod: { numberOfUnits: 1, unit: 2 }, discounts: [], introductoryPrice: null, ...(intro ? { introductoryPrice: intro[0], introEligibility: intro[1] } : {}) }] });
        }
        if (method === "purchaseProduct") {
          if (store.purchase === "pending") return Promise.reject({ message: "Transaction pending" });
          if (store.purchase === "fail") return Promise.reject({ message: "The App Store is unavailable" });
          return new Promise((r) => setTimeout(() => r({ ...tx, appAccountToken: options.appAccountToken, needsFinish: true }), 200));
        }
        if (method === "restorePurchases" && store.restore === "hang") return new Promise(() => {});
        if (method === "getPurchases") return Promise.resolve({ purchases: store.owned ? [tx] : [] });
        if (method === "getUnfinishedTransactions") return Promise.resolve({ transactions: [] });
        return Promise.resolve({});
      },
      nativeCallback(plugin, method, options, cb) {
        np.calls.push({ plugin, method, options: JSON.parse(JSON.stringify(options ?? {})), t: performance.now() });
        if (method === "addListener") np.listeners[options.eventName] = cb;
        return String(np.calls.length);
      },
    };
  }, store);
  await appleRoutes(context, store);
}

/** The server's App Store side: verify per leg, and the account's App Store row and profile for `store.apple`. Registered after the fixtures' routes, so these answer first. */
async function appleRoutes(context, store) {
  await context.route("**/api/billing/apple/verify", (route) => {
    const v = store.verify ?? "ok";
    if (v === "other") return route.fulfill(json({ error: "This plan is on another Ethos account, t•••@gmail.com.", otherAccount: "t•••@gmail.com" }, 409));
    if (v === "down") return route.fulfill(json({ error: "Ethos couldn't confirm the purchase yet. It's kept, and checked again when Ethos next opens." }, 503));
    if (v === "testOnly") return route.fulfill(json({ error: "Test purchases unlock Premium on test accounts only.", testOnly: true }, 422));
    return route.fulfill(json({ premium: true, plan: { status: 1, expiresAt: isoIn(30), graceUntil: null, autoRenew: true, environment: "Sandbox" } }));
  });
  await context.route("http://supabase.local/rest/v1/apple_subscriptions**", (route) =>
    route.fulfill(json(store.apple ? [{ original_transaction_id: "2000000999000001", product_id: "com.speakethos.app.premium.monthly", environment: "Sandbox", updated_at: isoIn(-1), ...APPLE_ROWS[store.apple] }] : []))
  );
  if (store.apple) {
    const on = ["renews", "ending", "grace"].includes(store.apple);
    await context.route("http://supabase.local/rest/v1/profiles**", (route) => {
      const single = /vnd\.pgrst\.object/.test(route.request().headers()["accept"] ?? "");
      const p = { ...profile, premium: on, premium_until: on ? isoIn(24) : null, premium_source: on ? "apple" : null };
      return route.fulfill(json(single ? p : [p]));
    });
  }
}

const npCalls = (page, method) => page.evaluate((m) => window.__np.calls.filter((c) => c.plugin === "NativePurchases" && (!m || c.method === m)), method);
const EULA = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
const openSheet = async (page, path = "/you?paywall=1") => {
  await page.goto(`${BASE}${path}`);
  await settle(page);
  const up = await page.waitForSelector(SHEET, { timeout: 12000 }).then(() => true, () => false);
  await sleep(900);
  return up;
};
const verifies = (page) => {
  const seen = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/billing/apple/verify")) seen.push({ t: Date.now(), body: r.postData() });
  });
  return seen;
};

// The sheet from every opener: the disclosures, StoreKit's price, nothing outside the App Store.
for (const [name, path, walk] of OPENERS) {
  const { context, page, errors, outside } = await open({ app: true, store: {} });
  await page.goto(`${BASE}${path}`);
  await settle(page);
  if (walk) await walk(page);
  const up = await page.waitForSelector(SHEET, { timeout: 12000 }).then(() => true, () => false);
  ok(`store, ${name}: the Premium sheet opens`, up);
  if (!up) {
    await context.close();
    continue;
  }
  await sleep(1100);
  const text = (await said(page, SHEET)) ?? "";
  ok(`store, ${name}: StoreKit's price, never ours`, text.includes("US$9.99") && !/A\$/.test(text) && (await page.locator(`${SHEET} .stair`).count()) === 0, text.slice(0, 160));
  ok(`store, ${name}: the name and length, the renewal and who bills it`, text.includes("Ethos Premium, monthly") && text.includes("Renews monthly at US$9.99 until you cancel. Billed to your Apple Account."));
  ok(`store, ${name}: no code, nothing soon, no drop`, !CODE.test(text) && !SOON.test(text) && !DROP.test(text) && (await page.locator(`${SHEET} input`).count()) === 0);
  const taps = (await page.locator(`${SHEET} button, ${SHEET} a`).allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  ok(`store, ${name}: Subscribe, Restore, Terms of Use, Privacy and Not yet`, ["Subscribe", "Restore", "Terms of Use", "Privacy", "Not yet"].every((t) => taps.includes(t)), taps.join("|"));
  if (name === "You") {
    const eula = await page.locator(`${SHEET} a`, { hasText: "Terms of Use" }).getAttribute("href");
    const privacy = await page.locator(`${SHEET} a`, { hasText: /^Privacy$/ }).getAttribute("href");
    ok("store: the Terms of Use are Apple's standard licence, and Privacy is ours", eula === EULA && privacy === "/privacy", `${eula} ${privacy}`);
    const rows = await page.locator(`${SHEET} ul li`).allInnerTexts();
    ok("store: four benefits in the app, and none of them video", rows.length === 4 && !rows.some((r) => /video/i.test(r)), rows.join(" | "));
    // The price is the sheet's largest figure (3.1.2).
    const sizes = await page.evaluate((sel) => {
      const price = document.querySelector(`${sel} [data-look="paywall-price"] span`);
      const px = (el) => parseFloat(getComputedStyle(el).fontSize);
      const others = [...document.querySelectorAll(`${sel} *`)].filter((el) => el !== price && el.childElementCount === 0 && /\$/.test(el.textContent ?? ""));
      return { price: price ? px(price) : 0, others: others.map(px) };
    }, SHEET);
    ok("store: the price is the largest price on the sheet", sizes.price >= 30 && sizes.others.every((s) => s < sizes.price), JSON.stringify(sizes));
    ok("store: nothing restored or bought on opening", (await npCalls(page, "restorePurchases")).length === 0 && (await npCalls(page, "purchaseProduct")).length === 0);
  }
  ok(`store, ${name}: nothing went to Stripe or the code`, outside.length === 0, outside.join(", "));
  ok(`store, ${name}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// The web keeps five benefits, video among them.
{
  const { context, page } = await open({ app: false });
  await openSheet(page);
  const rows = await page.locator(`${SHEET} ul li`).allInnerTexts();
  ok("web: five benefits, Presence on video among them", rows.length === 5 && rows.some((r) => /Presence on video/.test(r)), rows.join(" | "));
  await context.close();
}

// Subscribe: StoreKit, then the server, then finish; then "You're in".
{
  const { context, page, errors, outside } = await open({ app: true, store: {} });
  const seen = verifies(page);
  await openSheet(page);
  await page.locator(`${SHEET} [data-look="paywall-subscribe"]`).click();
  const inside = await page.waitForSelector(`${SHEET} [data-look="paywall-youre-in"]`, { timeout: 8000 }).then(() => true, () => false);
  ok("store, Subscribe: You're in", inside && /You're in/.test((await said(page, SHEET)) ?? ""));
  const buys = await npCalls(page, "purchaseProduct");
  const fin = await npCalls(page, "finishTransaction");
  ok("store, Subscribe: bought for the account's id, the plugin left to finish nothing", buys.length === 1 && /^[0-9a-f-]{36}$/.test(buys[0].options.appAccountToken ?? "") && buys[0].options.autoAcknowledgePurchases === false, JSON.stringify(buys[0]?.options));
  ok("store, Subscribe: verified, then finished", seen.length === 1 && fin.length === 1 && fin[0].options.transactionId === "2000000999000002" && JSON.parse(seen[0].body).transactions[0] === "eyJ.check.jws", `${seen.length} verifies, ${fin.length} finishes`);
  ok("store, Subscribe: nothing outside the App Store", outside.length === 0, outside.join(", "));
  ok("store, Subscribe: no page errors", errors.length === 0, errors.join(" | "));
  await context.close();
}

// The server couldn't confirm it: kept, not finished, and said.
{
  const { context, page } = await open({ app: true, store: { verify: "down" } });
  await openSheet(page);
  await page.locator(`${SHEET} [data-look="paywall-subscribe"]`).click();
  await page.waitForSelector(`${SHEET} [data-look="paywall-store-line"]`, { timeout: 8000 }).catch(() => {});
  const line = (await page.locator(`${SHEET} [data-look="paywall-store-line"]`).innerText().catch(() => "")) ?? "";
  ok("store, verify down: kept and said, never finished", /checked again when Ethos next opens/.test(line) && (await npCalls(page, "finishTransaction")).length === 0, line);
  await context.close();
}

// The plan is another Ethos account's: named, masked, with the way to it.
{
  const { context, page } = await open({ app: true, store: { verify: "other" } });
  await openSheet(page);
  await page.locator(`${SHEET} [data-look="paywall-subscribe"]`).click();
  const shown = await page.waitForSelector(`${SHEET} [data-look="paywall-other"]`, { timeout: 8000 }).then(() => true, () => false);
  const text = (await said(page, SHEET)) ?? "";
  ok("store, 409: names the account that holds the plan, masked", shown && text.includes("This plan is on another Ethos account, t•••@gmail.com."), text.slice(0, 200));
  ok("store, 409: Sign in to it and Not now", (await page.locator(`${SHEET} a`, { hasText: "Sign in to it" }).count()) === 1 && (await page.locator(`${SHEET} button`, { hasText: "Not now" }).count()) === 1);
  ok("store, 409: kept unfinished", (await npCalls(page, "finishTransaction")).length === 0);
  await context.close();
}

// Restore with nothing on the Apple Account.
{
  const { context, page } = await open({ app: true, store: { owned: false } });
  await openSheet(page);
  await page.locator(`${SHEET} button`, { hasText: /^Restore$/ }).click();
  await page.waitForSelector(`${SHEET} [data-look="paywall-store-line"]`, { timeout: 8000 }).catch(() => {});
  const line = (await page.locator(`${SHEET} [data-look="paywall-store-line"]`).innerText().catch(() => "")) ?? "";
  ok("store, Restore with nothing: says so", line === "No App Store plan is running on this Apple Account.", line);
  ok("store, Restore: Apple asked, from the tap", (await npCalls(page, "restorePurchases")).length === 1);
  await context.close();
}

// An account already unlocked: You're in, and no Subscribe (3.1.2(b)).
{
  const { context, page } = await open({ app: true, plan: "code", store: {} });
  await openSheet(page);
  const text = (await said(page, SHEET)) ?? "";
  ok("store, unlocked: You're in and no Subscribe", /You're in/.test(text) && (await page.locator(`${SHEET} [data-look="paywall-subscribe"]`).count()) === 0, text.slice(0, 160));
  await context.close();
}

// The smallest phone: the price, Subscribe and the row under it on one screen.
for (const [w, h] of [[320, 568], [375, 667], [430, 932]]) {
  const { context, page } = await open({ app: true, w, h, store: {} });
  await openSheet(page);
  const box = (sel) => page.locator(`${SHEET} ${sel}`).first().boundingBox({ timeout: 3000 }).catch(() => null);
  const price = await box('[data-look="paywall-price"]');
  const sub = await box('[data-look="paywall-subscribe"]');
  const links = await box('[data-look="paywall-links"]');
  const whole = (b) => !!b && b.y >= 0 && b.y + b.height <= h;
  ok(`store ${w}x${h}: the price, Subscribe and the link row on the first screen`, whole(price) && whole(sub) && whole(links), JSON.stringify({ price, sub, links }));
  ok(`store ${w}x${h}: Subscribe is 48 tall and the link row one line`, !!sub && sub.height >= 48 && !!links && links.height <= 46, JSON.stringify({ sub: sub?.height, links: links?.height }));
  await context.close();
}

// Terms in the app: the App Store's section, Apple's licence, no price.
{
  const { context, page, errors } = await open({ app: true, store: {}, watchMain: true });
  await page.goto(`${BASE}/terms`);
  await settle(page);
  const kind = await page.getAttribute("[data-terms-billing]", "data-terms-store", { timeout: 3000 }).catch(() => null);
  const main = (await said(page, "main")) ?? "";
  const ever = await page.evaluate(() => window.__everSaid ?? "");
  ok("store, terms: the App Store's section", kind === "app-store" && /sold through the App Store/.test(main) && /cancel it with Apple/.test(main), kind);
  ok("store, terms: Apple's standard licence is linked", (await page.locator(`main a[href="${EULA}"]`).count()) === 1);
  ok("store, terms: no price, no drop, never the ladder", !PRICED.test(main) && !/price drops/.test(main) && !/A\$/.test(ever));
  ok("store, terms: no page errors", errors.length === 0, errors.join(" | "));
  await context.close();
}

// Settings, Plan: Restore purchases only where the App Store sells.
for (const store of [{ owned: true }, null]) {
  const { context, page } = await open({ app: true, store });
  await page.goto(`${BASE}/settings/plan`);
  await settle(page);
  const rows = await page.locator("main button").allInnerTexts();
  const has = rows.some((r) => /Restore purchases/.test(r));
  ok(`${store ? "store" : "app without the store"}, Settings, Plan: Restore purchases ${store ? "offered" : "not offered"}`, store ? has : !has, rows.join("|"));
  if (store && has) {
    await page.locator("main button", { hasText: "Restore purchases" }).click();
    await page.waitForSelector('[data-look="restore-line"]', { timeout: 8000 }).catch(() => {});
    const line = (await page.locator('[data-look="restore-line"]').innerText().catch(() => "")) ?? "";
    ok("store, Settings, Plan: Restore says what it found", line === "Premium is on this account.", line);
  }
  await context.close();
}

// An App Store plan on You, the manage sheet and Settings, in each of Apple's states.
for (const state of ["renews", "ending", "grace", "retry", "ended"]) {
  for (const app of [true, false]) {
    const where = app ? "store" : "web";
    const { context, page, errors, outside } = await open({ app, store: app ? { apple: state } : null });
    if (!app) await appleRoutes(context, { apple: state });
    await page.goto(`${BASE}/you`);
    await settle(page);
    const card = page.locator('[data-look="plan-card"]');
    if (state === "ended") {
      ok(`${where}, apple ${state}: no plan card`, (await card.count()) === 0);
    } else {
      const text = (await said(page, '[data-look="plan-card"]')) ?? "";
      const want = { renews: /Renews \d+ \w{3}.*Billed by Apple/, ending: /Premium until \d+ \w{3}.*Then the plan ends/, grace: /Payment declined.*while Apple retries/, retry: /Payment declined.*Update the payment method/ }[state];
      ok(`${where}, apple ${state}: You's card says it`, want.test(text) && !PRICED.test(text) && !/Month \d|\bcard\b/i.test(text) && (await card.locator(".stair").count()) === 0, text.slice(0, 160));
      await card.click();
      await page.waitForSelector(MANAGE, { timeout: 6000 }).catch(() => {});
      await sleep(700);
      const sheet = (await said(page, MANAGE)) ?? "";
      ok(`${where}, apple ${state}: the manage sheet offers Apple's sheet, never a cancel of ours`, /Manage subscription/.test(sheet) && (await page.locator(`${MANAGE} [data-look="cancel-plan"]`).count()) === 0 && !PAYING.test(sheet) && !PRICED.test(sheet), sheet.slice(0, 160));
      if (app) {
        await page.locator(`${MANAGE} button`, { hasText: "Manage subscription" }).click();
        await sleep(500);
        ok(`store, apple ${state}: Manage subscription opens Apple's sheet`, (await npCalls(page, "manageSubscriptions")).length === 1);
      }
      await page.goto(`${BASE}/settings/plan`);
      await settle(page);
      const row = (await page.locator('[data-look="manage-plan"]').innerText().catch(() => "")).replace(/\s+/g, " ");
      const rowWant = { renews: /Billed by Apple, renews/, ending: /Ends \d+/, grace: /Payment declined/, retry: /Payment declined/ }[state];
      ok(`${where}, apple ${state}: Settings' row`, rowWant.test(row) && !PRICED.test(row), row);
    }
    ok(`${where}, apple ${state}: nothing went to Stripe`, outside.length === 0, outside.join(", "));
    ok(`${where}, apple ${state}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

// ---------------------------------------------------------------------------
// The v1 App Store sheet, byte for byte (paywall v2 plan, WP4: the golden)
//
// Paywall v2 is built behind NEXT_PUBLIC_APP_PAYWALL_V2 (lib/app-money.ts
// `paywallV2Here`). With it unset, every shell must draw v1's sheet
// exactly as it was before any v2 work: this leg holds the sheet's
// normalised outerHTML in every state v1 has, at 320x568 (the head
// scrolls inside the body) and 390x844 (the head stands fixed), against
// scripts/golden/paywall-app-v1/, captured on the untouched base
// (1d9fcc49). Any change to the v1 sheet fails it, whatever it is.
// GOLDEN_WRITE=1 writes the files instead (each state captured twice, in
// two fresh pages, and refused unless both agree); only a change Timothy
// asked of v1 itself is a reason to write them again.

const GOLDEN_DIR = fileURLToPath(new URL("./golden/paywall-app-v1/", import.meta.url));
const GOLDEN_WRITE = process.env.GOLDEN_WRITE === "1";
const GOLDEN_SIZES = [[320, 568], [390, 844]];
const STORE_LINE = '[data-look="paywall-store-line"]';
/**
 * Every state v1's App Store sheet has (plan 3.4): what opens it, the tap
 * that reaches it, and what is on screen once it is there.
 */
const GOLDEN_STATES = [
  { name: "ready", open: { store: {} }, until: '[data-look="paywall-terms"]' },
  { name: "loading", open: { store: { products: "hang" } }, until: '[data-look="paywall-price"] span[aria-hidden]' },
  { name: "have", open: { plan: "code", store: {} }, until: '[data-look="paywall-done"]' },
  { name: "other", open: { store: { verify: "other" } }, tap: "subscribe", until: '[data-look="paywall-other"]' },
  { name: "noProduct", open: { store: { products: "none" } }, until: 'section [role="alert"]' },
  { name: "pending", open: { store: { purchase: "pending" } }, tap: "subscribe", until: STORE_LINE },
  { name: "kept", open: { store: { verify: "down" } }, tap: "subscribe", until: STORE_LINE },
  { name: "failed", open: { store: { purchase: "fail" } }, tap: "subscribe", until: `${STORE_LINE}[role="alert"]` },
  { name: "testOnly", open: { store: { verify: "testOnly" } }, tap: "subscribe", until: STORE_LINE },
  { name: "none", open: { store: { owned: false } }, tap: "restore", until: STORE_LINE },
  { name: "restoring", open: { store: { restore: "hang" } }, tap: "restore", until: '[data-look="paywall-links"] button[aria-busy="true"]' },
  { name: "needsAccount", open: { anon: true, store: {} }, tap: "subscribe", until: `a[href*="signup"]` },
];

/**
 * The sheet's outerHTML, made comparable: one tag a line, and React's
 * generated ids (useId) named by their order of appearance. Nothing else
 * is touched, classes and inline styles included, so a moved pixel in a
 * class or a measured height still fails.
 */
function normalise(html) {
  const ids = new Map();
  return `${html
    .replace(/«[^»]+»|:r[0-9a-z]+:/g, (id) => {
      if (!ids.has(id)) ids.set(id, `«id${ids.size}»`);
      return ids.get(id);
    })
    .replace(/></g, ">\n<")}\n`;
}

/**
 * The sheet in one state at one size, once nothing on it moves: fonts
 * loaded, and two reads 400ms apart agree. Each read is taken with the
 * body scrolled to its top. A state that grows the shelf also scrolls
 * the body to its end, smoothly, while the shelf glides taller; which of
 * the two finishes first is v1's own timing, and it decides the body's
 * `data-more`. At the top that attribute says only whether the body
 * overflows, which the layout alone decides.
 */
async function goldenShot(state, w, h) {
  const { context, page, errors } = await open({ app: true, w, h, ...state.open });
  try {
    if (!(await openSheet(page))) return { html: null, errors };
    if (state.tap) {
      await page.waitForSelector(`${SHEET} [data-look="paywall-terms"]`, { timeout: 8000 }).catch(() => {});
      const tap = state.tap === "subscribe" ? page.locator(`${SHEET} [data-look="paywall-subscribe"]`) : page.locator(`${SHEET} button`, { hasText: /^Restore$/ });
      await tap.click({ timeout: 5000 });
    }
    const reached = await page.waitForSelector(`${SHEET} ${state.until}`, { timeout: 8000 }).then(() => true, () => false);
    if (!reached) return { html: null, errors };
    await page.evaluate(() => document.fonts.ready);
    await sleep(1200);
    const read = async () => {
      await page.locator(`${SHEET} .paywall-scroll`).evaluate((el) => (el.scrollTop = 0)).catch(() => {});
      await sleep(400);
      return page.locator(SHEET).evaluate((el) => el.outerHTML);
    };
    let last = await read();
    for (let i = 0; i < 10; i++) {
      const next = await read();
      if (next === last) return { html: normalise(next), errors };
      last = next;
    }
    return { html: null, errors, unsettled: true };
  } finally {
    await context.close();
  }
}

/** Where two captures first part: the line, and both versions of it. */
function firstDifference(a, b) {
  const x = a.split("\n");
  const y = b.split("\n");
  const i = x.findIndex((line, n) => line !== y[n]);
  const at = i === -1 ? x.length : i;
  return `line ${at + 1}: golden ${JSON.stringify((x[at] ?? "").slice(0, 160))}, now ${JSON.stringify((y[at] ?? "").slice(0, 160))}`;
}

const goldenFile = (name, w, h) => join(GOLDEN_DIR, `${name}-${w}x${h}.html`);
const golden = new Map();
if (GOLDEN_WRITE) mkdirSync(GOLDEN_DIR, { recursive: true });
for (const state of GOLDEN_STATES) {
  for (const [w, h] of GOLDEN_SIZES) {
    const label = `golden, v1 ${state.name} ${w}x${h}`;
    const shot = await goldenShot(state, w, h);
    if (!shot.html) {
      ok(`${label}: reached and settled`, false, shot.unsettled ? "still moving after 4s" : `never showed ${state.until}`);
      continue;
    }
    ok(`${label}: no page errors`, shot.errors.length === 0, shot.errors.join(" | "));
    golden.set(`${state.name}-${w}x${h}`, shot.html);
    if (GOLDEN_WRITE) {
      const again = await goldenShot(state, w, h);
      const same = again.html === shot.html;
      ok(`${label}: two captures agree`, same, same ? "" : again.html ? firstDifference(shot.html, again.html) : "the second never settled");
      if (same) writeFileSync(goldenFile(state.name, w, h), shot.html);
      continue;
    }
    const want = existsSync(goldenFile(state.name, w, h)) ? readFileSync(goldenFile(state.name, w, h), "utf8") : null;
    ok(`${label}: byte for byte the golden`, want === shot.html, want === null ? "no golden file" : want === shot.html ? "" : firstDifference(want, shot.html));
  }
}

// v1 ignores an introductory offer: a free week on the product, the
// account eligible, and the sheet is the ready golden, with no trial word.
for (const [w, h] of GOLDEN_SIZES) {
  const label = `golden, v1 with an intro offer ${w}x${h}`;
  const shot = await goldenShot({ name: "intro", open: { store: { intro: "trial" } }, until: '[data-look="paywall-terms"]' }, w, h);
  // Against the file, or in write mode against this run's ready capture.
  const file = goldenFile("ready", w, h);
  const want = GOLDEN_WRITE ? golden.get(`ready-${w}x${h}`) ?? null : existsSync(file) ? readFileSync(file, "utf8") : null;
  ok(`${label}: the ready golden, byte for byte`, !!shot.html && want === shot.html, !shot.html ? "never settled" : want === null ? "no ready golden" : want === shot.html ? "" : firstDifference(want, shot.html));
  ok(`${label}: no "0.00", no trial and nothing free`, !!shot.html && !/0\.00|\btrial\b|\bfree\b(?!: )/i.test(shot.html.replace(/<[^>]*>/g, " ")), "");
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
