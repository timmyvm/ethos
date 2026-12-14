/**
 * The iPhone app's screens, as the app's web view would draw them
 * (DECISIONS #570): Chromium at 390x844 with the shell's user agent and a
 * stand-in for the bridge it injects (`window.Capacitor` and WebKit's
 * message handler, with no plugin behind it), against the look fixtures. Shoots, light and dark:
 * Settings, Notifications, Help with the reminder answer open, the mic
 * help card's steps, and the offline page (native/www/index.html, served
 * from disk). Also checks, in the same browser, that the stand-in turns
 * the app's branches on and that a plain browser keeps the web's.
 *
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3123 node scripts/look-native.mjs [out dir]
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { seed, session, supabaseRoute, json } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const OUT = process.argv[2] ?? "docs/native/look";
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

async function open(theme, native) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme, serviceWorkers: "block",
    ...(native ? { userAgent: UA } : {}),
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.addInitScript(seed, { theme, session });
  if (native) {
    await context.addInitScript(() => {
      // What the shell injects before the page's first script.
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
    });
  }
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, errors };
}

const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(700);
};

for (const theme of ["light", "dark"]) {
  const { context, page, errors } = await open(theme, true);
  await page.goto(`${BASE}/settings`, { waitUntil: "networkidle" });
  await settle(page);
  const row = await page.locator('a[href="/settings/notifications"]').innerText();
  // C5: the app rings its own reminder; the row names the hour or Off, never #570's "Not yet".
  ok(`${theme}: Settings' Notifications row holds no placeholder in the app`, !/Not yet/.test(row) && /Off|\d/.test(row), row.replace(/\s+/g, " "));
  await page.screenshot({ path: `${OUT}/settings-${theme}.png` });

  await page.goto(`${BASE}/settings/notifications`, { waitUntil: "networkidle" });
  await settle(page);
  const body = await page.locator("main").innerText();
  // This stand-in bridge carries no notification plugin, as builds 5.1 and 7 do not: no switch that
  // could not ring, and no "later update" (scripts/check-native-reminders.mjs walks the plugin's own).
  // This bridge lists nothing, so the page asks the plugin, which isn't there: the reminder is gone and the page goes back (F6).
  ok(`${theme}: Notifications without the plugin offers no switch and no placeholder`, !/later update|Not yet|can't set one/.test(body) && (await page.locator('[role="switch"], input[type="checkbox"]').count()) === 0, body.replace(/\s+/g, " ").slice(0, 120));
  ok(`${theme}: no Home Screen line in the app`, !/Home Screen|home screen/.test(body));
  await page.screenshot({ path: `${OUT}/notifications-${theme}.png` });

  await page.goto(`${BASE}/settings/help`, { waitUntil: "networkidle" });
  await settle(page);
  await page.getByText("Why didn't my reminder come?").click();
  await sleep(300);
  const help = await page.locator("main").innerText();
  ok(`${theme}: Help's reminder answer names no Home Screen and no later update`, !/later update/.test(help) && !/Home Screen/.test(help) && /Settings, Notifications, Ethos/.test(help));
  await page.screenshot({ path: `${OUT}/help-${theme}.png` });

  await page.goto(`${BASE}/settings/plan`, { waitUntil: "networkidle" });
  await settle(page);
  // This stand-in carries no store plugin, as builds 5.1 and 7 do not: Restore purchases is offered only
  // where the App Store sells (plan C1; scripts/check-app-money.mjs walks it with capgo's plugin).
  const restore = page.getByRole("button", { name: /Restore purchases/ });
  ok(`${theme}: Plan offers no Restore purchases on a build without the App Store`, (await restore.count()) === 0);
  ok(`${theme}: no page errors in the app`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// A plain browser keeps the web's own branches.
{
  const { context, page } = await open("light", false);
  await page.goto(`${BASE}/settings/notifications`, { waitUntil: "networkidle" });
  await settle(page);
  ok("browser: Notifications keeps its switch", (await page.getByText("Daily reminder").count()) >= 1 && !/later update/.test(await page.locator("main").innerText()));
  await page.goto(`${BASE}/settings/plan`, { waitUntil: "networkidle" });
  await settle(page);
  ok("browser: no Restore purchases", (await page.getByRole("button", { name: /Restore purchases/ }).count()) === 0);
  await context.close();
}

// The offline page, from disk, both themes and three sizes.
const offline = pathToFileURL(path.resolve("native/www/index.html")).href;
for (const theme of ["light", "dark"]) {
  for (const [w, h] of [[390, 844], [375, 667], [320, 568], [430, 932]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: theme });
    const page = await context.newPage();
    await page.goto(offline);
    await sleep(300);
    const box = await page.locator("img").boundingBox();
    const tap = await page.getByRole("button", { name: "Try again" }).boundingBox();
    const cy = box.y + box.height / 2;
    ok(`offline ${theme} ${w}x${h}: Try again is whole on the screen, 48 tall`, tap && tap.y + tap.height <= h && tap.height >= 48);
    ok(`offline ${theme} ${w}x${h}: Demos stands where the launch screen left him`, Math.abs(cy - (0.47 * h - 23.5)) < 1, `${cy.toFixed(1)} against ${(0.47 * h - 23.5).toFixed(1)}`);
    if (w === 390) await page.screenshot({ path: `${OUT}/offline-${theme}.png` });
    await context.close();
  }
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
