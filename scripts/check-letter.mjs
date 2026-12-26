/**
 * The email a guest gives, and everything its letter does: two real browsers and one
 * auth server that behaves as supabase/auth's own source says (lib/test-stubs/auth-server.ts).
 *
 * Most accounts are made this way: somebody talks, sees their score, gives an email. The
 * link in it opens in whatever browser their mail uses, which out of the iPhone app is
 * always Safari, and picking a password there ends the session of the phone they asked on.
 *
 *   app       asked in the app, picked in Safari: Safari says it is waiting in the app and
 *             has a key that opens it, and the app, coming forward, is at a sign-in with the
 *             address in it; the same person is in, with the same recording
 *   half      the link opened in Safari and no more: the password can be picked in the app,
 *             and then Safari's page says that its own was not saved
 *   cold      the app opened again after it was put away for good: the same sign-in
 *   silence   nobody answers: nothing on the phone changes, and it goes on when they do
 *   calm      nobody is taken away from a recorder: it waits for the next page
 *   tab       the link opened in another tab of the same browser: this one says so too
 *   again     "Send it again": down for its minute, then one more letter, and only the
 *             newest works; the address pressed is back in its field; a corrected one waits
 *             for what is left of the minute, and says so
 *   reload    the page loaded again while they were in Mail is still "Check your inbox"
 *   forgot    a forgotten password looks the same whether the address has an account or not
 *   unheard   one question that gets no answer: a good link is not called expired, Google is
 *             still linked and never signed in to, and a send with no signal says so
 *   back-app, back-web
 *             an arrow on every one of these pages, whoever is on it, that goes somewhere
 *             and is not sent straight back: on an iPhone that cannot say what is under
 *             this page, and on one that can
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   node scripts/check-letter.mjs
 *   ONLY=app,half node scripts/check-letter.mjs
 */
import { authServer } from "../lib/test-stubs/auth-server.ts";
import { plain } from "./auth-form.mjs";
import { cors, dayIso, json, reps, supabaseRoute } from "./look-fixtures.mjs";
import { BASE, IPHONE, LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";

const EMAIL = "sam@example.com";
const PASSWORD = "my red bike";
const APP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0.1";
const KEY = "sb-supabase-auth-token";
const FIRST = { ...reps.at(-1), id: "first", created_at: dayIso(0, 9), ethos_index: 612, scorable: true, lesson_id: "lesson:the-cold-open:1" };
const now = new Date().toISOString();
const WALK = JSON.stringify({ answers: { name: "Sam", ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some" }, step: 14, done: true, start: "easy", synced: true, syncedTo: ["sam"], walk: 4 });
const RECORDED = { "ethos.onboarding": WALK, "ethos.welcomed": now, "ethos.daily": "1", "ethos.first.scored": now, "ethos.spoke": now };

const only = (process.env.ONLY ?? "").split(",").filter(Boolean);
const want = (leg) => only.length === 0 || only.includes(leg);
let failed = 0;
const ok = (what, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${what}${!pass && detail ? `  (${detail})` : ""}`); };

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);

/** The auth server and the tables, behind one browser. `mute`: a question of its own that gets no answer, once. */
const behind = (server) => async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  if (url.pathname.startsWith("/auth/v1/authorize")) { server.asked.push(`GET /authorize`); return route.fulfill({ status: 204, body: "" }); }
  if (url.pathname.startsWith("/auth/v1/")) {
    const r = await server.fetch(req.url(), { method: req.method(), headers: req.headers(), body: req.postData() ?? undefined }).catch(() => null);
    if (!r) return route.abort();
    return route.fulfill({ status: r.status, headers: { ...cors, "Access-Control-Expose-Headers": "*, X-Supabase-Api-Version", ...Object.fromEntries(r.headers) }, body: r.status === 204 ? "" : await r.text() });
  }
  if (url.pathname.startsWith("/rest/v1/reps")) {
    /* row level security: only whoever recorded it is given it */
    const sub = JSON.parse(Buffer.from((req.headers().authorization ?? "").split(".")[1] ?? "", "base64url").toString() || "{}").sub;
    const single = /vnd\.pgrst\.object/.test(req.headers().accept ?? "");
    if (sub !== "sam") return route.fulfill(single ? json({ code: "PGRST116", message: "0 rows" }, 406) : json([]));
    return route.fulfill(json(single ? FIRST : [FIRST]));
  }
  return supabaseRoute(route);
};

/** A browser of somebody's. `who`: who is in on it. `app`: it is the iPhone app. `nav`: it can say which page is under this one (Safari before 26.2 cannot). */
async function open(server, { who = null, app = false, nav = !app, keep = {}, ua = app ? APP : IPHONE } = {}) {
  const { context, page, said } = await phone(browser, { guest: true, fresh: true, scale: 1, ua, mic: false });
  await context.route("http://supabase.local/**", behind(server));
  const disk = { ...(who ? { [KEY]: JSON.stringify(server.session(who)) } : {}), ...keep };
  await context.addInitScript(({ disk, app, nav }) => {
    /* once, so that what the page writes stays written */
    if (localStorage.getItem("check.seeded") === null) { localStorage.setItem("check.seeded", "1"); for (const [k, v] of Object.entries(disk)) localStorage.setItem(k, v); }
    if (!nav) Object.defineProperty(window, "navigation", { value: undefined, configurable: true });
    if (!app) return;
    window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {}, PluginHeaders: [{ name: "EthosNative", methods: ["ping", "capabilities", "signInWithApple"].map((name) => ({ name, rtype: "promise" })) }], nativeCallback: () => "1",
      nativePromise: (plugin, method) => (plugin !== "EthosNative" ? Promise.reject({ code: "UNIMPLEMENTED", message: "not implemented" }) : Promise.resolve(method === "ping" ? { pong: true, version: 2 } : { appleSignIn: true, version: 2 })) };
  }, { disk, app, nav });
  return { context, page, said };
}

/* ------------------------------------------------------------- what somebody does */
const at = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const says = async (page) => plain(await page.evaluate(() => document.querySelector("main")?.innerText ?? ""));
const title = async (page) => plain(await page.locator("main h1").first().textContent({ timeout: 4000 }).catch(() => ""));
const hears = (page, re, timeout = 25_000) => page.waitForFunction((s) => new RegExp(s).test((document.querySelector("main")?.innerText ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ")), re.source, { timeout }).then(() => true, () => false);
const press = async (page, name) => { await page.waitForTimeout(450); await page.getByRole("button", { name, exact: true }).or(page.getByRole("link", { name, exact: true })).first().click({ timeout: 10_000 }); };
const key = (page) => page.locator("main .key").first();
/** The phone is picked up again: its page is seen, or the app comes forward. */
const pickedUp = (page, app = false) => page.evaluate((app) => window.dispatchEvent(new Event(app ? "ethos:forward" : "focus")), app);
const stored = (page) => page.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) ?? "null")?.user ?? null; } catch { return null; } }, KEY);

/** A guest with one recording asks for the link, the way nearly everybody does: "Put your name on it", then their email. */
async function asks(page, said, email = EMAIL) {
  await wake(page, "/welcome/name?next=%2F", said, "[data-look='put-your-name']");
  await page.waitForTimeout(900);
  await press(page, "Keep it");
  await page.locator("[data-look='keep-it']").waitFor({ timeout: 15_000 });
  await page.waitForTimeout(500);
  await press(page, "Continue with email");
  await page.locator("#email").waitFor({ timeout: 25_000 });
  await page.waitForTimeout(400);
  await page.locator("#email").fill(email);
  /* nobody types an address and presses in one instant: a key that has only just come up takes no press where the last one was (components/press/second-tap.ts) */
  await page.waitForTimeout(500);
  await page.locator("button[type=submit]").click();
  return hears(page, /Check your inbox/);
}
/** The newest letter to them, opened in a browser: the auth server sends it on with a session in the address. */
async function opens(server, page, said, to = EMAIL) {
  const b = { disk: new Map() };
  const land = server.openLetter(b, to);
  if (!land) return null;
  const s = JSON.parse(b.disk.get(KEY));
  const url = new URL(land);
  await wake(page, `${url.pathname}${url.search}#access_token=${s.access_token}&expires_in=3600&expires_at=${s.expires_at}&refresh_token=${s.refresh_token}&token_type=bearer&type=email_change`, said, "main");
  return land;
}
const picks = async (page, password) => { await page.locator("#password").waitFor({ timeout: 25_000 }); await page.waitForTimeout(300); await page.locator("#password").fill(password); await page.locator("button[type=submit]").click(); };

/* ------------------------------------------------------------- the legs */
/* a dev server builds a page the first time it is asked for: asked for now, so no leg waits on it */
for (const p of ["/welcome/name", "/signup", "/signin", "/auth/reset", "/auth/forgot", "/", "/games", "/about"]) await fetch(BASE + p).then((r) => r.text()).catch(() => {});

if (want("app")) {
  const server = authServer(KEY);
  const app = await open(server, { app: true, who: { id: "sam" }, keep: RECORDED });
  ok("app: a guest gives their email, and is told to come back once it is done", (await asks(app.page, app.said)) && /pick a password, come back\. Your recording is safe\./.test(await says(app.page)), await says(app.page));
  const safari = await open(server);
  const land = await opens(server, safari.page, safari.said);
  ok("app: the link it sends says it came from the app", land === "http://localhost:3123/auth/reset?first=1&next=%2F&from=app" || /\/auth\/reset\?first=1&next=%2F&from=app$/.test(land ?? ""), land);
  ok("app: Safari asks for a password", await hears(safari.page, /Pick a password/));
  await picks(safari.page, PASSWORD);
  ok("app: and then says it is theirs, and that it is waiting in the app", (await hears(safari.page, /It's yours/)) && /Your recording is waiting in the app\. Sign in there with the password you just picked\./.test(await says(safari.page)), await says(safari.page));
  ok("app: its key is the app's own address, and carrying on here is the quiet one", (await key(safari.page).getAttribute("href")) === "com.speakethos.app://" && (await key(safari.page).textContent()) === "Open the app" && (await safari.page.locator("main .key[data-tone='quiet']").getAttribute("href")) === "/");
  await pickedUp(app.page, true);
  await app.page.waitForURL(/\/signin/, { timeout: 20_000 }).catch(() => {});
  ok("app: coming forward, it is at a sign-in", /^\/signin\?next=%2F$/.test(at(app.page)), at(app.page));
  await app.page.locator("#password").waitFor({ timeout: 20_000 }).catch(() => {});
  ok("app: with the address in it, and which password it wants", (await app.page.locator("#email").inputValue().catch(() => "")) === EMAIL && /Use the password you just picked\. Everything you've recorded is here\./.test(await says(app.page)), await says(app.page));
  await picks(app.page, PASSWORD);
  await app.page.waitForURL((u) => u.pathname === "/", { timeout: 25_000 }).catch(() => {});
  const who = await stored(app.page);
  ok("app: and it is the same person, on Today", at(app.page) === "/" && who?.id === "sam" && who?.email === EMAIL && who?.is_anonymous === false, `${at(app.page)} ${JSON.stringify(who)}`);
  await sleep(1500);
  await pickedUp(app.page, true);
  await sleep(1500);
  ok("app: and it is left alone from then on", at(app.page) === "/", at(app.page));
  await app.context.close();
  await safari.context.close();
}

if (want("half")) {
  const server = authServer(KEY);
  const app = await open(server, { app: true, who: { id: "sam" }, keep: RECORDED });
  await asks(app.page, app.said);
  const safari = await open(server);
  await opens(server, safari.page, safari.said);
  await hears(safari.page, /Pick a password/);
  await pickedUp(app.page, true);
  ok("half: the link opened and no more, the app asks for the password itself", (await hears(app.page, /Pick a password/)) && at(app.page) === "/auth/reset?first=1&next=%2F", at(app.page));
  await picks(app.page, PASSWORD);
  ok("half: picked there, it is theirs, and there is nowhere else to go", (await hears(app.page, /It's yours/)) && /Sign in with sam@example\.com on any (?:phone|device), and your recording is there\./.test(await says(app.page)) && (await key(app.page).textContent()) === "On to Today", await says(app.page));
  await picks(safari.page, "another one");
  ok("half: Safari's own page is signed out by that, and says its password was not saved", await hears(safari.page, /You're signed out here So that password wasn't saved/), await says(safari.page));
  ok("half: and it was not", server.users.get("sam").password === PASSWORD);
  await press(safari.page, "Sign in");
  await safari.page.waitForURL(/\/signin/, { timeout: 20_000 }).catch(() => {});
  ok("half: its key is a sign-in with the address in it", at(safari.page) === `/signin?email=${encodeURIComponent(EMAIL)}`, at(safari.page));
  await app.context.close();
  await safari.context.close();
}

if (want("cold")) {
  const server = authServer(KEY);
  const app = await open(server, { app: true, who: { id: "sam" }, keep: RECORDED });
  await asks(app.page, app.said);
  await app.page.close();
  const safari = await open(server);
  await opens(server, safari.page, safari.said);
  await picks(safari.page, PASSWORD);
  await hears(safari.page, /It's yours/);
  const page = await app.context.newPage();
  await wake(page, "/", app.said, "main");
  await page.waitForURL(/\/signin/, { timeout: 25_000 }).catch(() => {});
  await page.locator("#email").waitFor({ timeout: 20_000 }).catch(() => {});
  ok("cold: opened again on Today, it is at the sign-in with the address in it", /^\/signin/.test(at(page)) && (await page.locator("#email").inputValue().catch(() => "")) === EMAIL, at(page));
  await app.context.close();
  await safari.context.close();
}

if (want("silence")) {
  const server = authServer(KEY);
  const app = await open(server, { app: true, who: { id: "sam" }, keep: RECORDED });
  await asks(app.page, app.said);
  const safari = await open(server);
  await opens(server, safari.page, safari.said);
  await picks(safari.page, PASSWORD);
  await hears(safari.page, /It's yours/);
  for (const how of ["drop", 503]) {
    server.quiet = how;
    await sleep(1100);
    await pickedUp(app.page, true);
    await sleep(1500);
    ok(`silence: nobody there (${how}), and it is as it was`, (await title(app.page)) === "Check your inbox" && (await stored(app.page))?.id === "sam", await title(app.page));
  }
  server.quiet = null;
  await sleep(1100);
  await pickedUp(app.page, true);
  await app.page.waitForURL(/\/signin/, { timeout: 20_000 }).catch(() => {});
  ok("silence: and once there is, it goes on", /^\/signin/.test(at(app.page)), at(app.page));
  await app.context.close();
  await safari.context.close();
}

if (want("calm")) {
  const server = authServer(KEY);
  const app = await open(server, { app: true, who: { id: "sam" }, keep: RECORDED });
  await asks(app.page, app.said);
  await wake(app.page, "/rep?lesson=the-cold-open&q=1", app.said, "main button");
  const safari = await open(server);
  await opens(server, safari.page, safari.said);
  await picks(safari.page, PASSWORD);
  await hears(safari.page, /It's yours/);
  await pickedUp(app.page, true);
  await sleep(2500);
  ok("calm: on the recorder, nobody is taken away", /^\/rep/.test(at(app.page)) && (await stored(app.page))?.id === "sam", at(app.page));
  await wake(app.page, "/games", app.said, "main");
  await app.page.waitForURL(/\/signin/, { timeout: 20_000 }).catch(() => {});
  ok("calm: the next page they look at is where it goes on, and it comes back to it", at(app.page) === "/signin?next=%2Fgames", at(app.page));
  await app.context.close();
  await safari.context.close();
}

if (want("tab")) {
  const server = authServer(KEY);
  const web = await open(server, { who: { id: "sam" }, keep: RECORDED });
  await asks(web.page, web.said);
  ok("tab: on the web they are not told to come back", !/come back/.test(await says(web.page)));
  const second = await web.context.newPage();
  await opens(server, second, web.said);
  await picks(second, PASSWORD);
  ok("tab: picked in another tab of the same browser, it is theirs there", (await hears(second, /It's yours/)) && (await key(second).textContent()) === "On to Today");
  await pickedUp(web.page);
  ok("tab: and here, where it said to check the inbox", (await hears(web.page, /It's yours/)) && /Sign in with sam@example\.com on any (?:phone|device), and your recording is there\./.test(await says(web.page)), await says(web.page));
  await web.context.close();
}

if (want("again")) {
  const server = authServer(KEY);
  const web = await open(server, { who: { id: "sam" }, keep: RECORDED });
  await web.page.clock.install();
  await asks(web.page, web.said, "sam@exmaple.com");
  const again = web.page.getByRole("button", { name: /^Send it again/ });
  ok("again: the key that sends another is down for the first minute, and says how much is left", (await again.getAttribute("aria-disabled")) === "true" && /Send it again in (?:1:00|0:5\d)/.test(plain(await again.textContent())), await again.textContent());
  /* a typo, seen in the line about it */
  await web.page.getByRole("button", { name: "Change it" }).click();
  await hears(web.page, /What's your email/);
  await web.page.waitForTimeout(400);
  ok("again: the address pressed is back in its field", (await web.page.locator("#email").inputValue()) === "sam@exmaple.com");
  await web.page.locator("#email").fill(EMAIL);
  await web.page.locator("button[type=submit]").click();
  ok("again: put right inside the minute it cannot go yet, and is not said to have", (await hears(web.page, /Your last letter has only just gone/)) && server.letters.length === 1, await says(web.page));
  const send = web.page.locator("button[type=submit]");
  ok("again: the key says when it can", (await send.getAttribute("aria-disabled")) === "true" && /Send me the link in \d:\d\d/.test(plain(await send.textContent())), await send.textContent());
  server.ahead += 61_000;
  await web.page.clock.fastForward(61_000);
  await web.page.waitForTimeout(400);
  ok("again: it comes up by itself, and there is nothing left to say", (await send.getAttribute("aria-disabled")) === null && !/Your last letter/.test(await says(web.page)), await says(web.page));
  await send.click();
  ok("again: and it goes to the address as it is now", (await hears(web.page, /Check your inbox/)) && /sam@example\.com/.test(await says(web.page)) && server.letters.at(-1).to === EMAIL);
  server.ahead += 61_000;
  await web.page.clock.fastForward(61_000);
  await web.page.waitForTimeout(400);
  ok("again: a minute on, the key is up", (await again.getAttribute("aria-disabled")) === null && plain(await again.textContent()) === "Send it again");
  await again.click();
  ok("again: pressed, another goes, and only that one works", (await hears(web.page, /Sent again\. Only the newest one works\./)) && server.letters.length === 3 && server.letters.map((l) => l.spent).join() === "true,true,false", JSON.stringify(server.letters));
  ok("again: and its minute begins again", (await again.getAttribute("aria-disabled")) === "true");
  await web.context.close();
}

if (want("reload")) {
  const server = authServer(KEY);
  const web = await open(server, { who: { id: "sam" }, keep: RECORDED });
  await asks(web.page, web.said);
  await web.page.reload({ waitUntil: "domcontentloaded" });
  ok("reload: the tab let go while they were in Mail is still about the letter, with the address", (await hears(web.page, /Check your inbox/)) && /sam@example\.com/.test(await says(web.page)), await says(web.page));
  await press(web.page, "Back");
  ok("reload: and the arrow is still the field, with it typed in", (await hears(web.page, /What's your email/)) && (await web.page.locator("#email").inputValue().catch(() => "")) === EMAIL, await says(web.page));
  await wake(web.page, "/you", web.said, ".you-named");
  /* You sends it again from where it is (components/you/Who.tsx): to whom, and the same minute */
  ok("reload: You says whom the letter went to, and has the key that sends it again, on the same minute", /Open the link I sent to sam@example\.com/.test(await says(web.page)) && /^Send it again in \d:\d\d$/.test(plain(await web.page.getByRole("button", { name: /^Send it again/ }).textContent().catch(() => ""))), await says(web.page));
  await web.context.close();
}

if (want("forgot")) {
  const seen = {};
  for (const [who, email] of [["has", "tim@example.com"], ["has not", "nob@example.com"]]) {
    const server = authServer(KEY);
    server.users.set("tim", { id: "tim", email: "tim@example.com", is_anonymous: false, password: "x", providers: ["email"] });
    const web = await open(server);
    await web.page.clock.install();
    const steps = [];
    const note = async () => steps.push((await says(web.page)).replaceAll(email, "THEM").replace(/in \d:\d\d/, "in M:SS"));
    await wake(web.page, "/auth/forgot", web.said, "#email");
    await web.page.waitForTimeout(500);
    await web.page.locator("#email").fill(email);
    await web.page.locator("button[type=submit]").click();
    await hears(web.page, /Check your inbox/);
    await note();
    await press(web.page, "Back");
    await hears(web.page, /Forgot your password/);
    await web.page.waitForTimeout(400);
    await web.page.locator("button[type=submit]").click();
    await hears(web.page, /Check your inbox/, 6000);
    await note();
    /* and by a page that has forgotten it asked, which the server then turns away, if there is an account */
    await wake(web.page, "/auth/forgot", web.said, "#email");
    await web.page.waitForTimeout(500);
    await web.page.locator("#email").fill(email);
    await web.page.locator("button[type=submit]").click();
    await hears(web.page, /Check your inbox/, 6000);
    await note();
    server.ahead += 61_000;
    await web.page.clock.fastForward(61_000);
    await web.page.waitForTimeout(400);
    await press(web.page, "Send it again");
    await web.page.waitForTimeout(900);
    await note();
    seen[who] = steps;
    await web.context.close();
  }
  ok("forgot: the same words at every step, whether the address has an account or not", JSON.stringify(seen.has) === JSON.stringify(seen["has not"]), JSON.stringify(seen));
  ok("forgot: and every one of them is the letter's page", seen.has.length === 4 && seen.has.every((s) => /^Check your inbox/.test(s)) && /If it has an account, another is on its way/.test(seen.has[3]), JSON.stringify(seen.has));
}

if (want("unheard")) {
  const server = authServer(KEY);
  const web = await open(server, { who: { id: "sam" }, keep: RECORDED });
  await asks(web.page, web.said);
  const other = await open(server);
  /* the client reads who it is as it takes the session from the address; the page's own question is the one after */
  let asked = 0;
  await other.context.route("http://supabase.local/auth/v1/user", (route) => (route.request().method() === "GET" && ++asked >= 2 ? route.fulfill(json({ message: "upstream" }, 503)) : route.fallback()));
  await opens(server, other.page, other.said);
  ok("unheard: a good link is not called expired", (await hears(other.page, /Pick a password/)) && asked >= 2, `${await title(other.page)}, asked ${asked}`);
  await other.context.close();
  await web.context.close();

  for (const how of ["drop", 503]) {
    const s = authServer(KEY);
    const guest = await open(s, { who: { id: "sam" }, keep: RECORDED });
    await wake(guest.page, "/welcome/name?next=%2F", guest.said, "[data-look='put-your-name']");
    await guest.page.waitForTimeout(900);
    await press(guest.page, "Keep it");
    await guest.page.locator("[data-look='keep-it']").waitFor({ timeout: 15_000 });
    await guest.context.route("http://supabase.local/auth/v1/user", (route) => (how === "drop" ? route.abort() : route.fulfill(json({ message: "upstream" }, 503))));
    s.asked.length = 0;
    await press(guest.page, "Continue with Google");
    await sleep(1500);
    const went = s.asked.filter((a) => /authorize/.test(a));
    ok(`unheard: Google is linked to the guest, and never signed in to (${how})`, went.length > 0 && went[0] === "GET /user/identities/authorize" && !went.includes("GET /authorize"), went.join());
    await guest.context.close();
  }

  const s = authServer(KEY);
  const guest = await open(s, { who: { id: "sam" }, keep: RECORDED });
  await wake(guest.page, "/signup?next=%2F#email", guest.said, "#email");
  await guest.page.waitForTimeout(500);
  await guest.page.locator("#email").fill(EMAIL);
  s.quiet = "drop";
  await guest.context.setOffline(true);
  await guest.page.locator("button[type=submit]").click();
  ok("unheard: a send with no signal says so", await hears(guest.page, /You're offline\. Connect, then try again\./), await says(guest.page));
  /* one place changes, and all of it at once: the words under the field, and its rim with them */
  ok("unheard: under the field, whose rim is red with it and says so", await guest.page.evaluate(() => { const f = document.querySelector("#email"); return f.getAttribute("aria-invalid") === "true" && (f.getAttribute("aria-describedby") ?? "").split(" ").some((id) => /offline/.test(document.getElementById(id)?.textContent ?? "")); }));
  await guest.context.close();
}

for (const app of [true, false]) if (want(app ? "back-app" : "back-web")) {
  const signedOut = { "ethos.onboarding": WALK, "ethos.welcomed": now, "ethos.account": now, "ethos.spoke": now };
  const PEOPLE = [
    ["a guest with one recording", { who: { id: "sam" }, keep: RECORDED }, ["/signup?next=%2F", "/signup?next=%2F#email", "/signin?next=%2F"]],
    ["one who said Later", { who: { id: "sam" }, keep: { ...RECORDED, "ethos.first.later": now } }, ["/signup?next=%2F#email", "/signin?next=%2F"]],
    ["a stranger", {}, ["/signin", "/signup"]],
    ["a phone signed out of an account", { keep: signedOut }, ["/signin?next=%2F", "/signup"]],
    ["one that is under 16", { keep: { "ethos.under16": "1", "ethos.welcomed": now } }, ["/signup"]],
  ];
  for (const [name, over, pages] of PEOPLE) for (const path of pages) {
    const server = authServer(KEY);
    const b = await open(server, { ...over, app });
    await wake(b.page, path, b.said, "main button, main a");
    await b.page.waitForTimeout(700);
    const from = at(b.page);
    const arrow = await b.page.getByRole("button", { name: "Back", exact: true }).count();
    if (arrow) await b.page.getByRole("button", { name: "Back", exact: true }).click();
    await b.page.waitForFunction((was) => location.pathname !== was, from.split("?")[0], { timeout: 40_000 }).catch(() => {});
    /* long enough for the gate to have sent them back again */
    await sleep(1800);
    const to = at(b.page);
    ok(`back: ${name}, ${app ? "in the app" : "in Safari"}, on ${path}`, arrow === 1 && to.split("?")[0] !== from.split("?")[0], `${arrow ? "" : "no arrow; "}${to}`);
    await b.context.close();
  }
}

await browser.close();
console.log(failed ? `\n${failed} failed` : "\nall of it holds");
process.exit(failed ? 1 : 0);
