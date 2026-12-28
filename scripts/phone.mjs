/**
 * A phone to look at the app on, for scripts/peek.mjs and scripts/check-press.mjs:
 * the person in look-fixtures.mjs signed in, the database mocked, an iPhone's
 * safe areas, and everything the page complained about in `said`.
 */
import { analyzeBody, billingApiRoute, json, resetPlan, session, supabaseRoute } from "./look-fixtures.mjs";

export const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const playwright = () => import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
export const LAUNCH = { args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] };

export async function phone(browser, { w = 393, h = 852, theme = "light", scale = 1.5, guest = false, fresh = false, reduce = false, desk = false, insets = true, set = {}, net = [], ua = undefined, mic = true, worker = false } = {}) {
  resetPlan();
  /* Production CSP refuses eval, which Playwright's waitForFunction uses. The test browser may still read the page; the app's headers stay as they are. */
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, isMobile: !desk, hasTouch: !desk, permissions: mic ? ["microphone"] : [], ...(ua ? { userAgent: ua } : null), locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme, reducedMotion: reduce ? "reduce" : "no-preference", serviceWorkers: worker ? "allow" : "block", bypassCSP: true });
  await context.route("http://supabase.local/**", supabaseRoute);
  /* Vercel's own script, which only a deployment has: a build served from here answers 404 for it, and that says nothing about the page */
  await context.route("**/_vercel/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await context.route("**/api/analyze", async (route) => { await sleep(600); await route.fulfill(json(analyzeBody)); });
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.route("**/api/billing/*", billingApiRoute);
  for (const [glob, how] of net) await context.route(glob, async (r) => { if (how === "off") return r.abort(); if (how === "slow") { await sleep(6000); return r.continue().catch(() => {}); } return r.fulfill({ status: Number(how), contentType: "application/json", body: JSON.stringify({ error: "peek" }) }); });
  await context.addInitScript(({ theme, session, guest, fresh, set, insets }) => {
    const put = (k, v) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); };
    if (!fresh) {
      put("ethos.welcomed", new Date().toISOString());
      put("ethos.onboarding", JSON.stringify({ answers: { ageBand: "u18", goal: "sharper", pains: ["fillers"], level: "some" }, step: 14, done: true, start: "easy", synced: true, walk: 4 }));
      put("ethos.gates.rep1", new Date().toISOString()); put("ethos.gates.streak", new Date().toISOString());
    }
    put("ethos.prefs", JSON.stringify({ theme, reducedMotion: false, pose: "pose_speaking", skipIntros: true, haptics: false }));
    if (!guest && !fresh) { put("sb-supabase-auth-token", JSON.stringify(session)); put("sb-supabase.local-auth-token", JSON.stringify(session)); }
    for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v);
    document.addEventListener("DOMContentLoaded", () => {
      const css = document.createElement("style");
      /* env() cannot be set from outside, so the insets are the kit's own two hooks */
      css.textContent = `nextjs-portal{display:none!important}${insets ? "html{--head:59px;--foot:34px}" : ""}`;
      document.head.appendChild(css);
    });
  }, { theme, session, guest, fresh, set, insets: insets && !desk && h >= 780 });
  const page = await context.newPage();
  const said = [];
  page.on("pageerror", (e) => said.push(`THREW ${e.message.slice(0, 220)}`));
  page.on("console", (m) => { if (m.type() === "error" && !/supabase\.local|Download the React|favicon|Failed to load resource/.test(m.text())) said.push(`SAID ${m.text().slice(0, 220)}`); });
  page.on("response", (r) => { if (r.status() >= 400 && !/supabase\.local/.test(r.url())) said.push(`HTTP ${r.status()} ${r.url()}`); });
  return { context, page, said };
}

export async function open(page, path, said = []) {
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelectorAll(".skeleton").length === 0, null, { timeout: 9000 }).catch(() => said.push("still loading after 9 s"));
  await page.evaluate(() => document.fonts.ready);
}

/**
 * `open`, and then until the page has woken up: React holds its first element, and `ready` is there where
 * there is something to wait for. Under load the dev server now and then hands over a script cut short, or a
 * page it has not made yet, and those never wake: they are opened again. False when it never did.
 */
export async function wake(page, path, said = [], ready = null) {
  for (let go = 1; go <= 4; go++) {
    await open(page, path, said).catch(() => {});
    if (await awake(page, ready)) return true;
    await sleep(1500 * go);
  }
  return false;
}
const awake = (page, ready = null) => page.waitForFunction((ready) => { const m = document.querySelector("main"); return !!m && Object.keys(m).some((k) => k.startsWith("__react")) && !m.innerText.includes("This page never said a word") && (!ready || !!document.querySelector(ready)); }, ready, { timeout: 12000 }).then(() => true, () => false);

/** The same patience for a check that opens its pages itself, with `page.goto`: a page of ours that never woke is opened again. */
export function patient(page) {
  const goto = page.goto.bind(page);
  page.goto = async (url, how) => {
    for (let go = 1; ; go++) {
      const last = go === 4;
      const r = await goto(url, how).catch((e) => { if (last) throw e; return null; });
      if (last || !String(url).startsWith("http://localhost") || (await awake(page))) return r;
      await sleep(1500 * go);
    }
  };
  return page;
}

/** The page that is open, on another phone or in the other theme, without opening it again: its size, its colours, and the notch and home bar of a phone that size. */
export async function dress(page, [w, h], theme) {
  await page.setViewportSize({ width: w, height: h });
  await page.emulateMedia({ colorScheme: theme });
  await page.evaluate(([t, tall]) => { const html = document.documentElement; html.setAttribute("data-theme", t); html.style.setProperty("--head", tall ? "59px" : "0px"); html.style.setProperty("--foot", tall ? "34px" : "0px"); }, [theme, h >= 780]);
}

/**
 * What a browser says about its notifications, for a page to be opened with (`context.addInitScript(browserRings, o)`):
 * perm "default", "granted" or "denied"; answer, what the phone's own prompt gives back ("hang" never does); home, running
 * from the Home Screen; tab, an iPhone's Safari tab, which has none; held, it is subscribed already; hour, the one kept.
 */
export function browserRings(o) {
  /* the server's key, which only a real deployment has: the page reads it off process.env */
  window.process = { env: { NEXT_PUBLIC_VAPID_PUBLIC_KEY: "BLookBLookBLookBLook" } };
  if (o.hour != null) { const p = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}"); localStorage.setItem("ethos.prefs", JSON.stringify({ ...p, reminderHour: o.hour })); }
  if (o.held) localStorage.setItem("ethos.push.ack", JSON.stringify({ endpoint: "https://push.look/phone", hour: o.hour, tz: "Australia/Melbourne" }));
  if (o.home) { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false } : mm(q)); }
  if (o.tab) { delete window.Notification; delete window.PushManager; return; }
  if (!o.perm) return;
  let perm = o.perm;
  Object.defineProperty(Notification, "permission", { get: () => perm, configurable: true });
  const ask = () => (o.answer === "hang" ? new Promise(() => {}) : Promise.resolve((perm = perm === "default" ? (o.answer ?? "default") : perm)));
  Notification.requestPermission = ask;
  const sub = { endpoint: "https://push.look/phone", toJSON: () => ({ endpoint: "https://push.look/phone", keys: { p256dh: "k", auth: "a" } }), unsubscribe: async () => true };
  let held = !!o.held;
  const reg = { pushManager: { subscribe: async () => { if ((await ask()) !== "granted") throw new DOMException("no", "NotAllowedError"); held = true; return sub; }, getSubscription: async () => (held ? sub : null) }, getNotifications: async () => [], showNotification: async () => {} };
  try { Object.defineProperty(navigator.serviceWorker, "ready", { get: () => Promise.resolve(reg), configurable: true }); navigator.serviceWorker.register = async () => reg; } catch {}
}
export const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1";
export const INSTAGRAM = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 361.0.0.32.92";

/** Pictures side by side, to look at all at once. `shots` are { file, name }. */
export async function sheet(browser, shots, out, cols = Math.min(6, shots.length)) {
  const { readFileSync } = await import("node:fs");
  const page = await browser.newPage({ viewport: { width: cols * 330 + 16, height: 900 }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${shots.map((s) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(s.file).toString("base64")}"><figcaption style="padding:4px 0">${s.name}</figcaption></figure>`).join("")}`);
  await sleep(150);
  await page.screenshot({ path: out, fullPage: true });
  await page.close();
}

/** Until the server is there again: a dev server that has run out of memory starts itself over, and a page asked for meanwhile is an error that says nothing about the app. */
export async function answering(path = "/") {
  for (let i = 0; i < 40; i++) { await sleep(3000); if (await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.ok, () => false)) return; }
}
