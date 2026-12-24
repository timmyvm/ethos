/**
 * Settings, Privacy and data for the App Store build (plan P2b, S2, C10;
 * App Review 5.1.1(ii), 5.1.1(v) and 2.1(a)), in a real browser against
 * the look fixtures, as the iPhone app's web view draws it (the shell's
 * user agent and a stand-in bridge) and as a browser does.
 *
 *   1. AI scoring: an account with the yes reads "Allowed" with Withdraw.
 *      Withdraw asks once; its key takes the record off the account (PUT
 *      /auth/v1/user with `ai_consent: null`) and refreshes the session;
 *      the row reads "Not allowed" and stays so after a reload, and the
 *      next recording asks again: Record, Stop, the consent sheet, nothing
 *      scored.
 *   2. An App Store plan that still bills: the line under Delete my
 *      account, and in the confirm the line once over Manage
 *      subscription, which opens Apple's subscriptions (the store's sheet
 *      in the app, Apple's page where it cannot open: a new tab on the
 *      web). No web plan's "ends now" line beside it. A plan set to end
 *      draws no warning. Deleting goes ahead, and the goodbye keeps the
 *      line and Manage subscription on screen without "Plan ended.".
 *      A plan an hour past its end with auto-renew on, whose renewal
 *      notice has not landed (#809's row), still bills: Settings, Plan
 *      says Billed by Apple, and the confirm says the line over Manage
 *      subscription, in the app and on the web (#811). Past its
 *      backstop (its end plus 3 days) nothing is said. Where the rows
 *      can't be read, Premium the App Store wrote is Billed by Apple on
 *      Settings, Plan and keeps billing in the confirm; a web plan's
 *      Premium says neither (#813).
 *   3. `?delete=1` opens the page with the confirm open, what goes and
 *      the field to type in both in view and nothing pressed or focused for
 *      them (a keyboard would cover what they are about to lose), and its
 *      back is Account.
 *   4. The file in the app goes through the share sheet: the
 *      tap builds the file, the next tap hands one JSON File to
 *      `navigator.share`; with no share sheet the row is not drawn; in a
 *      browser the file downloads, as before.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3123 node scripts/check-privacy-data.mjs
 *   SHOTS=/tmp/data node scripts/check-privacy-data.mjs   # the look loop's frames too
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
import { analyzeBody, billingApiRoute, json, resetPlan, seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/?$/, "/") : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const VERSION = 1;
const APPLE_LINE = "Your App Store plan keeps billing until you cancel it with Apple.";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
const tokenFor = (meta, n) =>
  `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u1", aud: "authenticated", role: "authenticated", exp, is_anonymous: false, session_id: "s1", n, user_metadata: meta })}.sig`;
const claimsOf = (header) => {
  try {
    return JSON.parse(Buffer.from(String(header ?? "").replace(/^Bearer /, "").split(".")[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
};
const consented = (header) => claimsOf(header)?.user_metadata?.ai_consent?.v === VERSION;
const days = (n) => new Date(Date.now() + n * 86_400_000).toISOString();
/** Premium's end as lib/billing.ts writePaidPremium writes it for an App Store row: its end plus 3 days. */
const BACKSTOP_DAYS = 3;

/** An App Store row as migration 0042 keeps it; `auto_renew` false is a plan set to end. */
const appleRow = (over = {}) => ({
  original_transaction_id: "2000000111",
  product_id: "com.speakethos.app.premium.monthly",
  environment: "Sandbox",
  status: 1,
  expires_at: days(20),
  grace_until: null,
  auto_renew: true,
  billing_retry: false,
  revoked_at: null,
  updated_at: days(-10),
  ...over,
});

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});

/**
 * One phone. `consent`: the account starts with the yes. `apple`: its
 * App Store rows. `share`: in the app, whether the web view has a share
 * sheet that takes files ("files"), one without files ("text"), or none.
 */
async function open({ native = false, theme = "light", consent = true, apple = [], appleDown = false, premium = null, source = "apple", share = "files", size = [390, 844] } = {}) {
  resetPlan("free");
  const account = { meta: consent ? { ai_consent: { v: VERSION, at: days(-3) } } : {}, writes: [], refreshes: 0 };
  const wire = { analyze: [], deletes: 0, appleOpened: [] };
  const user = () => ({
    ...session.user,
    user_metadata: { ...account.meta },
    app_metadata: { provider: "email", providers: ["email"] },
    identities: [{ id: "e1", provider: "email", identity_id: "e1", user_id: "u1", identity_data: { email: "tim@example.com" } }],
  });
  const start = { ...session, access_token: tokenFor(account.meta, 0), user: user() };
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme,
    serviceWorkers: "block", acceptDownloads: true, ...(native ? { userAgent: UA } : {}),
  });
  await context.route("http://supabase.local/**", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "OPTIONS") return supabaseRoute(route);
    // The account's metadata, as GoTrue keeps it: written by updateUser, carried by the next token.
    if (url.pathname.startsWith("/auth/v1/user")) {
      if (req.method() === "PUT") {
        const body = JSON.parse(req.postData() ?? "{}");
        account.writes.push(body.data ?? null);
        Object.assign(account.meta, body.data ?? {});
        for (const [k, v] of Object.entries(account.meta)) if (v === null) delete account.meta[k];
      }
      return route.fulfill(json(user()));
    }
    if (url.pathname.startsWith("/auth/v1/token")) {
      account.refreshes += 1;
      return route.fulfill(json({ ...session, access_token: tokenFor(account.meta, account.refreshes), refresh_token: `r${account.refreshes + 1}`, user: user() }));
    }
    // `appleDown`: the App Store rows can't be read (#813); a 500, which supabase-js does not retry (a 503 it retries for seconds).
    if (url.pathname.startsWith("/rest/v1/apple_subscriptions")) {
      return route.fulfill(appleDown ? json({ code: "08006", message: "down" }, 500) : json(apple));
    }
    // `premium`: Premium a paid plan wrote, to its end (writePaidPremium), as app-store-stub's `apple` does; `source` names the plan.
    if (premium && url.pathname.startsWith("/rest/v1/profiles") && req.method() === "GET") {
      const p = { display_name: "Timothy", premium: true, premium_until: premium, premium_source: source, equipped_pose: null };
      return route.fulfill(json(/vnd\.pgrst\.object/.test(req.headers()["accept"] ?? "") ? p : [p]));
    }
    return supabaseRoute(route);
  });
  await context.route("**/api/push", (r) => r.fulfill(json({ ok: true })));
  await context.route("**/api/avatar", (r) => r.fulfill(json({ none: true }, 404)));
  await context.route("**/api/billing/*", billingApiRoute);
  await context.route("**/api/account", (r) => {
    wire.deletes += 1;
    return r.fulfill(json({ ok: true }));
  });
  await context.route("**/api/ai-consent", (r) =>
    r.fulfill(json({ required: true, consent: consented(r.request().headers()["authorization"]), version: VERSION }))
  );
  await context.route("**/api/analyze", async (r) => {
    const yes = consented(r.request().headers()["authorization"]);
    wire.analyze.push({ yes });
    if (!yes) return r.fulfill(json({ error: "Ethos needs your yes before it scores this.", aiConsent: true, version: VERSION }, 428));
    return r.fulfill(json(analyzeBody));
  });
  await context.route("https://apps.apple.com/**", (r) => {
    wire.appleOpened.push(r.request().url());
    return r.fulfill({ status: 200, contentType: "text/html", body: "<title>Subscriptions</title>" });
  });
  /* The fixtures' seed, once per tab: a reload or a goto keeps the
     session the page itself last stored (Withdraw's refreshed one). */
  await context.addInitScript(
    ({ arg, src }) => {
      if (sessionStorage.getItem("check.seeded")) return;
      sessionStorage.setItem("check.seeded", "1");
      new Function(`return ${src}`)()(arg);
    },
    { arg: { theme, session: start }, src: seed.toString() }
  );
  await context.addInitScript(
    ({ native, share }) => {
      const css = document.createElement("style");
      css.textContent = "nextjs-portal{display:none!important}";
      document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
      window.__shared = [];
      if (native) {
        window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
        window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
        // The web view's share sheet, as WebKit answers it: files or none.
        if (share === "none") {
          Object.defineProperty(Navigator.prototype, "share", { value: undefined, configurable: true });
          Object.defineProperty(Navigator.prototype, "canShare", { value: undefined, configurable: true });
        } else {
          Object.defineProperty(Navigator.prototype, "canShare", { value: (d) => share === "files" || !d?.files, configurable: true });
          Object.defineProperty(Navigator.prototype, "share", {
            configurable: true,
            value: async (d) => {
              const files = await Promise.all(
                (d?.files ?? []).map(async (f) => ({ name: f.name, type: f.type, text: await f.text() }))
              );
              window.__shared.push({ files, at: performance.now() });
            },
          });
        }
      }
    },
    { native, share }
  );
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, account, wire, errors };
}

/** Everything it reads has landed: the yes is the last to, and its row says one of the two. */
async function landed(page) {
  await page.waitForSelector("main h1", { timeout: 20000 });
  await page.waitForFunction(() => /Allowed to score|Not allowed/.test(document.querySelector("main")?.textContent ?? "") && document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(700);
}
async function openData(page, path = "/settings/data") {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  await landed(page);
}
const mainText = async (page) => (await page.locator("main").innerText()).replace(/\s+/g, " ");
/** The one "are you sure" (components/ui/Confirm.tsx), and what it says. */
const sure = (page) => page.getByRole("dialog");
const sureText = async (page) => (await sure(page).innerText().catch(() => "")).replace(/\s+/g, " ");
/** The page and whatever is asked over it. */
const allText = async (page) => `${await mainText(page)} ${await sureText(page)}`;
const count = (text, needle) => text.split(needle).length - 1;
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}${name}.png` });

// ---- 1. AI scoring: Allowed, Withdraw, and the next recording asks again -----
for (const theme of ["light", "dark"]) {
  const { context, page, account, wire, errors } = await open({ native: true, theme });
  await openData(page);
  let text = await mainText(page);
  ok(`${theme}: the yes reads as Allowed, with Withdraw`, /AI SCORING|AI scoring/i.test(text) && /OpenAI and Anthropic (?:Withdraw )?Allowed/.test(text) && (await page.getByRole("button", { name: "Withdraw" }).count()) === 1, text.slice(0, 220));
  await shot(page, `app-allowed-${theme}`);
  await page.getByRole("button", { name: "Withdraw" }).click();
  await sleep(700);
  ok(`${theme}: Withdraw asks first, says what stays, and nothing has been withdrawn yet`, /Stays Every recording and score you have\./.test(await sureText(page)) && account.writes.length === 0, await sureText(page));
  await shot(page, `app-withdraw-${theme}`);
  await sure(page).getByRole("button", { name: "Withdraw consent" }).click();
  await page.waitForFunction(() => /Not allowed/.test(document.querySelector("main")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  text = await mainText(page);
  ok(`${theme}: Withdraw takes the record off the account and refreshes the session`,
    account.writes.length === 1 && account.writes[0]?.ai_consent === null && account.refreshes >= 1 && !("ai_consent" in account.meta),
    JSON.stringify({ writes: account.writes, refreshes: account.refreshes }));
  ok(`${theme}: the row then reads Not allowed, with no Withdraw, and says Ethos asks first`,
    /OpenAI and Anthropic Not allowed/.test(text) && (await page.locator("main").getByRole("button", { name: "Withdraw" }).count()) === 0 && /Ethos asks before it sends them anything\./.test(text),
    text.slice(0, 220));
  await shot(page, `app-withdrawn-${theme}`);
  await page.reload({ waitUntil: "networkidle" });
  await landed(page);
  text = await mainText(page);
  ok(`${theme}: and stays so after a reload`, /OpenAI and Anthropic Not allowed/.test(text), text.slice(0, 160));
  if (theme === "light") {
    // The next recording asks again before anything is scored.
    await page.goto(`${BASE}/rep?lesson=h4`);
    await page.waitForSelector('button[data-record="start"]', { timeout: 20000 });
    /* pressed until it is heard: a page still waking up hears nothing */
    for (let i = 0; i < 6 && !(await page.locator('button[aria-label="Stop and score this recording"]').count()); i++) {
      await sleep(900);
      await page.click('button[data-record="start"]', { force: true, timeout: 3000 }).catch(() => {});
      await page.waitForSelector('button[aria-label="Stop and score this recording"]', { timeout: 4000 }).catch(() => {});
    }
    await sleep(2600);
    await page.click('button[aria-label="Stop and score this recording"]', { force: true });
    const asked = await page.waitForSelector("[data-ai-consent]", { timeout: 15000 }).then(() => true, () => false);
    ok("after Withdraw the next recording asks again, and nothing is scored before it", asked && wire.analyze.every((w) => !w.yes), JSON.stringify(wire.analyze));
  }
  ok(`${theme}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  const { context, page, errors } = await open({ native: true, consent: false });
  await openData(page);
  const text = await mainText(page);
  ok("an account without the yes reads Not allowed, and offers no Withdraw", /OpenAI and Anthropic Not allowed/.test(text) && (await page.getByRole("button", { name: "Withdraw" }).count()) === 0, text.slice(0, 200));
  ok("no page errors (no yes)", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 2. An App Store plan: the warning, Manage subscription, and deleting -------
for (const [native, theme] of [[true, "light"], [true, "dark"], [false, "light"]]) {
  const where = native ? "app" : "web";
  const { context, page, wire, errors } = await open({ native, theme, apple: [appleRow()] });
  await openData(page);
  let text = await mainText(page);
  ok(`${where} ${theme}: an App Store plan that bills is said under Delete my account`, count(text, APPLE_LINE) === 1, text.slice(-200));
  await shot(page, `${where}-apple-door-${theme}`);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await sleep(700);
  const card = await sureText(page);
  ok(`${where} ${theme}: the confirm says it once, over Manage subscription, before DELETE is typed`,
    count(card, APPLE_LINE) === 1 && card.indexOf(APPLE_LINE) < card.indexOf("Manage subscription") && card.indexOf("Manage subscription") < card.indexOf("Type DELETE"),
    card.slice(0, 260));
  ok(`${where} ${theme}: no web plan's "ends now" line beside it`, !/ends now too/.test(card), card.slice(0, 200));
  await shot(page, `${where}-apple-confirm-${theme}`);
  if (theme === "light") {
    if (native) {
      await page.getByRole("button", { name: "Manage subscription" }).click();
      await page.waitForURL(/apps\.apple\.com/, { timeout: 8000 }).catch(() => {});
      ok("app: Manage subscription opens Apple's subscriptions (Apple's page on a build without the store's sheet)", wire.appleOpened.some((u) => u.startsWith("https://apps.apple.com/account/subscriptions")), wire.appleOpened.join(" "));
      await openData(page);
      await page.getByRole("button", { name: "Delete my account" }).click();
      await sleep(500);
    } else {
      const [tab] = await Promise.all([
        context.waitForEvent("page", { timeout: 8000 }).catch(() => null),
        page.getByRole("button", { name: "Manage subscription" }).click(),
      ]);
      await sleep(800);
      ok("web: Manage subscription opens Apple's page in a new tab, and the confirm stays", !!tab && /apps\.apple\.com\/account\/subscriptions/.test(tab.url()) && (await page.locator("#delete-confirm").count()) === 1, tab?.url() ?? "no tab");
      await tab?.close();
    }
    await page.fill("#delete-confirm", "DELETE");
    await page.getByRole("button", { name: "Delete everything" }).click();
    await page.waitForSelector("text=All gone", { timeout: 10000 }).catch(() => {});
    await sleep(4200);
    text = await mainText(page);
    ok(`${where}: deleting goes ahead with an App Store plan, and the goodbye keeps the warning and Manage subscription`,
      wire.deletes === 1 && /All gone/.test(text) && text.includes(APPLE_LINE) && (await page.getByRole("button", { name: "Manage subscription" }).count()) === 1 && !/Plan ended\./.test(text) && new URL(page.url()).pathname === "/settings/data",
      `${wire.deletes} deletes, ${page.url()}, ${text.slice(0, 200)}`);
    if (native) await shot(page, `app-apple-goodbye-${theme}`);
  }
  ok(`${where} ${theme}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  const { context, page, errors } = await open({ native: true, apple: [appleRow({ auto_renew: false })] });
  await openData(page);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await sleep(600);
  const text = await allText(page);
  ok("a plan set to end bills no more: no warning and no Manage subscription", !text.includes(APPLE_LINE) && (await page.getByRole("button", { name: "Manage subscription" }).count()) === 0, text.slice(-260));
  ok("no page errors (ending)", errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  const { context, page, errors } = await open({ native: true, apple: [appleRow({ expires_at: days(-2), billing_retry: true, grace_until: days(10) })] });
  await openData(page);
  ok("a plan in Apple's grace period still bills: the warning shows", (await mainText(page)).includes(APPLE_LINE));
  ok("no page errors (grace)", errors.length === 0, errors.join(" | "));
  await context.close();
}
/*
 * An App Store plan an hour past its end with auto-renew on (#809's row,
 * app-store-stub's `lapsedRenews`): Apple renewed it, or is retrying the
 * charge, and the notice saying which has not landed. Settings, Plan says
 * Billed by Apple with Manage plan, Help says cancel with Apple, so the
 * delete confirm says the plan keeps billing, over Manage subscription
 * (#811). Before, the confirm read the row as ended and said neither.
 */
const lapsedRenews = () => appleRow({ expires_at: days(-1 / 24) });
for (const [native, theme] of [[true, "light"], [true, "dark"], [false, "light"], [false, "dark"]]) {
  const where = native ? "app" : "web";
  const { context, page, errors } = await open({ native, theme, apple: [lapsedRenews()], premium: days(BACKSTOP_DAYS - 1 / 24) });
  await page.goto(`${BASE}/settings/plan`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => /Billed by Apple|from a code|updating|Free/.test(document.querySelector("main")?.textContent ?? ""), null, { timeout: 10000 }).catch(() => {});
  const planText = await mainText(page);
  ok(`${where} ${theme}: an hour past its end with auto-renew on, Settings, Plan says Billed by Apple`, /Billed by Apple/.test(planText), planText.slice(0, 200));
  await openData(page);
  const text = await mainText(page);
  ok(`${where} ${theme}: and Privacy and data says it keeps billing under Delete my account`, count(text, APPLE_LINE) === 1, text.slice(-200));
  await page.getByRole("button", { name: "Delete my account" }).click();
  await sleep(700);
  const card = await sureText(page);
  ok(`${where} ${theme}: its confirm says it once, over Manage subscription, before DELETE is typed`,
    count(card, APPLE_LINE) === 1 && card.indexOf(APPLE_LINE) < card.indexOf("Manage subscription") && card.indexOf("Manage subscription") < card.indexOf("Type DELETE"),
    card.slice(0, 260));
  ok(`${where} ${theme}: with no "ends now" line and no "Plan ended" beside it`, !/ends now too|ended/i.test(card), card.slice(0, 200));
  await shot(page, `${where}-lapsedrenews-confirm-${theme}`);
  ok(`${where} ${theme}: no page errors (an hour past its end)`, errors.length === 0, errors.join(" | "));
  await context.close();
}
/*
 * The App Store rows can't be read (#813). Settings, Plan reads "billed"
 * where the App Store wrote the Premium that is on (lib/client-data.ts
 * `fetchApplePlan`) and says Billed by Apple, so the delete confirm says
 * the plan keeps billing, over Manage subscription. Before, the page's
 * plan, read with no profile, never read "billed" as Apple's, and the
 * warning's own read gave up: neither was said.
 */
for (const [native, theme] of [[true, "light"], [false, "dark"]]) {
  const where = native ? "app" : "web";
  const { context, page, errors } = await open({ native, theme, appleDown: true, premium: days(2) });
  await page.goto(`${BASE}/settings/plan`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => /Billed by Apple|from a code|updating|Free/.test(document.querySelector("main")?.textContent ?? ""), null, { timeout: 10000 }).catch(() => {});
  const planText = await mainText(page);
  ok(`${where} ${theme}: the App Store rows unreadable, Settings, Plan says Billed by Apple`, /Billed by Apple/.test(planText), planText.slice(0, 200));
  await openData(page);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await sleep(700);
  const card = await sureText(page);
  ok(`${where} ${theme}: and the delete confirm says it keeps billing once, over Manage subscription, before DELETE is typed`,
    count(card, APPLE_LINE) === 1 && card.indexOf(APPLE_LINE) < card.indexOf("Manage subscription") && card.indexOf("Manage subscription") < card.indexOf("Type DELETE"),
    card.slice(0, 260));
  await shot(page, `${where}-rowsdown-confirm-${theme}`);
  ok(`${where} ${theme}: no page errors (rows unreadable)`, errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  // The rows unreadable and Premium a web plan wrote: Apple bills nothing, and nothing is said.
  const { context, page, errors } = await open({ native: false, appleDown: true, premium: days(20), source: "stripe" });
  await openData(page);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await sleep(600);
  const text = await allText(page);
  ok("the App Store rows unreadable beside a web plan's Premium: no warning and no Manage subscription", !text.includes(APPLE_LINE) && (await page.getByRole("button", { name: "Manage subscription" }).count()) === 0, text.slice(-260));
  ok("no page errors (rows unreadable, a web plan)", errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  // Past its backstop, Apple has had its 72 hours of notices: nothing bills, and nothing is said.
  const { context, page, errors } = await open({ native: true, apple: [appleRow({ expires_at: days(-(BACKSTOP_DAYS + 1 / 24)) })] });
  await openData(page);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await sleep(600);
  const text = await allText(page);
  ok("a renewing plan past its backstop bills no more: no warning and no Manage subscription", !text.includes(APPLE_LINE) && (await page.getByRole("button", { name: "Manage subscription" }).count()) === 0, text.slice(-260));
  ok("no page errors (past its backstop)", errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  const { context, page, errors } = await open({ native: false });
  await openData(page);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await sleep(600);
  await page.fill("#delete-confirm", "DELETE");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.waitForSelector("text=All gone", { timeout: 10000 }).catch(() => {});
  await sleep(4500);
  const on = page.locator('main a[href="/about"]');
  ok("the goodbye stays until they go: no tabs under it, and one way on, which is the orange key",
    new URL(page.url()).pathname === "/settings/data" && (await page.locator("nav.tabs").count()) === 1 && !(await page.locator("nav.tabs").isVisible()) && (await page.locator("main .key").count()) === 1 && (await on.getAttribute("data-tone")) === "go",
    page.url());
  const loads = [];
  page.on("load", () => loads.push(page.url()));
  await on.click();
  await page.waitForURL((u) => new URL(u).pathname === "/about", { timeout: 9000 }).catch(() => {});
  await sleep(500);
  ok("and it loads afresh, so nothing this visit read of them goes with it", new URL(page.url()).pathname === "/about" && loads.length === 1, `${page.url()}, ${loads.length} loads`);
  ok("no page errors (no plan)", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 3. ?delete=1: the confirm open, in view, its back to Account -----------------
for (const size of [[390, 844], [320, 568]]) {
  const { context, page, errors } = await open({ native: true, apple: [appleRow()], size });
  await openData(page, "/settings/data?delete=1");
  await sleep(600);
  const field = page.locator("#delete-confirm");
  const inView = (await field.count()) === 1 && (await field.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight;
  }));
  const loose = await page.evaluate(() => !document.activeElement?.closest("button, input, a"));
  const said = await sureText(page);
  ok(`${size[0]}x${size[1]}: ?delete=1 opens the confirm, its field in view, and nothing focused for them`, inView && loose && /Goes Your account, and every recording/.test(said), `inView ${inView}, loose ${loose}, ${said.slice(0, 120)}`);
  const back = page.locator('a[href="/settings/account"]').first();
  ok(`${size[0]}x${size[1]}: its back is Account`, (await back.count()) === 1 && /Account/.test(await back.innerText()), (await back.count()) ? await back.innerText() : "no back to Account");
  await shot(page, `app-delete1-${size[0]}-light`);
  ok(`${size[0]}x${size[1]}: no page errors (?delete=1)`, errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  const { context, page } = await open({ native: true });
  await openData(page);
  ok("without ?delete=1 the confirm stays shut and the back is Settings", (await page.locator("#delete-confirm").count()) === 0 && (await page.locator('a[href="/settings"]').count()) >= 1);
  await context.close();
}

// ---- 4. Download your data: the share sheet in the app, a download on the web ----
for (const theme of ["light", "dark"]) {
  const { context, page, errors } = await open({ native: true, theme });
  await openData(page);
  await page.getByRole("button", { name: "Download your data" }).click();
  const save = page.getByRole("button", { name: /^Save your file/ });
  await save.waitFor({ timeout: 15000 }).catch(() => {});
  const row = await mainText(page);
  ok(`${theme}: in the app the tap builds the file, then waits on its own row`, (await save.count()) === 1 && /Your file is ready (?:Save )?ethos-export-\d{4}-\d{2}-\d{2}\.json, \d+ KB/.test(row), row.slice(0, 320));
  await shot(page, `app-file-ready-${theme}`);
  if (theme === "light") {
    await save.click();
    await sleep(500);
    const shared = await page.evaluate(() => window.__shared);
    const file = shared[0]?.files?.[0];
    let parsed = null;
    try {
      parsed = JSON.parse(file?.text ?? "null");
    } catch {}
    ok("its tap hands one JSON file to the share sheet, holding every recording, and the name, answers, plan, coins and XP", shared.length === 1 && shared[0].files.length === 1 && /^ethos-export-\d{4}-\d{2}-\d{2}\.json$/.test(file?.name ?? "") && file?.type === "application/json" && parsed?.recordings?.length > 0 && parsed.coins?.length > 0 && parsed.xp?.length > 0 && !!parsed.account?.display_name && ["answers", "plan", "daysOff", "sayItBetter", "photo"].every((k) => k in parsed), JSON.stringify({ name: file?.name, type: file?.type, keys: Object.keys(parsed ?? {}), recordings: parsed?.recordings?.length }));
    ok("and the row goes back to Download your data", (await page.getByRole("button", { name: "Download your data" }).count()) === 1);
  }
  ok(`${theme}: no page errors (share)`, errors.length === 0, errors.join(" | "));
  await context.close();
}
for (const share of ["none", "text"]) {
  const { context, page } = await open({ native: true, share });
  await openData(page);
  const text = await mainText(page);
  ok(`in the app with ${share === "none" ? "no share sheet" : "a share sheet that takes no files"}, the file is not offered, and deleting still is`, !/as one file/.test(text) && (await page.getByRole("button", { name: "Download your data" }).count()) === 0 && (await page.getByRole("button", { name: "Delete my recordings" }).count()) === 1, text.slice(0, 260));
  await context.close();
}
{
  const { context, page, errors } = await open({ native: false });
  await openData(page);
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 15000 }).catch(() => null),
    page.getByRole("button", { name: "Download your data" }).click(),
  ]);
  ok("in a browser the file downloads as before", !!download && /^ethos-export-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename()), download?.suggestedFilename() ?? "no download");
  await shot(page, "web-light");
  ok("no page errors (web download)", errors.length === 0, errors.join(" | "));
  await context.close();
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
if (failed) process.exitCode = 1;
