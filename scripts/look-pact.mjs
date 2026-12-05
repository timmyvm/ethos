/**
 * The camera for the pact (#528): the plan, its tap, the pact waiting,
 * part made by one shake and by three, sinking back while still, and
 * made (#553: the oval swells smoothly and sinks back). The shakes are real
 * `devicemotion` events, so the detector (lib/shake.ts) is what grows
 * the oval; the last stretch is a press and hold, the laptop's way.
 *
 *   node scripts/look-pact.mjs after       docs/look/pact/<shot>-after-{light,dark}.png
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
import { supabaseRoute } from "./look-fixtures.mjs";

const [, , TAG = "after"] = process.argv;
const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const OUT = process.env.LOOK_OUT ?? new URL("../docs/look/pact/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
for (const theme of ["light", "dark"]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    colorScheme: theme, serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.addInitScript((t) => {
    localStorage.setItem("ethos.prefs", JSON.stringify({ theme: t, reducedMotion: false, haptics: false }));
    localStorage.setItem("ethos.welcomed", new Date().toISOString());
    // A finished walk opens on its plan.
    localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: { name: "Tim" }, step: 6, done: true, walk: 3 }));
  }, theme);
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 140)));
  const shot = async (name, settle = 500) => {
    await sleep(settle);
    await page.screenshot({ path: `${OUT}${name}-${TAG}-${theme}.png` });
    console.log(`shot  ${name}-${TAG}-${theme}`);
  };

  await page.goto(`${BASE}/welcome`);
  await page.waitForSelector("text=Your first month");
  await shot("plan", 900);
  await page.getByRole("button", { name: /^(Next|Start)$/ }).click();
  await page.waitForSelector('[role="dialog"][aria-label="Shake to promise"]');
  await shot("pact-ask");

  const shake = (n) =>
    page.evaluate(async (n) => {
      for (let i = 0; i < n * 2; i++) {
        const x = i % 2 ? 0 : 22;
        window.dispatchEvent(new DeviceMotionEvent("devicemotion", { accelerationIncludingGravity: { x, y: 9.8, z: 0 } }));
        await new Promise((r) => setTimeout(r, 130));
      }
    }, n);
  await shake(1);
  await shot("pact-shake1", 350);
  await shake(2);
  await shot("pact-shaken", 350);
  // Still for a second and a half: the oval sinks back, smoothly.
  await shot("pact-sinking", 1500);

  if (theme === "light") {
    // The shake that makes the promise, as a strip: 0, 80, 160, 240 and
    // 400ms after it. One jolt at a time until the promise stands past 0.85.
    const jolt = (x) =>
      page.evaluate((x) => {
        window.dispatchEvent(new DeviceMotionEvent("devicemotion", { accelerationIncludingGravity: { x, y: 9.8, z: 0 } }));
      }, x);
    let x = 22;
    for (let i = 0; i < 20; i++) {
      const disc = Number(await page.getAttribute("[data-pact-disc]", "data-pact-disc"));
      if (disc >= 6 / 7 - 0.01) break;
      await jolt(x);
      x = x ? 0 : 22;
      await sleep(160);
    }
    // At once: the promise drains while the phone is still.
    const t0 = Date.now();
    await jolt(x);
    for (const ms of [0, 80, 160, 240, 400]) {
      await sleep(Math.max(0, ms - (Date.now() - t0)));
      await page.screenshot({ path: `${OUT}strip-${String(ms).padStart(3, "0")}.png` });
    }
  } else {
    await page.mouse.move(195, 600);
    await page.mouse.down();
    await sleep(1800);
    await page.mouse.up();
  }
  await page.waitForSelector("text=You promised");
  await shot("pact-done", 700);
  await context.close();
}
await browser.close();
console.log(`done → ${OUT}`);
