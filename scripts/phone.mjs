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

export async function phone(browser, { w = 393, h = 852, theme = "light", scale = 1.5, guest = false, fresh = false, reduce = false, desk = false, insets = true, set = {}, net = [] } = {}) {
  resetPlan();
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, isMobile: !desk, hasTouch: !desk, permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme, reducedMotion: reduce ? "reduce" : "no-preference", serviceWorkers: "block" });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/analyze", async (route) => { await sleep(600); await route.fulfill(json(analyzeBody)); });
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.route("**/api/billing/*", billingApiRoute);
  for (const [glob, how] of net) await context.route(glob, async (r) => { if (how === "off") return r.abort(); if (how === "slow") { await sleep(6000); return r.continue().catch(() => {}); } return r.fulfill({ status: Number(how), contentType: "application/json", body: JSON.stringify({ error: "peek" }) }); });
  await context.addInitScript(({ theme, session, guest, fresh, set, insets }) => {
    const put = (k, v) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); };
    if (!fresh) {
      put("ethos.welcomed", new Date().toISOString());
      put("ethos.onboarding", JSON.stringify({ answers: { ageBand: "19-22", goal: "work", pains: ["fillers", "blank"], level: "some", context: "meetings" }, step: 6, done: true, synced: true }));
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
