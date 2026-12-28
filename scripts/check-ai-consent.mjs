/**
 * The yes to the AI services, in a real browser (plan P2a, C4 and C11;
 * App Review 5.1.2(i) and 5.1.1(iv)).
 *
 * The server is mocked the way production answers: /api/analyze is 428
 * until the bearer token's own claims carry `user_metadata.ai_consent`
 * at the current version, /api/ai-consent says the same, and Supabase's
 * PUT /auth/v1/user and token refresh keep the account's metadata, so
 * Agree's write and refresh are what turn the 428 into a score. The
 * phone asks before it sends (lib/rep-outbox.ts), so the 428 is only what
 * stands behind it. The order of events is recorded in the page (the mic
 * opening, the sheet appearing), on the wire (every send to /api/analyze,
 * consented or not) and in the phone's own outbox.
 *
 *   1. A fresh account: Record, Stop, then the sheet over the scoring
 *      screen, which has made room for it from the first and does not say that
 *      it is sending, with the take safe on the phone and nothing of it sent;
 *      Agree sends that one, once, and it is scored.
 *   2. Not now: the take stays in the outbox and the page with it, which says that it
 *      is safe, what it needs, and has the way to it; Today says so too, and neither
 *      then nor on a later open is anything sent; Agree on the next take sends both.
 *   3. Hostile in the app with the mic unanswered: the mic is opened (and
 *      iOS asks) before the sheet; with the mic granted, the sheet at
 *      once; in a browser, the sheet at once and the mic left alone.
 *   4. Upload asks on entry, and Not now goes back to Games.
 *   5. Reload after Agree: no sheet.
 *   6. A stored recording that is only looked at asks for nothing. A word that may have a
 *      better one asks as it is pressed, once, in the gate, and says what that sends.
 *   7. The fixture server itself (local mode) asks for nothing, so every
 *      other gate's walk is unchanged.
 *
 * That the first run asks before they talk is held by scripts/check-onboarding.mjs, and a yes
 * said with no signal by scripts/check-in-transit.mjs (o).
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && npx next start -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3123 node scripts/check-ai-consent.mjs
 *   SHOTS=/tmp/consent node scripts/check-ai-consent.mjs   # the look loop's frames too
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import { mkdirSync } from "node:fs";
import { analyzeBody, json, seed, session as theirs, supabaseRoute } from "./look-fixtures.mjs";
/* an account that has never been asked */
const session = { ...theirs, user: { ...theirs.user, user_metadata: {} } };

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
const field = (buf, name) => {
  const m = new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`).exec(buf?.toString("latin1") ?? "");
  return m ? m[1] : null;
};

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});

/**
 * One phone. `mic`: what the Permissions API says before the mic is
 * opened ("prompt" until the first getUserMedia, as on a fresh install,
 * or "granted"). `mock: false` leaves /api/ai-consent and the routes to
 * the fixture server itself.
 */
async function open({ native = false, theme = "light", mic = "granted", size = [390, 844], mock = true } = {}) {
  const account = { meta: {}, writes: [], refreshes: 0 };
  const wire = [];
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme,
    serviceWorkers: "block", ...(native ? { userAgent: UA } : {}),
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  // The account's metadata, as GoTrue keeps it: written by updateUser, carried by the next token.
  await context.route("http://supabase.local/auth/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "OPTIONS") return route.fallback();
    const user = { ...session.user, user_metadata: { ...account.meta } };
    if (url.pathname.startsWith("/auth/v1/user")) {
      if (req.method() === "PUT") {
        const body = JSON.parse(req.postData() ?? "{}");
        account.writes.push(body.data ?? null);
        Object.assign(account.meta, body.data ?? {});
        for (const [k, v] of Object.entries(account.meta)) if (v === null) delete account.meta[k];
      }
      return route.fulfill(json({ ...session.user, user_metadata: { ...account.meta } }));
    }
    if (url.pathname.startsWith("/auth/v1/token")) {
      account.refreshes += 1;
      return route.fulfill(json({ ...session, access_token: tokenFor(account.meta, account.refreshes), refresh_token: `r${account.refreshes + 1}`, user }));
    }
    return route.fallback();
  });
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  if (mock) {
    await context.route("**/api/ai-consent", (route) =>
      route.fulfill(json({ required: true, consent: consented(route.request().headers()["authorization"]), version: VERSION }))
    );
    await context.route("**/api/analyze", async (route) => {
      const req = route.request();
      const yes = consented(req.headers()["authorization"]);
      wire.push({ route: "analyze", yes, at: Date.now(), clientId: field(req.postDataBuffer(), "clientId") });
      if (!yes) return route.fulfill(json({ error: "Ethos needs your yes before it scores this.", aiConsent: true, version: VERSION }, 428));
      await sleep(500);
      return route.fulfill(json(analyzeBody));
    });
    await context.route("**/api/words", (route) => {
      const yes = consented(route.request().headers()["authorization"]);
      wire.push({ route: "words", yes, at: Date.now() });
      return yes
        ? route.fulfill(json({ v: 2, verdict: "keep", replaces: "", alternatives: [], note: "A plain word says it exactly.", source: "model" }))
        : route.fulfill(json({ error: "Ethos needs your yes before it scores this.", aiConsent: true, version: VERSION }, 428));
    });
  }
  await context.addInitScript(seed, { theme, session });
  await context.addInitScript(
    ({ native, mic }) => {
      const css = document.createElement("style");
      css.textContent = "nextjs-portal{display:none!important}";
      document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
      window.__events = [];
      const note = (what) => window.__events.push({ what, at: performance.now() });
      // The mic as iOS answers it: "prompt" until it is first opened.
      let state = mic;
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: async (c) => {
          note(state === "prompt" ? "mic-prompt" : "mic");
          state = "granted";
          return real(c);
        },
      });
      const query = navigator.permissions?.query?.bind(navigator.permissions);
      if (navigator.permissions) {
        Object.defineProperty(navigator.permissions, "query", {
          configurable: true,
          value: async (d) => (d?.name === "microphone" ? { state, onchange: null } : query(d)),
        });
      }
      // The sheet's arrival, as the person sees it.
      new MutationObserver(() => {
        const up = !!document.querySelector("[data-ai-consent]");
        if (up && !window.__sheetUp) note("sheet");
        window.__sheetUp = up;
        // The page they stop on, as it first stands, and whatever it says until they are asked.
        const wait = document.querySelector("[data-scoring-wait]");
        if (wait && !window.__wait) window.__wait = { room: wait.hasAttribute("data-under"), sending: false };
        if (wait && !window.__asked && /Sending it/.test(wait.innerText)) window.__wait.sending = true;
        if (up) window.__asked = true;
      }).observe(document, { childList: true, subtree: true });
      if (native) {
        window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
        window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
      }
    },
    { native, mic }
  );
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, account, wire, errors };
}

/** A dev server that is compiling, or starting itself over, is asked again: what is held here is the app. */
async function visit(page, url) {
  for (let i = 0; ; i++) { try { return await page.goto(url); } catch (e) { if (i === 3) throw e; await sleep(4000); } }
}
const START = 'button[data-record="start"]';
const STOP = 'button[aria-label="Stop and score this recording"]';
/* the sheet, or whatever the question is asked in: its title is over it */
const SHEET = "[role=dialog]:has([data-ai-consent])";
const events = (page) => page.evaluate(() => window.__events.map((e) => e.what));
/** What the phone is holding: the key of each, and since when. Nothing where it cannot be read. */
const held = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open("ethos-outbox", 1);
        req.onsuccess = () => {
          try {
            const all = req.result.transaction("reps", "readonly").objectStore("reps").getAll();
            all.onsuccess = () => resolve(all.result.map((r) => ({ id: r.id, createdAt: r.createdAt })));
            all.onerror = () => resolve(null);
          } catch {
            resolve([]);
          }
        };
        req.onerror = () => resolve(null);
      })
  );
const outboxCount = async (page) => (await held(page))?.length ?? -1;

async function recordOne(page) {
  await visit(page, `${BASE}/rep?lesson=h4`);
  await page.waitForSelector(START, { timeout: 20000 });
  await sleep(600);
  await page.click(START, { force: true });
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(2600);
  /* how many times they are asked while they are still talking, which is never */
  const early = await page.locator(SHEET).count();
  await page.click(STOP, { force: true });
  return early;
}

/** A frame strip of the sheet's rise: 0, 80, 160, 240 and 400 ms after it is attached. */
async function strip(page, name) {
  if (!SHOTS) return;
  await page.waitForSelector(SHEET, { state: "attached", timeout: 15000 });
  const t0 = Date.now();
  for (const ms of [0, 80, 160, 240, 400]) {
    const wait = t0 + ms - Date.now();
    if (wait > 0) await sleep(wait);
    await page.screenshot({ path: `${SHOTS}${name}-rise-${String(ms).padStart(3, "0")}.png` });
  }
}

// ---- 1. a fresh account: Record, Stop, the sheet, Agree ----------------------
for (const theme of ["light", "dark"]) {
  const { context, page, account, wire, errors } = await open({ theme });
  const early = await recordOne(page);
  if (theme === "light") await strip(page, "recorder");
  await page.waitForSelector(SHEET, { timeout: 15000 });
  await sleep(500);
  const sheetText = await page.locator(SHEET).innerText();
  const ev = await events(page);
  const asked = (await held(page)) ?? [];
  const stood = await page.evaluate(() => window.__wait ?? null);
  ok(`${theme}: the page they stop on is in its place for the question from the first, and does not say that it is sending`, stood?.room === true && stood.sending === false, JSON.stringify(stood));
  ok(`${theme}: the sheet comes after Record and Stop, over the scoring screen, with the take safe on the phone`, early === 0 && ev.indexOf("sheet") > ev.findIndex((e) => e.startsWith("mic")) && asked.length === 1, `${ev.join(" > ")}, ${asked.length} held`);
  ok(`${theme}: it names both services and what each does, with Agree and Not now, and never says Allow`,
    /Before I score this/.test(sheetText) && /OpenAI gets your voice and turns it into words\./.test(sheetText) &&
      /Anthropic gets those words and your numbers and writes my feedback\./.test(sheetText) &&
      /Nothing goes until you agree\. Neither may use it to build their AI\. Privacy/.test(sheetText.replace(/\s+/g, " ")) && /Agree/.test(sheetText) && /Not now/.test(sheetText) && !/allow/i.test(sheetText),
    sheetText.replace(/\s+/g, " ").slice(0, 200));
  ok(`${theme}: nothing has gone before Agree, as it says, not even to be refused`, wire.length === 0 && account.writes.length === 0, `${wire.length} sends`);
  if (SHOTS) {
    for (const [w, hgt] of [[390, 844], [320, 568], [430, 932]]) {
      await page.setViewportSize({ width: w, height: hgt });
      await sleep(350);
      await page.screenshot({ path: `${SHOTS}recorder-sheet-${w}-${theme}.png` });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await sleep(300);
  }
  await page.click("[data-ai-consent-agree]");
  await page.waitForSelector(SHEET, { state: "detached", timeout: 10000 }).catch(() => {});
  await page.waitForFunction(() => /What made|What I counted|Demos/.test(document.querySelector("main")?.textContent ?? "") && !document.querySelector('[aria-label="Stop and score this recording"]'), null, { timeout: 15000 }).catch(() => {});
  await sleep(1500);
  const record = account.writes[0]?.ai_consent;
  ok(`${theme}: Agree writes the versioned record and refreshes the session`, record?.v === VERSION && !Number.isNaN(Date.parse(record?.at)) && account.refreshes >= 1, JSON.stringify(account.writes));
  ok(`${theme}: then that take goes up, once, and is scored`, wire.length === 1 && wire[0].yes && wire[0].clientId === asked[0]?.id && (await outboxCount(page)) === 0, JSON.stringify(wire));
  ok(`${theme}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 2. Not now keeps the take; the next Agree sends both --------------------
{
  const { context, page, wire, errors } = await open();
  await recordOne(page);
  await page.waitForSelector(SHEET, { timeout: 15000 });
  await sleep(400);
  const [first] = (await held(page)) ?? [];
  await page.click("[data-ai-consent-not-now]");
  await page.waitForSelector("main [data-take-outcome=consent]", { timeout: 10000 }).catch(() => {});
  await sleep(600);
  const kept = (await page.locator("main [data-take-outcome]").innerText()).replace(/\s+/g, " ").trim();
  ok("Not now stays with the recording: it is safe, what it needs, and the way to that", new URL(page.url()).pathname === "/rep" && /^Your 0:0\d is safe It needs your yes before it can go\. Read and agree$/.test(kept), `${page.url()} "${kept}"`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}recorder-kept-light.png` });
  await page.click("main .flow-bar .ico");
  await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 10000 }).catch(() => {});
  /* Today's own row says so, and nothing says it again over it */
  const row = page.locator("[data-row=waiting]");
  await row.waitFor({ timeout: 8000 }).catch(() => {});
  await sleep(1500);
  const line = (await row.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  ok("and Today's row says the recording is safe and needs their yes", new URL(page.url()).pathname === "/" && /is safe It needs your yes before it can go$/.test(line) && (await page.locator(".toast").count()) === 0, `${page.url()} "${line}"`);
  if (SHOTS) {
    await sleep(900);
    await page.screenshot({ path: `${SHOTS}today-kept-light.png` });
  }
  ok("the take stays in the outbox and nothing of it has been sent", !!first && (await outboxCount(page)) === 1 && wire.length === 0, `${await outboxCount(page)} held, ${wire.length} sends`);
  // They were told that nothing goes until they agree: nor does a later open send it, and it asks nothing.
  await page.reload();
  await sleep(4500);
  ok("a later open sends nothing and asks nothing: no sheet, the take still held", (await page.locator(SHEET).count()) === 0 && (await outboxCount(page)) === 1 && wire.length === 0, `${wire.length} sends`);
  // The kept take must be older than the flush's 20 seconds before Agree sends it.
  const age = Date.now() - first.createdAt;
  if (age < 21000) await sleep(21000 - age);
  await recordOne(page);
  await page.waitForSelector(SHEET, { timeout: 15000 });
  await sleep(400);
  await page.click("[data-ai-consent-agree]");
  await page.waitForFunction(() => true, null, { timeout: 100 });
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline && new Set(wire.filter((w) => w.yes).map((w) => w.clientId)).size < 2) await sleep(300);
  const sent = new Set(wire.filter((w) => w.yes).map((w) => w.clientId));
  ok("Agree on the next take sends both: the new one and the one kept", sent.size === 2 && sent.has(first.id), JSON.stringify([...sent]));
  await sleep(800);
  ok("and the outbox is empty after", (await outboxCount(page)) === 0, String(await outboxCount(page)));
  ok("no page errors", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 3. Hostile: iOS's mic prompt before the sheet, in the app ----------------
for (const theme of ["light", "dark"]) {
  const { context, page, errors } = await open({ native: true, mic: "prompt", theme });
  await visit(page, `${BASE}/hostile`);
  await page.waitForSelector(SHEET, { timeout: 15000 }).catch(() => {});
  await sleep(500);
  const ev = await events(page);
  const title = (await page.locator(SHEET).count()) ? await page.locator(`${SHEET} h2`).innerText() : "";
  ok(`${theme}: Hostile in the app, mic unanswered: iOS's prompt first, then the sheet`, ev[0] === "mic-prompt" && ev.indexOf("sheet") === 1 && title === "Before your first round", `${ev.join(" > ")} "${title}"`);
  if (SHOTS) {
    for (const [w, hgt] of [[390, 844], [320, 568], [430, 932]]) {
      await page.setViewportSize({ width: w, height: hgt });
      await sleep(350);
      await page.screenshot({ path: `${SHOTS}hostile-sheet-${w}-${theme}.png` });
    }
  }
  ok(`${theme}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  const { context, page } = await open({ native: true, mic: "granted" });
  await visit(page, `${BASE}/hostile`);
  await page.waitForSelector(SHEET, { timeout: 15000 }).catch(() => {});
  ok("Hostile in the app, mic already answered: the sheet at once, the mic left alone", JSON.stringify(await events(page)) === JSON.stringify(["sheet"]), (await events(page)).join(" > "));
  await context.close();
}
{
  const { context, page } = await open({ mic: "prompt" });
  await visit(page, `${BASE}/hostile`);
  await page.waitForSelector(SHEET, { timeout: 15000 }).catch(() => {});
  ok("Hostile in a browser: the sheet at once, the mic left alone (the browser asks at Record)", JSON.stringify(await events(page)) === JSON.stringify(["sheet"]), (await events(page)).join(" > "));
  await page.click("[data-ai-consent-not-now]");
  await page.waitForURL((u) => new URL(u).pathname === "/games", { timeout: 8000 }).catch(() => {});
  ok("Not now on Hostile goes back to Games", new URL(page.url()).pathname === "/games", page.url());
  await context.close();
}

// ---- 4 and 5. Upload asks on entry; Say it better's test; reload after Agree ---
{
  const { context, page, account } = await open();
  await visit(page, `${BASE}/upload`);
  await page.waitForSelector(SHEET, { timeout: 15000 }).catch(() => {});
  const title = (await page.locator(SHEET).count()) ? await page.locator(`${SHEET} h2`).innerText() : "";
  ok("Upload asks on entry", title === "Before I score this", title);
  await page.click("[data-ai-consent-not-now]");
  await page.waitForURL((u) => new URL(u).pathname === "/games", { timeout: 8000 }).catch(() => {});
  ok("Not now on Upload goes back to Games", new URL(page.url()).pathname === "/games", page.url());

  await visit(page, `${BASE}/say`);
  await sleep(2500);
  ok("Say it better's list asks for nothing", (await page.locator(SHEET).count()) === 0);
  await visit(page, `${BASE}/say/test`);
  await page.waitForSelector(SHEET, { timeout: 15000 }).catch(() => {});
  const sayTitle = (await page.locator(SHEET).count()) ? await page.locator(`${SHEET} h2`).innerText() : "";
  ok("Say it better's test asks on entry", sayTitle === "Before you say one", sayTitle);
  await page.click("[data-ai-consent-agree]");
  await page.waitForSelector(SHEET, { state: "detached", timeout: 10000 }).catch(() => {});
  ok("Agree there closes the sheet and stays on the test", new URL(page.url()).pathname === "/say/test" && account.writes.length === 1);
  /* The session as Supabase left it after Agree's refresh, kept across the
     reloads below (the fixtures' seed writes the first session on every load). */
  const kept = await page.evaluate(() => localStorage.getItem("sb-supabase-auth-token") ?? localStorage.getItem("sb-supabase.local-auth-token"));
  ok("the refreshed session on this phone carries the yes", /"ai_consent":\{"v":1/.test(kept ?? ""), (kept ?? "").slice(0, 80));
  await context.addInitScript((v) => {
    if (!v) return;
    localStorage.setItem("sb-supabase-auth-token", v);
    localStorage.setItem("sb-supabase.local-auth-token", v);
  }, kept);
  for (const path of ["/say/test", "/hostile", "/upload"]) {
    await visit(page, `${BASE}${path}`);
    await sleep(2500);
    ok(`after Agree, ${path} asks nothing, reloaded`, (await page.locator(SHEET).count()) === 0);
  }
  await context.close();
}

// ---- 6. a word in a stored recording: asked about when it is pressed, and never by the page --
{
  const { context, page, wire } = await open();
  await visit(page, `${BASE}/rep/rep-22`);
  const word = page.locator("main .words [data-better]");
  await word.first().waitFor({ timeout: 20000 }).catch(() => {});
  await sleep(3000);
  const lines = await word.count();
  const looked = () => wire.filter((w) => w.route === "words");
  ok("a stored recording that is only looked at asks for nothing, and sends none of its words", lines > 0 && (await page.locator(SHEET).count()) === 0 && looked().length === 0, `${lines} with a line, ${looked().length} looked up`);
  await word.first().click({ force: true });
  await page.waitForSelector(SHEET, { timeout: 10000 }).catch(() => {});
  await sleep(600);
  const asks = (await page.locator(SHEET).innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("a word that is pressed is asked about first: what it sends, to whom, and that it is the same yes", (await page.locator("[role=dialog]").count()) === 1 && /^Before I look this up To find a better one, Ethos sends this sentence to Anthropic\. The same yes lets me score you/.test(asks) && looked().every((w) => !w.yes), asks.slice(0, 200));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}word-sheet-light.png` });
  await page.click("[data-ai-consent-not-now]");
  await sleep(900);
  ok("Not now leaves the word as it was, with its line, and nothing up", (await page.locator("[role=dialog]").count()) === 0 && (await word.count()) === lines && new URL(page.url()).pathname === "/rep/rep-22", `${await word.count()} of ${lines}`);
  await word.first().click({ force: true });
  await page.waitForSelector("[data-ai-consent-agree]", { timeout: 10000 }).catch(() => {});
  await sleep(600);
  await page.click("[data-ai-consent-agree]");
  for (let i = 0; i < 40 && !looked().some((w) => w.yes); i++) await sleep(200);
  await sleep(1200);
  ok("Agree looks it up, and one that is right as it is has no line any more and no sheet", looked().filter((w) => w.yes).length === 1 && (await page.locator("[role=dialog]").count()) === 0 && (await word.count()) === lines - 1, `${looked().filter((w) => w.yes).length} looked up, ${await word.count()} of ${lines} with a line`);
  await context.close();
}

// ---- 7. the fixture server itself asks for nothing (local mode) ---------------
{
  const { context, page } = await open({ mock: false, native: true, mic: "prompt" });
  const res = await page.request.get(`${BASE}/api/ai-consent`);
  const body = await res.json().catch(() => null);
  ok("the fixture server (no service key) asks for nothing", res.ok() && body?.required === false, JSON.stringify(body));
  await visit(page, `${BASE}/hostile`);
  await sleep(3000);
  ok("so Hostile opens as it did, no sheet and no mic", (await page.locator(SHEET).count()) === 0 && (await events(page)).length === 0, (await events(page)).join(" > "));
  await context.close();
}

await browser.close();
console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
