/**
 * Sign in with Apple on the account screens (plan C2; design.md B1, B5,
 * B6), walked in Chromium as the iPhone app's web view draws them: the
 * shell's user agent, a stand-in for the bridge it injects, and a
 * stand-in for Ethos's own plugin (`EthosNative`, native/ethos-native)
 * that answers Apple's sheet the way the Swift does. The Supabase host
 * is mocked here, as check-google-return mocks it, so the sign-in, the
 * link, the name and the token route can all be read back.
 *
 * What it holds:
 *   - Apple's button above Google's on the ways in after a first recording
 *     ("Put your name on it"), at sign-up, at sign-in and in Settings,
 *     Account, the same height, on the first screen at 320x568; on the callback's taken screen it
 *     stands under Google's at the same height (that screen is that
 *     Google account's own sign-in);
 *   - a browser, and a build whose plugin has no signInWithApple, show
 *     no Apple button;
 *   - a cancel gives the button back and says nothing; a refusal says a
 *     line and gives it back;
 *   - the SHA-256 of the raw nonce goes to Apple and the raw one to
 *     Supabase; a guest's sign-up links (`link_identity`), every other
 *     door signs in; the authorization code goes to /api/auth/apple/token;
 *   - a new Apple account goes from sign-in to the first run, its name
 *     saved where Apple gave one, and nothing there asks for a name;
 *   - Settings, Your account: Link Apple links, then reads "Linked"; Delete
 *     your account is its last row, and asks before anything goes;
 *   - a guest login's account with an App Store plan has one way out, on that
 *     page, which says that the plan keeps billing, asks once before it
 *     deletes, and offers Manage subscription as it does;
 *   - Safari, opening a confirmation link sent from the app, says to open
 *     the app and sign in there.
 *
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     BASE=http://localhost:4412 node scripts/check-apple-signin.mjs
 *   SHOTS=<dir>       also writes the look loop's pictures there
 *   SHOTS_ONLY=1      pictures only (a build from before Sign in with Apple)
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { plain } from "./auth-form.mjs";
import { reps } from "./look-fixtures.mjs";
import { patient } from "./phone.mjs";

const BASE = process.env.BASE ?? process.env.LOOK_BASE ?? "http://localhost:3123";
const SHOTS = process.env.SHOTS ?? "";
const ONLY = process.env.SHOTS_ONLY === "1";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";

// ---- The mocked Supabase host ---------------------------------------------
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS", "Access-Control-Expose-Headers": "*" };
const json = (body, status = 200) => ({ status, headers: { ...cors, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
const now = () => new Date().toISOString();
const old = new Date(Date.now() - 40 * 86400_000).toISOString();
const token = (sub, anon) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, aud: "authenticated", role: "authenticated", exp, is_anonymous: anon, session_id: "s1" })}.sig`;

/** The account each test starts in. */
function userFor(who) {
  if (who === "anon") return { id: "u-guest", aud: "authenticated", role: "authenticated", email: null, is_anonymous: true, app_metadata: {}, user_metadata: {}, identities: [], created_at: old, updated_at: old };
  if (who === "guestLogin")
    return { id: "u-gl", aud: "authenticated", role: "authenticated", email: "guest-u-gl@guest.speakethos.com", is_anonymous: false, app_metadata: { provider: "email", providers: ["email"], guest_login: true }, user_metadata: {}, identities: [{ provider: "email", created_at: now() }], created_at: now(), updated_at: now() };
  if (who === "google")
    return { id: "u-real", aud: "authenticated", role: "authenticated", email: "tim@example.com", is_anonymous: false, app_metadata: { provider: "google", providers: ["google"] }, user_metadata: { full_name: "Tim Example" }, identities: [{ provider: "google", created_at: old }], created_at: old, updated_at: old };
  if (who === "email")
    return { id: "u-mail", aud: "authenticated", role: "authenticated", email: "tim@example.com", is_anonymous: false, app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [{ provider: "email", created_at: old }], created_at: old, updated_at: old };
  if (who === "appleReal")
    return { id: "u-apple", aud: "authenticated", role: "authenticated", email: "x7@privaterelay.appleid.com", is_anonymous: false, app_metadata: { provider: "apple", providers: ["apple"] }, user_metadata: {}, identities: [{ provider: "apple", created_at: old }], created_at: old, updated_at: old };
  return null;
}
const sessionFor = (user) => (user ? { access_token: token(user.id, !!user.is_anonymous), token_type: "bearer", expires_in: 3600 * 24, expires_at: exp, refresh_token: "r1", user } : null);

/** A brand-new account Apple's identity token made. */
function appleUser() {
  return { id: "u-new", aud: "authenticated", role: "authenticated", email: "x7@privaterelay.appleid.com", is_anonymous: false, app_metadata: { provider: "apple", providers: ["apple"] }, user_metadata: { email: "x7@privaterelay.appleid.com", sub: "001.apple" }, identities: [{ provider: "apple", created_at: now(), identity_data: { email: "x7@privaterelay.appleid.com" } }], created_at: now(), updated_at: now() };
}

/**
 * `who` as userFor; `idToken`: "ok" or "taken" (the Apple Account has
 * another Ethos account); `onboarded`: the account finished the
 * introduction elsewhere; `appleRows`: its App Store plans.
 */
function host(opts) {
  const seen = { idToken: [], updates: [], profiles: [], tokenRoute: [], bring: [], deletes: 0 };
  let user = userFor(opts.who);
  let displayName = opts.displayName ?? null;
  const handler = async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const body = (() => {
      try {
        return JSON.parse(req.postData() ?? "null");
      } catch {
        return null;
      }
    })();
    if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "id_token") {
      seen.idToken.push({ body, auth: req.headers()["authorization"] ?? null });
      if (opts.idTokenDelay) await sleep(opts.idTokenDelay);
      /* It can be signed in to, and not linked to anybody else. */
      if (opts.idToken === "taken" && body?.link_identity) return route.fulfill(json({ code: 422, error_code: "identity_already_exists", msg: "Identity is already linked to another user" }, 422));
      if (opts.idToken === "taken") user = { ...appleUser(), id: "u-theirs", created_at: old, identities: [{ provider: "apple", created_at: old, identity_data: { email: "x7@privaterelay.appleid.com" } }] };
      else if (body?.link_identity && user) {
        user = { ...user, is_anonymous: false, email: user.email ?? "x7@privaterelay.appleid.com", identities: [...(user.identities ?? []), { provider: "apple", created_at: now() }], app_metadata: { ...user.app_metadata, providers: [...(user.app_metadata?.providers ?? []), "apple"] } };
      } else user = appleUser();
      return route.fulfill(json(sessionFor(user)));
    }
    if (url.pathname.startsWith("/auth/v1/token")) return route.fulfill(json(sessionFor(user)));
    if (url.pathname === "/auth/v1/user") {
      if (req.method() === "PUT") {
        seen.updates.push(body);
        user = { ...user, user_metadata: { ...(user?.user_metadata ?? {}), ...(body?.data ?? {}) } };
        return route.fulfill(json(user));
      }
      if (!user) return route.fulfill(json({ code: 401, msg: "no session" }, 401));
      return route.fulfill(json(user));
    }
    if (url.pathname.startsWith("/auth/v1/")) return route.fulfill(json({}));
    if (url.pathname.startsWith("/rest/v1/profiles")) {
      if (req.method() === "POST" || req.method() === "PATCH") {
        seen.profiles.push(body);
        const row = Array.isArray(body) ? body[0] : body;
        if (row && "display_name" in row) displayName = row.display_name;
        return route.fulfill(json([]));
      }
      const row = { display_name: displayName, premium: false, premium_until: null, equipped_pose: null };
      return route.fulfill(/vnd\.pgrst\.object/.test(req.headers()["accept"] ?? "") ? json(row) : json([row]));
    }
    if (url.pathname.startsWith("/rest/v1/onboarding")) {
      const single = /vnd\.pgrst\.object/.test(req.headers()["accept"] ?? "");
      const row = opts.onboarded ? { age_band: "19-22", goal: null, pains: [], level: "some", context: null, reminder_hour: null, portfolio: null, rules_version: 1 } : null;
      if (req.method() !== "GET") return route.fulfill(json([]));
      if (single) return route.fulfill(row ? json(row) : json({ code: "PGRST116", message: "0 rows" }, 406));
      return route.fulfill(json(row ? [row] : []));
    }
    if (url.pathname.startsWith("/rest/v1/apple_subscriptions")) return route.fulfill(json(opts.appleRows ?? []));
    if (url.pathname.startsWith("/rest/v1/rpc/")) return route.fulfill(json(0));
    if (opts.takes && url.pathname.startsWith("/rest/v1/reps")) return route.fulfill(json(/vnd\.pgrst\.object/.test(req.headers()["accept"] ?? "") ? reps.at(-1) : [reps.at(-1)]));
    return route.fulfill(json([]));
  };
  return { handler, seen, user: () => user };
}

/** The plugin's answers, as AppleSignIn.swift gives them. */
const PLUGIN = (mode, methods) => ({ mode, methods });

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

/**
 * A context as the app's web view (`native`) or as Safari. `apple`: the
 * plugin's answer ("named", "unnamed", "cancel", "unknown", "slow"), and
 * `methods` the plugin's methods (a ping-only build has no
 * signInWithApple). `seed`: what the device holds before the page runs.
 */
async function open({ native = true, theme = "light", size = [390, 844], apple = "named", methods = ["ping", "capabilities", "signInWithApple"], seed = {}, ...hostOpts }) {
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme, serviceWorkers: "block",
    ...(native ? { userAgent: UA } : {}),
  });
  const h = host(hostOpts);
  await context.route("http://supabase.local/**", h.handler);
  await context.route("**/api/auth/apple/token", async (route) => {
    h.seen.tokenRoute.push({ body: JSON.parse(route.request().postData() ?? "null"), auth: route.request().headers()["authorization"] ?? null });
    return route.fulfill(json({ stored: false }));
  });
  await context.route("**/api/bring", async (route) => {
    h.seen.bring.push({ body: JSON.parse(route.request().postData() ?? "null"), auth: route.request().headers()["authorization"] ?? null });
    return route.fulfill(json({ recordings: 1, score: 612, emptied: true }));
  });
  await context.route("**/api/guest", async (route) => {
    h.seen.deletes++;
    return route.fulfill(json({ ok: true }));
  });
  const session = sessionFor(userFor(hostOpts.who ?? "none"));
  await context.addInitScript(
    ({ theme, session, seed }) => {
      if (sessionStorage.getItem("c2.seeded")) return;
      sessionStorage.setItem("c2.seeded", "1");
      const css = document.createElement("style");
      css.textContent = "nextjs-portal{display:none!important}";
      document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
      localStorage.setItem("ethos.welcomed", new Date().toISOString());
      localStorage.setItem("ethos.prefs", JSON.stringify({ theme, reducedMotion: true, skipIntros: true, haptics: false }));
      if (seed.onboarding) localStorage.setItem("ethos.onboarding", JSON.stringify({ walk: 4, synced: false, syncedTo: [], ...seed.onboarding }));
      if (session) {
        localStorage.setItem("sb-supabase-auth-token", JSON.stringify(session));
      }
    },
    { theme, session, seed }
  );
  if (native) {
    await context.addInitScript(
      ({ mode, methods }) => {
        const apple = (window.__apple = { calls: [], mode });
        // Kept across the page's own navigations, so a sign-in that lands elsewhere can still be read.
        const keep = (c) => {
          try {
            const all = JSON.parse(sessionStorage.getItem("c2.calls") ?? "[]");
            all.push(c);
            sessionStorage.setItem("c2.calls", JSON.stringify(all));
          } catch {}
        };
        window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
        window.Capacitor = {
          isNativePlatform: () => true,
          getPlatform: () => "ios",
          Plugins: {},
          PluginHeaders: [{ name: "EthosNative", methods: methods.map((name) => ({ name, rtype: "promise" })) }],
          nativePromise(plugin, method, options) {
            const call = { plugin, method, options: JSON.parse(JSON.stringify(options ?? {})), t: performance.now() };
            apple.calls.push(call);
            keep(call);
            if (plugin !== "EthosNative" || !methods.includes(method)) return Promise.reject({ code: "UNIMPLEMENTED", message: "not implemented" });
            if (method === "ping") return Promise.resolve({ pong: true, version: 2 });
            if (method === "capabilities") return Promise.resolve({ appleSignIn: true, version: 2 });
            const answer = {
              identityToken: "eyJhbGciOiJSUzI1NiJ9.eyJpc3MiOiJodHRwczovL2FwcGxlaWQuYXBwbGUuY29tIn0.sig",
              authorizationCode: "c0de.apple-test",
              user: "001.apple",
              email: "x7@privaterelay.appleid.com",
            };
            if (apple.mode === "cancel") return Promise.resolve({ cancelled: true });
            if (apple.mode === "unknown") return Promise.reject({ code: "apple_unknown", message: "The operation couldn't be completed.", data: { raw: 1000 } });
            if (apple.mode === "unnamed") return Promise.resolve(answer);
            if (apple.mode === "slow") return new Promise((r) => setTimeout(() => r({ ...answer, givenName: "Sam", familyName: "Rivera" }), 600));
            return Promise.resolve({ ...answer, givenName: "Sam", familyName: "Rivera" });
          },
          nativeCallback() {
            return "1";
          },
        };
      },
      PLUGIN(apple, methods)
    );
  }
  const page = patient(await context.newPage());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, seen: h.seen, user: h.user, errors };
}

const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(600);
};
const appleBtn = (page) => page.getByRole("button", { name: /Continue with Apple|Signing in/ }).first();
const googleBtn = (page) => page.getByRole("button", { name: /Continue with Google|Opening Google/ }).first();
/* Settings, Account's rows: the same way in, as a row of the list (plan C2). */
const appleRow = (page) => page.getByRole("button", { name: /Link Apple/ }).first();
const googleRow = (page) => page.getByRole("button", { name: /Link Google|Opening Google/ }).first();
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

/** The four screens, and how to reach each. */
const SCREENS = [
  { name: "name", path: "/welcome/name?next=%2F", who: "anon", takes: 1, seed: { onboarding: { answers: { name: "Sam", ageBand: "18_24", goal: null, pains: [], level: "some" }, step: 14, done: true, start: "easy" } } },
  { name: "signup", path: "/signup", who: "none" },
  { name: "signin", path: "/signin", who: "none" },
  { name: "account", path: "/settings/account", who: "email" },
];

/** What opens these screens: a guest who has recorded once, on the ask, with its ways in up. */
const phoneFor = (s) => ({ who: s.who, seed: s.seed, takes: s.takes });
async function reach(page, s) {
  await page.goto(`${BASE}${s.path}`, { waitUntil: "load" });
  await settle(page);
  if (s.name !== "name") return;
  const key = page.locator(".flow .shelf .key").first();
  await key.waitFor({ timeout: 20000 });
  await sleep(900);
  /* with nothing to choose between, the key goes straight to the email */
  if (await key.evaluate((k) => k.matches("a"))) return;
  await key.click();
  await page.locator('[data-look="keep-it"]').waitFor({ timeout: 20000 });
  await sleep(600);
}

/** Both buttons' boxes on this page, or null for a missing one (Settings, Account's rows with `rows`). */
async function boxes(page, rows = false) {
  const al = rows ? appleRow(page) : appleBtn(page);
  const gl = rows ? googleRow(page) : googleBtn(page);
  const a = (await al.count()) ? await al.boundingBox() : null;
  const g = (await gl.count()) ? await gl.boundingBox() : null;
  return { a, g };
}

// ---- 1. The pictures, both themes, three widths ---------------------------
if (SHOTS) {
  for (const theme of ["light", "dark"]) {
    for (const size of [[390, 844], [320, 568], [430, 932]]) {
      for (const s of SCREENS) {
        const { context, page } = await open({ theme, size, ...phoneFor(s) });
        await reach(page, s);
        await shot(page, `${s.name}-${size[0]}-${theme}`);
        await context.close();
      }
    }
    // The callback's taken screen, the guest's Sign out with a plan, and Safari's open-the-app line.
    {
      const { context, page } = await open({ theme, who: "none" });
      await page.goto(`${BASE}/auth/callback#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user`, { waitUntil: "load" });
      await settle(page);
      await shot(page, `callback-taken-390-${theme}`);
      await context.close();
    }
    {
      const { context, page } = await open({ theme, who: "guestLogin", appleRows: [activePlan()] });
      await page.goto(`${BASE}/settings`, { waitUntil: "load" });
      await settle(page);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await sleep(300);
      await shot(page, `settings-guest-plan-390-${theme}`);
      await page.goto(`${BASE}/settings/account`, { waitUntil: "load" });
      await settle(page);
      await shot(page, `account-guest-plan-390-${theme}`);
      await context.close();
    }
    {
      const { context, page } = await open({ theme, native: false, who: "appleReal" });
      await page.goto(`${BASE}/auth/callback?from=app#access_token=x&refresh_token=r1&expires_in=3600&token_type=bearer`, { waitUntil: "load" });
      await settle(page);
      await shot(page, `callback-from-app-safari-390-${theme}`);
      await context.close();
    }
  }
}

function activePlan() {
  return { original_transaction_id: "200000001", product_id: "com.speakethos.app.premium.monthly", environment: "Sandbox", status: 1, expires_at: new Date(Date.now() + 20 * 86400_000).toISOString(), grace_until: null, auto_renew: true, billing_retry: false, revoked_at: null, updated_at: now() };
}

if (ONLY) {
  await browser.close();
  console.log("Pictures only.");
  process.exit(0);
}

// ---- 2. Where the button stands --------------------------------------------
for (const size of [[390, 844], [320, 568]]) {
  for (const s of SCREENS) {
    const { context, page, errors } = await open({ size, ...phoneFor(s) });
    await reach(page, s);
    const rows = s.name === "account";
    const { a, g } = await boxes(page, rows);
    ok(`${s.name} ${size[0]}: Apple's ${rows ? "Link Apple row" : "button"} is drawn in the app`, !!a);
    if (a && g) {
      ok(`${s.name} ${size[0]}: Apple stands above Google`, a.y + a.height <= g.y, `apple ${Math.round(a.y)}, google ${Math.round(g.y)}`);
      ok(`${s.name} ${size[0]}: the same height and width as Google's`, Math.abs(a.height - g.height) < 1 && Math.abs(a.width - g.width) < 1, `${a.width}x${a.height} vs ${g.width}x${g.height}`);
      /* a small key in a row is reached past its own edge */
      const reach = await (rows ? appleRow(page) : appleBtn(page)).evaluate((el) => { const more = parseFloat(getComputedStyle(el, "::after").height); return Math.max(el.getBoundingClientRect().height, Number.isFinite(more) ? more : 0); });
      ok(`${s.name} ${size[0]}: at least 44 tall under a finger`, reach >= 44, `${reach}`);
    }
    if (a && !rows) ok(`${s.name} ${size[0]}: on the first screen, no scroll`, a.y + a.height <= size[1], `bottom ${Math.round(a.y + a.height)}`);
    if (a && !rows) {
      const look = await appleBtn(page).evaluate((el) => {
        const cs = getComputedStyle(el);
        /* The logo drawn: Apple's medium one, or its small one on a narrow pill. */
        const svg = [...el.querySelectorAll("svg")].find((s) => s.getBoundingClientRect().height > 0);
        const fill = svg ? getComputedStyle(svg.querySelector("path")).fill : null;
        return { bg: cs.backgroundColor, color: cs.color, fill, label: el.textContent.trim(), font: parseFloat(cs.fontSize), svgH: svg?.getBoundingClientRect().height ?? 0, h: el.getBoundingClientRect().height };
      });
      /* one of a set (components/auth/Way.tsx): the paper every second key is on, which Apple allows (a button's background may go with the app's own), and only the mark is Apple's, in black, which it may not be anything but */
      const beside = await googleBtn(page).evaluate((el) => { const cs = getComputedStyle(el), m = el.querySelector(".way-mark").getBoundingClientRect(), r = el.getBoundingClientRect(); return { bg: cs.backgroundColor, color: cs.color, font: parseFloat(cs.fontSize), h: r.height, mark: Math.round((m.left + m.right) / 2 - r.left) }; }).catch(() => null);
      const mark = await appleBtn(page).evaluate((el) => { const m = el.querySelector(".way-mark").getBoundingClientRect(); return Math.round((m.left + m.right) / 2 - el.getBoundingClientRect().left); });
      ok(`${s.name} ${size[0]}: its logo black, on the same paper as the others, in light`, look.bg === beside.bg && look.bg === "rgb(248, 240, 229)" && look.fill === "rgb(0, 0, 0)", JSON.stringify(look));
      ok(`${s.name} ${size[0]}: "Continue with Apple", and Google's beside it is the same key: its face, its words, its height, and its mark in the same place`, look.label === "Continue with Apple" && !!beside && beside.bg === look.bg && beside.color === look.color && beside.font === look.font && beside.h === look.h && beside.mark === mark, JSON.stringify({ look, beside, mark }));
      const room = await appleBtn(page).evaluate((el) => {
        const r = el.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents([...el.childNodes].find((n) => /Continue/.test(n.textContent)));
        const t = range.getBoundingClientRect();
        return { right: r.right - t.right, lines: Math.round(t.height / parseFloat(getComputedStyle(el).lineHeight || "28")) };
      });
      ok(`${s.name} ${size[0]}: the title on one line, a tenth of the height clear of the right edge`, room.right >= 4.8 && room.lines <= 1, JSON.stringify(room));
    }
    ok(`${s.name} ${size[0]}: no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}
{
  const { context, page } = await open({ theme: "dark", who: "none" });
  await page.goto(`${BASE}/signin`, { waitUntil: "load" });
  await settle(page);
  const look = await appleBtn(page).evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, fill: getComputedStyle([...el.querySelectorAll("svg")].find((s) => s.getBoundingClientRect().height > 0).querySelector("path")).fill }));
  ok("dark: its logo white, on the page's own dark", look.fill === "rgb(255, 255, 255)" && look.bg !== "rgb(255, 255, 255)", JSON.stringify(look));
  await context.close();
}
{
  const { context, page } = await open({ who: "none" });
  await page.goto(`${BASE}/auth/callback#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user`, { waitUntil: "load" });
  await settle(page);
  const { a, g } = await boxes(page);
  ok("callback taken: both buttons, Apple under that Google account's own sign-in", !!a && !!g && g.y + g.height <= a.y, `${a?.y} ${g?.y}`);
  if (a && g) ok("callback taken: the same height and width", Math.abs(a.height - g.height) < 1 && Math.abs(a.width - g.width) < 1);
  await context.close();
}

// A browser keeps Google; an app build whose plugin cannot sign in with
// Apple draws neither, since Google without Apple is 4.8 (review fix F5).
for (const [label, opts, google] of [["a browser", { native: false }, 1], ["a ping-only build", { methods: ["ping"] }, 0]]) {
  const kept = google ? "Google kept" : "no Google either (4.8)";
  for (const s of SCREENS) {
    const { context, page } = await open({ ...opts, ...phoneFor(s) });
    await reach(page, s);
    if (s.name === "account") ok(`${label}, account: no Link Apple, ${kept}`, (await appleRow(page).count()) === 0 && (await googleRow(page).count()) === google);
    else ok(`${label}, ${s.name}: no Apple button, ${kept}`, (await appleBtn(page).count()) === 0 && (await googleBtn(page).count()) === google);
    await context.close();
  }
}

// ---- 3. The tap ----------------------------------------------------------
{
  const { context, page, seen } = await open({ who: "none", apple: "cancel" });
  await page.goto(`${BASE}/signin`, { waitUntil: "load" });
  await settle(page);
  await appleBtn(page).click();
  await sleep(500);
  const text = await page.locator("main").innerText();
  ok("cancel: the button is back, nothing said, nothing signed in", (await appleBtn(page).isEnabled()) && /Continue with Apple/.test(await appleBtn(page).innerText()) && !/didn|couldn/i.test(text) && seen.idToken.length === 0);
  await context.close();
}
{
  const { context, page, seen } = await open({ who: "none", apple: "unknown" });
  await page.goto(`${BASE}/signup`, { waitUntil: "load" });
  await settle(page);
  await appleBtn(page).click();
  await sleep(500);
  const line = await page.locator('[role="alert"]').allInnerTexts();
  ok("Apple refused (1000): one line, and the button back", line.some((l) => /Apple/.test(l) && !/—/.test(l)) && (await appleBtn(page).isEnabled()) && seen.idToken.length === 0, line.join(" | "));
  await context.close();
}
{
  // On the ways in after a first recording: what went wrong is said under the button it is about, and the button comes back.
  const s = SCREENS[0];
  const { context, page } = await open({ ...phoneFor(s), apple: "unknown" });
  await reach(page, s);
  const was = [await appleBtn(page).boundingBox(), await googleBtn(page).boundingBox()].map((b) => b?.y);
  await appleBtn(page).click();
  const line = page.locator('[data-look="keep-it"] [role="alert"]').filter({ hasText: /Apple/ }).first();
  const lb = await line.waitFor({ timeout: 8000 }).then(() => sleep(400)).then(() => line.boundingBox(), () => null);
  const ab = await appleBtn(page).boundingBox();
  const gb = await googleBtn(page).boundingBox();
  ok("the ask, refusal: one red line over all of them, none of them has moved, and the button is back", !!lb && !!ab && !!gb && lb.y + lb.height <= ab.y && ab.y === was[0] && gb.y === was[1] && (await appleBtn(page).isEnabled()), `${lb?.y} ${ab?.y} ${gb?.y}, before ${was}`);
  await shot(page, "name-refused-390-light");
  await context.close();
}
{
  // A new account, with the name Apple gives on the first authorization, from the sign-in card.
  const { context, page, seen } = await open({ who: "none", apple: "named", seed: { onboarding: { answers: {}, step: 0, done: false } } });
  await page.goto(`${BASE}/signin`, { waitUntil: "load" });
  await settle(page);
  await appleBtn(page).click();
  await page.waitForURL(/\/welcome/, { timeout: 10000 }).catch(() => {});
  await settle(page);
  const calls = await page.evaluate(() => JSON.parse(sessionStorage.getItem("c2.calls") ?? "[]")).catch(() => []);
  const asked = calls.find((c) => c.method === "signInWithApple");
  const sent = seen.idToken[0]?.body;
  ok("named: the SHA-256 of the raw nonce went to Apple, the raw one to Supabase", !!asked && !!sent && /^[0-9a-f]{64}$/.test(asked.options.nonce) && createHash("sha256").update(sent.nonce).digest("hex") === asked.options.nonce && sent.nonce !== asked.options.nonce && sent.nonce.length >= 32, `${asked?.options.nonce?.slice(0, 8)} / ${sent?.nonce?.slice(0, 8)}`);
  ok("named: a sign-in, not a link, with Apple's identity token", sent?.provider === "apple" && !sent?.link_identity && /^eyJ/.test(sent?.id_token ?? ""));
  ok("named: the authorization code went to /api/auth/apple/token with the new session", seen.tokenRoute.length === 1 && seen.tokenRoute[0].body?.code === "c0de.apple-test" && /^Bearer /.test(seen.tokenRoute[0].auth ?? ""));
  ok("named: the name saved on the account (full_name) and as the display name", seen.updates.some((u) => u?.data?.full_name === "Sam Rivera") && seen.profiles.some((p) => (Array.isArray(p) ? p[0] : p)?.display_name === "Sam"), JSON.stringify(seen.updates));
  ok("named: on to the introduction", new URL(page.url()).pathname === "/welcome", page.url());
  /* somebody who is in is not offered Sign in, and nothing here asks for a name */
  ok("named: the first run opens, with one key", (await page.locator(".landing .shelf .key:visible").allInnerTexts()).join("|") === "Get started" && (await page.locator("main input").count()) === 0, (await page.locator(".shelf .key:visible").allInnerTexts()).join("|"));
  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("ethos.onboarding") ?? "{}").answers?.name ?? null);
  ok("named: the introduction holds Apple's given name", local === "Sam", String(local));
  await shot(page, "intro-named-apple-390-light");
  await context.close();
}
{
  const { context, page, seen } = await open({ who: "none", apple: "unnamed", seed: { onboarding: { answers: {}, step: 0, done: false } } });
  await page.goto(`${BASE}/signup`, { waitUntil: "load" });
  await settle(page);
  await appleBtn(page).click();
  await page.waitForURL(/\/welcome/, { timeout: 10000 }).catch(() => {});
  await settle(page);
  ok("unnamed: the first run opens the same, and does not ask for one", (await page.locator(".landing .shelf .key:visible").allInnerTexts()).join("|") === "Get started" && (await page.locator("main input").count()) === 0);
  ok("unnamed: no name written", !seen.updates.some((u) => u?.data?.full_name) && !seen.profiles.some((p) => (Array.isArray(p) ? p[0] : p)?.display_name));
  await shot(page, "intro-unnamed-apple-390-light");
  await context.close();
}
{
  // A guest with progress on sign-up keeps its user: the identity is linked to it.
  const { context, page, seen, user } = await open({ who: "anon", apple: "named", onboarded: true });
  await page.goto(`${BASE}/signup`, { waitUntil: "load" });
  await settle(page);
  await appleBtn(page).click();
  await sleep(1500);
  const sent = seen.idToken[0];
  ok("guest: linked to the guest's own user, with its session", sent?.body?.link_identity === true && /^Bearer /.test(sent?.auth ?? "") && user()?.id === "u-guest");
  await context.close();
}
{
  // The same tap on the ways in after a first recording.
  const s = SCREENS[0];
  const { context, page, seen, user } = await open({ ...phoneFor(s), apple: "slow", onboarded: true });
  await reach(page, s);
  // A frame strip of the tap handing over: 0 is before it.
  const frames = [];
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/strip-0.png` });
    frames.push(`0=${SHOTS}/strip-0.png`);
  }
  const t0 = Date.now();
  await appleBtn(page).click({ noWaitAfter: true });
  if (SHOTS) {
    for (const at of [80, 160, 240, 400]) {
      await sleep(Math.max(0, at - (Date.now() - t0)));
      await page.screenshot({ path: `${SHOTS}/strip-${at}.png` });
      frames.push(`${at}=${SHOTS}/strip-${at}.png`);
    }
  }
  const held = await appleBtn(page).getAttribute("aria-busy").catch(() => null);
  ok("the ask: the tap holds the button while Apple's sheet is up", held === "true");
  await page.waitForURL((u) => !u.pathname.startsWith("/welcome"), { timeout: 10000 }).catch(() => {});
  ok("the ask: signed in to the session that holds the recording, and on to where it was going", seen.idToken.length === 1 && seen.idToken[0].body?.link_identity === true && user()?.id === "u-guest" && !new URL(page.url()).pathname.startsWith("/welcome"), page.url());
  if (SHOTS) console.log(`strip: ${frames.join(" ")}`);
  await context.close();
}
{
  // That Apple Account has its own Ethos account: what they recorded comes along (lib/bring.ts), so there is nothing to choose, and one press ends signed in to it.
  const { context, page, seen } = await open({ who: "anon", apple: "named", idToken: "taken", onboarded: true });
  await page.goto(`${BASE}/signup`, { waitUntil: "load" });
  await settle(page);
  await appleBtn(page).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }).catch(() => {});
  ok("taken: the same press signs in to it, with the token Apple gave once", seen.idToken.length === 2 && seen.idToken[0].body?.link_identity === true && seen.idToken[1].body?.link_identity !== true && seen.idToken[1].body?.id_token === seen.idToken[0].body?.id_token, `${seen.idToken.length} ${page.url()}`);
  ok("taken: what the guest had is asked for by the account, once", seen.bring.length === 1 && seen.bring[0].body?.guest === seen.idToken[0].auth?.replace(/^Bearer /, "") && seen.bring[0].auth !== seen.idToken[0].auth && /^Bearer /.test(seen.bring[0].auth ?? ""), JSON.stringify(seen.bring.map((b) => String(b.auth).slice(0, 14))));
  ok("taken: and the page they land on says it came", /came with you$/.test((await page.locator('[data-strip="signed-in"] .toast-text, .toast[data-note] .toast-text').first().textContent({ timeout: 9000 }).catch(() => "")) ?? ""), page.url());
  await context.close();
}

// ---- 4. Settings, Your account ---------------------------------------------
{
  const { context, page, seen } = await open({ who: "google", apple: "named" });
  await page.goto(`${BASE}/settings/account`, { waitUntil: "load" });
  await settle(page);
  const link = page.getByRole("button", { name: /Link Apple/ });
  ok("account: Link Apple above Google's row", (await link.count()) === 1 && (await link.boundingBox()).y < (await page.getByText("Google", { exact: true }).boundingBox()).y);
  await link.click();
  await sleep(1200);
  ok("account: linked to this account, with its session", seen.idToken[0]?.body?.link_identity === true && /^Bearer /.test(seen.idToken[0]?.auth ?? ""));
  ok("account: the row reads Apple, Linked", /Apple\s*Linked/.test(await page.locator("main").innerText()));
  ok("account: the code went to the token route", seen.tokenRoute.length === 1);
  /* App Review 5.1.1(v): the account is deleted where it is, from its last row, and asked about first */
  const del = page.getByRole("button", { name: "Delete your account" });
  ok("account: Delete your account is its last row", (await del.count()) === 1);
  await shot(page, "account-linked-390-light");
  await del.scrollIntoViewIfNeeded();
  await del.click();
  await page.waitForSelector("#delete-confirm", { timeout: 15000 }).catch(() => {});
  ok("account: and it asks before anything goes", (await page.locator("#delete-confirm").count()) === 1 && /Delete your account\?/.test(await page.getByRole("dialog").innerText()), page.url());
  await context.close();
}
{
  // An account made with Apple has no password until it sets one, and the row says so.
  const { context, page } = await open({ who: "appleReal" });
  await page.goto(`${BASE}/settings/account`, { waitUntil: "load" });
  await settle(page);
  const body = await page.locator("main").innerText();
  ok("account, Apple only: the password is not set, and Apple is linked", /Password\s*Not set/.test(body) && /Apple\s*Linked/.test(body), body.replace(/\s+/g, " ").slice(0, 200));
  await context.close();
}

// ---- 5. A guest login's account with an App Store plan -------------------
{
  /* leaving is one red row, on the page about the account; Settings has the door to it and no way out of its own */
  const { context, page, seen } = await open({ who: "guestLogin", appleRows: [activePlan()] });
  await page.goto(`${BASE}/settings`, { waitUntil: "load" });
  await settle(page);
  ok("/settings: a guest has the door to their page, and nothing there signs them out", /Guest login/.test(await page.locator('main a[href="/settings/account"]').first().innerText()) && (await page.getByRole("button", { name: /Sign out/ }).count()) === 0);
  await page.goto(`${BASE}/settings/account`, { waitUntil: "load" });
  await settle(page);
  const out = page.getByRole("button", { name: "Sign out and delete it all" });
  await out.waitFor({ timeout: 20000 }).catch(() => {});
  const body = await page.locator("main").innerText();
  ok("/settings/account: the line under it names the App Store plan", /Its App Store plan keeps billing until you cancel it with Apple/.test(body), body.replace(/\s+/g, " ").slice(-260));
  await out.click();
  await sleep(700);
  const sheet = page.getByRole("dialog"), asks = (await sheet.innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("/settings/account: it asks once, nothing deleted yet, and the way to that plan is in what stays", seen.deletes === 0 && /Delete everything here\?/.test(asks) && /keeps billing until you cancel it with Apple/.test(asks) && (await sheet.getByRole("button", { name: /Manage subscription/ }).count()) === 1 && (await sheet.getByRole("button", { name: "Stay signed in" }).count()) === 1, asks);
  await context.close();
}
{
  const { context, page } = await open({ who: "guestLogin", appleRows: [] });
  await page.goto(`${BASE}/settings/account`, { waitUntil: "load" });
  await settle(page);
  await page.getByRole("button", { name: "Sign out and delete it all" }).waitFor({ timeout: 20000 }).catch(() => {});
  ok("no App Store plan: nothing is said of one", !/App Store plan/.test(await page.locator("main").innerText()) && /Nobody can sign in to this account again/.test(await page.locator("main").innerText()));
  await context.close();
}

// ---- 6. Safari, a confirmation link sent from the app ----------------------
{
  const { context, page } = await open({ native: false, who: "appleReal" });
  await page.goto(`${BASE}/auth/callback?from=app#access_token=x&refresh_token=r1&expires_in=3600&token_type=bearer`, { waitUntil: "load" });
  await settle(page);
  const body = plain(await page.locator("main").innerText());
  ok("Safari, from=app: confirmed, then open the app and sign in", /You're confirmed/.test(body) && /open the Ethos app and sign in/.test(body), body);
  await context.close();
}
{
  const { context, page } = await open({ native: true, who: "appleReal" });
  await page.goto(`${BASE}/auth/callback?from=app#access_token=x&refresh_token=r1&expires_in=3600&token_type=bearer`, { waitUntil: "load" });
  await settle(page);
  ok("the app, from=app: the usual You're in", /You're in/.test(plain(await page.locator("main").innerText())));
  await context.close();
}

await browser.close();
console.log(failed ? `\n${failed} failed` : "\nAll passed.");
process.exit(failed ? 1 : 0);
