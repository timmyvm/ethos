/**
 * A recording kept (#551), walked the way a person meets it: Today's
 * Start, 32 seconds of the fake mic, the screen left with the header's
 * back mid-take, Today's row "Recording kept", its tap, and the take
 * scored on its glance. Also: a take left at 8 seconds is not kept (the
 * cut is KEEP_FROM_S, 10 since the premium-states plan, L1-18).
 *
 *   NEXT_DIST_DIR=.next-glance NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *     NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3661
 *   LOOK_BASE=http://localhost:3661 PLAYWRIGHT_MODULE=... node scripts/look-kept.mjs [tag]
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
import * as F from "./look-fixtures.mjs";

const TAG = process.argv[2] ?? "after";
const BASE = process.env.LOOK_BASE ?? "http://localhost:3661";
const OUT = `${process.env.LOOK_OUT ?? "docs/look/kept"}/`;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = (process.env.LOOK_SIZES ?? "390x844-light,375x667-dark").split(",").map((s) => {
  const [wh, theme] = s.split("-");
  const [w, h] = wh.split("x").map(Number);
  return { name: s, w, h, theme };
});

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});
let fails = 0;
const fail = (m) => {
  fails++;
  console.log(`FAIL  ${m}`);
};

async function walk(size, holdS) {
  const context = await browser.newContext({
    viewport: { width: size.w, height: size.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: size.theme, serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", F.supabaseRoute);
  let scored = 0;
  await context.route("**/api/analyze", async (route) => {
    scored++;
    await sleep(800);
    await route.fulfill(F.json(F.analyzeBody));
  });
  await context.route("**/api/push", (r) => r.fulfill(F.json({ ok: true })));
  await context.route("**/api/tester/collect", F.collectRoute);
  await context.addInitScript(F.seed, { theme: size.theme, session: F.session, pose: F.POSE_PREF });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 160)));

  await page.goto(`${BASE}/`);
  await page.waitForSelector("main .arrive", { timeout: 30000 });
  await sleep(800);
  await page.locator('main a[href^="/rep"], main button:has-text("Start")').first().click();
  await page.waitForSelector('button[data-record="start"]', { timeout: 30000 });
  await sleep(900);
  await page.click('button[data-record="start"]', { force: true });
  await page.waitForSelector('button[aria-label="Stop and score this recording"]', { timeout: 20000 });
  await sleep(holdS * 1000);
  /* Left mid-take, as a person leaves: the browser's back. */
  await page.goBack();
  await page.waitForSelector("main .arrive", { timeout: 30000 });
  await sleep(1800);
  const row = page.locator('main a[data-mode="kept"]');
  const shown = await row.count();
  if (process.env.LOOK_DEBUG) {
    const store = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const req = indexedDB.open("ethos-kept", 1);
          req.onsuccess = () => {
            try {
              const all = req.result.transaction("takes", "readonly").objectStore("takes").getAll();
              all.onsuccess = () => resolve(all.result.map((t) => ({ keptOn: t.keptOn, seconds: t.seconds, createdAt: t.rep.createdAt, size: t.rep.audio.size })));
            } catch (e) {
              resolve(String(e));
            }
          };
          req.onerror = () => resolve("open failed");
        })
    );
    console.log("kept store:", JSON.stringify(store), "now", Date.now());
  }
  const at = `${size.name} ${holdS}s`;
  if (holdS < 10) {
    if (shown) fail(`${at}: a take left at ${holdS}s was kept`);
    else console.log(`${at}: not kept, as it should be`);
    await context.close();
    return;
  }
  if (!shown) {
    fail(`${at}: no "Recording kept" row on Today`);
    await page.screenshot({ path: `${OUT}${TAG}-${size.name}-today-missing.png`, fullPage: true });
    await context.close();
    return;
  }
  const words = (await row.innerText()).replace(/\s+/g, " ").trim();
  console.log(`${at}: row "${words}"`);
  await row.scrollIntoViewIfNeeded();
  await sleep(300);
  await page.screenshot({ path: `${OUT}${TAG}-${size.name}-today.png`, fullPage: true });
  if (scored !== 0) fail(`${at}: the kept take was sent before its tap`);
  await row.click();
  const landed = await page.waitForSelector("main .arrive-x", { timeout: 30000 }).then(() => true, () => false);
  if (!landed) {
    fail(`${at}: the tap never reached the take's glance (${scored} sent)`);
    await page.screenshot({ path: `${OUT}${TAG}-${size.name}-stuck.png` });
    console.log("at", page.url());
    await context.close();
    return;
  }
  await sleep(2500);
  await page.screenshot({ path: `${OUT}${TAG}-${size.name}-scored.png` });
  if (scored !== 1) fail(`${at}: the tap sent ${scored} take(s), not one`);
  /* Back on Today the row is gone: the take was scored. */
  await page.goto(`${BASE}/`);
  await page.waitForSelector("main .arrive", { timeout: 30000 });
  await sleep(1500);
  if (await page.locator('main a[data-mode="kept"]').count()) fail(`${at}: the row stayed after its take was scored`);
  else console.log(`${at}: scored, and the row is gone`);
  await context.close();
}

for (const size of SIZES) await walk(size, 32);
await walk(SIZES[0], 8);
await browser.close();
console.log(fails ? `\n${TAG}: ${fails} failure(s)` : `\n${TAG}: every check passed`);
process.exit(fails ? 1 : 0);
