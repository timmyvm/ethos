/**
 * Settings, Privacy and data, and the end of Your account (plan P2b, S2, C10;
 * App Review 5.1.1(ii), 5.1.1(v) and 2.1(a)), in a real browser against
 * the look fixtures, as the iPhone app's web view draws it (the shell's
 * user agent and a stand-in bridge) and as a browser does.
 *
 *   1. AI scoring: an account with the yes reads "You agreed on 22 December",
 *      who gets what, and Stop sending. It asks once ("Take back your yes?");
 *      its key takes the record off the account (PUT /auth/v1/user with
 *      `ai_consent: null`) and refreshes the session; the row then says nothing
 *      is sent now, with Change it, and stays so after a reload, and the
 *      next recording asks again: Record, Stop, the consent sheet, nothing
 *      scored. Somebody with nothing recorded and no yes has nothing to change.
 *   2. An App Store plan that still bills: the line under Delete your
 *      account, and in the asking the line once over Manage
 *      subscription, which opens Apple's subscriptions (the store's sheet
 *      in the app, Apple's page where it cannot open: a new tab on the
 *      web). No web plan's "ends now" line beside it. A plan set to end
 *      draws no warning. Deleting goes ahead, and the goodbye keeps the
 *      line and Manage subscription on screen.
 *      A plan an hour past its end with auto-renew on, whose renewal
 *      notice has not landed (#809's row), still bills, in the app and on
 *      the web (#811). Past its backstop (its end plus 3 days) nothing is
 *      said. Where the rows can't be read, Premium the App Store wrote
 *      keeps billing; a web plan's Premium says nothing (#813).
 *   3. An account is deleted by one row, at the foot of Your account and of Privacy and
 *      data, and it asks at once in both. `?delete=1`, the old way in, comes to Privacy and
 *      data with the question up.
 *   4. The file in the app goes through the share sheet: the
 *      tap builds the file, the next tap hands one JSON File to
 *      `navigator.share`; with no share sheet the row is not drawn; in a
 *      browser the file downloads. Either way the key says "Saved" for two seconds, and
 *      in a browser the row says what it is called and where it went.
 *
 *   npx next dev -p 3123      (as scripts/peek.mjs says)
 *   LOOK_BASE=http://localhost:3123 node scripts/check-privacy-data.mjs
 *   SHOTS=/tmp/data PART=3,4 node scripts/check-privacy-data.mjs   # the look loop's frames too, and only some of it
 */
import { mkdirSync } from "node:fs";
import { analyzeBody, billingApiRoute, json, resetPlan, seed, session, supabaseRoute } from "./look-fixtures.mjs";
import { answering, playwright } from "./phone.mjs";
const { chromium } = await playwright();

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/?$/, "/") : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
/** Some of it: PART=1, 2 (an App Store plan that bills), 2b (one Apple may still renew), 2c (one that bills no more, and the goodbye), 3 or 4, and any of them together. */
const want = (part) => !process.env.PART || process.env.PART.split(",").includes(part);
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
  page.setDefaultNavigationTimeout(180_000);
  /* a dev server that has run out of memory starts itself over: it is waited for, and asked again */
  const real = page.goto.bind(page);
  page.goto = async (to, how) => { for (let i = 0; ; i++) try { return await real(to, how); } catch (e) { if (i > 3 || !/ERR_CONNECTION|ERR_EMPTY_RESPONSE/.test(e.message)) throw e; await answering(); } };
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, account, wire, errors };
}

/** Everything it reads has landed: the yes is the last to, and its row says one of the three. */
async function landed(page) {
  await page.waitForSelector("main h1", { timeout: 20000 });
  await page.waitForFunction(() => /You agreed|Nothing is sent now|Nothing has been sent/.test(document.querySelector("main")?.textContent ?? "") && document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(700);
}
async function openData(page, path = "/settings/data") {
  await page.goto(`${BASE}${path}`);
  await landed(page);
}
/** Your account, down to its last row, with what becomes of a plan read. */
async function openAccount(page) {
  await page.goto(`${BASE}/settings/account`);
  await page.getByRole("button", { name: "Delete your account" }).waitFor({ timeout: 60000 });
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(1500);
}
async function askDelete(page) {
  await page.getByRole("button", { name: "Delete your account" }).click();
  await sleep(700);
}
const mainText = async (page) => (await page.locator("main").innerText()).replace(/\s+/g, " ");
/** The one "are you sure" (components/ui/Confirm.tsx), and what it says. */
const sure = (page) => page.getByRole("dialog");
const sureText = async (page) => (await sure(page).innerText().catch(() => "")).replace(/\s+/g, " ");
/** The page and whatever is asked over it. */
const allText = async (page) => `${await mainText(page)} ${await sureText(page)}`;
const count = (text, needle) => text.split(needle).length - 1;
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}${name}.png` });

// ---- 1. AI scoring: what they said and when, Stop sending, and the next recording asks again -----
const said = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "long", timeZone: "Australia/Melbourne" }).format(new Date(days(-3)));
for (const theme of want("1") ? ["light", "dark"] : []) {
  const { context, page, account, wire, errors } = await open({ native: true, theme });
  await openData(page);
  let text = await mainText(page);
  const stop = page.getByRole("button", { name: /^Stop sending your recordings/ });
  ok(`${theme}: the yes is said back to them with its day, who gets what, and Stop sending`, new RegExp(`You agreed on ${said}`).test(text) && /OpenAI turns your voice into words, Anthropic writes the feedback\./.test(text) && (await stop.count()) === 1, text.slice(0, 260));
  await shot(page, `app-allowed-${theme}`);
  await stop.click();
  await sleep(700);
  ok(`${theme}: it asks first, says what stays, and nothing has been withdrawn yet`, /Take back your yes\?/.test(await sureText(page)) && /Every recording and score you have\./.test(await sureText(page)) && account.writes.length === 0, await sureText(page));
  await shot(page, `app-withdraw-${theme}`);
  await sure(page).getByRole("button", { name: "Stop sending" }).click();
  await page.waitForFunction(() => /Nothing is sent now/.test(document.querySelector("main")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  text = await mainText(page);
  ok(`${theme}: that takes the record off the account and refreshes the session`,
    account.writes.length === 1 && account.writes[0]?.ai_consent === null && account.refreshes >= 1 && !("ai_consent" in account.meta),
    JSON.stringify({ writes: account.writes, refreshes: account.refreshes }));
  ok(`${theme}: the row then says nothing is sent now and that he asks again, with Change it in the place of Stop sending`,
    /Nothing is sent now/.test(text) && /I[’']ll ask before your next score\./.test(text) && (await stop.count()) === 0 && (await page.getByRole("button", { name: /^Change your answer/ }).count()) === 1,
    text.slice(0, 260));
  await shot(page, `app-withdrawn-${theme}`);
  await page.reload();
  await landed(page);
  text = await mainText(page);
  ok(`${theme}: and stays so after a reload`, /Nothing is sent now/.test(text), text.slice(0, 200));
  if (theme === "dark") {
    /* changed again from here: the same question he asks at the recorder, and a yes is said back at once */
    await page.getByRole("button", { name: /^Change your answer/ }).click();
    await sleep(900);
    const asks = await sureText(page);
    ok("Change it asks the whole question again", /Before I score anything/.test(asks) && /OpenAI/.test(asks) && /Anthropic/.test(asks), asks.slice(0, 200));
    await sure(page).locator(".key").first().click();
    await page.waitForFunction(() => /You agreed/.test(document.querySelector("main")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
    ok("and a yes is on the row at once", /You agreed on/.test(await mainText(page)) && account.meta.ai_consent?.v === VERSION, (await mainText(page)).slice(0, 200));
  }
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
if (want("1")) {
  const { context, page, errors } = await open({ native: true, consent: false });
  await context.route("http://supabase.local/rest/v1/reps**", (r) => (r.request().method() === "GET" ? r.fulfill(json([])) : r.fallback()));
  await openData(page);
  const text = await mainText(page);
  ok("somebody who has recorded nothing and was never asked is told so, with nothing to press", /Nothing is sent now/.test(text) && /I[’']ll ask before your next score\./.test(text) && (await page.getByRole("button", { name: /^(?:Stop sending|Change your answer)/ }).count()) === 0, text.slice(0, 260));
  ok("and never that anything was not allowed", !/allowed/i.test(text));
  ok("no page errors (no yes)", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 2. An App Store plan: the warning, Manage subscription, and deleting -------
for (const [native, theme] of want("2") ? [[true, "light"], [true, "dark"], [false, "light"]] : []) {
  const where = native ? "app" : "web";
  const { context, page, wire, errors } = await open({ native, theme, apple: [appleRow()] });
  await openAccount(page);
  let text = await mainText(page);
  ok(`${where} ${theme}: an App Store plan that bills is said under Delete your account`, count(text, APPLE_LINE) === 1, text.slice(-200));
  await shot(page, `${where}-apple-door-${theme}`);
  await askDelete(page);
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
      await openAccount(page);
      await askDelete(page);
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
    await page.getByRole("heading", { name: /all of it gone/ }).waitFor({ timeout: 10000 }).catch(() => {});
    await sleep(4200);
    text = await mainText(page);
    ok(`${where}: deleting goes ahead with an App Store plan, and the goodbye keeps the warning and Manage subscription`,
      wire.deletes === 1 && /all of it gone/.test(text) && text.includes(APPLE_LINE) && (await page.getByRole("button", { name: "Manage subscription" }).count()) === 1 && !/plan has ended/.test(text) && new URL(page.url()).pathname === "/settings/account",
      `${wire.deletes} deletes, ${page.url()}, ${text.slice(0, 200)}`);
    if (native) await shot(page, `app-apple-goodbye-${theme}`);
  }
  ok(`${where} ${theme}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}
if (want("2")) {
  const { context, page, errors } = await open({ native: true, apple: [appleRow({ auto_renew: false })] });
  await openAccount(page);
  await askDelete(page);
  const text = await allText(page);
  ok("a plan set to end bills no more: no warning and no Manage subscription", !text.includes(APPLE_LINE) && (await page.getByRole("button", { name: "Manage subscription" }).count()) === 0, text.slice(-260));
  ok("no page errors (ending)", errors.length === 0, errors.join(" | "));
  await context.close();
}
if (want("2")) {
  const { context, page, errors } = await open({ native: true, apple: [appleRow({ expires_at: days(-2), billing_retry: true, grace_until: days(10) })] });
  await openAccount(page);
  ok("a plan in Apple's grace period still bills: the warning shows", (await mainText(page)).includes(APPLE_LINE));
  ok("no page errors (grace)", errors.length === 0, errors.join(" | "));
  await context.close();
}
/*
 * An App Store plan an hour past its end with auto-renew on (#809's row,
 * app-store-stub's `lapsedRenews`): Apple renewed it, or is retrying the
 * charge, and the notice saying which has not landed. Settings, Plan has
 * Manage it with Apple, so the delete confirm says the plan keeps billing, over
 * Manage subscription
 * (#811). Before, the confirm read the row as ended and said neither.
 */
const lapsedRenews = () => appleRow({ expires_at: days(-1 / 24) });
for (const [native, theme] of want("2b") ? [[true, "light"], [true, "dark"], [false, "light"], [false, "dark"]] : []) {
  const where = native ? "app" : "web";
  const { context, page, errors } = await open({ native, theme, apple: [lapsedRenews()], premium: days(BACKSTOP_DAYS - 1 / 24) });
  await page.goto(`${BASE}/settings/plan`);
  await page.waitForFunction(() => /Apple|from a code|updating|free plan/i.test(document.querySelector("main")?.textContent ?? ""), null, { timeout: 20000 }).catch(() => {});
  const planText = await mainText(page);
  ok(`${where} ${theme}: an hour past its end with auto-renew on, Settings, Plan is managed with Apple`, /Manage it with Apple/.test(planText), planText.slice(0, 200));
  await openAccount(page);
  const text = await mainText(page);
  ok(`${where} ${theme}: and Your account says it keeps billing under Delete your account`, count(text, APPLE_LINE) === 1, text.slice(-200));
  await askDelete(page);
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
 * `fetchApplePlan`) and is managed with Apple, so the delete confirm says
 * the plan keeps billing, over Manage subscription. Before, the page's
 * plan, read with no profile, never read "billed" as Apple's, and the
 * warning's own read gave up: neither was said.
 */
for (const [native, theme] of want("2b") ? [[true, "light"], [false, "dark"]] : []) {
  const where = native ? "app" : "web";
  const { context, page, errors } = await open({ native, theme, appleDown: true, premium: days(2) });
  await page.goto(`${BASE}/settings/plan`);
  await page.waitForFunction(() => /Apple|from a code|updating|free plan/i.test(document.querySelector("main")?.textContent ?? ""), null, { timeout: 20000 }).catch(() => {});
  const planText = await mainText(page);
  ok(`${where} ${theme}: the App Store rows unreadable, Settings, Plan is managed with Apple`, /Manage it with Apple/.test(planText), planText.slice(0, 200));
  await openAccount(page);
  await askDelete(page);
  const card = await sureText(page);
  ok(`${where} ${theme}: and the delete confirm says it keeps billing once, over Manage subscription, before DELETE is typed`,
    count(card, APPLE_LINE) === 1 && card.indexOf(APPLE_LINE) < card.indexOf("Manage subscription") && card.indexOf("Manage subscription") < card.indexOf("Type DELETE"),
    card.slice(0, 260));
  await shot(page, `${where}-rowsdown-confirm-${theme}`);
  ok(`${where} ${theme}: no page errors (rows unreadable)`, errors.length === 0, errors.join(" | "));
  await context.close();
}
if (want("2c")) {
  // The rows unreadable and Premium a web plan wrote: Apple bills nothing, and nothing is said.
  const { context, page, errors } = await open({ native: false, appleDown: true, premium: days(20), source: "stripe" });
  await openAccount(page);
  await askDelete(page);
  const text = await allText(page);
  ok("the App Store rows unreadable beside a web plan's Premium: no warning and no Manage subscription", !text.includes(APPLE_LINE) && (await page.getByRole("button", { name: "Manage subscription" }).count()) === 0, text.slice(-260));
  ok("no page errors (rows unreadable, a web plan)", errors.length === 0, errors.join(" | "));
  await context.close();
}
if (want("2c")) {
  // Past its backstop, Apple has had its 72 hours of notices: nothing bills, and nothing is said.
  const { context, page, errors } = await open({ native: true, apple: [appleRow({ expires_at: days(-(BACKSTOP_DAYS + 1 / 24)) })] });
  await openAccount(page);
  await askDelete(page);
  const text = await allText(page);
  ok("a renewing plan past its backstop bills no more: no warning and no Manage subscription", !text.includes(APPLE_LINE) && (await page.getByRole("button", { name: "Manage subscription" }).count()) === 0, text.slice(-260));
  ok("no page errors (past its backstop)", errors.length === 0, errors.join(" | "));
  await context.close();
}
if (want("2c")) {
  const { context, page, errors } = await open({ native: false });
  await openAccount(page);
  await askDelete(page);
  await page.fill("#delete-confirm", "DELETE");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.getByRole("heading", { name: /all of it gone/ }).waitFor({ timeout: 10000 }).catch(() => {});
  await sleep(4500);
  const on = page.locator('main a[href="/welcome"]');
  ok("the goodbye stays until they go: no tabs under it, and one way on, which is the orange key",
    new URL(page.url()).pathname === "/settings/account" && (await page.locator("nav.tabs").count()) === 1 && !(await page.locator("nav.tabs").isVisible()) && (await page.locator("main .key").count()) === 1 && (await on.getAttribute("data-tone")) === "go",
    page.url());
  const loads = [];
  page.on("load", () => loads.push(page.url()));
  await on.click();
  await page.waitForURL((u) => new URL(u).pathname === "/welcome", { timeout: 9000 }).catch(() => {});
  await sleep(500);
  ok("and it loads afresh, so nothing this visit read of them goes with it", new URL(page.url()).pathname === "/welcome" && loads.length === 1, `${page.url()}, ${loads.length} loads`);
  ok("no page errors (no plan)", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 3. an account is deleted by one row, which asks at once ------------------
for (const size of want("3") ? [[390, 844], [320, 568]] : []) {
  const { context, page, errors } = await open({ native: true, apple: [appleRow()], size });
  await page.goto(`${BASE}/settings/data?delete=1`);
  await sure(page).waitFor({ timeout: 30000 }).catch(() => {});
  await sleep(900);
  ok(`${size[0]}x${size[1]}: the old way in is asked about as the page opens, with nothing focused for them`, new URL(page.url()).pathname === "/settings/data" && /Delete your account\?/.test(await sureText(page)) && (await page.evaluate(() => !document.activeElement?.closest("button, input, textarea, a"))), page.url());
  const field = page.locator("#delete-confirm");
  ok(`${size[0]}x${size[1]}: asked, what goes and the field to type in are both in view`, /Every recording, transcript and score on it, and the account\./.test(await sureText(page)) && (await field.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })), (await sureText(page)).slice(0, 160));
  await shot(page, `app-delete1-${size[0]}-light`);
  ok(`${size[0]}x${size[1]}: no page errors (?delete=1)`, errors.length === 0, errors.join(" | "));
  await context.close();
}
if (want("3")) {
  const { context, page, wire } = await open({ native: true });
  await openData(page);
  const row = page.getByRole("button", { name: "Delete your account" });
  /* 5.1.1(v): it can be found and begun without help, and pressing it is being asked, not another page */
  await row.scrollIntoViewIfNeeded();
  await askDelete(page);
  ok("Privacy and data asks at once, where they are, and nothing is deleted by asking", (await row.count()) === 1 && new URL(page.url()).pathname === "/settings/data" && /Delete your account\?/.test(await sureText(page)) && wire.deletes === 0, page.url());
  await page.fill("#delete-confirm", "DELETE");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.getByRole("heading", { name: /all of it gone/ }).waitFor({ timeout: 10000 }).catch(() => {});
  ok("and typed out it goes from here too", wire.deletes === 1 && /all of it gone/.test(await mainText(page)), String(wire.deletes));
  await context.close();
}

// ---- 4. Download your data: the share sheet in the app, a download on the web ----
for (const theme of want("4") ? ["light", "dark"] : []) {
  const { context, page, errors } = await open({ native: true, theme });
  await openData(page);
  await page.getByRole("button", { name: "Download your data" }).click();
  const save = page.getByRole("button", { name: /^Save your file/ });
  await save.waitFor({ timeout: 15000 }).catch(() => {});
  const row = await mainText(page);
  ok(`${theme}: in the app the tap builds the file, then waits on its own row`, (await save.count()) === 1 && /Your file is ready (?:Save )?(?:Try again )?ethos-export-\d{4}-\d{2}-\d{2}\.json, \d+ KB/.test(row), row.slice(0, 320));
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
    const did = await page.locator(".key[data-did]").innerText().catch(() => "");
    await sleep(2400);
    ok("its key says Saved for two seconds, and the row goes back to Download your data", /Saved/.test(did) && (await page.getByRole("button", { name: "Download your data" }).count()) === 1, did);
  }
  ok(`${theme}: no page errors (share)`, errors.length === 0, errors.join(" | "));
  await context.close();
}
for (const share of want("4") ? ["none", "text"] : []) {
  const { context, page } = await open({ native: true, share });
  await openData(page);
  const text = await mainText(page);
  ok(`in the app with ${share === "none" ? "no share sheet" : "a share sheet that takes no files"}, the file is not offered, and deleting still is`, !/A copy to keep/.test(text) && (await page.getByRole("button", { name: "Download your data" }).count()) === 0 && (await page.getByRole("button", { name: /^Delete all \d+ recordings$/ }).count()) === 1, text.slice(0, 260));
  await context.close();
}
if (want("4")) {
  const { context, page, errors } = await open({ native: false });
  await openData(page);
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 15000 }).catch(() => null),
    page.getByRole("button", { name: "Download your data" }).click(),
  ]);
  ok("in a browser the file downloads as before", !!download && /^ethos-export-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename()), download?.suggestedFilename() ?? "no download");
  await page.locator(".key[data-did]").waitFor({ timeout: 4000 }).catch(() => {});
  const told = await mainText(page), key = await page.locator(".key[data-did]").count();
  await sleep(2600);
  ok("its key says Saved for two seconds and is Download again, and the row says what it is called and where it went", key === 1 && /Saved/.test(told) && !!download && (await mainText(page)).replace(/\s+/g, " ").includes(`in your downloads, as ${download.suggestedFilename()}`) && (await page.locator(".key[data-did]").count()) === 0 && (await page.getByRole("button", { name: "Download your data" }).count()) === 1, told.slice(200, 520));
  await shot(page, "web-light");
  ok("no page errors (web download)", errors.length === 0, errors.join(" | "));
  await context.close();
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
if (failed) process.exitCode = 1;
