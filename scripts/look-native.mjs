/**
 * The iPhone app's screens, as the app's web view would draw them
 * (DECISIONS #570): Chromium at 390x844 with the shell's user agent and a
 * stand-in for the bridge it injects (`window.Capacitor` with an empty
 * PluginHeaders list, as builds 5.1 and 7 carry none of Ethos's plugins,
 * and WebKit's message handler), against the look fixtures. Shoots, light
 * and dark: Settings, Help, and the offline page (native/www/index.html,
 * served from disk). Also checks, in the same browser, that the stand-in turns
 * the app's branches on and that a plain browser keeps the web's.
 *
 *   LOOK_BASE=http://localhost:3123 node scripts/look-native.mjs [out dir]
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { seed, session, supabaseRoute, json } from "./look-fixtures.mjs";
import { playwright } from "./phone.mjs";
const { chromium } = await playwright();

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const OUT = process.argv[2] ?? "docs/native/look";
mkdirSync(OUT, { recursive: true });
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
  /* a dev server's own badge stands on Today's tab, and these are the runbook's pictures */
  await context.addInitScript(() => { const css = document.createElement("style"); css.textContent = "nextjs-portal{display:none!important}"; document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css)); });
  if (native) {
    await context.addInitScript(() => {
      // What the shell injects before the page's first script.
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      // A real bridge always lists its plugins; builds 5.1 and 7 list none of Ethos's.
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {}, PluginHeaders: [] };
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
  // A build without the notification plugin has no reminder at all (review fix F6, COPY-RULES "True or gone"):
  // no Notifications row, an old link to the page goes back to Settings, and Help asks no reminder question.
  ok(`${theme}: Settings has no Notifications row without the plugin`, (await page.locator('a[href="/settings/notifications"]').count()) === 0);
  await page.screenshot({ path: `${OUT}/settings-${theme}.png` });

  await page.goto(`${BASE}/settings/notifications`, { waitUntil: "networkidle" });
  await page.waitForURL((u) => u.pathname === "/settings", { timeout: 8000 }).catch(() => {});
  ok(`${theme}: an old link to Notifications goes back to Settings`, new URL(page.url()).pathname === "/settings", page.url());

  await page.goto(`${BASE}/settings/help`, { waitUntil: "networkidle" });
  await settle(page);
  const help = await page.locator("main").innerText();
  ok(`${theme}: Help asks no reminder question and names no Home Screen`, !/reminder come/.test(help) && !/Home Screen/.test(help));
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
    ok(`offline ${theme} ${w}x${h}: Try again is whole on the screen, 48 tall with its lip`, tap && tap.y + tap.height + 4 <= h && tap.height + 4 >= 48, JSON.stringify(tap));
    ok(`offline ${theme} ${w}x${h}: Demos is asleep on it`, box && box.y > 0 && Math.abs(box.y + box.height - tap.y) <= 3, `${(box.y + box.height).toFixed(1)} against ${tap.y.toFixed(1)}`);
    const up = tap.y;
    await page.mouse.move(tap.x + tap.width / 2, tap.y + tap.height / 2);
    await page.mouse.down();
    await sleep(60);
    ok(`offline ${theme} ${w}x${h}: it goes down by its lip`, Math.abs((await page.getByRole("button", { name: "Try again" }).boundingBox()).y - up - 4) < 0.6);
    await page.mouse.move(tap.x + tap.width / 2, 4);
    await page.mouse.up();
    await sleep(300);
    if (w === 390) await page.screenshot({ path: `${OUT}/offline-${theme}.png` });
    await context.close();
  }
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
