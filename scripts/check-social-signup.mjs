/**
 * A visitor from a TikTok or Instagram post, on a build (the launch round,
 * site audit F1 to F3, review rounds R1-1 to R1-6). The same screens in
 * three agents: Instagram's iOS browser, Safari, and the iPhone shell
 * (its agent plus a stand-in for the bridge, as check-apple-signin has
 * it). The Supabase host is mocked, so nothing leaves this machine.
 *
 * What it holds:
 *   - Instagram: no Google key on the account ask ("Put your name on it",
 *     after the first recording), /signup, /signin or Settings, Account; "Google only works in your own browser" only on
 *     /signin, on a sign-up that met an account, and in Settings, never
 *     under a new account's form (the browser that line opens has none of
 *     the walk, R1-1). Safari and the shell: Google, and no line. A
 *     sign-up that met an account says its wrong password without
 *     "Try Google" in Instagram, and with it in Safari (R3-2);
 *   - a web sign-up's link carries the finished walk and the account
 *     keeps the first touch; the shell's link says from=app and carries
 *     no walk and no first touch;
 *   - Instagram's inbox says you carry on in your browser, with "Or sign
 *     in here" on a plain key, never the orange one (R1-5); Safari's has Sign in;
 *   - that link, opened in Safari with nothing stored, takes the walk
 *     off the address before the session is read, writes it, and the way
 *     on is the page the sign-up came from, not the introduction;
 *   - /auth/callback?walk= with no session of its own, for an account
 *     already signed in here, and a link for an account made before it,
 *     write no walk and send no answers (R1-3); nor do the two crafted
 *     links that say type=signup, a code with no verifier and a token
 *     that fails, which leave that account signed in (R3-1);
 *   - Speed Insights hears every address cut to its path and campaign
 *     tags (R1-4);
 *   - the link opened 20 minutes after sign-up still carries the walk:
 *     what counts is that it just confirmed the email, not the account's
 *     age (R2-1);
 *   - /signin in Instagram keeps quiet about Google when this browser's
 *     own new walk reached it (R2-4);
 *   - a new Google account in Safari keeps the first touch with one
 *     write, an older one gets none (R2-2);
 *   - the landing names Ethos before any bridge or app code, in a browser
 *     and in the shell, and the shell notes no first touch (R2-2);
 *   - Vercel Web Analytics: with WEB_ANALYTICS=1 (a build made with
 *     NEXT_PUBLIC_WEB_ANALYTICS=1) one script in a browser, its queue
 *     cutting every address, none in the shell by agent or bridge, and
 *     Privacy and What Ethos keeps saying so; without it, none anywhere
 *     and neither page names it (R2-2). Run it on both builds.
 *
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     BASE=http://localhost:4474 node scripts/check-social-signup.mjs
 *   WEB_ANALYTICS=1  the build under test has the switch on
 *   SHOTS=<dir>   also writes the look loop's pictures there, both themes
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
import { byEmail, plain } from "./auth-form.mjs";
import { reps } from "./look-fixtures.mjs";
import { patient } from "./phone.mjs";

const BASE = process.env.BASE ?? process.env.LOOK_BASE ?? "http://localhost:3123";
const SHOTS = process.env.SHOTS ?? "";
/** The build under test was made with NEXT_PUBLIC_WEB_ANALYTICS=1. */
const COUNTED = process.env.WEB_ANALYTICS === "1";
console.log(`Web Analytics switch on this build: ${COUNTED ? "on" : "off"}`);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const AGENT = {
  instagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2; en_US; en; scale=3.00; 1206x2622; IABMV/1; 1047335181) NW/7 Safari/604.1",
  safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1",
  shell: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0.1",
};
const LINE = "Google only works in your own browser";

// ---- The mocked Supabase host ---------------------------------------------
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS,HEAD", "Access-Control-Expose-Headers": "*" };
const json = (body, status = 200) => ({ status, headers: { ...cors, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
/** When the stub auth server issued every token, by its own clock (R3-1 reads a link with no type by it). */
const iat = Math.floor(Date.now() / 1000);
const now = () => new Date().toISOString();
const old = new Date(Date.now() - 40 * 86400_000).toISOString();
const late = new Date(Date.now() - 20 * 60_000).toISOString();
const token = (sub) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, aud: "authenticated", role: "authenticated", iat, exp, is_anonymous: sub === "u-guest", session_id: `s-${sub}` })}.sig`;
const USERS = {
  /** No account yet: the session their first recording made. */
  guest: () => ({ id: "u-guest", aud: "authenticated", role: "authenticated", email: "", is_anonymous: true, app_metadata: {}, user_metadata: {}, identities: [], created_at: now(), updated_at: now() }),
  /** The account a sign-up's link has just made. */
  fresh: () => ({ id: "u-new", aud: "authenticated", role: "authenticated", email: "new@example.com", is_anonymous: false, app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [{ id: "i-new", provider: "email", created_at: now() }], created_at: now(), updated_at: now(), email_confirmed_at: now() }),
  /** An account made weeks ago that never finished the introduction. */
  old: () => ({ id: "u-old", aud: "authenticated", role: "authenticated", email: "old@example.com", is_anonymous: false, app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [{ id: "i-old", provider: "email", created_at: old }], created_at: old, updated_at: old, email_confirmed_at: old }),
  /** Signed up 20 minutes ago; its link, opened now, confirms it now (R2-1). */
  late: () => ({ id: "u-late", aud: "authenticated", role: "authenticated", email: "late@example.com", is_anonymous: false, app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [{ id: "i-late", provider: "email", created_at: late }], created_at: late, updated_at: now(), email_confirmed_at: now() }),
  /** A Google account this return has just made. */
  gnew: () => ({ id: "u-g-new", aud: "authenticated", role: "authenticated", email: "gnew@example.com", is_anonymous: false, app_metadata: { provider: "google", providers: ["google"] }, user_metadata: { full_name: "Sam" }, identities: [{ id: "g-new", provider: "google", created_at: now() }], created_at: now(), updated_at: now(), email_confirmed_at: now() }),
  /** A Google account made weeks ago, signing in. */
  gold: () => ({ id: "u-g-old", aud: "authenticated", role: "authenticated", email: "gold@example.com", is_anonymous: false, app_metadata: { provider: "google", providers: ["google"] }, user_metadata: { full_name: "Sam" }, identities: [{ id: "g-old", provider: "google", created_at: old }], created_at: old, updated_at: now(), email_confirmed_at: old }),
};
const sessionFor = (user) => ({ access_token: token(user.id), token_type: "bearer", expires_in: 3600 * 24, expires_at: exp, refresh_token: "r1", user });

/** `userDelay`: ms before /auth/v1/user answers, so the address can be read while the session is. */
function host({ userDelay = 0 } = {}) {
  const seen = { signup: [], redirect: [], writes: [], userPuts: [], oauth: 0 };
  const handler = async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const body = (() => {
      try {
        return JSON.parse(req.postData() ?? "null");
      } catch {
        return null;
      }
    })();
    if (p.startsWith("/auth/v1/authorize")) {
      seen.oauth++;
      return route.fulfill({ status: 200, body: "oauth stub" });
    }
    if (p === "/auth/v1/signup") {
      seen.signup.push(body);
      seen.redirect.push(url.searchParams.get("redirect_to") ?? "");
      // An address with an account and confirmations on: an obfuscated user, no session (#426).
      if (body?.email === "taken@example.com") return route.fulfill(json({ ...USERS.old(), email: body.email, identities: [] }));
      return route.fulfill(json({ ...USERS.fresh(), email: body?.email ?? null, email_confirmed_at: null, confirmation_sent_at: now() }));
    }
    if (p === "/auth/v1/token") return route.fulfill(json({ code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" }, 400));
    if (p === "/auth/v1/user") {
      if (req.method() === "PUT") {
        seen.userPuts.push(body);
        return route.fulfill(json(USERS.fresh()));
      }
      if (userDelay) await sleep(userDelay);
      const auth = req.headers()["authorization"] ?? "";
      for (const make of Object.values(USERS)) {
        const user = make();
        if (auth.includes(token(user.id))) return route.fulfill(json(user));
      }
      return route.fulfill(json({ code: 401, msg: "no session" }, 401));
    }
    if (p.startsWith("/auth/v1/")) return route.fulfill(json({}));
    if (p.startsWith("/rest/v1/")) {
      const single = /vnd\.pgrst\.object/.test(req.headers()["accept"] ?? "");
      if (req.method() !== "GET" && req.method() !== "HEAD") {
        seen.writes.push(`${req.method()} ${p} ${req.postData() ?? ""}`);
        return route.fulfill(json([]));
      }
      if (p.startsWith("/rest/v1/profiles")) {
        const row = { display_name: null, premium: false, premium_until: null, equipped_pose: null };
        return route.fulfill(single ? json(row) : json([row]));
      }
      if (p.startsWith("/rest/v1/rpc/")) return route.fulfill(json(0));
      if (p.startsWith("/rest/v1/reps") && (req.headers()["authorization"] ?? "").includes(token("u-guest"))) return route.fulfill(json(single ? reps.at(-1) : [reps.at(-1)]));
      if (single) return route.fulfill(json({ code: "PGRST116", message: "0 rows" }, 406));
      return route.fulfill(json([]));
    }
    return route.fulfill(json({}));
  };
  return { handler, seen };
}

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

const WALKED = { answers: { name: "Zoë", ageBand: "18_24", goal: null, pains: ["rushing", "fillers"], level: "some", context: null, time: null }, step: 14, done: true, start: "easy", synced: false, syncedTo: [], walk: 4 };
const TOUCH = { source: "instagram", medium: "social", campaign: "p01", content: "hook2", app: "Instagram" };

/**
 * A phone in `agent`'s browser. `walked`: the introduction finished on it,
 * from a tagged post. `who`: a session already stored ("old"), or none.
 */
async function open({ agent, theme = "light", walked = false, who = null, bridge = agent === "shell", oauth = null, touch = TOUCH, ...hostOpts }) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: AGENT[agent], locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme, serviceWorkers: "block",
  });
  const h = host(hostOpts);
  await context.route("http://supabase.local/**", h.handler);
  await context.addInitScript(
    ({ theme, walked, touch, session, oauth }) => {
      if (sessionStorage.getItem("social.seeded")) return;
      sessionStorage.setItem("social.seeded", "1");
      // A Google attempt begun in this tab, as the sign-up's Google key leaves it.
      if (oauth) sessionStorage.setItem("ethos.oauth", JSON.stringify({ ...oauth, at: Date.now() }));
      if (oauth && touch) localStorage.setItem("ethos.first-touch", JSON.stringify(touch));
      const css = document.createElement("style");
      css.textContent = "nextjs-portal{display:none!important}";
      document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
      localStorage.setItem("ethos.prefs", JSON.stringify({ theme, reducedMotion: true, skipIntros: true, haptics: false }));
      // A device that has met the door: the walk, or an account signed in here.
      if (walked || session) localStorage.setItem("ethos.welcomed", new Date().toISOString());
      if (walked) {
        localStorage.setItem("ethos.onboarding", JSON.stringify(walked));
        localStorage.setItem("ethos.first-touch", JSON.stringify(touch));
      }
      if (session) localStorage.setItem("sb-supabase-auth-token", JSON.stringify(session));
    },
    { theme, walked: walked ? WALKED : null, touch, session: who ? sessionFor(USERS[who]()) : null, oauth }
  );
  if (bridge) {
    await context.addInitScript(() => {
      const methods = ["ping", "capabilities", "signInWithApple"];
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = {
        isNativePlatform: () => true,
        getPlatform: () => "ios",
        Plugins: {},
        PluginHeaders: [{ name: "EthosNative", methods: methods.map((name) => ({ name, rtype: "promise" })) }],
        nativePromise(plugin, method) {
          if (plugin !== "EthosNative" || !methods.includes(method)) return Promise.reject({ code: "UNIMPLEMENTED", message: "not implemented" });
          if (method === "ping") return Promise.resolve({ pong: true, version: 2 });
          if (method === "capabilities") return Promise.resolve({ appleSignIn: true, version: 2 });
          return Promise.resolve({ cancelled: true });
        },
        nativeCallback() {
          return "1";
        },
      };
    });
  }
  const page = patient(await context.newPage());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, seen: h.seen, errors };
}

const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(700);
};
const googleKeys = (page) => page.getByRole("button", { name: /Continue with Google|Opening Google|Link Google/ }).count();
const lines = (page) => page.getByText(LINE).count();
const text = async (page) => plain(await page.locator("main").innerText().catch(() => ""));
/** The page asks how, or for an email where there is nothing to choose between. */
const asked = (page) => page.locator("#email").or(page.getByRole("button", { name: "Continue with email", exact: true })).first().waitFor({ timeout: 30000 });
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const decodeWalk = (raw) => {
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    return null;
  }
};

// ---- 1. Each screen, each agent --------------------------------------------
const SCREENS = [
  /* Its key opens the ways in, and where there is only an email it goes straight to that. */
  { name: "account-ask", path: "/welcome/name?next=%2F", walked: true, who: "guest", ready: async (page) => {
    const key = page.locator(".flow .shelf .key").first();
    await key.waitFor({ timeout: 30000 });
    if (await key.evaluate((k) => k.matches("a"))) return;
    /* a key that has only just come takes no press */
    await sleep(600);
    await key.click();
    await page.locator('[data-look="keep-it"]').waitFor({ timeout: 20000 });
  } },
  { name: "signup", path: "/signup", ready: asked },
  { name: "signin", path: "/signin", ready: asked },
  // The door's Sign in, or "Already have one?", after this browser's own new walk (R2-4).
  { name: "signin-walked", path: "/signin", walked: true, ready: asked },
  { name: "settings-account", path: "/settings/account", who: "old", ready: (page) => page.getByText("Password", { exact: true }).first().waitFor({ timeout: 12000 }) },
];
/** Where the line belongs in Instagram: an account that exists, never a new walk's. */
const LINE_IN_APP = { "account-ask": false, signup: false, signin: true, "signin-walked": false, "settings-account": true };

for (const agent of ["instagram", "safari", "shell"]) {
  for (const s of SCREENS) {
    const { context, page, errors } = await open({ agent, walked: s.walked, who: s.who });
    await page.goto(`${BASE}${s.path}`, { waitUntil: "load" });
    const ready = await s.ready(page).then(() => true, () => false);
    await settle(page);
    const keys = await googleKeys(page);
    const line = await lines(page);
    if (agent === "instagram") {
      ok(`${agent} ${s.name}: no Google key`, ready && keys === 0, `ready ${ready}, keys ${keys}`);
      ok(`${agent} ${s.name}: ${LINE_IN_APP[s.name] ? "says where Google works" : "no line sending a new account to its browser"}`, line === (LINE_IN_APP[s.name] ? 1 : 0), `lines ${line}`);
      if (s.name === "account-ask") ok(`${agent} account ask: email is the tap`, /^\/signup\?next=/.test((await page.locator(".flow .shelf .key").first().getAttribute("href")) ?? ""));
    } else {
      ok(`${agent} ${s.name}: Google, no line`, ready && keys === 1 && line === 0, `ready ${ready}, keys ${keys}, lines ${line}`);
    }
    ok(`${agent} ${s.name}: no page errors`, errors.length === 0, errors.join(" | "));
    if (agent !== "shell") await shot(page, `${agent}-${s.name}-light`);
    await context.close();
  }
}

// ---- 2. A sign-up that meets an account, in Instagram -----------------------
// Its wrong password says so without "Try Google": there is no Google key
// on this card, and the line under it says where Google works (R3-2).
// Safari, whose card has the key, keeps the line as it was.
for (const agent of ["instagram", "safari"]) {
  const { context, page } = await open({ agent });
  await page.goto(`${BASE}/signup`, { waitUntil: "load" });
  await byEmail(page);
  await settle(page);
  await page.locator("#email").fill("taken@example.com");
  await page.locator('input[type="password"]').first().fill("correct horse 42");
  await sleep(420); /* a key that has only just come up takes no press for a third of a second (components/press/second-tap.ts) */
  await page.getByRole("button", { name: "Create my account", exact: true }).click();
  await page.getByRole("heading", { name: "Welcome back" }).waitFor({ timeout: 10000 }).catch(() => {});
  await sleep(600);
  const said = await text(page);
  /* under the field it is about */
  const alert = plain((await page.locator("#password-under[role=alert]").allInnerTexts().catch(() => [])).join(" ")).replace(/\s+/g, " ").replace(/ Forgot it\?$/, "");
  if (agent === "instagram") {
    ok("instagram signup meeting an account: says where Google works", (await lines(page)) === 1 && (await googleKeys(page)) === 0, said.slice(0, 220));
    ok("instagram signup meeting an account: the wrong password names no Google", alert === "This password doesn't match that account." && !/Try Google|or Google/.test(said), alert || said.slice(0, 220));
    await shot(page, "instagram-signup-existing-light");
  } else {
    ok("safari signup meeting an account: Google on the card, the line as it was", (await googleKeys(page)) === 1 && (await lines(page)) === 0 && alert === "This password doesn't match that account. Try Google if you used it.", alert || said.slice(0, 220));
  }
  await context.close();
}

// ---- 3. Sign-up from Instagram, the inbox, and the link in Safari ----------
let link = null;
for (const theme of ["light", "dark"]) {
  const ig = await open({ agent: "instagram", walked: true, theme });
  const { page, seen } = ig;
  /* The walk done and nothing recorded, so no session: the link is what carries the answers. */
  await page.goto(`${BASE}/signup?next=${encodeURIComponent("/rep?lesson=the-landing&q=1&topic=t95&goal=30&first=1")}`, { waitUntil: "load" });
  await byEmail(page);
  await settle(page);
  const next = new URL(page.url()).searchParams.get("next");
  await page.locator("#email").fill("new@example.com");
  await page.locator('input[type="password"]').first().fill("correct horse 42");
  await sleep(420);
  await page.getByRole("button", { name: "Create my account", exact: true }).click();
  await page.getByRole("heading", { name: "Check your inbox" }).waitFor({ timeout: 10000 });
  await sleep(700);
  await shot(page, `instagram-inbox-${theme}`);
  if (theme !== "light") {
    await ig.context.close();
    continue;
  }
  const redirect = seen.redirect[0] ?? "";
  const to = redirect ? new URL(redirect) : null;
  const walk = to ? decodeWalk(to.searchParams.get("walk") ?? "") : null;
  ok("instagram sign-up: the link carries the finished walk", !!walk && walk.n === "Zoë" && walk.g === "18_24" && JSON.stringify(walk.p) === '["rushing","fillers"]' && walk.s === "easy", redirect.slice(0, 160));
  ok("instagram sign-up: the link goes back where the account ask was going", !!to && to.pathname === "/auth/callback" && to.searchParams.get("next") === next && !to.searchParams.has("from"), `next ${next}`);
  ok("instagram sign-up: the account keeps the first touch", JSON.stringify(seen.signup[0]?.data) === JSON.stringify({ first_touch: TOUCH }), JSON.stringify(seen.signup[0]?.data));
  const inbox = await text(page);
  ok("instagram inbox: says you carry on in your browser", /Open it and you carry on in your browser\./.test(inbox), inbox.slice(0, 200));
  const quiet = page.getByRole("link", { name: "Sign in here", exact: true });
  ok("instagram inbox: signing in here is there, and is not the orange key, because the link opens somewhere else", (await quiet.count()) === 1 && (await quiet.getAttribute("data-tone")) === "plain" && (await page.getByRole("link", { name: "Sign in", exact: true }).count()) === 0);
  const quietHref = (await quiet.count()) ? ((await quiet.getAttribute("href")) ?? "") : "";
  ok("instagram inbox: and it signs in to that address", /^\/signin\?.*email=new%40example\.com/.test(quietHref), quietHref || "no quiet link");
  link = { redirect, next };
  await ig.context.close();
}

// Safari's own sign-up: its inbox keeps the button.
{
  const { context, page } = await open({ agent: "safari", walked: true });
  await page.goto(`${BASE}/signup`, { waitUntil: "load" });
  await byEmail(page);
  await settle(page);
  await page.locator("#email").fill("new@example.com");
  await page.locator('input[type="password"]').first().fill("correct horse 42");
  await sleep(420);
  await page.getByRole("button", { name: "Create my account", exact: true }).click();
  await page.getByRole("heading", { name: "Check your inbox" }).waitFor({ timeout: 10000 });
  await sleep(500);
  ok("safari inbox: Open it, then sign in, with Sign in under the thumb", /Open it, then sign in\./.test(await text(page)) && (await page.getByRole("link", { name: "Sign in", exact: true }).count()) === 1 && (await page.getByRole("link", { name: "Sign in here" }).count()) === 0);
  await context.close();
}

// The shell's sign-up: from=app, no walk, nothing kept.
{
  const { context, page, seen } = await open({ agent: "shell", walked: true });
  await page.goto(`${BASE}/signup`, { waitUntil: "load" });
  await byEmail(page);
  await settle(page);
  await page.locator("#email").fill("new@example.com");
  await page.locator('input[type="password"]').first().fill("correct horse 42");
  await sleep(420);
  await page.getByRole("button", { name: "Create my account", exact: true }).click();
  await page.getByRole("heading", { name: "Check your inbox" }).waitFor({ timeout: 10000 }).catch(() => {});
  const to = seen.redirect[0] ? new URL(seen.redirect[0]) : null;
  ok("shell sign-up: the link says from=app and carries no walk", !!to && to.searchParams.get("from") === "app" && !to.searchParams.has("walk"), seen.redirect[0] ?? "no sign-up");
  ok("shell sign-up: the account keeps no first touch", JSON.stringify(seen.signup[0]?.data ?? {}) === "{}", JSON.stringify(seen.signup[0]?.data));
  await context.close();
}

// The link, opened in Safari with nothing stored.
if (link) {
  const { context, page, seen } = await open({ agent: "safari", userDelay: 1500 });
  const fresh = sessionFor(USERS.fresh());
  await page.goto(`${link.redirect}#access_token=${fresh.access_token}&expires_at=${exp}&expires_in=86400&refresh_token=r1&token_type=bearer&type=signup`, { waitUntil: "load" });
  await sleep(400);
  const early = page.url();
  ok("safari callback: the walk is off the address before the session is read", !/[?&]walk=/.test(early) && (await page.getByText("Confirming").count()) === 1, early.replace(BASE, ""));
  await page.getByRole("heading", { name: /You.re in/ }).waitFor({ timeout: 15000 });
  await sleep(800);
  const onward = await page.locator("main a").first().getAttribute("href", { timeout: 3000 }).catch(() => null);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("ethos.onboarding") ?? "null"));
  ok("safari callback: the walk is written", stored?.done === true && stored?.answers?.name === "Zoë", JSON.stringify(stored).slice(0, 160));
  ok("safari callback: its answers go up to the new account", seen.writes.some((w) => /^POST \/rest\/v1\/onboarding /.test(w) && w.includes('"u-new"')), seen.writes.map((w) => w.slice(0, 60)).join(" ; "));
  ok("safari callback: the way on is where the sign-up was going, not the introduction", onward === link.next, `onward ${onward}, next ${link.next}`);
  await shot(page, "safari-callback-light");
  await context.close();
}

// The same link opened 20 minutes after sign-up (R2-1): the email identity
// is 20 minutes old, the confirmation is now. Once as the auth server sends
// it (type=signup), once with no type, read by the confirmation's time.
if (link) {
  for (const [label, type] of [["type=signup", "&type=signup"], ["no type", ""]]) {
    const { context, page, seen } = await open({ agent: "safari" });
    const later = sessionFor(USERS.late());
    await page.goto(`${link.redirect}#access_token=${later.access_token}&expires_at=${exp}&expires_in=86400&refresh_token=r1&token_type=bearer${type}`, { waitUntil: "load" });
    await page.getByRole("heading", { name: /You.re in/ }).waitFor({ timeout: 15000 }).catch(() => {});
    await sleep(800);
    const onward = await page.locator("main a").first().getAttribute("href", { timeout: 3000 }).catch(() => null);
    const label2 = await page.locator("main a").first().innerText({ timeout: 3000 }).catch(() => "");
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("ethos.onboarding") ?? "null"));
    ok(`late link (${label}): the walk is written`, stored?.done === true && stored?.answers?.name === "Zoë", JSON.stringify(stored).slice(0, 120));
    ok(`late link (${label}): its answers go up to that account`, seen.writes.some((w) => /^POST \/rest\/v1\/onboarding /.test(w) && w.includes('"u-late"')), seen.writes.map((w) => w.slice(0, 60)).join(" ; "));
    ok(`late link (${label}): the way on is next, not the door`, onward === link.next && label2.trim() !== "Meet Demos", `onward ${onward} (${label2.trim()}), next ${link.next}`);
    if (type) await shot(page, "safari-callback-late-light");
    await context.close();
  }
}

// ---- 4. A link that is not a sign-up's own (R1-3) ---------------------------
const forged = Buffer.from(JSON.stringify({ v: 1, n: "Mallory", g: "18_24", p: ["rushing"], l: "some", s: "easy" })).toString("base64url");
{
  // Signed in to an older account that never finished the introduction; no token in the link.
  const { context, page, seen } = await open({ agent: "safari", who: "old" });
  await page.goto(`${BASE}/auth/callback?walk=${forged}`, { waitUntil: "load" });
  await page.getByRole("heading").first().waitFor({ timeout: 12000 });
  await sleep(2500);
  const stored = await page.evaluate(() => localStorage.getItem("ethos.onboarding"));
  ok("bare callback?walk= while signed in: no walk written", stored === null || JSON.parse(stored).done !== true, stored ?? "none");
  ok("bare callback?walk= while signed in: no answers sent", !seen.writes.some((w) => /onboarding|Mallory/.test(w)), seen.writes.map((w) => w.slice(0, 80)).join(" ; "));
  ok("bare callback?walk= while signed in: off the address", !/[?&]walk=/.test(page.url()), page.url().replace(BASE, ""));
  await context.close();
}
{
  // A link carrying a session, for an account made weeks ago.
  const { context, page, seen } = await open({ agent: "safari" });
  const older = sessionFor(USERS.old());
  await page.goto(`${BASE}/auth/callback?walk=${forged}#access_token=${older.access_token}&expires_at=${exp}&expires_in=86400&refresh_token=r1&token_type=bearer`, { waitUntil: "load" });
  await page.getByRole("heading").first().waitFor({ timeout: 12000 });
  await sleep(2500);
  const stored = await page.evaluate(() => localStorage.getItem("ethos.onboarding"));
  ok("an older account's link: no walk written", stored === null || JSON.parse(stored).done !== true, stored ?? "none");
  ok("an older account's link: no answers sent", !seen.writes.some((w) => /onboarding|Mallory/.test(w)), seen.writes.map((w) => w.slice(0, 80)).join(" ; "));
  await context.close();
}
// Crafted links that say type=signup while an older account is signed in
// here (R3-1). auth-js keeps that session when the address's token fails,
// and reads no address whose code has no verifier here, so the session
// in use is never the link's own.
for (const [label, path] of [
  ["a code with no verifier, type=signup", `/auth/callback?walk=${forged}&code=x#type=signup`],
  ["a token that fails, type=signup", `/auth/callback?walk=${forged}#access_token=junk&expires_at=${exp}&expires_in=3600&refresh_token=x&token_type=bearer&type=signup`],
]) {
  const { context, page, seen } = await open({ agent: "safari", who: "old" });
  await page.goto(`${BASE}${path}`, { waitUntil: "load" });
  await page.getByRole("heading").first().waitFor({ timeout: 12000 });
  await sleep(2500);
  const stored = await page.evaluate(() => localStorage.getItem("ethos.onboarding"));
  const signedIn = await page.evaluate(() => JSON.parse(localStorage.getItem("sb-supabase-auth-token") ?? "null")?.user?.id ?? null);
  ok(`crafted link (${label}) while signed in: no walk written`, stored === null || JSON.parse(stored).done !== true, stored ?? "none");
  ok(`crafted link (${label}) while signed in: no answers sent`, !seen.writes.some((w) => /onboarding|profiles|Mallory/.test(w)), seen.writes.map((w) => w.slice(0, 80)).join(" ; "));
  ok(`crafted link (${label}) while signed in: the account signed in is still that one`, signedIn === "u-old", String(signedIn));
  if (label.startsWith("a code")) await shot(page, "safari-callback-crafted-light");
  await context.close();
}

// ---- 5. Speed Insights' addresses (R1-4) ------------------------------------
{
  const { context, page } = await open({ agent: "safari" });
  await page.goto(`${BASE}/signin?email=sam%40mail.com&utm_source=tiktok`, { waitUntil: "load" });
  await settle(page);
  const sent = await page.evaluate(() => {
    const entry = (window.siq ?? []).find((a) => a[0] === "beforeSend");
    return entry ? entry[1]({ type: "vital", url: window.location.href }) : null;
  });
  ok("speed insights: a vital's address is its path and campaign tags", sent?.url === `${BASE}/signin?utm_source=tiktok`, JSON.stringify(sent));
  await context.close();
}

// ---- 6. A Google return keeps the first touch for a new account only (R2-2)
for (const [label, who, puts] of [["a new Google account", "gnew", 1], ["an older Google account", "gold", 0]]) {
  const touch = { source: "tiktok", medium: "social", campaign: "p03" };
  const { context, page, seen } = await open({ agent: "safari", oauth: { from: "/signup", mode: "signup" }, touch });
  const session = sessionFor(USERS[who]());
  await page.goto(`${BASE}/auth/callback#access_token=${session.access_token}&expires_at=${exp}&expires_in=86400&refresh_token=r1&token_type=bearer`, { waitUntil: "load" });
  await page.getByRole("heading").first().waitFor({ timeout: 15000 });
  await sleep(2500);
  const kept = seen.userPuts.filter((b) => b?.data?.first_touch);
  ok(`google return, ${label}: ${puts ? "one write of the first touch" : "no first touch written"}`, kept.length === puts && seen.userPuts.length === puts && (puts === 0 || JSON.stringify(kept[0].data) === JSON.stringify({ first_touch: touch })), JSON.stringify(seen.userPuts));
  ok(`google return, ${label}: no walk taken`, (await page.evaluate(() => localStorage.getItem("ethos.onboarding"))) === null);
  await context.close();
}

// ---- 7. The landing names Ethos, and the shell notes no first touch (R2-2) --
for (const [label, agent, bridge] of [["shell by agent, before any bridge", "shell", false], ["Instagram", "instagram", false]]) {
  const { context, page } = await open({ agent, bridge, touch: null });
  await page.goto(`${BASE}/welcome?utm_source=tiktok&utm_campaign=p02`, { waitUntil: "commit" });
  await page.locator(".landing .shelf .key").first().waitFor({ state: "visible", timeout: 15000 });
  const named = await page.getByRole("img", { name: "ethos" }).first().isVisible().catch(() => false) || /ethos/i.test(await page.locator(".landing").innerText());
  /* the server draws it; what notes a link's tags comes with the page's own code */
  await page.waitForFunction(() => Object.keys(document.querySelector(".landing .shelf .key") ?? {}).some((k) => k.startsWith("__react")), null, { timeout: 40000 }).catch(() => {});
  await sleep(1500);
  const touch = await page.evaluate(() => localStorage.getItem("ethos.first-touch"));
  ok(`landing, ${label}: it says whose it is`, named);
  ok(`landing, ${label}: ${agent === "shell" ? "notes no first touch" : "notes the first touch"}`, agent === "shell" ? touch === null : JSON.parse(touch ?? "{}").campaign === "p02", touch ?? "none");
  await context.close();
}

// ---- 8. Vercel Web Analytics, by the build's switch (R2-2) ------------------
{
  const SRC = "/_vercel/insights/script.js";
  for (const [label, agent, bridge, loads] of [
    ["Instagram", "instagram", false, COUNTED],
    ["Safari", "safari", false, COUNTED],
    ["the shell by agent", "shell", false, false],
    ["the shell by agent and bridge", "shell", true, false],
    ["Safari's agent in the shell by bridge", "safari", true, false],
  ]) {
    const { context, page } = await open({ agent, bridge, touch: null });
    await page.goto(`${BASE}/welcome?utm_source=instagram&utm_medium=social&utm_campaign=p01`, { waitUntil: "load" });
    await settle(page);
    const got = await page.evaluate((src) => {
      const entry = (window.vaq ?? [])[0];
      return {
        scripts: document.querySelectorAll(`script[src="${src}"]`).length,
        queued: (window.vaq ?? []).length,
        first: entry ? entry[0] : null,
        cut: entry && entry[0] === "beforeSend" ? entry[1]({ type: "pageview", url: `${location.origin}/signin?email=sam%40mail.com&utm_source=tiktok` }).url : null,
      };
    }, SRC);
    if (loads) {
      ok(`web analytics, ${label}: one script, beforeSend first, every address cut`, got.scripts === 1 && got.first === "beforeSend" && got.cut === `${BASE}/signin?utm_source=tiktok`, JSON.stringify(got));
    } else {
      ok(`web analytics, ${label}: no script and no queue`, got.scripts === 0 && got.queued === 0, JSON.stringify(got));
    }
    await context.close();
  }
  for (const [path, says, ready] of [
    ["/privacy", "Vercel Web Analytics counts visits to each page", "Who touches the data"],
    ["/settings/data/stored", "Runs the app, and counts page visits on the web.", "Who handles it"],
  ]) {
    const { context, page } = await open({ agent: "safari", who: path.startsWith("/settings") ? "old" : null });
    await page.goto(`${BASE}${path}`, { waitUntil: "load" });
    await page.getByText(ready).first().waitFor({ timeout: 12000 }).catch(() => {});
    await settle(page);
    const t = await text(page);
    ok(`${path}: ${COUNTED ? "names" : "never names"} Web Analytics`, t.includes(says) === COUNTED && (COUNTED || !/Web Analytics|counts page visits|visit counts/.test(t)), t.slice(0, 80));
    await context.close();
  }
}

// ---- 9. Pictures of the changed screens in dark -----------------------------
if (SHOTS) {
  for (const s of [SCREENS[2], SCREENS[3], SCREENS[4]]) {
    const { context, page } = await open({ agent: "instagram", theme: "dark", who: s.who, walked: s.walked });
    await page.goto(`${BASE}${s.path}`, { waitUntil: "load" });
    await s.ready(page).catch(() => {});
    await settle(page);
    await shot(page, `instagram-${s.name}-dark`);
    await context.close();
  }
}

await browser.close();
console.log(failed ? `\n${failed} failed` : "\nAll passed.");
process.exit(failed ? 1 : 0);
