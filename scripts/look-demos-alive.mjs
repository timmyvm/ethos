/**
 * The camera for Demos alive (#531): his lids shut on the name question,
 * his mouth mid-word while he says his line, and his ears on the
 * recording screen, at rest and lifted by the fake microphone's tone.
 *
 *   node scripts/look-demos-alive.mjs      docs/look/demos-alive/*.png
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
import { supabaseRoute, json, session, analyzeBody } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const OUT = process.env.LOOK_OUT ?? new URL("../docs/look/demos-alive/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  permissions: ["microphone"], colorScheme: "light", serviceWorkers: "block",
});
await context.route("http://supabase.local/**", supabaseRoute);
await context.route("**/api/analyze", (route) => route.fulfill(json(analyzeBody)));
await context.addInitScript(() => {
  const css = document.createElement("style");
  css.textContent = "nextjs-portal{display:none!important}";
  document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
});
const page = await context.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 160)));
const art = async (sel, name) => {
  const box = await page.locator(sel).first().boundingBox();
  await page.screenshot({ path: `${OUT}${name}.png`, clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 } });
  console.log("shot ", name);
};

// 1. The name question, a first run: he talks his line, then the lids.
await page.goto(`${BASE}/welcome`);
await page.getByRole("button", { name: "Not now" }).click();
await page.waitForSelector("main .demos-mouth", { state: "attached" });
for (const ms of [0, 60, 120, 180]) {
  await art("main .demos-loop", `talk-${String(ms).padStart(3, "0")}`);
  await sleep(45);
}
await sleep(1500);
await page.addStyleTag({ content: ".demos-lid{animation:none!important;transform:scaleY(1)!important}" });
await art("main .demos-loop", "lids-shut");

// 2. The recording screen: the ears at rest, then lifted by the tone. A
// context of its own: a page still open in this one reads as a crash to
// the next, which then draws lite, and lite stills the ears (#412).
await page.close();
const recContext = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  permissions: ["microphone"], colorScheme: "light", serviceWorkers: "block",
});
await recContext.route("http://supabase.local/**", supabaseRoute);
await recContext.route("**/api/analyze", (route) => route.fulfill(json(analyzeBody)));
await recContext.addInitScript((session) => {
  localStorage.setItem("ethos.welcomed", new Date().toISOString());
  localStorage.setItem("ethos.prefs", JSON.stringify({ theme: "light", reducedMotion: false, skipIntros: true, haptics: false }));
  localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: { name: "Tim" }, step: 6, done: true, synced: true }));
  localStorage.setItem("sb-supabase-auth-token", JSON.stringify(session));
  localStorage.setItem("sb-supabase.local-auth-token", JSON.stringify(session));
}, session);
const rec = await recContext.newPage();
rec.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 160)));
await rec.goto(`${BASE}/rep?lesson=h4`);
await rec.waitForSelector('button[data-record="start"]');
await rec.click('button[data-record="start"]', { force: true });
await rec.waitForSelector(".demos-hears img");
const ears = async (name) => {
  const box = await rec.locator(".demos-hears").boundingBox();
  await rec.screenshot({ path: `${OUT}${name}.png`, clip: { x: box.x - 30, y: box.y - 20, width: box.width + 60, height: box.height + 30 } });
  const frame = await rec.$$eval(".demos-hears img", (els) => els.filter((e) => /ears-/.test(e.src)).findIndex((e) => e.style.visibility === "visible"));
  console.log("shot ", name, "ear frame", frame);
};
await sleep(400);
for (let i = 0; i < 8; i++) {
  await ears(`ears-${i}`);
  await sleep(130);
}
await browser.close();
console.log(`done → ${OUT}`);
