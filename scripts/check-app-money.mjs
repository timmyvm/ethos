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
 * Paywall v2 (plan WP6): the gate reads the build's two flags from the
 * same variables `next build` read, so run it with them set as they were
 * for the build. Unset (the default), every shell holds the golden, the
 * 1.0.1 shell included, and the trial's facts change nothing v1 draws.
 * With NEXT_PUBLIC_APP_PAYWALL_V2=new-shell, the 1.0 shell still holds
 * the golden and v1's Plan lines, and the 1.0.1 shell is held to the v2
 * sheet: the fit rule at five sizes, every state, the purchase legs under
 * each notification permission, one Demos at the trial's "You're in",
 * Settings, Plan in a trial. NEXT_PUBLIC_APP_TRIAL_COPY=off on the same
 * build holds v2 to its no-trial shelf; `all` holds 1.0 to v2 as well.
 * One build and one run per combination (STATE.md, Checks). In every
 * combination and both shells Terms' App Store section follows StoreKit's
 * product read (#793): held to its golden
 * (scripts/golden/terms-app-store-v1.html) where Premium has no
 * introductory offer, from the first frame (held while the read is out,
 * never the trial's lines first, #797, over bars that carry no word to
 * find or copy, #801), and to the trial's lines where it has one or the
 * read fails or outlives its 4 s ceiling (#785). Help's cancel answer
 * says a trial's last day in both shells (#798), and follows where
 * Premium came from, in the app and on the web (#800), its row holding
 * its place while the plan is read and offering Try again where the read
 * fails (#802), calling Premium a code's only where it has no end
 * (#805), sending a declined plan set to end to Manage plan (#806), and
 * asking for a stalled profile afresh on Try again (#807) while keeping
 * the profile kept between opens when it fails offline (#808), and giving
 * an App Store plan past its end that Apple may renew Apple's answer
 * (#809); Settings, Plan says what Help says for Premium planView reads as
 * a code (#810). The have shelf's
 * refund and cancel answers follow who took the payment, a declined web
 * plan included (#796). GOLDEN_WRITE writes the Terms golden only from a
 * build with both flags unset.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3124
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3124 node scripts/check-app-money.mjs
 *
 *   # the v2 run: the same flag for the build and the gate
 *   export NEXT_PUBLIC_APP_PAYWALL_V2=new-shell   # and NEXT_PUBLIC_APP_TRIAL_COPY=off for the rollback run
 *   (build and start as above) && node scripts/check-app-money.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { billingApiRoute, billingMode, json, resetPlan, seed, session, supabaseRoute } from "./look-fixtures.mjs";
import {
  ANON_SESSION,
  APPLE_ROWS,
  SANDBOX_TRIAL_START,
  STORE_SESSION,
  UA,
  UA_101,
  appleRoutes,
  cancelByDate,
  clockAt,
  dayLabel,
  lnLog,
  localDate,
  npCalls,
  paywallV2Mode,
  termsGoldenWritable,
  trialBookings,
  trialCopyOn,
  v2For,
  trialFrom,
  dayNumber,
  weekFrom,
  withStore,
  YEARLY,
  MONTHLY,
  WEEKLY,
} from "./app-store-stub.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3124";
/**
 * Paywall v2's flags as this build was given them (plan section 6), read
 * from the same variables `next build` read, so run the gate with them
 * set as they were for the build. Each mode's legs also prove the build
 * agrees: unset, the 1.0.1 shell must still draw v1's golden; with
 * `new-shell`, the 1.0 shell must and the 1.0.1 shell must not.
 */
const MODE = paywallV2Mode(process.env.NEXT_PUBLIC_APP_PAYWALL_V2);
const TRIAL_COPY = trialCopyOn(process.env.NEXT_PUBLIC_APP_TRIAL_COPY);
/** The fixtures' time zone, the one every context runs in. */
const ZONE = "Australia/Melbourne";
console.log(`(paywall v2: ${MODE}; trial copy ${TRIAL_COPY ? "on" : "off"})`);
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

/**
 * A fresh context and page. `agent` is the shell's user agent (1.0's
 * unless a leg names 1.0.1's); `insets` an iPhone's safe area, {top,
 * bottom} in px, set through the devtools protocol as an installed iPhone
 * reports it (DESIGN.md:33).
 */
async function open({ app, plan = "free", seen = null, w = 390, h = 844, watchMain = false, watchPlan = false, store = null, anon = false, agent = UA, insets = null }) {
  resetPlan(plan);
  billingMode.checkout = "account";
  const context = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: ZONE, colorScheme: "light", serviceWorkers: "block",
    ...(app ? { userAgent: agent } : {}),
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
  if (watchPlan) {
    // Every text Settings' plan row and You's card ever held, with when
    // (the page's clock, StoreKit's calls carry the same): a date drawn
    // for one frame and replaced is still caught (#783).
    await context.addInitScript(() => {
      window.__planSaid = [];
      const last = {};
      const look = () => {
        for (const [key, sel] of [["row", '[data-look="manage-plan"]'], ["card", '[data-look="plan-card"]']]) {
          const text = (document.querySelector(sel)?.textContent ?? "").replace(/\s+/g, " ").trim();
          if (text && text !== last[key]) window.__planSaid.push({ key, text, t: performance.now(), path: location.pathname });
          last[key] = text;
        }
      };
      new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true });
    });
  }
  const page = await context.newPage();
  if (insets) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: insets.top ?? 0, bottom: insets.bottom ?? 0, left: 0, right: 0 } });
  }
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
// STORE_SESSION (a UUID account id, as StoreKit's appAccountToken needs) and
// ANON_SESSION (`open({ anon: true })`, a guest whose email account is on
// its way, so Subscribe asks for one) come from scripts/app-store-stub.mjs.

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
// (`withStore`, scripts/app-store-stub.mjs, which lists every mode it has)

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

/**
 * Whether the 1.0 shell draws v1 on this build: only under the rollback
 * (NEXT_PUBLIC_APP_PAYWALL_V2=off or v1). Unset, it draws v2 (17 Dec), and
 * the store legs below hold v2's own disclosures instead of v1's words.
 */
const V1_HERE = !v2For(MODE, UA);
/** v2's terms under the tap for the yearly plan, StoreKit's US$49.99, with no offer (lib/paywall-v2-copy.ts `planTerms`). */
const V2_YEARLY_TERMS = "US$49.99 a year. Renews automatically until you cancel in Settings, Plan.";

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
  if (V1_HERE) ok(`store, ${name}: the name and length, the renewal and who bills it`, text.includes("Ethos Premium, monthly") && text.includes("Renews monthly at US$9.99 until you cancel. Billed to your Apple Account."));
  else ok(`store, ${name}: v2: the name, the three plans' prices and periods, the picked plan's terms`, text.includes("Ethos Premium") && ["US$49.99", "US$9.99", "US$2.99"].every((p) => text.includes(p)) && text.includes(V2_YEARLY_TERMS), text.slice(0, 240));
  ok(`store, ${name}: no code, nothing soon, no drop`, !CODE.test(text) && !SOON.test(text) && !DROP.test(text) && (await page.locator(`${SHEET} input`).count()) === 0);
  const taps = (await page.locator(`${SHEET} button, ${SHEET} a`).allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  ok(`store, ${name}: Subscribe, Restore, Terms of Use, Privacy and Not yet`, ["Subscribe", "Restore", "Terms of Use", "Privacy", "Not yet"].every((t) => taps.includes(t)), taps.join("|"));
  if (name === "You") {
    const eula = await page.locator(`${SHEET} a`, { hasText: "Terms of Use" }).getAttribute("href");
    const privacy = await page.locator(`${SHEET} a`, { hasText: /^Privacy$/ }).getAttribute("href");
    ok("store: the Terms of Use are Apple's standard licence, and Privacy is ours", eula === EULA && privacy === "/privacy", `${eula} ${privacy}`);
    // The benefits' rows; v2's Questions are a list of their own (data-look paywall-q-*).
    const rows = await page.locator(`${SHEET} ul li:not([data-look^="paywall-q-"])`).allInnerTexts();
    // v1's four rows; v2's three short lines of what Premium adds (18 Dec).
    ok(`store: ${V1_HERE ? "four benefits" : "three lines of what Premium adds"} in the app, and none of them video`, rows.length === (V1_HERE ? 4 : 3) && !rows.some((r) => /video/i.test(r)), rows.join(" | "));
    // The price is the sheet's largest figure (3.1.2): v1's one price; v2's billed price on each plan row.
    const sizes = await page.evaluate((sel) => {
      const prices = [...document.querySelectorAll(`${sel} [data-look="paywall-price"] span, ${sel} [data-look="paywall-plan-price"]`)];
      const px = (el) => parseFloat(getComputedStyle(el).fontSize);
      const others = [...document.querySelectorAll(`${sel} *`)].filter((el) => !prices.includes(el) && el.childElementCount === 0 && /\$/.test(el.textContent ?? ""));
      return { price: Math.max(0, ...prices.map(px)), others: others.map(px) };
    }, SHEET);
    ok("store: the price is the largest price on the sheet", sizes.price >= (V1_HERE ? 30 : 17) && sizes.others.every((s) => s < sizes.price), JSON.stringify(sizes));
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

// The server couldn't confirm it: kept, not finished, and said. On v2 it
// is its own state (the premium-states plan, P4; B04): Apple took it, so
// the shelf stops selling (no plans, no timeline, no Questions, no live
// Subscribe), says so, and offers Check again and a person to email.
{
  const { context, page } = await open({ app: true, store: { verify: "down" } });
  await openSheet(page);
  await page.locator(`${SHEET} [data-look="paywall-subscribe"]`).click();
  await page.waitForSelector(`${SHEET} [data-look="paywall-store-line"]`, { timeout: 8000 }).catch(() => {});
  const line = (await page.locator(`${SHEET} [data-look="paywall-store-line"]`).first().innerText().catch(() => "")) ?? "";
  const kept = V1_HERE ? /checked again when Ethos next opens/ : /Ethos checks again each time it opens\./;
  ok("store, verify down: kept and said, never finished", kept.test(line) && (await npCalls(page, "finishTransaction")).length === 0, line);
  if (!V1_HERE) {
    // The shelf glides from the sell shelf to the kept one (Morph): let the leaving one go.
    await sleep(900);
    const count = (look) => page.locator(`${SHEET} [data-look="${look}"]`).count();
    const text = (await said(page, SHEET)) ?? "";
    ok("store, verify down (v2): its own state, headed with what the phone knows", (await count("paywall-kept")) === 1 && text.includes("Your purchase went through with Apple"), text.slice(0, 200));
    const left = { plans: await count("paywall-plans"), timeline: await count("paywall-timeline"), questions: await count("paywall-questions"), subscribe: await count("paywall-subscribe") };
    ok("store, verify down (v2): the sell shelf is gone: no plans, no timeline, no Questions, no Subscribe", Object.values(left).every((n) => n === 0), JSON.stringify(left));
    const check = page.locator(`${SHEET} [data-look="paywall-check-again"]`);
    ok("store, verify down (v2): Check again is the one live tap", (await check.count()) === 1 && (await check.innerText()).trim() === "Check again" && (await check.getAttribute("aria-disabled")) === null);
    const mail = await page.locator(`${SHEET} a[data-look="paywall-email"]`).first().getAttribute("href").catch(() => null);
    ok("store, verify down (v2): Email us opens a mail to Ethos that says where it came from", !!mail && mail.startsWith("mailto:hello@speakethos.com?") && decodeURIComponent(mail).includes("Premium purchase not confirmed"), mail ?? "(none)");
    ok("store, verify down (v2): a way out that loses nothing, Close", (await page.locator(`${SHEET} button`, { hasText: /^Close$/ }).count()) === 1);
    ok("store, verify down (v2): one purchase, never a second invited", (await npCalls(page, "purchaseProduct")).length === 1);
  }
  await context.close();
}

// Check again, from the kept state (v2): the held transaction goes to the
// server again through Restore's path. Still down, it stays kept and says
// so again; once the server answers, Premium is on.
if (!V1_HERE) {
  const store = { verify: "down", owned: true };
  const { context, page, errors } = await open({ app: true, store });
  const seen = verifies(page);
  await openSheet(page);
  await page.locator(`${SHEET} [data-look="paywall-subscribe"]`).click();
  await page.waitForSelector(`${SHEET} [data-look="paywall-check-again"]`, { timeout: 8000 }).catch(() => {});
  await page.locator(`${SHEET} [data-look="paywall-check-again"]`).click({ timeout: 5000 }).catch(() => {});
  await sleep(1500);
  ok("store, Check again while the server is still down: kept, Check again still there, nothing bought twice", (await page.locator(`${SHEET} [data-look="paywall-kept"]`).count()) === 1 && (await page.locator(`${SHEET} [data-look="paywall-check-again"]`).count()) === 1 && (await npCalls(page, "purchaseProduct")).length === 1 && (await npCalls(page, "restorePurchases")).length === 1 && seen.length === 2, `${seen.length} verifies`);
  store.verify = "ok";
  await page.locator(`${SHEET} [data-look="paywall-check-again"]`).click({ timeout: 5000 }).catch(() => {});
  const inside = await page.waitForSelector(`${SHEET} [data-look="paywall-youre-in"]`, { timeout: 8000 }).then(() => true, () => false);
  ok("store, Check again once the server answers: You're in, from the purchase already made", inside && (await npCalls(page, "purchaseProduct")).length === 1 && seen.length === 3, `${seen.length} verifies`);
  ok("store, Check again: no page errors", errors.length === 0, errors.join(" | "));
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
  if (V1_HERE) ok("store, Restore with nothing: says so", line === "No App Store plan is running on this Apple Account.", line);
  else {
    // v2 (the premium-states plan, P4): the one way it can be another Apple Account's, then a person to email.
    ok("store, Restore with nothing: says so, and what to try", line === "No App Store plan is running on this Apple Account. If another Apple Account paid, sign in to it in the Settings app, then tap Restore again. Email us", line);
    const mail = await page.locator(`${SHEET} [data-look="paywall-store-line"] a[href^="mailto:"]`).getAttribute("href").catch(() => null);
    ok("store, Restore with nothing: Email us is a mail to Ethos", !!mail && decodeURIComponent(mail).includes("Premium restore found nothing"), mail ?? "(none)");
  }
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
  // v1's one price; v2's terms carry the picked plan's price under the tap.
  const price = await box(V1_HERE ? '[data-look="paywall-price"]' : '[data-look="paywall-terms"]');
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

// Terms' App Store section and the free trial (#785, #793; COPY-RULES, True
// or gone). StoreKit gives an eligible buyer the free week whichever sheet
// sold it, so the section follows StoreKit's product read, in every shell
// and under every flag: where Premium has an introductory offer (eligible
// or not), and once the read has failed or outlived its 4 s ceiling,
// Billing, Renewal and Cancelling say what a trial does, Cancelling in
// Help's own sentence; while the read is out inside the ceiling they are
// held as a skeleton (#797), so where StoreKit then says there is no offer
// no frame ever drew the trial's lines, and the section is the one 1.0.0
// was reviewed with, byte for byte against
// scripts/golden/terms-app-store-v1.html. GOLDEN_WRITE=1 writes that file
// from the 1.0 shell with no offer, and only from a flags-unset build whose
// section says no trial (`termsGoldenWritable`, #794).
/** Every state Terms' App Store section is drawn in, from its first (#797): "held", or its first three lines' words. */
function recordTerms() {
  const frames = (window.__termsFrames = []);
  const read = () => {
    const ul = document.querySelector('[data-look="terms-app-store"]');
    if (!ul) return;
    const held = ul.getAttribute("aria-busy") === "true" || !!ul.querySelector('[data-look="terms-held"]');
    const said = held ? "held" : [...ul.children].slice(0, 3).map((li) => (li.textContent ?? "").replace(/\s+/g, " ").trim()).join(" | ");
    if (frames[frames.length - 1] !== said) frames.push(said);
  };
  new MutationObserver(read).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
}
{
  const TERMS_GOLDEN = fileURLToPath(new URL("./golden/terms-app-store-v1.html", import.meta.url));
  const writing = process.env.GOLDEN_WRITE === "1";
  const TRIAL_LINES = [
    "Billing. Apple charges your Apple Account when you confirm the purchase, or when the free trial ends if you start with one, then again each time your weekly, monthly or yearly plan renews.",
    "Renewal. It renews automatically until you turn renewal off, at least 24 hours before the end of the free trial or the week, month or year you've paid for.",
    "Cancelling. In Ethos, Settings, Plan, Manage plan, then Manage subscription opens your Apple Account's subscriptions, where you cancel. Cancelled in a free trial, Premium runs to the trial's last day. A paid week, month or year runs to its end.",
  ];
  const items = (html) =>
    html
      .split(/<li\b/)
      .slice(1)
      .map((li) => li.replace(/^[^>]*>/, "").replace(/<[^>]*>/g, "").replace(/&#x27;|&apos;|&#39;/g, "'").replace(/\s+/g, " ").trim());
  /**
   * What StoreKit's product says of the offer in each leg, and what the
   * section must then say. `held`: the read is still out when the section
   * is first drawn, so its three lines are held until StoreKit answers or
   * the ceiling passes.
   */
  const OFFERS = [
    { name: "no offer", store: {}, read: "none", trial: false },
    { name: "no offer, StoreKit answering at 2.5 s", store: { products: "slow", productsDelay: 2500 }, read: "none", trial: false, held: true },
    { name: "an offer, eligible", store: { intro: "trial" }, read: "offer", trial: true },
    { name: "an offer, already used", store: { intro: "used" }, read: "offer", trial: true },
    { name: "StoreKit not answering", store: { products: "hang" }, read: "unknown", trial: true, held: true },
    { name: "StoreKit failing", store: { products: "fail" }, read: "unknown", trial: true },
  ];
  /** lib/native-store.ts INTRO_READ_TIMEOUT_MS: how long the section holds before the trial's conditional lines stand. */
  const CEILING_MS = 4000;
  const HELD_LEADS = ["Billing.", "Renewal.", "Cancelling."];
  for (const [shell, agent] of [["1.0", UA], ["1.0.1", UA_101]]) {
    for (const offer of OFFERS) {
      if (writing && (agent !== UA || offer.read !== "none")) continue;
      const what = `store ${shell}, terms, ${offer.name}`;
      const { context, page, errors } = await open({ app: true, agent, store: offer.store });
      await page.addInitScript(recordTerms);
      const t0 = Date.now();
      await page.goto(`${BASE}/terms`);
      if (!writing) {
        // The first state the section is drawn in, before the page settles (settle waits out a skeleton).
        await page.waitForSelector('[data-look="terms-app-store"]', { timeout: 5000 }).catch(() => {});
        const first = await page
          .locator('[data-look="terms-app-store"]')
          .evaluate((ul) => {
            const bars = [...ul.querySelectorAll('[data-look="terms-held"] .skeleton-text')];
            // Find on Page (Chromium's window.find walks the same rendered text), then select-all and copy.
            const found = ["free trial", "trial"].filter((w) => {
              getSelection()?.removeAllRanges();
              return window.find(w, false, false, true);
            });
            getSelection()?.removeAllRanges();
            const all = document.createRange();
            all.selectNodeContents(ul);
            getSelection()?.addRange(all);
            const copied = getSelection()?.toString() ?? "";
            getSelection()?.removeAllRanges();
            return {
              busy: ul.getAttribute("aria-busy") === "true",
              leads: [...ul.querySelectorAll('[data-look="terms-held"]')].map((li) => (li.querySelector("span")?.textContent ?? "").trim()),
              words: [...ul.querySelectorAll('[data-look="terms-held"]')].every((li) => !!li.querySelector(".skeleton-text[aria-hidden]")),
              letters: bars.map((b) => b.textContent ?? "").join(" ").match(/\p{L}+/gu)?.slice(0, 6) ?? [],
              select: bars.map((b) => getComputedStyle(b).userSelect || getComputedStyle(b).webkitUserSelect),
              found,
              copiedTrial: /trial/i.test(copied),
            };
          })
          .catch(() => null);
        const early = Date.now() - t0 < CEILING_MS - 500;
        if (offer.held) {
          ok(`${what}: while StoreKit's read is out, Billing, Renewal and Cancelling are held: their leads, their words as bars, the list busy`, early && !!first && first.busy && JSON.stringify(first.leads) === JSON.stringify(HELD_LEADS) && first.words, `${Date.now() - t0} ms ${JSON.stringify(first)}`);
          // #801: the bars are sized without the trial's words, so nothing held can be found, selected or copied.
          ok(`${what}: the held bars carry no words: Find on Page, select-all and copy meet no "trial"`, early && !!first && first.letters.length === 0 && first.found.length === 0 && !first.copiedTrial && first.select.length === 3 && first.select.every((s) => s === "none"), `${Date.now() - t0} ms ${JSON.stringify(first && { letters: first.letters, found: first.found, copiedTrial: first.copiedTrial, select: first.select })}`);
        }
        if (offer.name === "StoreKit failing") {
          ok(`${what}: a failed read holds nothing: the trial's conditional lines stand at once`, early && !!first && !first.busy && first.leads.length === 0, `${Date.now() - t0} ms ${JSON.stringify(first)}`);
        }
        // Then StoreKit's answer, or the ceiling.
        await page.waitForSelector('[data-look="terms-app-store"]:not([aria-busy])', { timeout: CEILING_MS + 4000 }).catch(() => {});
      }
      await settle(page);
      await page.waitForFunction((want) => document.querySelector("[data-terms-intro]")?.getAttribute("data-terms-intro") === want, offer.read, { timeout: 5000 }).catch(() => {});
      const read = await page.getAttribute("[data-terms-intro]", "data-terms-intro").catch(() => null);
      const html = await page.locator('[data-look="terms-app-store"]').evaluate((el) => el.outerHTML).catch(() => null);
      if (!html) {
        ok(`${what}: the App Store's section is drawn`, false);
        await context.close();
        continue;
      }
      const now = normalise(html);
      const lines = items(now);
      if (writing) {
        const may = termsGoldenWritable({ v2Flag: process.env.NEXT_PUBLIC_APP_PAYWALL_V2, trialCopyFlag: process.env.NEXT_PUBLIC_APP_TRIAL_COPY, lines });
        if (may) writeFileSync(TERMS_GOLDEN, now);
        ok(may ? `${what}: golden written` : `${what}: golden NOT written: only a flags-unset build whose section says no trial writes it`, may);
      } else {
        ok(`${what}: the product read is "${offer.read}"`, read === offer.read, String(read));
        const want = existsSync(TERMS_GOLDEN) ? readFileSync(TERMS_GOLDEN, "utf8") : null;
        const frames = (await page.evaluate(() => window.__termsFrames).catch(() => null)) ?? [];
        if (!offer.trial) {
          ok(`${what}: the section as 1.0.0 was reviewed with it, byte for byte`, want === now, want === null ? "no golden file" : want === now ? "" : firstDifference(want, now));
          ok(`${what}: not a word of the trial`, !lines.some((l) => /\btrial\b/i.test(l)), lines.find((l) => /\btrial\b/i.test(l)) ?? "");
          // #797: from the first frame drawn, held or 1.0.0's lines, never the trial's first.
          const golden3 = want ? items(want).slice(0, 3).join(" | ") : null;
          ok(`${what}: from the first frame, held or 1.0.0's own lines: the trial's lines never drawn first`, frames.length > 0 && frames.every((f) => f === "held" || f === golden3), frames.map((f) => f.slice(0, 90)).join(" || "));
        } else {
          ok(`${what}: Billing, Renewal and Cancelling say the free trial`, TRIAL_LINES.every((l) => lines.includes(l)), lines.slice(0, 3).join(" | "));
          if (offer.held) ok(`${what}: held first, then the trial's lines once the ceiling passed, and never v1's`, frames[0] === "held" && frames.at(-1) === TRIAL_LINES.join(" | ") && !frames.some((f) => /when you confirm the purchase, then again/.test(f)), frames.map((f) => f.slice(0, 90)).join(" || "));
          ok(`${what}: never "charges ... when you confirm the purchase, then again", never "to the end of the month you've paid for" alone`, !lines.some((l) => /when you confirm the purchase, then again|stays on to the end of the month you've paid for/.test(l)), lines.slice(0, 3).join(" | "));
          const rest = want ? items(want).slice(3) : null;
          ok(`${what}: the other four lines as they were`, !!rest && JSON.stringify(lines.slice(3)) === JSON.stringify(rest), JSON.stringify(lines.slice(3)).slice(0, 200));
          // COPY-RULES (copyRules is defined further down, after this leg runs).
          const hit = lines.join(" ").match(/\u2014|\b(gym|workouts?|drills?|reps?|training)\b/i);
          ok(`${what}: no em dash and none of the banned words`, !hit, hit?.[0] ?? "");
        }
      }
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  }
  // The date line sits above the section, outside the golden: the page says when Terms last changed.
  if (!writing) {
    const { context, page } = await open({ app: true, store: {} });
    await page.goto(`${BASE}/terms`);
    await settle(page);
    // `straight` is defined further down; this runs before it.
    const main = ((await said(page, "main")) ?? "").replace(/\s+/g, " ");
    ok("store, terms: \"Last updated 17 December 2026\", the day the App Store section said the three plans", main.includes("Last updated 17 December 2026"), (main.match(/Last updated [^.]{0,30}/) ?? [""])[0]);
    await context.close();
  }
}

// Help's "How do I cancel Premium?" (#798): StoreKit gives an eligible
// buyer the free week whichever sheet sold it, so in every app shell and
// under every flag Help says what a cancelled trial keeps and what a paid
// month keeps, never "the month you paid for" alone, to an account with no
// plan (#800); the web keeps its own.
// (GOLDEN_WRITE is declared further down; this runs before it.)
if (process.env.GOLDEN_WRITE !== "1") {
  const HOW = "Settings, Plan, Manage plan, then Manage subscription, which opens Apple's subscriptions. Cancel there.";
  for (const [shell, agent] of [["1.0", UA], ["1.0.1", UA_101], ["web", null]]) {
    const what = `${shell === "web" ? "web" : `store ${shell}`}, Help`;
    const { context, page, errors } = await open(agent ? { app: true, agent, store: { intro: "trial" } } : { app: false });
    await page.goto(`${BASE}/settings/help`);
    await settle(page);
    await page.getByText("How do I cancel Premium?").first().click({ timeout: 3000 }).catch(() => {});
    await sleep(300);
    const main = ((await said(page, "main")) ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ");
    const at = main.indexOf("How do I cancel Premium?");
    const answer = at >= 0 ? main.slice(at, at + 260) : "(no How do I cancel Premium?)";
    if (agent) {
      ok(`${what}: "How do I cancel Premium?" says a trial's last day and a paid plan's end, never "the month you paid for" alone`, main.includes(`${HOW} Cancelled in a free trial, Premium runs to the trial's last day. A paid week, month or year runs to its end.`) && !/the month you paid for/.test(main), answer);
    } else {
      ok(`${what}: "How do I cancel Premium?" is the web's Cancel plan, as it was`, main.includes("Settings, Plan, Manage plan, then Cancel plan. Premium runs to the end of the month you paid for.") && !/Apple's subscriptions/.test(main), answer);
    }
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

// Help's "How do I cancel Premium?" by where Premium came from (#800), as
// the have shelf answers it (#792, #796): Apple's subscriptions only for
// an App Store plan or no plan in the app, Manage plan's Cancel plan for a
// plan bought on the web, with what its confirm says for one whose renewal
// was declined, and for a code, which has no plan (Settings, Plan:
// "Premium, from a code", no Manage plan), what is true of its Premium
// (#802). Premium a paid plan wrote, outliving its plan's row while the
// plan's news is on its way, is never told it is a code's (#805), and an
// App Store plan past its end that Apple may still renew or be retrying is
// sent to Apple's subscriptions (#809); a declined plan set to end is sent
// to Manage plan, where its date is (#806). Every frame is watched: an
// answer drawn for one frame inside a closed question is still caught.
if (process.env.GOLDEN_WRITE !== "1") {
  /* An App Store plan whose row names its product says its own period (the stub's row is monthly); with no row to read, all three. */
  const APPLE_WAY = "Settings, Plan, Manage plan, then Manage subscription, which opens Apple's subscriptions. Cancel there. Cancelled in a free trial, Premium runs to the trial's last day. A paid month runs to its end.";
  const APPLE_ANY_WAY = "Settings, Plan, Manage plan, then Manage subscription, which opens Apple's subscriptions. Cancel there. Cancelled in a free trial, Premium runs to the trial's last day. A paid week, month or year runs to its end.";
  const WEB_WAY = "Settings, Plan, Manage plan, then Cancel plan. Premium runs to the end of the month you paid for.";
  const DECLINED_WAY = "Settings, Plan, Manage plan, then Cancel plan. Your plan ends now, and the declined charge is cancelled.";
  const CODE_WAY = "Premium from a code is free and stays on.";
  const SETTLING_WAY = "Your plan is being updated. Ask at hello@speakethos.com for help.";
  const ENDING_WAY = "Your plan is already set to end. Settings, Plan says when.";
  const DECLINED_ENDING_WAY = "Your plan is already set to end. Settings, Plan, Manage plan says when.";
  const SOURCES = [
    { name: "Premium from a code", plan: "code", want: CODE_WAY },
    { name: "an App Store plan", plan: "free", apple: "renews", want: APPLE_WAY },
    { name: "a web plan", plan: "active3", want: WEB_WAY },
    { name: "a web plan whose renewal was declined", plan: "pastdue", want: DECLINED_WAY },
    { name: "an App Store plan past its end, Apple's notice on its way", plan: "free", apple: "lapsed", want: SETTLING_WAY },
    { name: "an App Store plan past its end that Apple may renew, its notice on its way", plan: "free", apple: "lapsedRenews", want: APPLE_ANY_WAY },
    { name: "a web plan Stripe ended, its Premium not yet cleared", plan: "lapsed", want: SETTLING_WAY },
    { name: "a declined web plan set to end", plan: "pastdueending", want: DECLINED_ENDING_WAY },
  ];
  for (const app of [true, false]) {
    for (const source of SOURCES) {
      const what = `${app ? "store 1.0" : "web"}, Help, ${source.name}`;
      const store = app ? (source.apple ? { apple: source.apple } : {}) : null;
      const { context, page, errors } = await open({ app, plan: source.plan, store, watchMain: true });
      if (!app && source.apple) await appleRoutes(context, { apple: source.apple });
      await page.goto(`${BASE}/settings/help`);
      await settle(page);
      const asked = page.getByText("How do I cancel Premium?").first();
      if (await asked.count()) await asked.click({ timeout: 3000 }).catch(() => {});
      await sleep(300);
      const main = ((await said(page, "main")) ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ");
      const ever = (await page.evaluate(() => window.__everSaid ?? "")).replace(/[‘’]/g, "'").replace(/\s+/g, " ");
      const at = main.indexOf("How do I cancel Premium?");
      const answer = at >= 0 ? main.slice(at, at + 260) : "(no How do I cancel Premium?)";
      const others = [APPLE_WAY, APPLE_ANY_WAY, WEB_WAY, DECLINED_WAY, CODE_WAY, SETTLING_WAY, ENDING_WAY, DECLINED_ENDING_WAY].filter((a) => a !== source.want);
      ok(`${what}: "How do I cancel Premium?" is that source's own answer`, at >= 0 && main.slice(at + "How do I cancel Premium?".length).trimStart().startsWith(source.want), answer);
      ok(`${what}: from the first frame, no other source's answer`, !others.some((a) => ever.includes(a)), others.find((a) => ever.includes(a))?.slice(0, 90) ?? "");
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  }
}

// Help's cancel row holds its place (#802; the sixth review's N6). While
// the plan is read the row is a bar (help-q-held); when the read lands it
// is replaced by a row of the same height for every source, so neither the
// Questions group nor What's new moves (components/ui/Skeleton.tsx rule 2:
// a placeholder matches what replaces it). A read that failed puts Try
// again in the row's place at that height, and Try again reads afresh.
// Every animation frame is recorded from the first parse: the group's
// height and What's new's top in the last held frame must be those of
// every frame after it.
if (process.env.GOLDEN_WRITE !== "1") {
  const Q = "How do I cancel Premium?";
  /* An App Store plan whose row names its product says its own period (the stub's row is monthly); with no row to read, all three. */
  const APPLE_WAY = "Settings, Plan, Manage plan, then Manage subscription, which opens Apple's subscriptions. Cancel there. Cancelled in a free trial, Premium runs to the trial's last day. A paid month runs to its end.";
  const APPLE_ANY_WAY = "Settings, Plan, Manage plan, then Manage subscription, which opens Apple's subscriptions. Cancel there. Cancelled in a free trial, Premium runs to the trial's last day. A paid week, month or year runs to its end.";
  const WEB_WAY = "Settings, Plan, Manage plan, then Cancel plan. Premium runs to the end of the month you paid for.";
  const DECLINED_WAY = "Settings, Plan, Manage plan, then Cancel plan. Your plan ends now, and the declined charge is cancelled.";
  const CODE_WAY = "Premium from a code is free and stays on.";
  const ENDING_WAY = "Your plan is already set to end. Settings, Plan says when.";
  const DECLINED_ENDING_WAY = "Your plan is already set to end. Settings, Plan, Manage plan says when.";
  const SETTLING_WAY = "Your plan is being updated. Ask at hello@speakethos.com for help.";
  const PENDING_WAY = "Premium switches on once your first payment goes through.";
  const FAILED = "Your plan failed to load. Try again";
  const ROWS = [
    { name: "Premium from a code", plan: "code", want: CODE_WAY },
    { name: "an App Store plan", plan: "free", apple: "renews", want: APPLE_WAY },
    { name: "an App Store plan set to end", plan: "free", apple: "ending", want: ENDING_WAY },
    { name: "an App Store plan past its end, Apple's notice on its way", plan: "free", apple: "lapsed", want: SETTLING_WAY },
    { name: "an App Store plan past its end that Apple may renew", plan: "free", apple: "lapsedRenews", want: APPLE_ANY_WAY },
    { name: "a web plan", plan: "active3", want: WEB_WAY },
    { name: "a web plan set to end", plan: "ending", want: ENDING_WAY },
    { name: "a web plan Stripe ended, its Premium not yet cleared", plan: "lapsed", want: SETTLING_WAY },
    { name: "a declined web plan", plan: "pastdue", want: DECLINED_WAY },
    { name: "a declined web plan set to end", plan: "pastdueending", want: DECLINED_ENDING_WAY },
    { name: "a first payment pending", plan: "incomplete", want: PENDING_WAY },
    { name: "no plan", plan: "free", want: null },
    { name: "a plan read that failed", plan: "active3", fail: true, want: WEB_WAY },
  ];
  /** The plan's billing read, held 1.2 s; refused while `fail.on`. */
  const slowPlan = async (context, fail) => {
    await context.route("http://supabase.local/rest/v1/billing**", async (route) => {
      await sleep(1200);
      if (fail.on) return route.fulfill(json({ code: "XX000", message: "look: refused" }, 500));
      return route.fallback();
    });
  };
  /** Every frame's Questions group height, What's new's top and the row's state, kept when one changes. */
  const recordRows = (context) =>
    context.addInitScript(() => {
      window.__helpRows = [];
      let last = "";
      const tick = () => {
        const sec = (t) => [...document.querySelectorAll("main section")].find((s) => s.querySelector("h2")?.textContent === t);
        const group = sec("Questions")?.querySelector(".inset-group");
        const news = sec("What's new");
        if (group && news) {
          const row = document.querySelector('[data-look="help-q-held"]') ? "held" : document.querySelector('[data-look="help-q-retry"]') ? "retry" : "settled";
          const g = Math.round(group.getBoundingClientRect().height * 10) / 10;
          const top = Math.round((news.getBoundingClientRect().top + scrollY) * 10) / 10;
          const key = `${row}|${g}|${top}`;
          if (key !== last) window.__helpRows.push({ t: Math.round(performance.now()), row, group: g, top });
          last = key;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  /** The last held frame against every frame after it: nothing moved. */
  const heldThenStill = (frames, from = 0) => {
    const after = frames.slice(from);
    const lastHeld = after.map((f) => f.row).lastIndexOf("held");
    if (lastHeld < 0) return { held: null, moved: [], landed: [] };
    const held = after[lastHeld];
    const landed = after.slice(lastHeld + 1);
    return { held, landed, moved: landed.filter((f) => f.group !== held.group || f.top !== held.top) };
  };
  const show = (f) => (f ? `${f.row} ${f.group}/${f.top}@${f.t}` : "none");
  for (const app of [true, false]) {
    for (const source of ROWS) {
      const what = `${app ? "store 1.0" : "web"}, Help's row, ${source.name}`;
      const store = app ? (source.apple ? { apple: source.apple } : {}) : null;
      const { context, page, errors } = await open({ app, plan: source.plan, store });
      if (!app && source.apple) await appleRoutes(context, { apple: source.apple });
      const fail = { on: !!source.fail };
      await slowPlan(context, fail);
      await recordRows(context);
      await page.goto(`${BASE}/settings/help`);
      await page.waitForSelector('[data-look="help-q-held"]', { state: "detached", timeout: 15000 }).catch(() => {});
      await sleep(700);
      let frames = await page.evaluate(() => window.__helpRows ?? []);
      const first = heldThenStill(frames);
      ok(`${what}: the row is held while the plan is read`, !!first.held, frames.map(show).join(" > "));
      ok(`${what}: when the read lands, the Questions group keeps its height and What's new its place`, !!first.held && first.landed.length > 0 && first.moved.length === 0, `held ${show(first.held)}; after ${first.landed.map(show).join(" > ")}`);
      const want = source.want ?? (app ? APPLE_ANY_WAY : WEB_WAY);
      if (source.fail) {
        const retry = page.locator('[data-look="help-q-retry"]');
        const line = ((await retry.innerText().catch(() => "")) ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
        ok(`${what}: Try again in the row's place, at the row's height`, line === FAILED && (await retry.locator("button", { hasText: "Try again" }).count()) === 1 && first.landed.every((f) => f.row === "retry"), line);
        ok(`${what}: no answer for any source while the plan is unknown`, !(((await said(page, "main")) ?? "").includes(Q)));
        // Try again: the plan answers this time, held then landed, nothing moving.
        // A page with no Try again fails this leg and goes on, never stalls the gate.
        fail.on = false;
        const seen = frames.length;
        const pressed = await retry
          .locator("button", { hasText: "Try again" })
          .click({ timeout: 3000 })
          .then(() => true, () => false);
        await page.waitForSelector('[data-look="help-q-held"]', { timeout: 3000 }).catch(() => {});
        await page.waitForSelector('[data-look="help-q-held"]', { state: "detached", timeout: 15000 }).catch(() => {});
        await sleep(700);
        frames = await page.evaluate(() => window.__helpRows ?? []);
        const again = heldThenStill(frames, seen);
        ok(`${what}: Try again holds the row and lands the answer with nothing moving`, pressed && !!again.held && again.landed.length > 0 && again.moved.length === 0 && again.landed.every((f) => f.row === "settled"), pressed ? `held ${show(again.held)}; after ${again.landed.map(show).join(" > ")}` : "no Try again to press");
      }
      const asked = page.getByText(Q).first();
      if (await asked.count()) await asked.click({ timeout: 3000 }).catch(() => {});
      await sleep(300);
      const main = ((await said(page, "main")) ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ");
      const at = main.indexOf(Q);
      ok(`${what}: the landed row is that source's answer`, at >= 0 && main.slice(at + Q.length).trimStart().startsWith(want), at >= 0 ? main.slice(at, at + 200) : "(no question)");
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  }
}

// Help's Try again after a stalled profile read (#807; the seventh
// review's F2-3). The phone's connection stalls as Help opens, so the
// profile's request hangs (WKWebView gives up only after about 60 s) and
// the row offers Try again at the read's 8 s ceiling. The connection is
// back before the tap: Try again must ask for the profile afresh and land
// the answer at once, never share the request still hung and fail again
// 8 s later. Here every profile request before the tap hangs for good and
// every one after it answers.
if (process.env.GOLDEN_WRITE !== "1") {
  const CODE_WAY = "Premium from a code is free and stays on.";
  for (const app of [true, false]) {
    const what = `${app ? "store 1.0" : "web"}, Help's row, a profile read that stalls`;
    const { context, page, errors } = await open({ app, plan: "code", store: app ? {} : null });
    const net = { back: false, hung: 0, after: 0 };
    await context.route("http://supabase.local/rest/v1/profiles**", (route) => {
      if (!net.back) {
        net.hung++;
        return; // never answered: the stalled request
      }
      net.after++;
      return route.fallback();
    });
    await page.goto(`${BASE}/settings/help`);
    const retry = page.locator('[data-look="help-q-retry"]');
    const failed = await retry.waitFor({ timeout: 15000 }).then(() => true, () => false);
    ok(`${what}: Try again at the read's ceiling`, failed && net.hung > 0, `retry ${failed}, ${net.hung} hung`);
    net.back = true;
    const tapped = Date.now();
    const pressed = await retry
      .locator("button", { hasText: "Try again" })
      .click({ timeout: 3000 })
      .then(() => true, () => false);
    const landed = await page
      .waitForFunction(() => !document.querySelector('[data-look="help-q-held"]') && !document.querySelector('[data-look="help-q-retry"]'), null, { timeout: 15000 })
      .then(() => Date.now() - tapped, () => null);
    ok(`${what}: Try again asks afresh and lands the answer inside 3 s, never the hung request's 8 s again`, pressed && landed !== null && landed < 3000 && net.after > 0, `pressed ${pressed}, landed ${landed === null ? "never" : `${landed} ms`}, ${net.after} asked after`);
    const asked = page.getByText("How do I cancel Premium?").first();
    if (await asked.count()) await asked.click({ timeout: 3000 }).catch(() => {});
    await sleep(300);
    const main = ((await said(page, "main")) ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ");
    const at = main.indexOf("How do I cancel Premium?");
    ok(`${what}: the landed row is the code's answer`, at >= 0 && main.slice(at + "How do I cancel Premium?".length).trimStart().startsWith(CODE_WAY), at >= 0 ? main.slice(at, at + 120) : "(no question)");
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

// Help's Try again offline (#808; the eighth review's F3-1). #807's Try
// again dropped the profile with lib/held.ts `forgetProfile`, which also
// deletes the profile from the record kept between opens (rule 4, #508):
// offline, the new read failed and nothing put it back, so every tab and
// the next cold open lost the kept name and plan. Try again now lets go
// of the request still out and nothing else. Help opens online once (the
// profile is read and kept), then the phone goes offline: a reload fails
// every read, Try again fails again, and the kept profile must stand.
if (process.env.GOLDEN_WRITE !== "1") {
  const kept = (page) =>
    page.evaluate(() => {
      try {
        return JSON.parse(localStorage.getItem("ethos.held") ?? "null")?.items?.profile ?? null;
      } catch {
        return null;
      }
    });
  for (const app of [true, false]) {
    const what = `${app ? "store 1.0" : "web"}, Help's row, Try again offline`;
    const { context, page, errors } = await open({ app, plan: "code", store: app ? {} : null });
    const net = { offline: false };
    await context.route("http://supabase.local/rest/v1/**", (route) => (net.offline ? route.abort("internetdisconnected") : route.fallback()));
    await page.goto(`${BASE}/settings/help`);
    await page.waitForSelector('[data-look="help-q-held"]', { state: "detached", timeout: 15000 }).catch(() => {});
    await sleep(500);
    const before = await kept(page);
    ok(`${what}: online, the profile is kept between opens`, before?.premium === true, JSON.stringify(before));
    net.offline = true;
    await page.reload();
    const retry = page.locator('[data-look="help-q-retry"]');
    const failed = await retry.waitFor({ timeout: 15000 }).then(() => true, () => false);
    ok(`${what}: offline, the row offers Try again`, failed);
    const pressed = await retry
      .locator("button", { hasText: "Try again" })
      .click({ timeout: 3000 })
      .then(() => true, () => false);
    const again = await page
      .waitForSelector('[data-look="help-q-retry"]', { timeout: 15000 })
      .then(() => true, () => false);
    await sleep(300);
    const after = await kept(page);
    ok(`${what}: Try again fails again, and the profile kept between opens stands`, pressed && again && after?.premium === true, `pressed ${pressed}, retry ${again}, kept ${JSON.stringify(after)}`);
    // App errors only: the refused requests are the network's, not the page's.
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

// Settings, Plan says what Help says (#809, #810; the eighth review's
// F3-2 and F3-3). planView reads Premium with no plan that runs as a code,
// and Settings, Plan said "Premium, from a code" to paid Premium whose
// row moved on first, while Help said "Your plan is being updated". Both
// now share lib/plan-view.ts `settledPlan`: a code is "Premium, from a
// code"; Premium with an end and no plan that runs is "Premium, updating",
// with nothing to manage; an App Store plan past its end that Apple may
// still renew is Billed by Apple, and Manage plan opens Apple's
// subscriptions, the way Help gives. Every frame is watched for "from a
// code".
if (process.env.GOLDEN_WRITE !== "1") {
  const flat = (t) => (t ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
  const CODE = "Premium, from a code";
  const SETTLING = "Premium, updating";
  const SOURCES = [
    { name: "Premium from a code", plan: "code", row: CODE, manage: false },
    { name: "an App Store plan past its end, Apple's notice on its way", plan: "free", apple: "lapsed", row: SETTLING, manage: false },
    { name: "a web plan Stripe ended, its Premium not yet cleared", plan: "lapsed", row: SETTLING, manage: false },
    { name: "an App Store plan past its end that Apple may renew", plan: "free", apple: "lapsedRenews", row: "Billed by Apple", manage: true },
  ];
  for (const app of [true, false]) {
    for (const source of SOURCES) {
      const what = `${app ? "store 1.0" : "web"}, Settings, Plan, ${source.name}`;
      const store = app ? (source.apple ? { apple: source.apple } : {}) : null;
      const { context, page, errors } = await open({ app, plan: source.plan, store, watchMain: true });
      if (!app && source.apple) await appleRoutes(context, { apple: source.apple });
      await page.goto(`${BASE}/settings/plan`);
      await settle(page);
      await sleep(600);
      const main = flat(await said(page, "main"));
      const ever = flat(await page.evaluate(() => window.__everSaid ?? ""));
      const managing = await page.locator('[data-look="manage-plan"]').count();
      ok(`${what}: the plan row says "${source.row}"`, main.includes(source.row), main.slice(0, 220));
      if (source.row !== CODE) ok(`${what}: from the first frame, never "${CODE}"`, !ever.includes(CODE), (ever.match(/.{0,60}Premium, from a code.{0,20}/) ?? [""])[0]);
      ok(`${what}: ${source.manage ? "Manage plan, as Help's answer says" : "nothing to manage"}`, source.manage ? managing === 1 : managing === 0, `${managing} manage-plan rows`);
      if (source.manage) {
        await page.locator('[data-look="manage-plan"]').first().click({ timeout: 5000 }).catch(() => {});
        const opened = await page
          .getByRole("button", { name: /Manage subscription/ })
          .first()
          .waitFor({ timeout: 5000 })
          .then(() => true, () => false);
        const sheet = flat(await said(page, "body"));
        ok(`${what}: Manage plan offers Apple's Manage subscription, never Cancel plan`, opened && !/Cancel plan/.test(sheet), sheet.slice(sheet.indexOf("Manage subscription") - 80, sheet.indexOf("Manage subscription") + 80));
      }
      ok(`${what}: no em dash`, !/\u2014|\u2013/.test(main));
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  }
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

/**
 * Which shells draw v1 on this build (plan section 6): every shell with
 * the flag unset; under `new-shell` only those before 1.0.1; under `all`
 * none. The golden is held in each, and `GOLDEN_WRITE` captures in 1.0's
 * only, the shell the files were made in.
 */
const V1_SHELLS = [
  ["1.0", UA],
  ["1.0.1", UA_101],
].filter(([, agent]) => !v2For(MODE, agent));
if (V1_SHELLS.length === 0) console.log("(golden: no shell draws v1 under NEXT_PUBLIC_APP_PAYWALL_V2=all; the v2 legs below hold 1.0's sheet instead)");

for (const [shell, agent] of V1_SHELLS) {
  if (GOLDEN_WRITE && agent !== UA) continue;
  // 1.0's labels stay as they always read; another shell's name it.
  const at = agent === UA ? "" : ` in the ${shell} shell`;
  for (const state of GOLDEN_STATES) {
    for (const [w, h] of GOLDEN_SIZES) {
      const label = `golden, v1 ${state.name}${at} ${w}x${h}`;
      const shot = await goldenShot({ ...state, open: { ...state.open, agent } }, w, h);
      if (!shot.html) {
        ok(`${label}: reached and settled`, false, shot.unsettled ? "still moving after 4s" : `never showed ${state.until}`);
        continue;
      }
      ok(`${label}: no page errors`, shot.errors.length === 0, shot.errors.join(" | "));
      golden.set(`${state.name}-${w}x${h}`, shot.html);
      if (GOLDEN_WRITE) {
        const again = await goldenShot({ ...state, open: { ...state.open, agent } }, w, h);
        const same = again.html === shot.html;
        ok(`${label}: two captures agree`, same, same ? "" : again.html ? firstDifference(shot.html, again.html) : "the second never settled");
        if (same) writeFileSync(goldenFile(state.name, w, h), shot.html);
        continue;
      }
      const want = existsSync(goldenFile(state.name, w, h)) ? readFileSync(goldenFile(state.name, w, h), "utf8") : null;
      const hint = want !== shot.html && /data-look="paywall-v2"/.test(shot.html) ? " (this build draws v2 here: was it built with NEXT_PUBLIC_APP_PAYWALL_V2 set? Run the gate with the build's flags)" : "";
      ok(`${label}: byte for byte the golden`, want === shot.html, want === null ? "no golden file" : want === shot.html ? "" : firstDifference(want, shot.html) + hint);
    }
  }

  // v1 ignores an introductory offer: a free week on the product, the
  // account eligible, and the sheet is the ready golden, with no trial word.
  // Paywall v2 (WP6) adds the other offers StoreKit can answer: the week
  // already used, eligibility unknown, and a paid introductory week.
  const INTROS = [
    ["trial", "an intro offer", GOLDEN_SIZES],
    ["used", "a used intro offer", [[390, 844]]],
    ["unknown", "an intro offer of unknown eligibility", [[390, 844]]],
    ["paid", "a paid intro offer", [[390, 844]]],
  ];
  for (const [intro, what, sizes] of INTROS) {
    if (GOLDEN_WRITE && intro !== "trial") continue;
    for (const [w, h] of sizes) {
      const label = `golden, v1 with ${what}${at} ${w}x${h}`;
      const shot = await goldenShot({ name: "intro", open: { agent, store: { intro } }, until: '[data-look="paywall-terms"]' }, w, h);
      // Against the file, or in write mode against this run's ready capture.
      const file = goldenFile("ready", w, h);
      const want = GOLDEN_WRITE ? golden.get(`ready-${w}x${h}`) ?? null : existsSync(file) ? readFileSync(file, "utf8") : null;
      ok(`${label}: the ready golden, byte for byte`, !!shot.html && want === shot.html, !shot.html ? "never settled" : want === null ? "no ready golden" : want === shot.html ? "" : firstDifference(want, shot.html));
      ok(`${label}: no "0.00", no trial and nothing free`, !!shot.html && !/0\.00|4\.99|\btrial\b|\bfree\b(?!: )/i.test(shot.html.replace(/<[^>]*>/g, " ")), "");
    }
  }
}

// ---------------------------------------------------------------------------
// Paywall v2 (docs/paywall-v2/plan.md, WP6's legs, written against WP5's
// contract in plan section 7: its `data-look` names and the states of 3.4)
//
// Two parts. First, every shell this build draws v1 in (all of them with
// the flag unset; 1.0 under `new-shell`) keeps v1 whatever the trial's
// facts say: a purchase the server read as a free trial gets v1's
// "You're in" and carries on, iOS is never asked, and Settings, Plan and
// You's card say v1's lines during a trial (plan 5.3: 1.0.0 shells keep
// them until `all`). These pass on any build.
//
// Second, wherever the build draws v2 (the 1.0.1 shell under `new-shell`,
// every shell under `all`): the sheet from every opener; its shelf for
// each introductory offer StoreKit can answer (trial, used, unknown, none,
// and a paid week) and with NEXT_PUBLIC_APP_TRIAL_COPY=off; its numbers,
// questions and rules; the first-screen fit rule (3.3) at the five sizes;
// every state in 3.4; the purchase with a free-trial answer under each
// notification permission (granted, prompt, denied, no plugin) and with a
// paid or unknown answer under a trial shelf; one Demos on the trial's
// "You're in", opened from /boss and on Hostile Q&A; and Settings, Plan
// during a trial. These fail until WP5's sheet lands, and are skipped on a
// build with the flag unset.

const V2 = '[data-look="paywall-v2"]';
const inV2 = (name) => `${V2} [data-look="${name}"]`;
const CANCEL_PATH = "Settings, Plan, Manage plan, then Manage subscription";
/** content/settings-help.ts NATIVE_CANCEL_ANSWER's first two sentences: the way to cancel, the same in either last sentence. */
const HOW_TO_CANCEL = "Settings, Plan, Manage plan, then Manage subscription, which opens Apple's subscriptions. Cancel there.";
/** v2's terms under the tap (lib/paywall-v2-copy.ts `planTerms`), Yearly picked on open: with no trial, and with the 2-week trial. */
const V1_TERMS = "US$49.99 a year. Renews automatically until you cancel in Settings, Plan.";
const TRIAL_TERMS = "2 weeks free, then US$49.99 a year. Renews automatically until you cancel in Settings, Plan.";
/** The same for each plan, by its period: StoreKit's US prices in the stub. */
const PLAN_TERMS = { year: ["US$49.99", "a year"], month: ["US$9.99", "a month"], week: ["US$2.99", "a week"] };
const termsFor = (period, trial) => `${trial ? "2 weeks free, then " : ""}${PLAN_TERMS[period].join(" ")}. Renews automatically until you cancel in Settings, Plan.`;
/** The tap while the trial shows (Timothy, 17 Dec), its length StoreKit's 2 weeks. */
const TRIAL_TAP = "Start 2-week free trial";
const MANTRA = "Money never buys stars, streaks, or a higher score.";
/** v2's headline where the opener brings none (18 Dec), the reassurance over the trial's tap, and what Premium adds after the Log's line. */
const V2_HEADLINE = "Every recording scored, every day";
const NO_PAYMENT = "No payment due now";
const V2_ADDS = ["Speed rush, Interview, more Hostile Q&A", "Any Weekly boss topic, any time"];
/** Under the sheet's own headline, what free keeps (the review of 18 Dec): DAILY_GRANT's 3. */
const V2_ALLOWANCE = "Free plan: 3 a day";
/** lib/paywall-v2-copy.ts SHEET_V2_COPY's two refund answers: Apple's, and the web Terms' rule for a plan bought on the web. */
const APPLE_REFUND = "Apple takes every payment in the app, so refunds go through Apple: reportaproblem.apple.com, then Request a refund.";
const WEB_REFUND = "Ethos refunds part of a month only where the Australian Consumer Law says it must. Ask at hello@speakethos.com.";
/** A date as the sheet writes one ("Mon 21 Dec"). */
const DATE_WORD = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2} [A-Z][a-z]{2}\b/;
/** CLAUDE.md's banned words, as words. */
const BANNED = /\b(gym|workouts?|drills?|reps?|training)\b/i;
/** Text as a person reads it: curly apostrophes straightened, spaces collapsed. */
const straight = (s) => (s ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
/** The labels a date computed between `t0` and `t1` can read: one, or two either side of a midnight. */
const labelsAt = (f, t0, t1) => [...new Set([t0, t1].map(f))];
/** The cancel-by date of a free 2 weeks bought at `t`, and its end, as the sheet labels them. */
const cancelByOf = (t) => dayLabel(cancelByDate(trialFrom(t), ZONE));
const endOf = (t) => dayLabel(localDate(trialFrom(t), ZONE));
/** The timeline's days for a trial bought at `t`: "Day 12" (11 when bought in the hour after midnight) and "Day 14". */
const cancelDayOf = (t) => {
  const c = cancelByDate(trialFrom(t), ZONE);
  const now = localDate(t, ZONE);
  return Math.round((Date.UTC(c.y, c.m - 1, c.d) - Date.UTC(now.y, now.m - 1, now.d)) / 86_400_000);
};
const endDayOf = (t) => dayNumber(t, trialFrom(t), ZONE);
/** What a timeline in Timothy's three lines reads for a trial bought at `t`, picked plan at `price`, the middle line by what the phone can do (one short line a step, 18 Dec). */
const timelineFor = (t, price, middle) =>
  `How your free trial works Today Full access Day ${cancelDayOf(t)}, ${cancelByOf(t)} ${middle} Day ${endDayOf(t)}, ${endOf(t)} You pay ${price}`;
const MIDDLE = {
  granted: "We remind you",
  prompt: "We can remind you",
  denied: "Notifications are off. Cancel by then and it stays free",
  absent: "Cancel by then and it stays free",
};

/** Open the sheet at `path` and wait for v2's root; once the shelf has its product (`until`), let it settle. */
async function openV2(page, path = "/?paywall=1", until = "paywall-terms") {
  await page.goto(`${BASE}${path}`);
  await settle(page);
  const up = await page.waitForSelector(V2, { timeout: 12000 }).then(() => true, () => false);
  if (up) {
    if (until) await page.waitForSelector(inV2(until), { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await sleep(1100);
  }
  return up;
}

/** `openV2` for a leg: false when the sheet never opened, said once as the leg's failure so the rest of the leg can be skipped. */
async function upOr(what, page, path = "/?paywall=1", until = "paywall-terms") {
  const up = await openV2(page, path, until);
  if (!up) ok(`${what}: the v2 sheet opens`, false);
  return up;
}

/** Every full page load from now on (v1 reloads 900ms after "You're in"; the trial's waits for an answer). */
function loadsOf(page) {
  const loads = [];
  page.on("load", () => loads.push(Date.now()));
  return loads;
}

/**
 * The sheet measured as the fit rule (plan 3.3) reads it, with nothing
 * scrolled. "Whole" is inside the screen less the iPhone's `insets` and
 * inside every clipping or scrolling box around it: a benefit under the
 * fixed shelf is not on the first screen.
 */
function measure(page, insets = null) {
  return page.evaluate(
    ({ V2, top0, bottom0 }) => {
      const root = document.querySelector(V2);
      if (!root) return null;
      const q = (n) => root.querySelector(`[data-look="${n}"]`);
      const visible = (el) => !!el && el.getBoundingClientRect().height > 0 && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
      const whole = (el) => {
        if (!visible(el)) return false;
        let top = top0;
        let bottom = innerHeight - bottom0;
        for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
          if (getComputedStyle(a).overflowY === "visible") continue;
          const r = a.getBoundingClientRect();
          top = Math.max(top, r.top);
          bottom = Math.min(bottom, r.bottom);
        }
        const r = el.getBoundingClientRect();
        return r.top >= top - 0.5 && r.bottom <= bottom + 0.5;
      };
      // Whole, and above the scroller's foot fade (32px, drawn while there is more under it): read, not washed.
      const clear = (el) => {
        if (!whole(el)) return false;
        const fade = el.closest(".paywall-scroll[data-more]");
        return !fade || el.getBoundingClientRect().bottom <= fade.getBoundingClientRect().bottom - 32 + 0.5;
      };
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
      };
      const px = (el) => (el ? parseFloat(getComputedStyle(el).fontSize) : 0);
      const leaves = (el) => [...el.querySelectorAll("*")].filter((e) => e.childElementCount === 0);
      const lists = [...root.querySelectorAll("ul")].filter((u) => !u.closest('[data-look="paywall-questions"]'));
      const benefits = lists.length ? [...lists[0].children].filter((c) => c.tagName === "LI") : [];
      // v2's billed prices: each plan row's (17 Dec), the largest money on the sheet (3.1.2(c)).
      const prices = [...root.querySelectorAll('[data-look="paywall-plan-price"]')];
      const price = root.querySelector('[role="radio"][aria-checked="true"] [data-look="paywall-plan-price"]');
      const figures = prices.flatMap((p) => [p, ...leaves(p)]).filter((e) => /\d/.test(e.textContent ?? ""));
      const money = leaves(root).filter((e) => !prices.some((p) => p.contains(e)) && visible(e) && /\$\s?\d|\d\.\d\d\b/.test(e.textContent ?? ""));
      const taps = [...root.querySelectorAll(".tap, .tap-tonal")].filter((e) => visible(e) && !e.disabled && e.getAttribute("aria-disabled") !== "true");
      const buttons = [...root.querySelectorAll("button, a")];
      const notNow = buttons.find((b) => /^Not now$/.test((b.textContent ?? "").trim()));
      const classes = [root, ...root.querySelectorAll("*")].map((e) => e.getAttribute("class") ?? "").join(" ");
      const head = q("paywall-v2-headline");
      const lines = head ? Math.round(head.getBoundingClientRect().height / (parseFloat(getComputedStyle(head).lineHeight) || px(head) * 1.2)) : 0;
      const SHELF = ["paywall-terms", "paywall-subscribe", "paywall-links", "paywall-timeline", "paywall-plans", "paywall-done", "paywall-v2-headline", "paywall-allowance", "paywall-benefits", "paywall-no-payment", "paywall-questions"];
      const scroller = root.querySelector(".paywall-scroll");
      return {
        foot: scroller ? Math.round(scroller.getBoundingClientRect().bottom) : null,
        shelf: Object.fromEntries(SHELF.map((n) => [n, q(n) ? whole(q(n)) : null])),
        clear: Object.fromEntries(SHELF.map((n) => [n, q(n) ? clear(q(n)) : null])),
        boxes: Object.fromEntries(SHELF.map((n) => [n, box(q(n))])),
        benefits: benefits.map((li) => ({ text: (li.textContent ?? "").replace(/\s+/g, " ").trim(), whole: whole(li), clear: clear(li) })),
        steps: [...root.querySelectorAll('[data-look="paywall-timeline"] > li')].map((li) => Math.round(li.firstElementChild?.nextElementSibling ? Math.max(...[...li.children].filter((c) => !c.matches("[aria-hidden]")).map((c) => c.getBoundingClientRect().height)) : 0)),
        headLines: lines,
        price: { px: Math.max(0, ...figures.map(px)), text: (price?.textContent ?? "").replace(/\s+/g, " ").trim() },
        money: money.map((e) => ({ px: px(e), text: (e.textContent ?? "").trim().slice(0, 40) })),
        tapPx: px(q("paywall-subscribe")),
        taps: taps.map((t) => (t.textContent ?? "").trim()),
        done: q("paywall-done") ? { whole: whole(q("paywall-done")), h: Math.round(q("paywall-done").getBoundingClientRect().height) } : null,
        line: (() => {
          const l = root.querySelector('[data-look="paywall-reminder-set"], [data-look="paywall-in-line"], [data-look="paywall-reminder-busy"]');
          return l ? { whole: whole(l) } : null;
        })(),
        plans: [...root.querySelectorAll('[role="radio"]')].map((r) => ({ whole: whole(r), clear: clear(r), checked: r.getAttribute("aria-checked") === "true", look: r.getAttribute("data-look") })),
        notNow: notNow ? { whole: whole(notNow) } : null,
        sage: /(^|[\s:-])sage-/.test(classes),
        premium: /\bcard-premium\b/.test(classes) || !!root.closest(".card-premium"),
      };
    },
    { V2, top0: insets?.top ?? 0, bottom0: insets?.bottom ?? 0 }
  );
}

/**
 * Every Demos on screen (DESIGN.md rule 9: one per screen), and how many
 * of them stand inside the v2 sheet. A Demos is DemosArt's root
 * (`data-demos`, WP5) or any picture of him drawn without it (DemosFigure,
 * a plain image of a pose), counted once; on screen means inside the
 * viewport and not hidden, faded to nothing or display:none, the step-off
 * included. His bust in a picture coin is product art, not a Demos
 * (DESIGN.md rule 9), and the splash is not a screen.
 */
function demos(page) {
  return page.evaluate((V2) => {
    const art = /\/(demos[-.]|demos-(512|768)\/)/;
    const figures = new Set(document.querySelectorAll("[data-demos]"));
    for (const img of document.querySelectorAll("img")) {
      let src = img.currentSrc || img.src || "";
      try {
        src = decodeURIComponent(src);
      } catch {}
      if (!art.test(src) || /demos-bust|splash-demos/.test(src)) continue;
      const fig = img.closest("[data-demos]") ?? img.parentElement;
      if (fig) figures.add(fig);
    }
    const list = [...figures].filter((f) => ![...figures].some((g) => g !== f && g.contains(f)));
    const shown = list.filter((f) => {
      const r = f.getBoundingClientRect();
      const onScreen = r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      return onScreen && f.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    });
    return { total: shown.length, inside: shown.filter((f) => !!f.closest(V2)).length };
  }, V2);
}

const hasLook = async (page, name) => (await page.locator(inV2(name)).count()) > 0;
/** The timeline's section as a person reads it: its head, then each step's day and line. */
const timelineText = async (page) => straight(await page.locator(`${V2} section:has([data-look="paywall-timeline"])`).innerText().catch(() => ""));
const lookText = async (page, name) => straight(await page.locator(inV2(name)).first().innerText({ timeout: 2000 }).catch(() => ""));
const moment = (page) => page.evaluate(() => document.documentElement.hasAttribute("data-premium-moment"));

/** The ledger's rules on whatever the sheet says (plan 3.2, Rules check; CLAUDE.md; COPY-RULES.md). */
function copyRules(label, text) {
  const hit = text.match(/\u2014/) ?? text.match(BANNED);
  ok(`${label}: no em dash and none of the banned words`, !hit, hit?.[0] ?? "");
  ok(`${label}: no "0.00" and no "$0"`, !/0\.00|\$\s?0(?![\d.])/.test(text), (text.match(/\S*0\.00\S*|\$\s?0\b/) ?? [""])[0]);
}

/** Tap a question's row and read what opened under it (plan 3.1, row 5: rows that open in place, each 44 tall or more). */
async function ask(page, which) {
  const row = page.locator(inV2(`paywall-q-${which}`)).first();
  if ((await row.count()) === 0) return null;
  const own = await row.evaluate((el) => el.matches("button, summary, [role=button]"));
  const tap = own ? row : row.locator("button, summary, [role=button]").first();
  const h = (await tap.boundingBox().catch(() => null))?.height ?? 0;
  await tap.click({ timeout: 3000 }).catch(() => {});
  await sleep(600);
  const open = await tap.evaluate((el) => el.getAttribute("aria-expanded") === "true" || !!el.closest("details")?.open).catch(() => false);
  return { h, open, text: straight(await said(page, inV2("paywall-questions"))) };
}

// -- Part one: v1's shells, whatever the trial's facts say ------------------

if (!GOLDEN_WRITE) {
  for (const [shell, agent] of V1_SHELLS) {
    // A purchase the server read as a free trial (or a paid month), on a
    // sheet that never offered one: v1's "You're in", then on, as v1 does.
    for (const [trial, notify] of [["free_trial", "prompt"], ["none", "granted"]]) {
      const what = `v1 in the ${shell} shell, a ${trial === "free_trial" ? "free-trial" : "paid"} answer`;
      const { context, page, errors } = await open({ app: true, agent, store: { intro: "trial", trial, notify } });
      await openSheet(page);
      const loads = loadsOf(page);
      await page.locator(`${SHEET} [data-look="paywall-subscribe"]`).click({ timeout: 5000 }).catch(() => {});
      const inside = await page.waitForSelector(`${SHEET} [data-look="paywall-youre-in"]`, { timeout: 8000 }).then(() => true, () => false);
      const at = Date.now();
      const text = straight(await said(page, SHEET));
      ok(`${what}: v1's You're in, with no trial line`, inside && text.includes("You're in") && text.includes("Premium is on this account now.") && !/\btrial\b|stays free|Cancel by|Remind me|listening/i.test(text) && (await page.locator(`${SHEET} [data-look="paywall-remind"]`).count()) === 0, text.slice(0, 160));
      await sleep(3000);
      ok(`${what}: it carries on after 900ms, as v1 does`, loads.some((t) => t >= at - 100), `${loads.length} loads`);
      const log = await lnLog(page);
      ok(`${what}: iOS never asked, no trial reminder booked`, !log.some((c) => c.method === "requestPermissions") && trialBookings(log).length === 0, log.map((c) => c.method).join(","));
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }

    // A free trial running: v1's plan lines, no trial words, no reminder row.
    // A Sandbox one too: Apple's own end, and StoreKit never asked for the offer (#779 reads it only where v2 is drawn).
    for (const state of ["trialRenews", "trialEnding", "trialSandbox"]) {
      const what = `v1 in the ${shell} shell, apple ${state}`;
      const { context, page, errors } = await open({ app: true, agent, store: { apple: state, intro: state === "trialSandbox" ? "used" : undefined, notify: "granted" } });
      await page.goto(`${BASE}/settings/plan`);
      await settle(page);
      const main = straight(await said(page, "main"));
      const row = straight(await page.locator('[data-look="manage-plan"]').innerText().catch(() => ""));
      ok(`${what}: Settings, Plan keeps v1's line, with no trial and no reminder row`, (state === "trialEnding" ? /Ends \d+/ : /Billed by Apple, renews/).test(row) && !/Free trial|Cancel by|stays free|Remind me/.test(main) && (await page.locator('[data-look="plan-trial-remind"]').count()) === 0, row);
      if (state === "trialSandbox") {
        const apples = dayLabel(localDate(Date.parse(APPLE_ROWS.trialSandbox.expires_at), ZONE)).replace(/^\w+ /, "");
        ok(`${what}: Apple's own end (${apples}), and no StoreKit read on the plan page`, row.includes(`renews ${apples}`) && (await npCalls(page, "getProducts")).length === 0, row);
      }
      await page.goto(`${BASE}/you`);
      await settle(page);
      const card = straight(await said(page, '[data-look="plan-card"]'));
      ok(`${what}: You's card keeps v1's words`, (state === "trialEnding" ? /Premium until \d+ \w{3}/ : /Renews \d+ \w{3}/).test(card) && !/Free trial/.test(card), card.slice(0, 120));
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  }
}

// -- Part two: the v2 sheet, wherever this build draws it -------------------

// The 1.0 shell first: it is the one that ships v2 (17 Dec); under new-shell only 1.0.1 draws it.
const V2_SHELLS = [
  ["1.0", UA],
  ["1.0.1", UA_101],
].filter(([, agent]) => v2For(MODE, agent));
if (V2_SHELLS.length === 0) console.log("(paywall v2: no shell draws v2 on this build, NEXT_PUBLIC_APP_PAYWALL_V2 unset; build with new-shell and run the gate again with it set)");

if (V2_SHELLS.length > 0 && !GOLDEN_WRITE) {
  // The whole of it in the first shell that draws v2 (1.0 by default); 1.0.1 again in brief at the end.
  const [shell, A] = V2_SHELLS[0];
  const v2 = (rest) => open({ app: true, agent: A, ...rest });
  const trialOffered = TRIAL_COPY;

  // The sheet from every opener: v2, StoreKit's price, nothing outside the App Store.
  for (const [name, path, walk] of OPENERS) {
    const { context, page, errors, outside } = await v2({ store: { intro: "trial" } });
    await page.goto(`${BASE}${path}`);
    await settle(page);
    if (walk) await walk(page);
    const up = await page.waitForSelector(V2, { timeout: 12000 }).then(() => true, () => false);
    ok(`v2 ${shell}, ${name}: the v2 sheet opens`, up);
    if (up) {
      await page.waitForSelector(inV2("paywall-terms"), { timeout: 8000 }).catch(() => {});
      await sleep(900);
      const text = straight(await said(page, V2));
      ok(`v2 ${shell}, ${name}: StoreKit's price, never ours; no ladder, code, drop or field`, text.includes("US$9.99") && !/A\$/.test(text) && !CODE.test(text) && !SOON.test(text) && !DROP.test(text) && (await page.locator(`${V2} .stair`).count()) === 0 && (await page.locator(`${V2} input`).count()) === 0, text.slice(0, 160));
      ok(`v2 ${shell}, ${name}: nothing restored or bought on opening`, (await npCalls(page, "restorePurchases")).length === 0 && (await npCalls(page, "purchaseProduct")).length === 0);
    }
    ok(`v2 ${shell}, ${name}: nothing outside the App Store`, outside.length === 0, outside.join(", "));
    ok(`v2 ${shell}, ${name}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }

  // The shelf for every introductory offer StoreKit can answer, from Today (whose opener brings no headline of its own).
  for (const intro of ["trial", "used", "unknown", "none", "paid"]) {
    const trialShown = intro === "trial" && trialOffered;
    const what = `v2 ${shell}, intro ${intro}${intro === "trial" && !trialOffered ? " with trial copy off" : ""}`;
    const t0 = Date.now();
    const { context, page, errors } = await v2({ store: { intro, notify: "granted" } });
    const up = await openV2(page);
    const cbs = labelsAt(cancelByOf, t0, Date.now());
    ok(`${what}: the v2 sheet opens`, up);
    if (!up) {
      await context.close();
      continue;
    }
    const text = straight(await said(page, V2));
    const terms = await lookText(page, "paywall-terms");
    const tap = await lookText(page, "paywall-subscribe");
    // The three plans (17 Dec): StoreKit's, in the sheet's order, Yearly picked on open.
    const plans = await page.locator(`${V2} [role="radio"]`).evaluateAll((rs) => rs.map((r) => ({ look: r.getAttribute("data-look"), on: r.getAttribute("aria-checked") === "true", text: (r.textContent ?? "").replace(/\s+/g, " ").trim() })));
    ok(`${what}: three plans, Yearly, Monthly, Weekly, Yearly picked`, plans.map((x) => x.look).join() === "paywall-plan-year,paywall-plan-month,paywall-plan-week" && plans.map((x) => x.on).join() === "true,false,false", JSON.stringify(plans));
    ok(`${what}: each plan its StoreKit price and period; Yearly its price a month and its saving against Monthly`, /^Yearly ?Save 58% ?US\$4\.17 a month ?US\$49\.99 ?a year$/.test(plans[0]?.text ?? "") && /^Monthly ?US\$9\.99 ?a month$/.test(plans[1]?.text ?? "") && /^Weekly ?US\$2\.99 ?a week$/.test(plans[2]?.text ?? ""), plans.map((x) => x.text).join(" | "));
    // One negation a state (COPY-RULES): "No payment due now" over the trial's tap, the mantra in the body where that line is not.
    const noPayment = await lookText(page, "paywall-no-payment");
    if (trialShown) ok(`${what}: "${NO_PAYMENT}" over the tap, and the mantra gives way to it`, noPayment === NO_PAYMENT && !text.includes(MANTRA), `${noPayment} | mantra ${text.split(MANTRA).length - 1}`);
    else ok(`${what}: no "${NO_PAYMENT}" without a trial, and the mantra once, in the body`, !(await hasLook(page, "paywall-no-payment")) && !text.includes(NO_PAYMENT) && text.split(MANTRA).length === 2, `${noPayment} | mantra ${text.split(MANTRA).length - 1}`);
    if (trialShown) {
      ok(`${what}: the trial's terms under the tap`, terms === TRIAL_TERMS, terms);
      ok(`${what}: the tap says ${TRIAL_TAP}`, tap === TRIAL_TAP, tap);
      ok(`${what}: "What if I forget to cancel?", not "How do I cancel?"`, (await hasLook(page, "paywall-q-forget")) && !(await hasLook(page, "paywall-q-cancel")));
      // The timeline (Timothy, 17 Dec), at every height: Today, Day 12, Day 14 with the picked plan's price.
      const tl = await timelineText(page);
      const wants = [t0, Date.now()].map((t) => timelineFor(t, "US$49.99", MIDDLE.granted));
      ok(`${what}: the timeline: Today full access, Day 12 we remind you, Day 14 the yearly price`, wants.includes(tl), `${tl} | want ${wants[0]}`);
    } else {
      ok(`${what}: the plain terms, exactly`, terms === V1_TERMS, terms);
      ok(`${what}: the tap says Subscribe`, tap === "Subscribe", tap);
      ok(`${what}: no timeline, no cancel-by line and no trial word`, !(await hasLook(page, "paywall-timeline")) && !(await hasLook(page, "paywall-cancel-by")) && !/\btrial\b|free trial|stays free|Cancel by/i.test(text), (text.match(/.{0,40}(\btrial\b|stays free|Cancel by).{0,40}/i) ?? [""])[0]);
      ok(`${what}: "How do I cancel?", not the forget question`, (await hasLook(page, "paywall-q-cancel")) && !(await hasLook(page, "paywall-q-forget")));
    }
    ok(`${what}: "Is it worth it?" and the refund asked`, (await hasLook(page, "paywall-q-worth")) && (await hasLook(page, "paywall-q-refund")));
    ok(`${what}: never the introductory offer's own price`, !/1\.99/.test(text));
    copyRules(what, text);
    const m = (await measure(page)) ?? { taps: [], money: [], price: { px: 0, text: "" }, benefits: [], headLines: 0 };
    ok(`${what}: one filled tap`, m.taps.length === 1, m.taps.join(" | "));
    ok(`${what}: plum, never sage`, m.premium && !m.sage);
    ok(`${what}: the plans' billed prices are the largest money on the sheet (3.1.2(c)): the picked one is Yearly's`, m.price.text.includes("US$49.99") && m.price.px >= 17 && m.money.every((x) => x.px < m.price.px), JSON.stringify({ price: m.price, money: m.money }));
    if (intro === "trial") {
      // The parts every shelf shares, read once.
      const head = await lookText(page, "paywall-v2-headline");
      ok(`${what}: the headline says what Premium does, in two lines at most, never a figure of theirs`, head === V2_HEADLINE && m.headLines <= 2, `${head} (${m.headLines} lines)`);
      const allowance = await lookText(page, "paywall-allowance");
      ok(`${what}: what free keeps stands under the headline`, allowance === V2_ALLOWANCE && (m.boxes?.["paywall-allowance"]?.top ?? 0) >= (m.boxes?.["paywall-v2-headline"]?.bottom ?? 1e9), `${allowance} ${JSON.stringify(m.boxes?.["paywall-allowance"])}`);
      // What Premium adds (18 Dec): three lines, the Log's with the person's own count (the fixtures' three weeks, so the free Log hides some).
      const lm = /^Your whole Log, all (\d+) recordings$/.exec(m.benefits[0]?.text ?? "");
      ok(`${what}: three lines of what Premium adds, the Log's with their own count`, m.benefits.length === 3 && !!lm && Number(lm[1]) >= 2 && m.benefits.slice(1).every((b, i) => b.text === V2_ADDS[i]), JSON.stringify(m.benefits.map((b) => b.text)));
      ok(`${what}: the questions under "Questions"`, /^Questions\b/.test(await lookText(page, "paywall-questions")), (await lookText(page, "paywall-questions")).slice(0, 40));
      ok(`${what}: no Demos on the sell state`, (await demos(page)).inside === 0);
    }
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }

  // The questions open in place, and each answer is the one plan 3.2 gives its state.
  for (const notify of ["granted", "prompt", "denied", "absent"]) {
    const what = `v2 ${shell}, questions with notifications ${notify}`;
    const t0 = Date.now();
    const { context, page, errors } = await v2({ store: { intro: "trial", notify } });
    if (!(await openV2(page))) {
      ok(`${what}: the v2 sheet opens`, false);
      await context.close();
      continue;
    }
    const cbs = labelsAt(cancelByOf, t0, Date.now());
    const refund = await ask(page, "refund");
    ok(`${what}: the refund goes through Apple, and opens in place, 44 tall or more`, !!refund && refund.open && refund.h >= 44 && refund.text.includes("Apple takes every payment in the app, so refunds go through Apple: reportaproblem.apple.com, then Request a refund."), refund?.text.slice(0, 200));
    const worth = await ask(page, "worth");
    const busy = /On \d+ of your last 14 days you went past the free 3 scored recordings\./;
    const quiet = trialOffered
      ? cbs.map((d) => `Use it the way you practise now, then decide by ${d}. Your recordings stay on your account either way.`)
      : ["Free keeps 3 scored recordings a day and the last 7 days of your Log. The list above is what Premium adds."];
    ok(`${what}: "Is it worth it?" says the busy days, or the plain answer`, !!worth && worth.open && worth.h >= 44 && (busy.test(worth.text) || quiet.some((a) => worth.text.includes(a))), worth?.text.slice(0, 240));
    if (trialOffered) {
      const forget = await ask(page, "forget");
      const want = (d) =>
        notify === "denied"
          ? `Notifications are off for Ethos on this phone, so keep the date: cancel by ${d} in ${CANCEL_PATH}.`
          : notify === "absent"
            ? `Keep the date: cancel by ${d} in ${CANCEL_PATH}.`
            : notify === "prompt"
              ? `Once you start, Ethos asks to send you notifications, then reminds you at 9 am on ${d}. To cancel: ${CANCEL_PATH}.`
              : `Ethos reminds you at 9 am on ${d}. To cancel: ${CANCEL_PATH}.`;
      ok(`${what}: "What if I forget to cancel?" answers for this phone`, !!forget && forget.open && forget.h >= 44 && cbs.some((d) => forget.text.includes(want(d))), forget?.text.slice(0, 300));
      // The timeline's day-12 step says what the phone will do (granted: we remind you; never asked: once you allow it; denied or no plugin: the date to keep), never "last day".
      const tl = await timelineText(page);
      const step = MIDDLE[notify];
      ok(`${what}: the timeline's day-12 step says "${step}", never "last day"`, cbs.some((d) => tl.includes(`${d} ${step} Day`)) && !/last day/i.test(tl), tl);
    } else {
      const cancel = await ask(page, "cancel");
      ok(`${what}: "How do I cancel?" is Settings, Plan's way`, !!cancel && cancel.open && cancel.h >= 44 && cancel.text.includes(HOW_TO_CANCEL), cancel?.text.slice(0, 240));
    }
    const log = await lnLog(page);
    ok(`${what}: reading the questions asks iOS nothing`, !log.some((c) => c.method === "requestPermissions" || c.method === "schedule"), log.map((c) => c.method).join(","));
    copyRules(what, straight(await said(page, V2)));
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  // How do I cancel, on a shelf with no trial.
  {
    const what = `v2 ${shell}, questions with the week used`;
    const { context, page } = await v2({ store: { intro: "used", notify: "granted" } });
    if (await upOr(what, page)) {
      const cancel = await ask(page, "cancel");
      ok(`${what}: "How do I cancel?" is Settings, Plan's way`, !!cancel && cancel.open && cancel.h >= 44 && cancel.text.includes(HOW_TO_CANCEL), cancel?.text.slice(0, 240));
    }
    await context.close();
  }

  // Loading: v1's loading shelf, and no trial word before StoreKit answers.
  {
    const what = `v2 ${shell}, loading`;
    const { context, page, errors } = await v2({ store: { intro: "trial", products: "hang" } });
    if (await upOr(what, page, "/?paywall=1", null)) {
      await sleep(1200);
      const text = straight(await said(page, V2));
      const sub = page.locator(inV2("paywall-subscribe"));
      const disabled = (await sub.count()) === 1 && (await sub.evaluate((b) => b.disabled || b.getAttribute("aria-disabled") === "true"));
      ok(`${what}: the plans and the terms held, the timeline's room held, and Subscribe disabled`, (await hasLook(page, "paywall-plans-hold")) && (await hasLook(page, "paywall-terms-hold")) && (!trialOffered || (await hasLook(page, "paywall-timeline-hold"))) && disabled && (await lookText(page, "paywall-subscribe")) === "Subscribe");
      ok(`${what}: no trial word before StoreKit answers`, !/\btrial\b|free trial|stays free|Cancel by/i.test(text) && !(await hasLook(page, "paywall-timeline")) && !(await hasLook(page, "paywall-cancel-by")), text.slice(0, 160));
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    }
    await context.close();
  }
  // No product (the premium-states plan, P4): the line in the one slot,
  // its "email us" the door, and Try again, which reads StoreKit again.
  {
    const what = `v2 ${shell}, no product`;
    const { context, page } = await v2({ store: { intro: "trial", products: "none" } });
    if (await upOr(what, page, "/?paywall=1", null)) {
      await sleep(1500);
      const text = straight(await said(page, V2));
      const line = straight(await page.locator(inV2("paywall-store-line")).first().innerText().catch(() => ""));
      ok(`${what}: "Premium didn't load from the App Store. Try again, or email us." and Try again`, line === "Premium didn't load from the App Store. Try again, or email us." && (await page.locator(`${V2} button`, { hasText: /^Try again$/ }).count()) === 1, line || text.slice(0, 160));
      const mail = await page.locator(`${V2} [data-look="paywall-store-line"] a[href^="mailto:"]`).first().getAttribute("href").catch(() => null);
      ok(`${what}: "email us" is the mail to Ethos`, !!mail && decodeURIComponent(mail).includes("Premium didn't load"), mail ?? "(none)");
      ok(`${what}: said as an alert, in the sheet's cream, never terracotta`, (await page.locator(`${V2} [role="alert"][data-look="paywall-store-line"]`).count()) === 1 && !(await page.locator(inV2("paywall-store-line")).first().evaluate((el) => /terracotta/.test(el.className))));
      const reads = (await npCalls(page, "getProducts")).length;
      await page.locator(`${V2} button`, { hasText: /^Try again$/ }).click({ timeout: 3000 }).catch(() => {});
      await sleep(800);
      ok(`${what}: Try again reads StoreKit again`, (await npCalls(page, "getProducts")).length > reads);
    }
    await context.close();
  }

  // The first-screen fit (18 Dec: Timothy's 4/10 against Charles Liu's
  // four tests). At every size the shelf holds the terms, the tap, the
  // link row and, with a trial, "No payment due now", whole. From 844 tall
  // the first screen sells whole: the headline, the three lines of what
  // Premium adds, the three plans and the trial's whole timeline, with
  // nothing under the scroller's fade. From 640 tall (375x667) the three
  // lines and the three plans are whole, the picked plan's billed price
  // with them, and the fade starts under the plans. Under 640 the head
  // scrolls with the body, and the no-trial sheet still shows its picked plan.
  const FIT = [
    { w: 320, h: 568 },
    { w: 375, h: 667 },
    { w: 390, h: 844 },
    { w: 430, h: 932 },
    { w: 320, h: 692, insets: { top: 59, bottom: 34 } },
  ];
  for (const size of FIT) {
    const tag = `${size.w}x${size.h}${size.insets ? " under 59/34 insets" : ""}`;
    const tall = size.h - (size.insets ? size.insets.top + size.insets.bottom : 0);
    for (const intro of trialOffered ? ["trial", "used"] : ["used"]) {
      const what = `v2 fit ${tag}, ${intro === "trial" ? "the trial's sheet" : "no trial"}`;
      const { context, page } = await v2({ w: size.w, h: size.h, insets: size.insets, store: { intro, notify: "granted" } });
      if (!(await openV2(page))) {
        ok(`${what}: the v2 sheet opens`, false);
        await context.close();
        continue;
      }
      const m = (await measure(page, size.insets)) ?? { shelf: {}, boxes: {}, benefits: [], money: [], price: { px: 0 }, plans: [], clear: {}, steps: [] };
      const trial = intro === "trial";
      const want = ["paywall-terms", "paywall-subscribe", "paywall-links", ...(trial ? ["paywall-no-payment"] : [])];
      ok(`${what}: the terms, the tap, the link row${trial ? ' and "No payment due now"' : ""} on the first screen`, want.every((n) => m.shelf[n] === true), JSON.stringify(Object.fromEntries(want.map((n) => [n, m.boxes[n]]))));
      if (tall >= 640) {
        ok(`${what}: the three lines of what Premium adds, clear of the fade`, m.benefits.length === 3 && m.benefits.every((b) => b.clear), JSON.stringify(m.benefits));
        ok(`${what}: the three plans whole and clear of the fade, the picked one Yearly`, m.plans.length === 3 && m.plans.every((p) => p.clear) && m.plans.some((p) => p.checked && p.look === "paywall-plan-year"), JSON.stringify(m.plans));
      } else if (!trial) {
        ok(`${what}: the picked plan, Yearly, whole on the first screen`, m.plans.some((p) => p.checked && p.whole && p.look === "paywall-plan-year"), JSON.stringify(m.plans));
      }
      if (tall >= 640) {
        ok(`${what}: what free keeps on the first screen, under the headline`, m.shelf["paywall-allowance"] === true, JSON.stringify(m.boxes["paywall-allowance"]));
        // The timeline begins on the first screen: whole and clear of the fade from 800 tall, its first step under the fade on a shorter phone, so there is always a sign of more below (the review of 18 Dec).
        if (trial) ok(`${what}: the timeline begins on the first screen`, (m.boxes["paywall-timeline"]?.top ?? 1e9) < (m.foot ?? 0), JSON.stringify({ timeline: m.boxes["paywall-timeline"], foot: m.foot }));
        // Rhythm belongs to the parent (DESIGN rule 7): no band between the sheet's blocks over 64px, nothing pushed down by a spacer.
        const order = ["paywall-benefits", "paywall-plans", ...(trial ? ["paywall-timeline"] : []), "paywall-questions"].map((n) => m.boxes[n]);
        const bands = order.slice(1).map((b, i) => (b && order[i] ? b.top - order[i].bottom : 999));
        ok(`${what}: no band over 64px between the blocks`, bands.every((g) => g >= 0 && g <= 64), JSON.stringify(bands));
      }
      if (tall >= 800) {
        ok(`${what}: the headline on the first screen`, m.clear["paywall-v2-headline"] === true, JSON.stringify(m.boxes["paywall-v2-headline"]));
        if (trial) ok(`${what}: the whole timeline clear of the fade, one line a step`, m.clear["paywall-timeline"] === true && m.steps.every((h) => h <= 24), JSON.stringify({ box: m.boxes["paywall-timeline"], steps: m.steps }));
      }
      ok(`${what}: the three lines of what Premium adds come before the plans`, m.benefits.length === 3 && (m.boxes["paywall-plans"]?.top ?? 0) > (m.boxes["paywall-benefits"]?.bottom ?? 1e9), JSON.stringify({ benefits: m.boxes["paywall-benefits"], plans: m.boxes["paywall-plans"] }));
      ok(`${what}: the tap 48 tall, the link row one line`, (m.boxes["paywall-subscribe"]?.h ?? 0) >= 48 && (m.boxes["paywall-links"]?.h ?? 99) <= 46, JSON.stringify({ tap: m.boxes["paywall-subscribe"]?.h, links: m.boxes["paywall-links"]?.h }));
      ok(`${what}: the plans' billed prices the largest money`, m.price.px >= 17 && m.money.every((x) => x.px < m.price.px), JSON.stringify({ price: m.price.px, money: m.money }));
      ok(`${what}: no "0.00" on the sheet`, !/0\.00/.test(straight(await said(page, V2))));
      await context.close();
    }
  }

  // The trial's "You're in" on the first screen at the five sizes: what the phone did about the reminder, and Done, whole; Done ends the moment.
  for (const size of FIT) {
    const tag = `${size.w}x${size.h}${size.insets ? " under 59/34 insets" : ""}`;
    const what = `v2 fit ${tag}, the trial's You're in`;
    const { context, page } = await v2({ w: size.w, h: size.h, insets: size.insets, store: { intro: "trial", trial: "free_trial", notify: "granted" } });
    if (!(await upOr(what, page))) {
      await context.close();
      continue;
    }
    await page.locator(inV2("paywall-subscribe")).click({ timeout: 5000 }).catch(() => {});
    const inside = await page.waitForSelector(inV2("paywall-reminder-set"), { timeout: 10000 }).then(() => true, () => false);
    await sleep(900);
    const m = inside ? await measure(page, size.insets) : null;
    ok(`${what}: "Reminder set" and Done whole on the first screen, Done 48 tall`, !!m?.line?.whole && !!m?.done?.whole && (m?.done?.h ?? 0) >= 48, JSON.stringify({ line: m?.line, done: m?.done }));
    // Demos as the price drop stands him (plan 3.4): pose hello, 112, or 88 under 360 wide.
    const fig = await page.evaluate((V2) => {
      const root = document.querySelector(V2);
      const src = (i) => decodeURIComponent(i.currentSrc || i.src || "");
      const el = root?.querySelector("[data-demos]") ?? [...(root?.querySelectorAll("img") ?? [])].find((i) => /\/demos[-.]|demos-(512|768)\//.test(src(i)))?.parentElement;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const img = el.querySelector("img");
      return { w: Math.round(r.width), src: img ? src(img).slice(-40) : "" };
    }, V2);
    const tall = size.w < 360 ? 88 : 112;
    ok(`${what}: Demos says hello at ${tall}`, !!fig && fig.w === tall && /hello/.test(fig.src), JSON.stringify(fig));
    await page.locator(`${V2} button`, { hasText: /^Done$/ }).first().click({ timeout: 3000 }).catch(() => {});
    const over = await page.waitForFunction(() => !document.documentElement.hasAttribute("data-premium-moment"), null, { timeout: 5000 }).then(() => true, () => false);
    ok(`${what}: Done ends the moment`, inside && over);
    await context.close();
  }

  // Each plan picked: the tap buys that plan; the terms and the timeline's day-14 line say its price and period.
  if (trialOffered) {
    for (const [period, id] of [["month", MONTHLY], ["week", WEEKLY], ["year", YEARLY]]) {
      const what = `v2 ${shell}, ${period === "year" ? "Yearly" : period === "month" ? "Monthly" : "Weekly"} picked`;
      const t0 = Date.now();
      const { context, page, errors } = await v2({ store: { intro: "trial", trial: "free_trial", notify: "granted" } });
      if (!(await upOr(what, page))) {
        await context.close();
        continue;
      }
      await page.locator(inV2(`paywall-plan-${period}`)).click({ timeout: 5000 }).catch(() => {});
      await sleep(400);
      const on = await page.locator(`${V2} [role="radio"][aria-checked="true"]`).getAttribute("data-look").catch(() => null);
      const terms = await lookText(page, "paywall-terms");
      const tl = await timelineText(page);
      const price = PLAN_TERMS[period][0];
      ok(`${what}: picked, and the terms say its price and period after the trial`, on === `paywall-plan-${period}` && terms === termsFor(period, true), `${on} | ${terms}`);
      ok(`${what}: the timeline's Day 14 says its price`, [t0, Date.now()].some((t) => tl === timelineFor(t, price, MIDDLE.granted)), tl);
      ok(`${what}: the tap still says ${TRIAL_TAP}`, (await lookText(page, "paywall-subscribe")) === TRIAL_TAP);
      await page.locator(inV2("paywall-subscribe")).click({ timeout: 5000 }).catch(() => {});
      await page.waitForSelector(inV2("paywall-youre-in"), { timeout: 10000 }).catch(() => {});
      const buys = await npCalls(page, "purchaseProduct");
      ok(`${what}: the tap buys ${id}`, buys.length === 1 && buys[0].options.productIdentifier === id, JSON.stringify(buys.map((b) => b.options.productIdentifier)));
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
    // Arrows move the pick (DESIGN.md rule 10: radio groups on useRovingRadio).
    {
      const what = `v2 ${shell}, the plans by keyboard`;
      const { context, page } = await v2({ store: { intro: "trial", notify: "granted" } });
      if (await upOr(what, page)) {
        await page.locator(inV2("paywall-plan-year")).focus().catch(() => {});
        await page.keyboard.press("ArrowDown");
        await sleep(300);
        const on = await page.locator(`${V2} [role="radio"][aria-checked="true"]`).getAttribute("data-look").catch(() => null);
        const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-look"));
        ok(`${what}: ArrowDown picks Monthly and moves the focus to it`, on === "paywall-plan-month" && focused === "paywall-plan-month", `${on} ${focused}`);
      }
      await context.close();
    }
  }

  // StoreKit with no offer on any plan: the plain sheet, no trial word, and the plans as ever.
  {
    const what = `v2 ${shell}, no introductory offer on any plan`;
    const { context, page } = await v2({ store: { intro: "none", notify: "granted" } });
    if (await upOr(what, page)) {
      const text = straight(await said(page, V2));
      ok(`${what}: Subscribe, the plain terms, no timeline and no trial word`, (await lookText(page, "paywall-subscribe")) === "Subscribe" && (await lookText(page, "paywall-terms")) === V1_TERMS && !(await hasLook(page, "paywall-timeline")) && !/\btrial\b|stays free/i.test(text), text.slice(0, 200));
    }
    await context.close();
  }

  // The purchase with a free-trial answer, under each notification permission (plan 3.4, D4, 5.4).
  for (const notify of ["granted", "prompt", "denied", "absent"]) {
    const what = `v2 ${shell}, a free trial bought, notifications ${notify}`;
    const { context, page, errors, outside } = await v2({ store: { intro: "trial", trial: "free_trial", notify } });
    const seen = verifies(page);
    if (!(await openV2(page))) {
      ok(`${what}: the v2 sheet opens`, false);
      await context.close();
      continue;
    }
    const loads = loadsOf(page);
    const t0 = Date.now();
    await page.locator(inV2("paywall-subscribe")).click({ timeout: 5000 }).catch(() => {});
    const inside = await page.waitForSelector(inV2("paywall-youre-in"), { timeout: 10000 }).then(() => true, () => false);
    const t1 = Date.now();
    await sleep(700);
    const cbs = labelsAt(cancelByOf, t0, t1);
    const ends = labelsAt(endOf, t0, t1);
    const text = straight(await said(page, V2));
    const cb = cbs.find((d) => text.includes(`Cancel by ${d} and it stays free.`)) ?? null;
    const buys = await npCalls(page, "purchaseProduct");
    const fin = await npCalls(page, "finishTransaction");
    ok(`${what}: bought for the account, verified, then finished`, buys.length === 1 && /^[0-9a-f-]{36}$/.test(buys[0].options.appAccountToken ?? "") && seen.length === 1 && fin.length === 1, `${buys.length} buys, ${seen.length} verifies, ${fin.length} finishes`);
    ok(`${what}: the trial's You're in, in Demos's words`, inside && text.includes("You're in. I'll be listening."), text.slice(0, 200));
    ok(`${what}: Cancel by the date a customer would read (Sandbox's 3 minutes never shown)`, !!cb, `want ${cbs.join(" or ")}`);
    const d = await demos(page);
    ok(`${what}: one Demos on screen, his in the sheet`, d.total === 1 && d.inside === 1, JSON.stringify(d));
    ok(`${what}: <html data-premium-moment> while it is up`, await moment(page));
    await sleep(2500);
    ok(`${what}: nothing reloads until it is answered`, loads.length === 0 && (await hasLook(page, "paywall-youre-in")), `${loads.length} loads`);
    const done = page.locator(`${V2} button`, { hasText: /^Done$/ });
    ok(`${what}: bought Yearly, the plan picked on open`, buys[0]?.options?.productIdentifier === YEARLY, buys[0]?.options?.productIdentifier);
    ok(`${what}: no Remind me tap and no Not now: one tap, Done`, !(await hasLook(page, "paywall-remind")) && !/Remind me|Not now/.test(text) && (await done.count()) === 1 && ((await measure(page))?.taps.length ?? 0) === 1, text.slice(0, 240));
    if (notify === "granted" || notify === "prompt") {
      // Booked by itself once the server verified the trial (Timothy, 17 Dec): "we remind you" is true.
      await page.waitForFunction((V2) => /Reminder set for/.test(document.querySelector(V2)?.textContent ?? ""), V2, { timeout: 5000 }).catch(() => {});
      await sleep(400);
      const after = straight(await said(page, V2));
      const log = await lnLog(page);
      const booked = trialBookings(log);
      const at = booked[0] ? Date.parse(booked[0].schedule?.at) : NaN;
      const asks = log.filter((c) => c.method === "requestPermissions").length;
      const askedFirst = notify === "prompt" ? asks === 1 && log.findIndex((c) => c.method === "requestPermissions") < log.findIndex((c) => c.method === "schedule") : asks === 0;
      ok(`${what}: ${notify === "prompt" ? "iOS asked on You're in, with no tap, then" : "nothing asked, and"} booked for 9 am on the cancel-by date, id 4390`, booked.length === 1 && askedFirst && clockAt(at, ZONE) === "09:00" && dayLabel(localDate(at, ZONE)) === cb, JSON.stringify({ at: booked[0]?.schedule?.at, asks }));
      ok(`${what}: the reminder is on the cancel-by day: day ${cancelDayOf(t0)} of the trial`, booked.length === 1 && dayNumber(t0, at, ZONE) === cancelDayOf(t0), String(booked[0]?.schedule?.at));
      ok(`${what}: the notification says one date and nothing else`, booked.length === 1 && booked[0].title === "Demos checked the calendar" && ends.some((e) => booked[0].body === `Your free trial of Ethos Premium ends ${e}.`) && booked[0].extra?.kind === "ethos-trial", JSON.stringify({ title: booked[0]?.title, body: booked[0]?.body }));
      ok(`${what}: "Reminder set for" the date, 9 am`, !!cb && after.includes(`Reminder set for ${cb}, 9 am.`), after.slice(0, 240));
    } else {
      await sleep(600);
      const log = await lnLog(page);
      const line = notify === "denied" ? `Notifications are off for Ethos on this phone. To cancel: ${CANCEL_PATH}.` : `To cancel: ${CANCEL_PATH}.`;
      ok(`${what}: ${notify === "denied" ? "notifications are off, the date to keep" : "the date to keep"} and the way to cancel, and Done`, text.includes(line) && !!cb && (notify === "denied" || !/Notifications are off/.test(text)), text.slice(0, 240));
      ok(`${what}: iOS asked nothing, nothing booked`, notify === "absent" ? log.length === 0 : !log.some((c) => c.method === "requestPermissions" || c.method === "schedule"), log.map((c) => c.method).join(","));
    }
    await done.first().click({ timeout: 3000 }).catch(() => {});
    const over = await page.waitForFunction(() => !document.documentElement.hasAttribute("data-premium-moment"), null, { timeout: 5000 }).then(() => true, () => false);
    ok(`${what}: Done ends the moment`, over);
    copyRules(what, text);
    ok(`${what}: nothing outside the App Store`, outside.length === 0, outside.join(", "));
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }

  // The same, on a production trial (its end is Apple's), and on a shelf that offered none (the server says it was one: it is true, plan 6).
  for (const [store, what] of [
    [{ intro: "trial", trial: "free_trial", trialEnv: "Production", notify: "granted" }, "a production trial"],
    [{ intro: "used", trial: "free_trial", notify: "granted" }, "a free trial under the no-trial shelf"],
  ]) {
    const label = `v2 ${shell}, ${what}`;
    const { context, page } = await v2({ store });
    if (!(await upOr(label, page))) {
      await context.close();
      continue;
    }
    const t0 = Date.now();
    await page.locator(inV2("paywall-subscribe")).click({ timeout: 5000 }).catch(() => {});
    const inside = await page.waitForSelector(inV2("paywall-youre-in"), { timeout: 10000 }).then(() => true, () => false);
    await sleep(700);
    const cbs = labelsAt(cancelByOf, t0, Date.now());
    const text = straight(await said(page, V2));
    ok(`${label}: the trial's You're in with its cancel-by date`, inside && text.includes("You're in. I'll be listening.") && cbs.some((d) => text.includes(`Cancel by ${d} and it stays free.`)), text.slice(0, 200));
    await context.close();
  }

  // A paid month, or an answer that says nothing of a trial, under the trial's shelf: v1's "You're in", no trial lines, and on.
  for (const trial of ["none", undefined]) {
    const what = `v2 ${shell}, ${trial ? "a paid answer" : "an answer with no trial facts"} under the trial's shelf`;
    const { context, page, errors } = await v2({ store: { intro: "trial", trial, notify: "granted" } });
    if (!(await upOr(what, page))) {
      await context.close();
      continue;
    }
    const loads = loadsOf(page);
    await page.locator(inV2("paywall-subscribe")).click({ timeout: 5000 }).catch(() => {});
    const inside = await page.waitForSelector(inV2("paywall-youre-in"), { timeout: 10000 }).then(() => true, () => false);
    const at = Date.now();
    // The shelf cross-fades (Morph): the outgoing sell state stays, inert and
    // aria-hidden, for its fade. Read the sheet once it has gone.
    await page.waitForFunction((V2) => !document.querySelector(`${V2} [inert]`), V2, { timeout: 600 }).catch(() => {});
    const text = straight(await said(page, V2));
    ok(`${what}: v1's You're in`, inside && text.includes("You're in") && text.includes("Premium is on this account now."), text.slice(0, 200));
    ok(`${what}: no trial line, no reminder, no Demos`, !/stays free|Cancel by|Remind me|listening|\btrial\b/i.test(text) && !(await hasLook(page, "paywall-remind")) && (await demos(page)).inside === 0, (text.match(/.{0,40}(stays free|Cancel by|Remind me|listening|\btrial\b).{0,40}/i) ?? [""])[0]);
    await sleep(3000);
    ok(`${what}: it carries on after 900ms, as v1 does`, loads.some((t) => t >= at - 100), `${loads.length} loads`);
    ok(`${what}: nothing asked of iOS`, !(await lnLog(page)).some((c) => c.method === "requestPermissions" || c.method === "schedule"));
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }

  // The other states (plan 3.4), each as v1 says it, under the trial's shelf where a trial could be offered.
  const STATES = [
    // Ask to Buy (the premium-states plan, P4): the tap is Done, which closes the sheet; no second purchase.
    { name: "pending", open: { store: { intro: "trial", purchase: "pending", notify: "granted" } }, tap: "subscribe", says: "Waiting for approval on your Apple Account. Premium turns on here once it's approved.", noRemind: true, noCancelBy: true, noDates: true, oneTap: true, pendingDone: true },
    // Apple took it, the server hasn't confirmed it (B04): its own state, no shelf, no Questions.
    { name: "kept", open: { store: { intro: "trial", verify: "down", notify: "granted" } }, tap: "subscribe", says: "Ethos is still confirming it. Premium turns on here once it's confirmed, and Ethos checks again each time it opens.", noRemind: true, noCancelBy: true, oneTap: true, unfinished: true, keptState: true, help: "Premium purchase not confirmed" },
    { name: "other", open: { store: { intro: "trial", verify: "other" } }, tap: "subscribe", says: "This plan is on another Ethos account, t•••@gmail.com.", links: ["Sign in to it"], buttons: ["Not now"], unfinished: true },
    // Premium already on, from each source (#792): a code, an App Store plan, a plan bought on the web.
    { name: "have (a code)", open: { plan: "code", store: { intro: "trial" } }, says: "Premium is on this account.", noSubscribe: true, haveQuestions: true, haveCancel: null },
    { name: "have (an App Store plan)", open: { store: { intro: "trial", apple: "renews" } }, says: "Premium is on this account.", noSubscribe: true, haveQuestions: true, haveCancel: "apple" },
    { name: "have (a plan bought on the web)", open: { plan: "active3", store: { intro: "trial" } }, says: "Premium is on this account.", noSubscribe: true, haveQuestions: true, haveCancel: "web" },
    // A web plan whose renewal was declined: Stripe retries it and Premium stays on, but Cancel plan ends it now (#796).
    { name: "have (a web plan whose renewal was declined)", open: { plan: "pastdue", store: { intro: "trial" } }, says: "Premium is on this account.", noSubscribe: true, haveQuestions: true, haveCancel: "declined" },
    { name: "failed", open: { store: { intro: "trial", purchase: "fail" } }, tap: "subscribe", says: "The App Store didn't complete the purchase. Check the payment method in your Apple Account, then try again. Email us", alert: true, help: "Premium purchase failed" },
    // The review of the premium-states round: offline is the network's, never the payment method's, and no one to email for it.
    { name: "offline", open: { store: { intro: "trial", purchase: "offline" } }, tap: "subscribe", says: "You're offline, so the App Store didn't take the purchase. Try again once you're back.", alert: true, noPayment: true, noHelp: true },
    // Apple completed it and Ethos's server refused it (422): its own state, a person to email, no Subscribe.
    { name: "refused", open: { store: { intro: "trial", verify: "refused" } }, tap: "subscribe", says: "Email us with the time you bought it.", help: "Premium purchase refused", noPayment: true, refusedState: true, oneTap: true },
    { name: "testOnly", open: { store: { intro: "trial", verify: "testOnly" } }, tap: "subscribe", says: "Test purchases unlock Premium on test accounts only." },
    { name: "none", open: { store: { intro: "trial", owned: false } }, tap: "restore", says: "No App Store plan is running on this Apple Account. If another Apple Account paid, sign in to it in the Settings app, then tap Restore again. Email us", help: "Premium restore found nothing" },
    // Apple's sync failed (a StoreKit or network error): restorePurchases rejects (`restoreFails`, below).
    { name: "restore failed", open: { store: { intro: "trial" } }, restoreFails: true, tap: "restore", says: "Restore didn't finish. Try again, or email us.", alert: true, help: "Premium restore failed" },
    { name: "restoring", open: { store: { intro: "trial", restore: "hang" } }, tap: "restore", busy: true },
    { name: "needsAccount", open: { anon: true, store: { intro: "trial" } }, tap: "subscribe", signup: true },
  ];
  for (const state of STATES) {
    const what = `v2 ${shell}, ${state.name}`;
    const { context, page, errors } = await v2(state.open);
    if (state.restoreFails) {
      // After the stub's bridge: Apple's sync rejects, as StoreKit does with no network.
      await context.addInitScript(() => {
        const np = window.Capacitor.nativePromise;
        window.Capacitor.nativePromise = (plugin, method, options) =>
          plugin === "NativePurchases" && method === "restorePurchases" ? Promise.reject({ message: "Cannot connect to iTunes Store" }) : np(plugin, method, options);
      });
    }
    const up = await openV2(page, "/?paywall=1", state.noSubscribe ? null : "paywall-terms");
    if (!up) {
      ok(`${what}: the v2 sheet opens`, false);
      await context.close();
      continue;
    }
    if (state.tap === "subscribe") await page.locator(inV2("paywall-subscribe")).click({ timeout: 5000 }).catch(() => {});
    if (state.tap === "restore") await page.locator(`${V2} button`, { hasText: /^Restore$/ }).click({ timeout: 5000 }).catch(() => {});
    await sleep(2200);
    const text = straight(await said(page, V2));
    if (state.says) ok(`${what}: says "${state.says.slice(0, 48)}"`, text.includes(state.says), text.slice(0, 200));
    if (state.alert) ok(`${what}: said as an alert`, (await page.locator(`${V2} [role="alert"]`, { hasText: state.says.replace(/ Email us$/, "") }).count()) >= 1);
    if (state.help) {
      // A person to email (the premium-states plan, S5): a mailto that says where it came from, in the sheet's cream.
      const mail = await page.locator(`${V2} a[data-look="paywall-email"]`).first().getAttribute("href").catch(() => null);
      ok(`${what}: Email us, a mail to Ethos from "${state.help}"`, !!mail && mail.startsWith("mailto:hello@speakethos.com?") && decodeURIComponent(mail).includes(state.help), mail ?? "(none)");
      ok(`${what}: no terracotta in the line`, !(await page.locator(`${V2} [data-look="paywall-store-line"]`).first().evaluate((el) => /terracotta/.test(el.className)).catch(() => true)));
    }
    if (state.keptState) {
      const count = (look) => page.locator(inV2(look)).count();
      ok(`${what}: its own state: no plans, no timeline, no Questions, no Subscribe`, (await count("paywall-kept")) === 1 && (await count("paywall-plans")) === 0 && (await count("paywall-timeline")) === 0 && (await count("paywall-questions")) === 0 && (await count("paywall-subscribe")) === 0);
      ok(`${what}: headed with what the phone knows`, straight(await page.locator(`${V2} [data-look="paywall-kept"] h3`).innerText().catch(() => "")) === "Your purchase went through with Apple");
      ok(`${what}: Check again, then Close`, (await page.locator(`${V2} button`, { hasText: /^Check again$/ }).count()) === 1 && (await page.locator(`${V2} button`, { hasText: /^Close$/ }).count()) === 1);
    }

    if (state.busy) ok(`${what}: Restore busy`, (await page.locator(`${V2} button[aria-busy="true"]`).count()) >= 1 || text.includes("Restoring…"), text.slice(0, 160));
    if (state.signup) ok(`${what}: the way to an account`, (await page.locator(`${V2} a[href*="signup"]`).count()) >= 1);
    for (const l of state.links ?? []) ok(`${what}: ${l}`, (await page.locator(`${V2} a`, { hasText: l }).count()) === 1);
    for (const b of state.buttons ?? []) ok(`${what}: ${b}`, (await page.locator(`${V2} button`, { hasText: new RegExp(`^${b}$`) }).count()) === 1);
    if (state.noRemind) ok(`${what}: no reminder tap: no transaction is confirmed yet`, !(await hasLook(page, "paywall-remind")) && !/Remind me/.test(text));
    if (state.noCancelBy) ok(`${what}: no cancel-by line: whether it was a trial is not verified yet`, !(await hasLook(page, "paywall-cancel-by")) && !/Cancel by|stays free/.test(text), text.slice(0, 200));
    if (state.noSubscribe) ok(`${what}: no Subscribe`, !(await hasLook(page, "paywall-subscribe")));
    if (state.noDates) {
      // #775: the purchase's start is not known, so no date is said about it, in the shelf or the Questions.
      ok(`${what}: no timeline`, !(await hasLook(page, "paywall-timeline")));
      const forget = await hasLook(page, "paywall-q-forget");
      await ask(page, "worth");
      await ask(page, "cancel");
      const qs = straight(await said(page, inV2("paywall-questions")));
      ok(`${what}: the Questions say no date: "How do I cancel?" in place of the forget question`, !forget && (await hasLook(page, "paywall-q-cancel")) && !DATE_WORD.test(qs), (qs.match(new RegExp(`.{0,60}${DATE_WORD.source}.{0,20}`)) ?? [qs.slice(0, 200)])[0]);
      // Under the trial's shelf the purchase may be a free trial: Help's trial words. With the trial copy off, v1's answer, no trial word.
      ok(
        trialOffered
          ? `${what}: "How do I cancel?" in the trial's words, since it may be one: never "the month you paid for"`
          : `${what}: "How do I cancel?" is v1's answer, with the trial copy off`,
        trialOffered
          ? qs.includes("Cancelled in a free trial, Premium runs to the trial's last day.") && !/the month you paid for/.test(qs)
          : qs.includes(`${HOW_TO_CANCEL} Premium runs to the end of the week, month or year you paid for.`) && !/\btrial\b/i.test(qs),
        qs.slice(qs.indexOf("How do I cancel?"), qs.indexOf("How do I cancel?") + 260)
      );
    }
    if (state.haveQuestions) {
      // Premium already on (#784): nothing on this sheet starts a trial, so
      // nothing on it says a trial's date, though StoreKit still offers one.
      ok(`${what}: no timeline and no cancel-by line`, !(await hasLook(page, "paywall-timeline")) && !(await hasLook(page, "paywall-cancel-by")));
      const forget = await hasLook(page, "paywall-q-forget");
      const worth = await ask(page, "worth");
      const cancel = state.haveCancel ? await ask(page, "cancel") : null;
      const refund = await ask(page, "refund");
      const qs = straight(await said(page, inV2("paywall-questions")));
      ok(`${what}: the Questions say no date and no trial to start, never the forget question`, !forget && !DATE_WORD.test(qs) && !/decide by|books a reminder|Cancel by|After you start/.test(qs), (qs.match(new RegExp(`.{0,60}(${DATE_WORD.source}|decide by|After you start).{0,20}`)) ?? [qs.slice(0, 200)])[0]);
      const busy = /On \d+ of your last 14 days you went past the free 3 scored recordings\./;
      ok(`${what}: "Is it worth it?" is the no-trial answer`, !!worth && worth.open && (busy.test(worth.text) || worth.text.includes("Free keeps 3 scored recordings a day and the last 7 days of your Log. The list above is what Premium adds.")), worth?.text.slice(0, 240));
      const at = qs.indexOf("How do I cancel?");
      const theCancel = at >= 0 ? qs.slice(at, at + 260) : "(no How do I cancel?)";
      if (state.haveCancel === "apple") {
        ok(`${what}: "How do I cancel?" is Help's App Store answer on this shell, true of a trial and of each plan's period`, !!cancel && cancel.open && qs.includes(`${HOW_TO_CANCEL} Cancelled in a free trial, Premium runs to the trial's last day. A paid week, month or year runs to its end.`) && !/the month you paid for/.test(qs), theCancel);
      } else if (state.haveCancel === "web") {
        ok(`${what}: "How do I cancel?" is Help's web answer, Manage plan's Cancel plan: never Apple's subscriptions`, !!cancel && cancel.open && qs.includes("Settings, Plan, Manage plan, then Cancel plan. Premium runs to the end of the month you paid for.") && !/Apple's subscriptions|Manage subscription|free trial/.test(qs), theCancel);
      } else if (state.haveCancel === "declined") {
        // Cancel plan on a declined plan ends it at once (lib/plan-view.ts appConfirmBody): never "the month you paid for".
        ok(`${what}: "How do I cancel?" is Cancel plan with what it does to a declined plan, as its confirm says: ends now, never "the month you paid for"`, !!cancel && cancel.open && qs.includes("Settings, Plan, Manage plan, then Cancel plan. Your plan ends now, and the declined charge is cancelled.") && !/the month you paid for|Apple's subscriptions|Manage subscription|free trial/.test(qs), theCancel);
      } else {
        ok(`${what}: nothing to cancel, so no "How do I cancel?": no Apple subscription and no plan to cancel`, !(await hasLook(page, "paywall-q-cancel")) && at < 0 && !/Apple's subscriptions|Manage subscription|Cancel plan/.test(qs), theCancel);
        ok(`${what}: no question held for an answer that never comes`, (await page.locator(inV2("paywall-q-hold")).count()) === 0);
      }
      // "Can I get a refund?" by who took the payment (#796): Apple's for an App Store plan, the web Terms' rule for a web plan, none for a code.
      const r = qs.indexOf("Can I get a refund?");
      const theRefund = r >= 0 ? qs.slice(r, r + 200) : "(no Can I get a refund?)";
      if (state.haveCancel === "apple") {
        ok(`${what}: "Can I get a refund?" is Apple's: Apple took the payment`, !!refund && refund.open && qs.includes(APPLE_REFUND), theRefund);
      } else if (state.haveCancel === "web" || state.haveCancel === "declined") {
        ok(`${what}: "Can I get a refund?" is the web Terms' rule, never Apple's page: Ethos took the payment`, !!refund && refund.open && qs.includes(WEB_REFUND) && !/reportaproblem|refunds go through Apple/.test(qs), theRefund);
      } else {
        ok(`${what}: no "Can I get a refund?": a code paid nothing`, !(await hasLook(page, "paywall-q-refund")) && r < 0 && !/reportaproblem|Australian Consumer Law/.test(qs), theRefund);
      }
    }
    if (state.noPayment) ok(`${what}: never the payment method, which is not the cause`, !/payment method/i.test(text), text.slice(0, 200));
    if (state.noHelp) ok(`${what}: no one to email for what is the phone's`, (await page.locator(`${V2} a[data-look="paywall-email"]`).count()) === 0);
    if (state.refusedState) {
      const count = (look) => page.locator(inV2(look)).count();
      ok(`${what}: its own state: no plans, no timeline, no Questions, no Subscribe`, (await count("paywall-refused")) === 1 && (await count("paywall-plans")) === 0 && (await count("paywall-timeline")) === 0 && (await count("paywall-questions")) === 0 && (await count("paywall-subscribe")) === 0);
      ok(`${what}: headed with what the phone knows, and the tap is a person`, straight(await page.locator(`${V2} [data-look="paywall-refused"] h3`).innerText().catch(() => "")) === "Apple took the purchase and Ethos couldn't confirm it" && (await page.locator(`${V2} [data-look="paywall-refused"] a[data-look="paywall-email"].tap-tonal`).count()) === 1);
      ok(`${what}: finished, so it never comes back to be refused again`, (await npCalls(page, "finishTransaction")).length === 1);
    }
    if (state.unfinished) ok(`${what}: kept unfinished`, (await npCalls(page, "finishTransaction")).length === 0);
    const taps = (await measure(page))?.taps ?? [];
    ok(`${what}: ${state.oneTap ? "exactly one" : "at most one"} filled tap`, state.oneTap ? taps.length === 1 : taps.length <= 1, taps.join(" | "));
    ok(`${what}: no Demos on the sheet`, (await demos(page)).inside === 0);
    copyRules(what, text);
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    if (state.pendingDone) {
      // The one tap is Done, no plan to pick, no Not yet beside it; Done closes the sheet and buys nothing more.
      const done = page.locator(inV2("paywall-done"));
      ok(`${what}: Done in the tap's place, no plans to pick, no live Subscribe`, (await done.count()) === 1 && (await done.innerText()).trim() === "Done" && (await page.locator(inV2("paywall-subscribe")).count()) === 0 && (await page.locator(inV2("paywall-plans")).count()) === 0);
      const buys = (await npCalls(page, "purchaseProduct")).length;
      await done.click({ timeout: 3000 }).catch(() => {});
      await sleep(900);
      ok(`${what}: Done closes the sheet, and no second purchase call fires`, (await page.locator(V2).count()) === 0 && buys === 1 && (await npCalls(page, "purchaseProduct")).length === 1, `${buys} then ${(await npCalls(page, "purchaseProduct")).length}`);
    }
    // Settings, Plan names the same source the have shelf's answer does (#792).
    if (state.haveCancel === "web" || state.haveCancel === "declined") {
      await page.goto(`${BASE}/settings/plan`);
      await settle(page);
      await page.locator('[data-look="manage-plan"]').first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForSelector('[data-look="cancel-plan"]', { timeout: 5000 }).catch(() => {});
      ok(`${what}: and Settings, Plan, Manage plan does offer Cancel plan for it in the app`, (await page.locator('[data-look="cancel-plan"]').count()) === 1);
      // Its confirm says what the sheet's answer said the cancel does, before the tap.
      await page.locator('[data-look="cancel-plan"]').first().click({ timeout: 3000 }).catch(() => {});
      const confirm = straight(await page.locator('[aria-labelledby="manage-confirm-head"]').first().innerText({ timeout: 3000 }).catch(() => ""));
      const does = state.haveCancel === "declined" ? "Your plan ends now, and the declined charge is cancelled." : "Premium runs to";
      ok(`${what}: and Cancel plan's confirm says what the sheet said it does ("${does.slice(0, 40)}")`, confirm.includes(does), confirm.slice(0, 160));
    }
    if (state.haveCancel === null) {
      await page.goto(`${BASE}/settings/plan`);
      await settle(page);
      const main = straight(await said(page, "main"));
      ok(`${what}: and Settings, Plan says "Premium, from a code" with no Manage plan`, main.includes("Premium, from a code") && (await page.locator('[data-look="manage-plan"]').count()) === 0, main.slice(0, 200));
    }
    await context.close();
  }

  // One Demos at the trial's "You're in": opened from /boss, whose stage brings its own.
  {
    const what = `v2 ${shell}, the trial's You're in over /boss`;
    const { context, page, errors } = await v2({ store: { intro: "trial", trial: "free_trial", notify: "granted" } });
    if (await upOr(what, page, "/boss?paywall=1")) {
      const under = await demos(page);
      await page.locator(inV2("paywall-subscribe")).click({ timeout: 5000 }).catch(() => {});
      const inside = await page.waitForSelector(inV2("paywall-youre-in"), { timeout: 10000 }).then(() => true, () => false);
      await sleep(900);
      const d = await demos(page);
      ok(`${what}: the page's own Demos stood under the sheet`, under.total - under.inside >= 1, JSON.stringify(under));
      ok(`${what}: one Demos on screen, his in the sheet: the stage's stepped off`, inside && d.total === 1 && d.inside === 1, JSON.stringify(d));
      await page.locator(`${V2} button`, { hasText: /^Done$/ }).first().click({ timeout: 3000 }).catch(() => {});
      await page.waitForFunction(() => !document.documentElement.hasAttribute("data-premium-moment"), null, { timeout: 5000 }).catch(() => {});
      await sleep(600);
      const back = await demos(page);
      ok(`${what}: once answered, the stage's Demos is back`, back.total >= 1, JSON.stringify(back));
      ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    }
    await context.close();
  }
  // Hostile Q&A, whose Demos fills its stage. It has no door to the sheet
  // today (nothing on /hostile opens it), so when `?paywall=1` opens
  // nothing the leg sets <html data-premium-moment> as AppSheetV2 does and
  // holds the step-off rule to Hostile's own Demos.
  {
    const what = `v2 ${shell}, Hostile Q&A during the trial's You're in`;
    const { context, page, errors } = await v2({ store: { intro: "trial", trial: "free_trial", notify: "granted" } });
    await page.goto(`${BASE}/hostile?paywall=1`);
    await settle(page);
    await sleep(1200);
    const door = await page.waitForSelector(V2, { timeout: 4000 }).then(() => true, () => false);
    const under = await demos(page);
    if (door) {
      await page.locator(inV2("paywall-subscribe")).click({ timeout: 5000 }).catch(() => {});
      const inside = await page.waitForSelector(inV2("paywall-youre-in"), { timeout: 10000 }).then(() => true, () => false);
      await sleep(900);
      const d = await demos(page);
      ok(`${what}: one Demos on screen, his in the sheet`, under.total - under.inside >= 1 && inside && d.total === 1 && d.inside === 1, JSON.stringify({ under, d }));
    } else {
      await page.evaluate(() => document.documentElement.setAttribute("data-premium-moment", ""));
      await sleep(500);
      const d = await demos(page);
      ok(`${what}: Hostile's Demos steps off under the moment (no door to the sheet here; the moment set as AppSheetV2 sets it)`, under.total >= 1 && d.total === 0, JSON.stringify({ before: under.total, during: d.total }));
      await page.evaluate(() => document.documentElement.removeAttribute("data-premium-moment"));
      await sleep(300);
      ok(`${what}: and is back after it`, (await demos(page)).total === under.total);
    }
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }

  // Settings, Plan and You's card during a free trial (plan 3.2, 5.3; WP5's row).
  {
    const end = Date.parse(APPLE_ROWS.trialRenews.expires_at);
    const endShort = dayLabel(localDate(end, ZONE));
    const cb = dayLabel(cancelByDate(end, ZONE));
    const what = `v2 ${shell}, Settings, Plan in a renewing trial`;
    const { context, page, errors } = await v2({ store: { apple: "trialRenews", notify: "granted" } });
    await page.goto(`${BASE}/settings/plan`);
    await settle(page);
    const main = straight(await said(page, "main"));
    ok(`${what}: "Free trial, then renews ${endShort}"`, main.includes(`Free trial, then renews ${endShort}`), main.slice(0, 200));
    ok(`${what}: "Cancel by ${cb} and it stays free."`, main.includes(`Cancel by ${cb} and it stays free.`), main.slice(0, 300));
    const row = page.locator('[data-look="plan-trial-remind"]');
    const rowText = straight(await row.innerText().catch(() => ""));
    ok(`${what}: the row "Remind me on ${cb}"`, rowText.includes(`Remind me on ${cb}`), rowText);
    const tap = (await row.evaluate((el) => el.matches("button, a, [role=button]")).catch(() => false)) ? row : row.locator("button, [role=button]").first();
    await tap.click({ timeout: 3000 }).catch(() => {});
    await page.waitForFunction(() => /Reminder set for/.test(document.querySelector('[data-look="plan-trial-remind"]')?.textContent ?? ""), null, { timeout: 5000 }).catch(() => {});
    const booked = trialBookings(await lnLog(page));
    const at = booked[0] ? Date.parse(booked[0].schedule?.at) : NaN;
    const set = straight(await row.innerText().catch(() => ""));
    ok(`${what}: booked for 9 am on ${cb}, from the tap`, booked.length === 1 && clockAt(at, ZONE) === "09:00" && dayLabel(localDate(at, ZONE)) === cb, booked[0]?.schedule?.at);
    ok(`${what}: "Reminder set for ${cb}, 9 am." with Remove`, set.includes(`Reminder set for ${cb}, 9 am.`) && (await row.locator("button, a", { hasText: /^Remove$/ }).count()) === 1, set);
    await row.locator("button, a", { hasText: /^Remove$/ }).first().click({ timeout: 3000 }).catch(() => {});
    await sleep(900);
    const log = await lnLog(page);
    ok(`${what}: Remove takes it off the phone, and the row offers it again`, log.some((c) => c.method === "cancel" && (c.options?.notifications ?? []).some((n) => n.id === 4390)) && straight(await row.innerText().catch(() => "")).includes(`Remind me on ${cb}`));
    await page.goto(`${BASE}/you`);
    await settle(page);
    const card = straight(await said(page, '[data-look="plan-card"]'));
    ok(`v2 ${shell}, You's card in a renewing trial: "Free trial, then renews ${endShort}"`, card.includes(`Free trial, then renews ${endShort}`), card.slice(0, 160));
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  // A Sandbox trial (TestFlight, App Review), 3 minutes on Apple's clock: the plan surfaces say the customer's dates, as the sheet did (#779).
  {
    const end = trialFrom(Date.parse(SANDBOX_TRIAL_START));
    const endShort = dayLabel(localDate(end, ZONE));
    const cb = dayLabel(cancelByDate(end, ZONE));
    const apples = dayLabel(localDate(Date.parse(APPLE_ROWS.trialSandbox.expires_at), ZONE));
    const what = `v2 ${shell}, Settings, Plan in a Sandbox trial`;
    const { context, page, errors } = await v2({ store: { apple: "trialSandbox", intro: "used", notify: "granted" } });
    await page.goto(`${BASE}/settings/plan`);
    await settle(page);
    await page.waitForFunction((want) => document.querySelector("main")?.textContent?.includes(want), `Free trial, then renews ${endShort}`, { timeout: 5000 }).catch(() => {});
    const main = straight(await said(page, "main"));
    ok(`${what}: "Free trial, then renews ${endShort}", the purchase plus the 2 weeks, not Apple's ${apples}`, main.includes(`Free trial, then renews ${endShort}`), main.slice(0, 200));
    ok(`${what}: "Cancel by ${cb} and it stays free.", the sheet's date`, main.includes(`Cancel by ${cb} and it stays free.`), main.slice(0, 300));
    const row = page.locator('[data-look="plan-trial-remind"]');
    const rowText = straight(await row.innerText().catch(() => ""));
    ok(`${what}: the reminder row the sheet promised, "Remind me on ${cb}"`, rowText.includes(`Remind me on ${cb}`), rowText);
    const tap = (await row.evaluate((el) => el.matches("button, a, [role=button]")).catch(() => false)) ? row : row.locator("button, [role=button]").first();
    await tap.click({ timeout: 3000 }).catch(() => {});
    await page.waitForFunction(() => /Reminder set for/.test(document.querySelector('[data-look="plan-trial-remind"]')?.textContent ?? ""), null, { timeout: 5000 }).catch(() => {});
    const booked = trialBookings(await lnLog(page));
    ok(`${what}: booked as a Sandbox trial, so the re-check takes it only on willCancel`, booked.length === 1 && booked[0]?.extra?.environment === "Sandbox", JSON.stringify(booked[0]?.extra ?? null));
    await page.goto(`${BASE}/you`);
    await settle(page);
    await page.waitForFunction((want) => document.querySelector('[data-look="plan-card"]')?.textContent?.includes(want), `Free trial, then renews ${endShort}`, { timeout: 5000 }).catch(() => {});
    const card = straight(await said(page, '[data-look="plan-card"]'));
    ok(`v2 ${shell}, You's card in a Sandbox trial: "Free trial, then renews ${endShort}"`, card.includes(`Free trial, then renews ${endShort}`), card.slice(0, 160));
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  // The same Sandbox trial with StoreKit slow to answer (#783): no plan
  // surface draws Apple's 3-minute end first. Settings, Plan holds its
  // skeleton until StoreKit has said the offer's period, then draws the
  // customer's end; a page opened after that (You, by its tab) draws it
  // from its first frame and asks StoreKit nothing.
  {
    const DELAY = 1500;
    const end = trialFrom(Date.parse(SANDBOX_TRIAL_START));
    const endShort = dayLabel(localDate(end, ZONE));
    const apples = dayLabel(localDate(Date.parse(APPLE_ROWS.trialSandbox.expires_at), ZONE));
    const what = `v2 ${shell}, Settings, Plan in a Sandbox trial, StoreKit ${DELAY}ms slow`;
    const { context, page, errors } = await v2({ watchPlan: true, store: { apple: "trialSandbox", intro: "used", notify: "granted", products: "slow", productsDelay: DELAY } });
    await page.goto(`${BASE}/settings/plan`);
    await page.waitForFunction((want) => document.querySelector('[data-look="manage-plan"]')?.textContent?.includes(want), `Free trial, then renews ${endShort}`, { timeout: 10000 }).catch(() => {});
    await sleep(600);
    const saidRow = (await page.evaluate(() => window.__planSaid ?? [])).filter((x) => x.key === "row");
    const asked = await npCalls(page, "getProducts");
    ok(`${what}: the first plan line drawn is the customer's, "Free trial, then renews ${endShort}"`, saidRow.length > 0 && saidRow[0].text.includes(`Free trial, then renews ${endShort}`), saidRow.map((x) => x.text).join(" | ").slice(0, 240));
    ok(`${what}: Apple's ${apples} never drawn, not for a frame`, saidRow.every((x) => !x.text.includes(apples)), saidRow.map((x) => x.text).join(" | ").slice(0, 240));
    ok(`${what}: held until StoreKit answered: the line comes ${DELAY}ms after the read, never before`, asked.length === 1 && saidRow.length > 0 && saidRow[0].t >= asked[0].t + DELAY - 50, JSON.stringify({ asked: asked.map((c) => Math.round(c.t)), first: saidRow[0] ? Math.round(saidRow[0].t) : null }));
    const main = straight(await said(page, "main"));
    ok(`${what}: then the cancel-by line and the reminder row`, main.includes("and it stays free.") && (await page.locator('[data-look="plan-trial-remind"]').count()) === 1, main.slice(0, 240));
    // You, by its tab: a move inside the app, the period already held.
    const from = (await page.evaluate(() => window.__planSaid.length)) ?? 0;
    await page.locator('nav a[href="/you"]').first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForFunction((want) => document.querySelector('[data-look="plan-card"]')?.textContent?.includes(want), `Free trial, then renews ${endShort}`, { timeout: 10000 }).catch(() => {});
    await sleep(600);
    const saidCard = (await page.evaluate(() => window.__planSaid ?? [])).slice(from).filter((x) => x.key === "card");
    ok(`v2 ${shell}, You's card after it, by its tab: the customer's end from the first frame, with no second StoreKit read`, saidCard.length > 0 && saidCard.every((x) => x.text.includes(`Free trial, then renews ${endShort}`)) && (await npCalls(page, "getProducts")).length === 1, `${saidCard.map((x) => x.text).join(" | ").slice(0, 200)}; ${(await npCalls(page, "getProducts")).length} reads; ${page.url()}`);
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  // StoreKit never answers: the hold ends at the read's timeout and Apple's
  // own end stands, as it did before #779; the next page asks again (#783).
  {
    const apples = dayLabel(localDate(Date.parse(APPLE_ROWS.trialSandbox.expires_at), ZONE));
    const what = `v2 ${shell}, Settings, Plan in a Sandbox trial, StoreKit never answering`;
    const { context, page, errors } = await v2({ watchPlan: true, store: { apple: "trialSandbox", intro: "used", notify: "granted", products: "hang" } });
    await page.goto(`${BASE}/settings/plan`);
    await page.waitForFunction(() => !!document.querySelector('[data-look="manage-plan"]')?.textContent?.trim(), null, { timeout: 12000 }).catch(() => {});
    await sleep(300);
    const saidRow = (await page.evaluate(() => window.__planSaid ?? [])).filter((x) => x.key === "row");
    const asked = await npCalls(page, "getProducts");
    ok(`${what}: the skeleton ends: Apple's own end, "Free trial, then renews ${apples}", after the read gives up (2 to 5s)`, saidRow.length > 0 && saidRow[0].text.includes(`Free trial, then renews ${apples}`) && asked.length === 1 && saidRow[0].t - asked[0].t >= 1900 && saidRow[0].t - asked[0].t <= 6000, JSON.stringify({ first: saidRow[0]?.text.slice(0, 60), after: saidRow[0] && asked[0] ? Math.round(saidRow[0].t - asked[0].t) : null }));
    await page.locator('nav a[href="/you"]').first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForFunction(() => /\/you$/.test(location.pathname), null, { timeout: 8000 }).catch(() => {});
    await sleep(1200);
    ok(`${what}: the next page asks StoreKit again`, (await npCalls(page, "getProducts")).length === 2, `${(await npCalls(page, "getProducts")).length} reads`);
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  // StoreKit answers after the read gave up (#791): Apple's end stands at
  // the timeout, and when the late answer lands the same page switches to
  // the customer's end, cancel-by line and reminder row, with no move.
  {
    const DELAY = 5500;
    const end = trialFrom(Date.parse(SANDBOX_TRIAL_START));
    const endShort = dayLabel(localDate(end, ZONE));
    const cb = dayLabel(cancelByDate(end, ZONE));
    const apples = dayLabel(localDate(Date.parse(APPLE_ROWS.trialSandbox.expires_at), ZONE));
    const what = `v2 ${shell}, Settings, Plan in a Sandbox trial, StoreKit answering after the timeout (${DELAY}ms)`;
    const { context, page, errors } = await v2({ watchPlan: true, store: { apple: "trialSandbox", intro: "used", notify: "granted", products: "slow", productsDelay: DELAY } });
    await page.goto(`${BASE}/settings/plan`);
    await page.waitForFunction((want) => document.querySelector('[data-look="manage-plan"]')?.textContent?.includes(want), `Free trial, then renews ${endShort}`, { timeout: 12000 }).catch(() => {});
    await sleep(600);
    const saidRow = (await page.evaluate(() => window.__planSaid ?? [])).filter((x) => x.key === "row");
    const asked = await npCalls(page, "getProducts");
    const trace = JSON.stringify(saidRow.map((x) => ({ text: x.text.slice(0, 48), after: asked[0] ? Math.round(x.t - asked[0].t) : null, path: x.path })));
    ok(`${what}: held, then Apple's ${apples} only once the read gives up (2 to 5s), never before`, saidRow.length > 0 && asked.length > 0 && saidRow[0].text.includes(`Free trial, then renews ${apples}`) && saidRow[0].t - asked[0].t >= 1900 && saidRow[0].t - asked[0].t < DELAY - 200, trace.slice(0, 400));
    const last = saidRow.at(-1);
    ok(`${what}: then the customer's end, "Free trial, then renews ${endShort}", when StoreKit answers, on the same page`, !!last && last.text.includes(`Free trial, then renews ${endShort}`) && last.t >= asked[0].t + DELAY - 50 && saidRow.every((x) => x.path === "/settings/plan") && asked.length === 1, trace.slice(0, 400));
    const main = straight(await said(page, "main"));
    ok(`${what}: with "Cancel by ${cb} and it stays free." and the reminder row`, main.includes(`Cancel by ${cb} and it stays free.`) && (await page.locator('[data-look="plan-trial-remind"]').count()) === 1, main.slice(0, 300));
    ok(`${what}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  {
    const endShort = dayLabel(localDate(Date.parse(APPLE_ROWS.trialEnding.expires_at), ZONE));
    const what = `v2 ${shell}, Settings, Plan in a cancelled trial`;
    const { context, page } = await v2({ store: { apple: "trialEnding", notify: "granted" } });
    await page.goto(`${BASE}/settings/plan`);
    await settle(page);
    const main = straight(await said(page, "main"));
    ok(`${what}: "Free trial, ends ${endShort}", no cancel-by line and no reminder row`, main.includes(`Free trial, ends ${endShort}`) && !/Cancel by|stays free/.test(main) && (await page.locator('[data-look="plan-trial-remind"]').count()) === 0, main.slice(0, 200));
    await context.close();
  }
  // The web says the trial on its plan lines whatever the flag (plan 5.3: "or on the web").
  {
    const endShort = dayLabel(localDate(Date.parse(APPLE_ROWS.trialRenews.expires_at), ZONE));
    const { context, page } = await open({ app: false });
    await appleRoutes(context, { apple: "trialRenews" });
    await page.goto(`${BASE}/settings/plan`);
    await settle(page);
    const row = straight(await page.locator('[data-look="manage-plan"]').innerText().catch(() => ""));
    ok(`web, a renewing trial: Settings' row says "Free trial, then renews ${endShort}"`, row.includes(`Free trial, then renews ${endShort}`), row);
    await context.close();
  }

  // Every other shell that draws v2 (1.0.1 by default): the sheet and the plan lines, in brief.
  for (const [other, agent] of V2_SHELLS.slice(1)) {
    const { context, page } = await open({ app: true, agent, store: { intro: "trial", apple: null } });
    const up = await openV2(page);
    const terms = await lookText(page, "paywall-terms");
    ok(`v2 ${other} (all): the v2 sheet, ${trialOffered ? "the trial's" : "v1's"} terms`, up && terms === (trialOffered ? TRIAL_TERMS : V1_TERMS), terms);
    await context.close();
    const plan = await open({ app: true, agent, store: { apple: "trialRenews", notify: "granted" } });
    await plan.page.goto(`${BASE}/settings/plan`);
    await settle(plan.page);
    ok(`v2 ${other} (all): Settings, Plan says the trial`, /Free trial, then renews/.test(straight(await said(plan.page, "main"))));
    await plan.context.close();
  }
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
