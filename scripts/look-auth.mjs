/**
 * Signing in, and every answer a form, an email's link or another company can give:
 * the camera for app/signin, app/signup, app/auth/* and what they leave on the next
 * page (docs/duo/audit/CHECKLIST.md, section B, has the same rows).
 *
 *   npx next dev -p 3123      (with NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon)
 *   node scripts/look-auth.mjs                           every scene, both themes, 393x852
 *   node scripts/look-auth.mjs ask ask-keys sent-guest   these
 *   node scripts/look-auth.mjs --size 320x568,430x932 --theme light --dir /tmp/auth --out small
 *
 * The auth server is stood in for here, answering as GoTrue does (check-signup-existing
 * and check-google-return hold what each answer means); the phone is Safari's, the
 * iPhone app's with its bridge, or another app's browser. It says aloud anything a page
 * threw, anything wider than the phone (but a picture that what it stands in cuts), anything too small for a finger, a name cut off
 * on the label, and any page that has to be scrolled; and any of those, or a scene it never
 * got to, is an exit of 1. (On a phone 568 tall a form with something wrong in it does scroll,
 * and that is only said.)
 */
import { mkdirSync } from "node:fs";
import { cors, dayIso, json, reps, session as account, supabaseRoute } from "./look-fixtures.mjs";
import { dress, INSTAGRAM, IPHONE, LAUNCH, phone, playwright, sheet, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const [, v] = argv.splice(i, 2); return v; };
const DIR = String(flag("dir", process.env.LOOK_OUT ?? "/tmp/look-auth")).replace(/\/?$/, "/");
const OUT = flag("out", "auth");
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light,dark")).split(",");
const COLS = Number(flag("cols", 7));
mkdirSync(DIR, { recursive: true });

/* ------------------------------------------------------------- who is on the phone */
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 86400;
const token = (sub, anon) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, aud: "authenticated", role: "authenticated", exp, iat: exp - 86400, is_anonymous: anon, session_id: `s-${sub}` })}.sig`;
const person = (id, over) => ({ id, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...over });
const sessionOf = (user) => ({ access_token: token(user.id, user.is_anonymous === true), token_type: "bearer", expires_in: 86400, expires_at: exp, refresh_token: "r", user });
const now = new Date().toISOString();
const GUEST = person("guest", { email: "", is_anonymous: true });
/** A guest who has just put a name on it, by Google or by the link in their inbox. */
const NEW = person("guest", { email: "sam@example.com", is_anonymous: false, email_confirmed_at: now, identities: [{ identity_id: "g", id: "g", provider: "google", created_at: now }] });
const EMAIL = "sam@example.com";
const LONG = "alexandra.featherstonehaugh-smythe@longcompanyname.example";
const TAKEN = "#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user";
const hash = (user) => `#access_token=${token(user.id, false)}&expires_in=86400&expires_at=${exp}&refresh_token=r&token_type=bearer`;
/** Their first recording: 612, as the first run leaves it. */
const FIRST = { ...reps.at(-1), id: "first", created_at: dayIso(0, 9), ethos_index: 612, scorable: true, lesson_id: "lesson:the-cold-open:1" };

/** The auth server. `account`: what already has the address typed: "confirmed", "unconfirmed" or nothing. `says`: an answer of its own to anything sent. */
const host = ({ who = null, made = 0, left = 1, account: has = null, says = null, slow = 0, onboarded = true } = {}) => async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  const p = url.pathname;
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  const single = /vnd\.pgrst\.object/.test(req.headers().accept ?? "");
  const no = (status, code, message) => route.fulfill({ status, headers: { ...cors, "Content-Type": "application/json", "X-Supabase-Api-Version": "2024-01-01" }, body: JSON.stringify({ code, message }) });
  if (p.startsWith("/auth/v1/") && req.method() !== "GET") {
    if (slow) await sleep(slow);
    if (says === "off") return route.abort();
    if (says) return no(...says);
  }
  if (p === "/auth/v1/user") {
    if (slow && req.method() === "GET") await sleep(slow);
    if (req.method() === "PUT") return has ? no(422, "email_exists", "A user with this email address has already been registered") : route.fulfill(json({ ...(who ?? GUEST), new_email: EMAIL }));
    const bearer = /Bearer ([^ ]+)/.exec(req.headers().authorization ?? "")?.[1] ?? "";
    const user = [NEW, GUEST, who, account.user].find((u) => u && bearer === token(u.id, u.is_anonymous === true)) ?? (bearer === account.access_token ? account.user : null);
    return user ? route.fulfill(json(who && user.id === who.id ? who : user)) : no(401, "no_authorization", "no session");
  }
  if (p === "/auth/v1/signup") {
    const user = { id: "u-new", aud: "authenticated", role: "authenticated", email: EMAIL, confirmation_sent_at: now, app_metadata: {}, user_metadata: {}, is_anonymous: false, created_at: has === "unconfirmed" ? new Date(Date.now() - 3 * 864e5).toISOString() : now, updated_at: now, identities: has === "confirmed" ? [] : [{ identity_id: "i", id: "u-new", provider: "email", created_at: now }] };
    return route.fulfill(json(user));
  }
  if (p === "/auth/v1/token") return url.searchParams.get("grant_type") === "password" ? no(400, "invalid_credentials", "Invalid login credentials") : route.fulfill(json(sessionOf(who ?? NEW)));
  if (p.startsWith("/auth/v1/")) return route.fulfill(json({}));
  /* what a guest left on this phone, asked for with their own session (lib/left-recording.ts) */
  if (p.startsWith("/rest/v1/reps") && req.headers().authorization === `Bearer ${token("guest", true)}` && !who) return route.fulfill(json(Array.from({ length: left }, (_, i) => ({ ...FIRST, id: `left${i}`, created_at: dayIso(3 + i, 19) }))));
  if (p.startsWith("/rest/v1/reps") && who && who.id === "guest") return route.fulfill(json(single ? FIRST : Array.from({ length: made }, (_, i) => (i ? { ...FIRST, id: `r${i}`, created_at: dayIso(i, 9) } : FIRST))));
  if (p.startsWith("/rest/v1/onboarding") && !onboarded) return single ? route.fulfill(json({ code: "PGRST116", message: "0 rows" }, 406)) : route.fulfill(json([]));
  return supabaseRoute(route);
};

/* ------------------------------------------------------------- what somebody does there */
const type = (sel, words) => (page) => page.locator(sel).fill(words);
const press = (name) => (page) => page.getByRole("button", { name, exact: true }).or(page.getByRole("link", { name, exact: true })).first().click({ timeout: 8000 });
/** The key has only just come up when a script has filled the form, and takes no press for a third of a second (components/press/second-tap.ts). */
const submit = async (page) => { await sleep(420); await page.locator("button[type='submit']").click({ timeout: 8000 }); };
const wait = (ms) => () => sleep(ms);
/** and then a moment: the form's own key is where that one was, and a press as quick as a script's is the second half of a double tap (components/press/second-tap.ts) */
const email = async (page) => { await press("Continue with email")(page); await sleep(450); };
/** An iPhone's keyboard: it lies over the page, and only the visual viewport hears of it. What it covers is drawn over in grey. */
const keyboard = () => async (page) => {
  await page.evaluate(() => {
    const px = window.innerHeight < 700 ? 260 : 336;
    const height = window.innerHeight - px;
    Object.defineProperty(window.visualViewport, "height", { configurable: true, get: () => height });
    window.visualViewport.dispatchEvent(new Event("resize"));
    const it = document.body.appendChild(document.createElement("div"));
    it.style.cssText = `position:fixed;inset:auto 0 0;height:${px}px;background:#8d9097;z-index:9999`;
  });
  await sleep(500);
};
const NOW = Date.now();
const attempt = (from, mode, recordings, guest) => JSON.stringify({ from, mode, at: NOW, ...(recordings ? { recordings } : {}), ...(guest ? { guest } : {}) });
const guest = { who: GUEST, made: 1 };
/** Their answers, which their guest's account has heard: with that left out, the stand-in's own answers came down over them. */
const walked = (name) => ({ "ethos.onboarding": JSON.stringify({ answers: { name, ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some" }, step: 14, done: true, start: "easy", synced: true, syncedTo: ["guest"], whose: "guest", walk: 4 }), "ethos.first.scored": now });
const sam = walked("Sam");
/** Their letter went this many seconds ago (lib/email-asked.ts). */
const asked = (seconds) => ({ "ethos.email-asked": JSON.stringify({ user: "guest", email: EMAIL, at: Date.now() - seconds * 1000 }) });
const TOO_SOON = [429, "over_email_send_rate_limit", "For security purposes, you can only request this after 42 seconds."];
/** What a guest left on this phone when an account came in a link (lib/left-guest.ts). */
const LEFT = { "ethos.bring": JSON.stringify([{ id: "guest", access: token("guest", true), refresh: "r", to: account.user.id, sure: false }]) };
/** The sheet with the ways in on it, open. */
const ways = async (page) => { await page.locator("[data-look='put-your-name']").waitFor(); await sleep(900); await page.locator(".flow .shelf .key").first().click(); await page.locator("[data-look='keep-it']").waitFor(); await sleep(700); };
/** Through "Put your name on it", the way nearly everybody comes. */
const viaAsk = async (page) => { await page.locator("[data-look='put-your-name']").waitFor(); await sleep(900); await page.locator(".flow .shelf .key").first().click(); await page.locator("[data-look='keep-it']").waitFor(); await sleep(600); await page.locator("[data-look='keep-it'] a.key").click(); await page.locator("#email").waitFor(); await sleep(400); };

const SCENES = {
  /* 25 to 28: before anything is typed */
  "signin": { at: "/signin" },
  "signin-app": { at: "/signin", on: "app" },
  "signin-inside": { at: "/signin", on: "instagram", bare: true },
  "signin-inside-walked": { at: "/signin", on: "instagram" },
  "signin-guest": { at: "/signin", ...guest, keep: sam },
  "signup": { at: "/signup" },
  "signup-app": { at: "/signup", on: "app" },
  "signup-inside": { at: "/signup", on: "instagram" },
  /* 29 */
  "signup-loading": { at: "/signup", ...guest, slow: 6000, early: 900 },
  /* 30: a guest and what they made. The first two are the first run's own screens, to hold the rest beside. */
  "name": { at: "/welcome/name?next=%2F", ...guest, keep: sam },
  /* and before anybody has written on it, which is how it is met: the first run asks for no name */
  "name-empty": { at: "/welcome/name?next=%2F", ...guest, keep: walked("") },
  "name-long": { at: "/welcome/name?next=%2F", ...guest, keep: walked("Alexandra Rose") },
  "name-longest": { at: "/welcome/name?next=%2F", ...guest, keep: walked("Wilhelmina Montgomery-WW") },
  /* pressed, and written on with the keyboard up: all of the label is over it */
  "name-pressed": { at: "/welcome/name?next=%2F", ...guest, keep: walked(""), do: [wait(900), async (page) => { await page.locator(".signed-box").click(); }, keyboard(), wait(600)] },
  "name-writing": { at: "/welcome/name?next=%2F", ...guest, keep: walked(""), do: [wait(900), async (page) => { await page.locator(".signed-box").click(); await page.keyboard.type("Alexandra", { delay: 20 }); }, keyboard(), wait(600)] },
  /* a whole name is printed on two lines as it is written; and with the pen back in the middle of it, it is the field itself */
  "name-writing-long": { at: "/welcome/name?next=%2F", ...guest, keep: walked(""), do: [wait(900), async (page) => { await page.locator(".signed-box").click(); await page.keyboard.type("Timothy van Mourik", { delay: 20 }); }, keyboard(), wait(600)] },
  "name-writing-back": { at: "/welcome/name?next=%2F", ...guest, keep: walked("Timothy van Mourik"), do: [wait(900), async (page) => { await page.locator(".signed-box").click(); await page.keyboard.press("End"); for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowLeft"); }, keyboard(), wait(600)] },
  /* the key pressed with the pen still on the label: it is up on the keyboard then, goes home after, and what it opens is opened */
  "name-writing-keep": { at: "/welcome/name?next=%2F", ...guest, keep: walked(""), do: [wait(900), async (page) => {
    await page.locator(".signed-box").tap(); await page.keyboard.type("Sam", { delay: 20 }); await wait(700)(page);
    if (process.env.EV) await page.evaluate(() => { window.__ev = []; for (const t of ["pointerdown", "pointerup", "mousedown", "focusout", "mouseup", "click"]) addEventListener(t, (e) => window.__ev.push([Math.round(performance.now()), t, String(e.target.className || e.target.tagName).slice(0, 40), e.clientX, e.clientY].join(" ")), true); });
    await page.locator(".flow .shelf .key").first().tap();
    if (process.env.EV) { await wait(500)(page); console.log((await page.evaluate(() => window.__ev)).join("\n")); }
    await page.locator('[data-look="keep-it"]').waitFor({ timeout: 5000 });
  }, wait(700)] },
  "name-again": { at: "/welcome/name?next=%2Frep", ...guest, keep: { ...sam, "ethos.first.later": now } },
  "name-inside": { at: "/welcome/name?next=%2F", on: "instagram", ...guest, keep: sam },
  "name-app": { at: "/welcome/name?next=%2F", on: "app", ...guest, keep: sam },
  "name-ways": { at: "/welcome/name?next=%2F", ...guest, keep: sam, do: [async (page) => { await page.locator(".flow .shelf .key").first().click(); await page.locator("[data-look='keep-it']").waitFor(); await sleep(700); }] },
  "name-ways-app": { at: "/welcome/name?next=%2F", on: "app", ...guest, keep: sam, do: [async (page) => { await page.locator(".flow .shelf .key").first().click(); await page.locator("[data-look='keep-it']").waitFor(); await sleep(700); }] },
  /* 23, 24: a company's own no, and one on its way, on the sheet where the account is asked for */
  "name-ways-no": { at: "/welcome/name?next=%2F", on: "app", apple: "refused", ...guest, keep: sam, do: [ways, press("Continue with Apple"), wait(700)] },
  "name-ways-no-google": { at: "/welcome/name?next=%2F", on: "app", ...guest, keep: sam, do: [ways, press("Continue with Google"), wait(900)] },
  "name-ways-open": { at: "/welcome/name?next=%2F", hang: true, ...guest, keep: sam, do: [ways, press("Continue with Google"), wait(500)] },
  "ask": { at: "/welcome/name?next=%2F", ...guest, keep: sam, do: [viaAsk] },
  "ask-keys": { at: "/welcome/name?next=%2F", ...guest, keep: sam, do: [viaAsk, type("#email", EMAIL), keyboard()] },
  "ask-typed": { at: "/welcome/name?next=%2F", ...guest, keep: sam, do: [viaAsk, type("#email", EMAIL)] },
  "ask-wrong": { at: "/welcome/name?next=%2F", ...guest, keep: sam, do: [viaAsk, type("#email", "sam@example"), submit, wait(500)] },
  /* no signal: said under the field, which is not at fault */
  "ask-offline": { at: "/welcome/name?next=%2F", ...guest, keep: sam, says: "off", do: [viaAsk, type("#email", EMAIL), async (page) => { await page.context().setOffline(true); }, submit, wait(900)] },
  /* a typo put right inside the minute: the key counts what is left of it */
  "ask-too-soon": { at: "/welcome/name?next=%2F", ...guest, keep: { ...sam, ...asked(18) }, says: TOO_SOON, do: [viaAsk, type("#email", "sam@example.org"), submit, wait(900)] },
  "ask-app": { at: "/welcome/name?next=%2F", on: "app", ...guest, keep: sam, do: [viaAsk] },
  "ask-long": { at: "/signup?next=%2F#email", ...guest, keep: walked("Alexandra Rose") },
  "ask-busy": { at: "/welcome/name?next=%2F", ...guest, keep: sam, slow: 8000, do: [viaAsk, type("#email", EMAIL), submit, wait(500)] },
  "ask-inside": { at: "/signup?next=%2F", on: "instagram", ...guest, keep: sam },
  "ask-ways": { at: "/signup?next=%2F", ...guest, keep: sam },
  "ask-ways-app": { at: "/signup?next=%2F", on: "app", ...guest, made: 22, keep: sam },
  "ask-nothing-yet": { at: "/signup?next=%2Fyou", ...guest, made: 0, do: [email] },
  /* 31: a new password */
  "new-typing": { at: "/signup", do: [email, type("#email", EMAIL), type("#password", "bike"), wait(400)] },
  "new-good": { at: "/signup", do: [email, type("#email", EMAIL), type("#password", "my red bike"), press("Show password"), wait(400)] },
  "new-common": { at: "/signup", do: [email, type("#email", EMAIL), type("#password", "password1"), wait(400)] },
  "new-short": { at: "/signup", do: [email, type("#email", EMAIL), type("#password", "bike"), wait(500)] },
  /* 32 */
  "young": { at: "/signup", keep: { "ethos.under16": "1" } },
  /* 33 to 36: what went wrong */
  "in-empty": { at: "/signin", do: [email] },
  "in-typed": { at: "/signin", do: [email, type("#email", EMAIL), type("#password", "my red bike"), keyboard()] },
  "in-wrong": { at: "/signin", do: [email, type("#email", EMAIL), type("#password", "not it"), submit, wait(700)] },
  "in-wrong-app": { at: "/signin", on: "app", do: [email, type("#email", EMAIL), type("#password", "not it"), submit, wait(700)] },
  "in-offline": { at: "/signin", says: "off", offline: true, do: [email, type("#email", EMAIL), type("#password", "my red bike"), submit, wait(700)] },
  "in-down": { at: "/signin", says: [500, "unexpected_failure", "Database error querying schema"], do: [email, type("#email", EMAIL), type("#password", "my red bike"), submit, wait(700)] },
  "in-many": { at: "/signin", says: [429, "over_request_rate_limit", "Request rate limit reached"], do: [email, type("#email", EMAIL), type("#password", "my red bike"), submit, wait(700)] },
  "in-unknown": { at: "/signin", says: [400, "odd", "Something nobody has seen"], do: [email, type("#email", EMAIL), type("#password", "my red bike"), submit, wait(700)] },
  "apple-open": { at: "/signin", on: "app", do: [wait(700), press("Continue with Apple"), wait(500)] },
  "google-open": { at: "/signin", hang: true, do: [wait(700), press("Continue with Google"), wait(500)] },
  "apple-no": { at: "/signin", on: "app", apple: "refused", do: [wait(700), press("Continue with Apple"), wait(700)] },
  "google-no": { at: "/signin", on: "app", do: [wait(700), press("Continue with Google"), wait(900)] },
  /* 37, 38: a sign-up whose email has an account */
  "existing": { at: "/welcome/name?next=%2F", ...guest, account: "confirmed", keep: sam, do: [viaAsk, type("#email", EMAIL), submit, wait(800)] },
  "existing-wrong": { at: "/welcome/name?next=%2F", ...guest, account: "confirmed", keep: sam, do: [viaAsk, type("#email", EMAIL), submit, wait(800), type("#password", "not it"), submit, wait(800)] },
  "existing-inside": { at: "/signup", on: "instagram", account: "confirmed", do: [type("#email", EMAIL), type("#password", "not the one"), submit, wait(800)] },
  /* 39 to 41: look in your inbox */
  "sent-guest": { at: "/welcome/name?next=%2F", ...guest, keep: sam, do: [viaAsk, type("#email", EMAIL), submit, wait(900)] },
  "sent-guest-app": { at: "/welcome/name?next=%2F", on: "app", ...guest, keep: sam, do: [viaAsk, type("#email", EMAIL), submit, wait(900)] },
  /* the page loaded again while they were in Mail, and its minute is over */
  "sent-back": { at: "/signup?next=%2F", ...guest, keep: { ...sam, ...asked(130) } },
  "sent-went": { at: "/signup?next=%2F", ...guest, keep: { ...sam, ...asked(130) }, do: [press("Send it again"), wait(1300)] },
  "sent-not": { at: "/signup?next=%2F", ...guest, keep: { ...sam, ...asked(130) }, says: "off", do: [async (page) => { await page.context().setOffline(true); }, press("Send it again"), wait(100)] },
  "sent-fix": { at: "/signup?next=%2F", ...guest, keep: { ...sam, ...asked(130) }, do: [press("Change it"), wait(400)] },
  /* whose mail it is can be told from the address */
  "sent-gmail": { at: "/signup?next=%2F#email", ...guest, keep: sam, do: [type("#email", "sam.smythe@gmail.com"), submit, wait(900)] },
  /* a password picked in another browser: this phone's session ended with it */
  "picked": { at: "/signin?next=%2F", keep: { ...sam, ...asked(400) } },
  "sent-guest-long": { at: "/signup?next=%2F", on: "instagram", ...guest, keep: sam, do: [type("#email", LONG), submit, wait(900)] },
  "sent-slow": { at: "/signup?next=%2F", on: "instagram", ...guest, keep: sam, says: [504, "timeout", "context deadline exceeded"], do: [type("#email", EMAIL), submit, wait(900)] },
  "sent-new": { at: "/signup", do: [email, type("#email", EMAIL), type("#password", "my red bike"), submit, wait(900)] },
  "sent-again": { at: "/signup", account: "unconfirmed", do: [email, type("#email", EMAIL), type("#password", "my red bike"), submit, wait(900)] },
  "sent-inside": { at: "/signup", on: "instagram", do: [type("#email", EMAIL), type("#password", "my red bike"), submit, wait(900)] },
  /* 42 to 44 */
  "forgot": { at: `/auth/forgot?email=${encodeURIComponent(EMAIL)}` },
  "forgot-empty": { at: "/auth/forgot" },
  "forgot-wrong": { at: "/auth/forgot", do: [type("#email", "sam@"), submit, wait(500)] },
  "forgot-offline": { at: "/auth/forgot", says: "off", offline: true, do: [type("#email", EMAIL), submit, wait(500)] },
  "forgot-sent": { at: "/auth/forgot", do: [type("#email", EMAIL), submit, wait(900)] },
  /* 45 to 50 */
  "reset-checking": { at: `/auth/reset${hash(NEW)}`, who: NEW, slow: 6000, early: 1300 },
  "reset": { at: `/auth/reset${hash(NEW)}`, who: NEW },
  "reset-wrong": { at: `/auth/reset${hash(NEW)}`, who: NEW, do: [type("#password", "bike"), wait(500)] },
  "reset-offline": { at: `/auth/reset${hash(NEW)}`, who: NEW, says: "off", offline: true, do: [type("#password", "my red bike"), submit, wait(500)] },
  "reset-same": { at: `/auth/reset${hash(NEW)}`, who: NEW, says: [422, "same_password", "New password should be different from the old password."], do: [type("#password", "my red bike"), submit, wait(500)] },
  "reset-done": { at: `/auth/reset${hash(NEW)}`, who: NEW, says: null, saves: true, do: [type("#password", "my red bike"), submit, wait(1200)] },
  "reset-dead": { at: "/auth/reset#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired" },
  "first": { at: `/auth/reset?first=1${hash(NEW)}`, who: NEW, made: 1, keep: sam },
  "first-typed": { at: `/auth/reset?first=1${hash(NEW)}`, who: NEW, made: 1, keep: sam, do: [type("#password", "my red bike"), keyboard()] },
  "first-done": { at: `/auth/reset?first=1${hash(NEW)}`, who: NEW, made: 1, keep: sam, saves: true, do: [type("#password", "my red bike"), submit, wait(1200)] },
  "first-done-app": { at: `/auth/reset?first=1&from=app${hash(NEW)}`, who: NEW, made: 1, keep: sam, saves: true, do: [type("#password", "my red bike"), submit, wait(1200)] },
  "reset-done-app": { at: `/auth/reset?from=app${hash(NEW)}`, who: NEW, saves: true, do: [type("#password", "my red bike"), submit, wait(1200)] },
  "first-over": { at: `/auth/reset?first=1${hash(NEW)}`, who: NEW, made: 1, keep: sam, says: [403, "session_not_found", "Session from session_id claim in JWT does not exist"], do: [type("#password", "my red bike"), submit, wait(1200)] },
  "first-dead": { at: "/auth/reset?first=1#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid", ...guest, keep: sam },
  "first-dead-elsewhere": { at: "/auth/reset?first=1#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid" },
  /* 51 to 61: back from a link, or from Google */
  "back-reading": { at: `/auth/callback${hash(NEW)}`, who: NEW, slow: 6000, early: 900, tab: { "ethos.oauth": attempt("/signin", "signin") } },
  "back-confirming": { at: `/auth/callback${hash(NEW)}`, who: NEW, slow: 6000, early: 900 },
  "back-in": { at: `/auth/callback${hash({ id: "u1" })}`, who: person("u1", { email: "tim@example.com", is_anonymous: false, created_at: "2026-01-01T00:00:00Z", identities: [{ provider: "google", created_at: "2026-01-01T00:00:00Z" }] }), tab: { "ethos.oauth": attempt("/signin", "signin") } },
  "back-named": { at: `/auth/callback?next=%2F${hash(NEW)}`, who: NEW, made: 1, keep: sam, tab: { "ethos.oauth": attempt("/welcome/name?next=%2F", "signup", 1, "guest") } },
  /* somebody who has an account signed in to it over what they had just recorded, and that has come with them (lib/bring.ts) */
  "back-came": { at: `/auth/callback${hash({ id: "u1" })}`, who: person("u1", { email: "tim@example.com", is_anonymous: false, created_at: "2026-01-01T00:00:00Z", identities: [{ provider: "google", created_at: "2026-01-01T00:00:00Z" }] }), over: true, brings: { recordings: 1, score: 612, emptied: true }, tab: { "ethos.oauth": attempt("/signin", "signin") } },
  "back-new": { at: `/auth/callback${hash(NEW)}`, who: NEW, made: 0, onboarded: false, bare: true, tab: { "ethos.oauth": attempt("/signin", "signin") } },
  "back-from-app": { at: `/auth/callback?from=app${hash(NEW)}`, who: NEW },
  "back-email-app": { at: `/auth/callback?changed=email&next=%2Fsettings%2Faccount&from=app${hash(NEW)}`, who: NEW },
  "back-email": { at: `/auth/callback?changed=email&next=%2Fsettings%2Faccount${hash(NEW)}`, who: NEW },
  "back-linked": { at: `/auth/callback?linked=google&next=%2Fsettings%2Faccount${hash(NEW)}`, who: NEW },
  "back-no": { at: "/auth/callback#error=access_denied&error_code=access_denied&error_description=The+user+denied+the+request", tab: { "ethos.oauth": attempt("/signin", "signin") } },
  "back-no-guest": { at: "/auth/callback#error=access_denied&error_code=access_denied&error_description=The+user+denied+the+request", ...guest, keep: sam, tab: { "ethos.oauth": attempt("/welcome/name?next=%2F", "signup", 1) } },
  "back-not-linked": { at: "/auth/callback?linked=google&next=%2Fsettings%2Faccount#error=access_denied&error_code=access_denied" },
  "back-taken": { at: `/auth/callback${TAKEN}`, tab: { "ethos.oauth": attempt("/signup", "signin") } },
  /* it signs them in by itself, so this is what is left where that has been tried already and they are back */
  "back-taken-guest": { at: `/auth/callback${TAKEN}`, ...guest, keep: sam, tab: { "ethos.oauth": attempt("/welcome/name?next=%2F", "signup", 1), "ethos.google-switched": String(NOW) } },
  "back-taken-app": { at: `/auth/callback${TAKEN}`, on: "app", ...guest, keep: sam, tab: { "ethos.oauth": attempt("/welcome/name?next=%2F", "signup", 1) }, do: [press("Continue with Google"), wait(900)] },
  "back-taken-settings": { at: `/auth/callback?linked=google&next=%2Fsettings%2Faccount${TAKEN}` },
  "back-half": { at: "/auth/callback?changed=email#message=Confirmation+link+accepted.+Please+proceed+to+confirm+link+sent+to+the+other+email" },
  /* and on the phone it was asked for on, both of them are known */
  "back-half-named": { at: "/auth/callback?changed=email#message=Confirmation+link+accepted.+Please+proceed+to+confirm+link+sent+to+the+other+email", who: person("u1", { email: "sam@old.com", new_email: "sam@new.com", is_anonymous: false }), over: false, in: true },
  "back-dead": { at: "/auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired" },
  /* pressed twice, by somebody who is in */
  "back-dead-in": { at: "/auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired", signed: true },
  "back-dead-email": { at: "/auth/callback?changed=email&next=%2Fsettings%2Faccount#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired", signed: true },
  /* 62: over whatever page Google sent them to */
  "cover": { at: `/signin${TAKEN}`, tab: { "ethos.oauth": attempt("/signup", "signup") }, hang: true, early: 900, until: "text=Signing you in" },
  /* 63: said once, where they land */
  "note-today": { at: "/", signed: true, tab: { "ethos.auth-note": "signedIn" }, early: 900, until: "[data-strip=signed-in] .toast" },
  "note-created": { at: "/", signed: true, tab: { "ethos.auth-note": "existing" }, early: 900, until: "[data-strip=signed-in] .toast" },
  "note-landing": { at: "/welcome", signed: true, bare: true, onboarded: false, tab: { "ethos.auth-note": "created" }, early: 600, until: ".toast[data-note]" },
  "note-came": { at: "/", signed: true, tab: { "ethos.auth-note": JSON.stringify({ note: "signedIn", recordings: 1, score: 612 }) }, early: 900, until: "[data-strip=signed-in] .toast" },
  "note-came-many": { at: "/", signed: true, tab: { "ethos.auth-note": JSON.stringify({ note: "created", recordings: 22, score: 612 }) }, early: 900, until: "[data-strip=signed-in] .toast" },
  /* a link with an account in it, opened where somebody had recorded: nothing is moved until they say whose it was (components/auth/FromBefore.tsx) */
  "from-before": { at: "/", signed: true, keep: LEFT, do: [wait(2600)] },
  "from-before-not": { at: "/", signed: true, keep: LEFT, brings: null, do: [wait(2600), press("Put it in my Log"), wait(900)] },
  "from-before-many": { at: "/", signed: true, keep: LEFT, left: 3, do: [wait(2600)] },
  "from-before-sure": { at: "/", signed: true, keep: LEFT, do: [wait(2600), press("It wasn’t me"), wait(700)] },
  /* it could not be read: there are only the words */
  "from-before-unread": { at: "/", signed: true, keep: LEFT, unread: true, do: [wait(2600)] },
};

/* ------------------------------------------------------------- the camera */
/** What these scenes make the server and the network do, and what the browser, Next and lib/auth.ts write down about it. */
const EXPECTED = /HTTP 4\d\d|status of 4|net::ERR|HTTP 503 \S+\/api\/bring|Failed to fetch RSC payload|email attach timed out/;
const wanted = argv.length ? argv.flatMap((a) => (SCENES[a] ? [a] : Object.keys(SCENES).filter((n) => n.startsWith(a)))) : Object.keys(SCENES);
if (!wanted.length) { console.log(`no such scene. There are: ${Object.keys(SCENES).join(" ")}`); process.exit(1); }
const APP = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0.1";

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const shots = [];
let bad = 0;
const jobs = SIZES.flatMap(([w, h]) => THEMES.flatMap((theme) => wanted.map((name) => ({ w, h, theme, name }))));

async function shoot({ w, h, theme, name }, at) {
  const s = SCENES[name];
  const { context, page, said } = await phone(browser, { w, h, theme, scale: 1.5, guest: !s.signed, fresh: s.bare, reduce: false, ua: s.on === "instagram" ? INSTAGRAM : s.on === "app" ? APP : IPHONE, set: { ...(s.who?.is_anonymous || s.over || s.in ? { "sb-supabase-auth-token": JSON.stringify(sessionOf(s.over ? GUEST : s.who)) } : {}), ...(s.keep ?? {}) } });
  const answer = host(s);
  if (s.unread) await context.addInitScript(() => { const own = window.fetch; window.fetch = (u, o) => (/rest\/v1\/reps/.test(String(u?.url ?? u)) && !(o?.signal) && /limit=50/.test(String(u?.url ?? u)) ? Promise.reject(new TypeError("Failed to fetch")) : own(u, o)); });
  /* what they had recorded, moved to the account, or a server that cannot now */
  await context.route("**/api/bring", (route) => route.fulfill(s.brings ? json(s.brings) : json({ error: "not now" }, 503)));
  await context.route("http://supabase.local/**", (route) => {
    const p = new URL(route.request().url()).pathname;
    /* Google's page never comes: the browser stays where it is */
    if (s.hang && p.startsWith("/auth/v1/authorize")) return route.fulfill({ status: 204, body: "" });
    /* a guest is linked to Google and not signed in by it, and is told first where that is */
    if (s.hang && p === "/auth/v1/user/identities/authorize") return route.fulfill(json({ url: "http://supabase.local/auth/v1/authorize?provider=google" }));
    if (s.saves && p === "/auth/v1/user" && route.request().method() === "PUT") return route.fulfill(json(s.who));
    return answer(route);
  });
  await context.addInitScript(({ tab, bare, signed, session }) => {
    for (const [k, v] of Object.entries(tab ?? {})) if (sessionStorage.getItem(`look.${k}`) === null) { sessionStorage.setItem(k, v); sessionStorage.setItem(`look.${k}`, "1"); }
    if (bare && signed) { localStorage.setItem("sb-supabase-auth-token", JSON.stringify(session)); localStorage.setItem("ethos.welcomed", "1"); }
  }, { tab: s.tab, bare: s.bare, signed: s.signed, session: account });
  if (s.on === "app") {
    await context.addInitScript((mode) => {
      const methods = ["ping", "capabilities", "signInWithApple"];
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {}, PluginHeaders: [{ name: "EthosNative", methods: methods.map((name) => ({ name, rtype: "promise" })) }], nativeCallback: () => "1",
        nativePromise: (plugin, method) => plugin !== "EthosNative" ? Promise.reject({ code: "UNIMPLEMENTED", message: "not implemented" }) : method === "ping" ? Promise.resolve({ pong: true, version: 2 }) : method === "capabilities" ? Promise.resolve({ appleSignIn: true, version: 2 }) : mode === "refused" ? Promise.reject({ code: "apple_unknown", message: "The operation couldn’t be completed.", data: { raw: 1000 } }) : new Promise(() => {}) };
    }, s.apple);
  }
  const tag = `${name}-${w}x${h}-${theme}`;
  try {
    if (s.early) { await page.goto(`${process.env.LOOK_BASE ?? "http://localhost:3123"}${s.at}`, { waitUntil: "commit" }); await page.locator(s.until ?? "main").first().waitFor({ timeout: 25_000 }); await sleep(s.early); await dress(page, [w, h], theme); }
    else { await wake(page, s.at, said); await sleep(700); }
    if (s.offline) await context.setOffline(true);
    for (const step of s.do ?? []) { await step(page); await sleep(120); }
    await sleep(s.early ? 0 : 700);
    const wide = await page.evaluate(() => {
      const off = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > document.documentElement.clientWidth + 1.5 || r.left < -1.5); };
      /* A picture may be wider than the phone where what it stands in cuts it (a record in its booth), and that is on the phone itself. Words may not, wherever they are: cut, nobody can read them. */
      const cut = (el) => {
        if ([...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) return false;
        for (let p = el.parentElement; p && p.tagName !== "MAIN"; p = p.parentElement) if (/hidden|clip/.test(getComputedStyle(p).overflowX) && !off(p)) return true;
        return false;
      };
      return [...document.querySelectorAll("main *")].filter((el) => off(el) && !el.closest(".demos,.stand,.opening-him,svg") && !cut(el)).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).split(" ").slice(0, 2).join(".")}`);
    });
    if (wide.length) said.push(`WIDER THAN THE PHONE ${wide.join(" ")}`);
    /* what a finger is given, and whether any of it has to be scrolled to */
    said.push(...await page.evaluate(() => {
      const say = [];
      for (const el of document.querySelectorAll("[data-look='auth'] :is(button, a[href], input)")) {
        let { width, height } = el.getBoundingClientRect();
        if (!width || getComputedStyle(el).visibility === "hidden") continue;
        for (const part of ["::before", "::after"]) { const cs = getComputedStyle(el, part); if (cs.content !== "none") { width = Math.max(width, parseFloat(cs.width) || 0); height = Math.max(height, parseFloat(cs.height) || 0); } }
        if (height < 43.5 || width < 43.5) say.push(`SMALL "${(el.getAttribute("aria-label") ?? el.textContent ?? el.id).trim().slice(0, 24)}" ${Math.round(width)}x${Math.round(height)}`);
      }
      for (const el of document.querySelectorAll(".signed-by > span:last-child")) if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== "ellipsis") say.push(`CUT "${el.textContent}" by ${el.scrollWidth - el.clientWidth}`);
      const body = [...document.querySelectorAll("[data-look='auth'] > div")].find((el) => /auto|scroll/.test(getComputedStyle(el).overflowY));
      if (body && body.scrollHeight - body.clientHeight > 1) say.push(`SCROLLS by ${body.scrollHeight - body.clientHeight}`);
      return say;
    }));
  } catch (e) { said.push(`FAILED ${e.message.split("\n")[0]}`); }
  if (await page.screenshot({ path: `${DIR}${OUT}-${tag}.png`, timeout: 8000 }).then(() => true, () => false)) shots[at] = { file: `${DIR}${OUT}-${tag}.png`, name: `${name} ${w === 393 ? "" : `${w} `}${theme === "dark" ? "dark" : ""}` };
  for (const line of new Set(said)) if (!EXPECTED.test(line)) { if (h >= 600 || !line.startsWith("SCROLLS")) bad++; console.log(`${tag}: ${line}`); }
  await context.close();
}
let next = 0;
await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, async () => { while (next < jobs.length) { const at = next++; await shoot(jobs[at], at); } }));
const taken = shots.filter(Boolean);
if (taken.length > 1) await sheet(browser, taken, `${DIR}${OUT}.png`, Math.min(COLS, taken.length));
console.log(taken.length > 1 ? `${DIR}${OUT}.png  (${taken.length} pictures)` : (taken[0]?.file ?? "nothing"));
await browser.close();
console.log(bad ? `\n${bad} to look at` : "\nall clear");
process.exit(bad ? 1 : 0);
