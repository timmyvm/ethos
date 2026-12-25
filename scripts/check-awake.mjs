/**
 * A recording is protected, in a real browser (#440).
 *
 * Four promises: the screen is held awake from Record to the result and
 * let go after; a send that does not get through says when the next goes,
 * and the take is not lost for leaving by the cross ("Trying again in 2.";
 * the rest of it is scripts/check-in-transit.mjs's); a
 * blocked microphone on an iPhone that runs Ethos from its Home Screen
 * gets steps for a phone with no address bar; and Hostile has the same
 * page for it.
 *
 * The wake lock is counted, not felt: `navigator.wakeLock` is replaced
 * by a stub that records each request and release.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-awake.mjs
 *   SHOTS=docs/look/hig node scripts/check-awake.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import { mkdirSync } from "node:fs";
import { analyzeBody, json, seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/?$/, "/") : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
/** How /api/analyze answers each send, in order; the last one repeats. */
let script = ["ok"];
let sends = 0;

async function open({ iphone = false, micDenied = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", serviceWorkers: "block",
    ...(iphone ? { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.3 Mobile/15E148 Safari/604.1" } : {}),
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.route("**/api/analyze", async (route) => {
    const how = script[Math.min(sends, script.length - 1)];
    sends += 1;
    await sleep(900);
    if (how === "502") return route.fulfill(json({ error: null }, 502));
    return route.fulfill(json(analyzeBody));
  });
  await context.addInitScript(seed, { theme: "light", session });
  await context.addInitScript(({ iphone, micDenied }) => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
    // The wake lock, counted.
    window.__awake = { asked: 0, released: 0, held: 0 };
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request: async () => {
          window.__awake.asked += 1;
          window.__awake.held += 1;
          return { release: async () => { window.__awake.released += 1; window.__awake.held -= 1; } };
        },
      },
    });
    if (iphone) Object.defineProperty(navigator, "standalone", { configurable: true, value: true });
    if (micDenied) {
      const deny = async () => { throw new DOMException("Permission denied", "NotAllowedError"); };
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: deny });
    }
  }, { iphone, micDenied });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 160)));
  return { context, page };
}
const awake = (page) => page.evaluate(() => ({ ...window.__awake }));
const START = 'button[data-record="start"]';
const STOP = 'button[data-record="stop"]';

// ---- 1. awake from Record to the result -------------------------------------
{
  script = ["ok"]; sends = 0;
  const { context, page } = await open();
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(START, { timeout: 20000 });
  await sleep(700);
  ok("nothing is held before Record", (await awake(page)).held === 0);
  await page.click(START, { force: true });
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(2800);
  let a = await awake(page);
  ok("the screen is held awake while the take is spoken", a.asked >= 1 && a.held === 1, JSON.stringify(a));
  await page.click(STOP, { force: true });
  await sleep(400);
  a = await awake(page);
  ok("and still held while it is scored", a.held === 1, JSON.stringify(a));
  await page.waitForFunction(() => window.__awake.held === 0, null, { timeout: 15000 }).catch(() => {});
  a = await awake(page);
  const scored = sends === 1 && (await page.evaluate(() => !/didn't score/.test(document.querySelector("main")?.textContent ?? "")));
  ok("and let go once the result is on screen", a.held === 0 && a.released === a.asked && scored, `${JSON.stringify(a)}, ${sends} send`);
  await context.close();
}

// ---- 2. a stalled send has a way off, and leaving loses nothing --------------
{
  script = ["502", "502", "ok"]; sends = 0;
  const { context, page } = await open();
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(START, { timeout: 20000 });
  await sleep(600);
  await page.click(START, { force: true });
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(2800);
  await page.click(STOP, { force: true });
  // The way out is the cross, on it from the first second: the phone has the take, so nothing is lost by it.
  await sleep(500);
  const cross = page.locator("main .flow-bar .ico");
  ok("the way out is there from the start, and says where it goes", /^Back to \S/.test((await cross.getAttribute("aria-label").catch(() => "")) ?? ""), await cross.getAttribute("aria-label").catch(() => "none"));
  await page.waitForSelector("[data-in-transit]", { timeout: 15000 });
  await sleep(500);
  const said = await page.evaluate(() => ["h1", ".wait-says"].map((q) => document.querySelector(`main [data-in-transit] ${q}`)?.innerText.replace(/’/g, "'").replace(/\s+/g, " ").trim()).join(" | "));
  ok("a try that failed says it is safe, whose trouble it is, and when the next one goes", /^Your 0:0\d is safe \| (My end is having trouble|That didn't go through)\. Trying again in \d+\. Try now$/.test(said), said);
  const box = await cross.boundingBox();
  ok("and the cross is as big as a thumb", !!box && box.width >= 44 && box.height >= 44, JSON.stringify(box));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}scoring-stalled-after-light.png` });
  await cross.click();
  /* that it leaves, not how fast: a dev server can take ten seconds to build Today */
  await page.waitForURL((u) => new URL(u).pathname !== "/rep", { timeout: 30000 }).catch(() => {});
  ok("it leaves the screen", new URL(page.url()).pathname !== "/rep", page.url());
  // The take keeps sending behind the screen that was left.
  await sleep(12000);
  ok("and the take is still sent after leaving", sends >= 3, `${sends} sends`);
  await context.close();
}

// ---- 3. a blocked mic on an installed iPhone ----------------------------------
{
  const { context, page } = await open({ iphone: true, micDenied: true });
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(START, { timeout: 20000 });
  await sleep(600);
  await page.click(START, { force: true });
  await page.waitForSelector("main ol li", { timeout: 10000 }).catch(() => {});
  const steps = await page.evaluate(() => [...document.querySelectorAll("main ol li")].map((li) => li.textContent.replace(/^\d+/, "").trim()));
  ok("an installed iPhone is told to open Ethos again", steps.length >= 3 && /Close Ethos/.test(steps[0]) && steps.some((s) => /Tap Allow/.test(s)), steps.join(" | "));
  ok("and never sent to an address bar it does not have", !steps.some((s) => /address bar|aA|Website Settings/.test(s)));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}mic-blocked-installed-after-light.png` });
  await context.close();
}
{
  const { context, page } = await open({ micDenied: true });
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(START, { timeout: 20000 });
  await sleep(600);
  await page.click(START, { force: true });
  await page.waitForSelector("main ol li", { timeout: 10000 }).catch(() => {});
  const steps = await page.evaluate(() => [...document.querySelectorAll("main ol li")].map((li) => li.textContent));
  ok("a browser tab keeps its own browser's steps", steps.length >= 3 && !steps.some((s) => /Close Ethos/.test(s)), steps.join(" | ").slice(0, 120));
  await context.close();
}

// ---- 4. Hostile has the same page for it ------------------------------------------
const takeASide = async (page) => { await page.goto(`${BASE}/hostile`); await page.locator('main [data-pair="a"]').click({ timeout: 30000 }); await page.waitForSelector(`${START}:not([aria-disabled])`, { timeout: 10000 }); };
{
  const { context, page } = await open({ iphone: true, micDenied: true });
  await takeASide(page);
  await page.click(START, { force: true });
  const there = await page.waitForSelector("main [data-mic-blocked]", { timeout: 10000 }).then(() => true, () => false);
  const state = await page.evaluate(() => ({
    title: document.querySelector("main h1")?.textContent ?? "",
    again: [...document.querySelectorAll("main .key")].filter((b) => /Try again/.test(b.textContent)).length,
    record: document.querySelectorAll('main button[data-record="start"]:not([aria-disabled])').length,
  }));
  ok("Hostile says that the mic is blocked, on the page the whole app has for it", there && state.title === "The mic is blocked", JSON.stringify(state));
  ok("and the key is the check: there is no microphone beside it that cannot be pressed", state.again === 1 && state.record === 0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}hostile-mic-blocked-after-light.png` });
  await context.close();
}

// ---- 5. a round of Hostile is awake from the first word to the verdict ------------
{
  const { context, page } = await open();
  let let_ = null;
  const dimension = { score: 74, citedMoment: "“I think so” held.", improve: "Say it once more." };
  await context.route("**/api/hostile", async (route) => {
    const verdict = /name="phase"\r\n\r\nverdict/.test(route.request().postData() ?? "");
    await new Promise((go) => { let_ = go; });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(verdict ? { verdict: { held: dimension, answered: dimension, composed: dimension, coachLine: "You held it." } } : { transcript: "I think so, and here is why.", fillersPerMin: 1, midSentencePauses: 0, wordCount: 30, question: count++ < 2 ? { question: "Says who, exactly?", quoted: "I think so" } : null }) });
  });
  let count = 0;
  const answer = async () => { while (!let_) await sleep(50); const go = let_; let_ = null; go(); };
  await takeASide(page);
  ok("Hostile: nothing is held while they choose a side", (await awake(page)).held === 0);
  for (const turn of ["the opening", "the first answer", "the second answer"]) {
    await page.click(START, { force: true });
    await page.waitForSelector(STOP, { timeout: 15000 });
    await sleep(2200);
    ok(`Hostile: held while they talk, ${turn}`, (await awake(page)).held === 1);
    await page.click(STOP, { force: true });
    await page.waitForSelector('main .hq[data-at="thinks"]', { timeout: 10000 });
    await sleep(300);
    ok(`Hostile: and while he thinks about ${turn}`, (await awake(page)).held === 1);
    await answer();
    if (turn === "the second answer") break;
    await page.waitForSelector(`${START}:not([aria-disabled])`, { timeout: 15000 });
    await sleep(600);
    ok(`Hostile: and while his question waits, after ${turn}`, (await awake(page)).held === 1);
  }
  await page.waitForFunction(() => /Weighing it up/.test(document.querySelector("main .hq-title")?.textContent ?? ""), null, { timeout: 15000 });
  await answer();
  await page.waitForSelector("[data-verdict]", { timeout: 20000 });
  await sleep(400);
  const a = await awake(page);
  ok("Hostile: and let go with the verdict", a.held === 0 && a.released === a.asked, JSON.stringify(a));
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass);
console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
process.exit(failed.length ? 1 : 0);
