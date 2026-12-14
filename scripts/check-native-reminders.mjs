/**
 * The iPhone app's reminder (C5, lib/native-reminders.ts), walked in
 * Chromium with the shell's user agent and a stand-in bridge that answers
 * for @capacitor/local-notifications the way iOS would: what it was asked,
 * in what order, and what it was handed to ring.
 *
 *   - 2.1(a): no "Not yet" and no "later update" anywhere in the app's
 *     Settings, Notifications or Help;
 *   - the switch asks iOS from the tap and only then books; nothing asks
 *     at launch or on the page's load;
 *   - what is booked: one a day, on the hour, in the window, in the
 *     future, with the day's title and the default sound;
 *   - iOS said no: nothing booked, and the line says where to turn it on;
 *   - an hour kept from before, never asked about: Allow notifications;
 *   - launch with it on: booked again without a prompt; a tap on a
 *     reminder opens Today;
 *   - a build without the plugin: no switch;
 *   - a browser keeps the web's page.
 *
 * Shots (LOOK_OUT=dir): Settings, Notifications (off, on, denied, the
 * kept hour) and Help's answer, 390x844 and 320x568, light and dark.
 *
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:4406 [LOOK_OUT=dir] node scripts/check-native-reminders.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const OUT = process.env.LOOK_OUT ?? null;
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

/**
 * A context as the app's web view, with iOS's notification permission at
 * `perm` ("prompt", "granted", "denied") and the answer a prompt gets, or
 * `perm: "missing"` for a build without the plugin. `hour` seeds the
 * reminder's hour on the phone. Seeded once a tab, so a page's own writes
 * survive its navigations.
 */
async function open({ theme = "light", native = true, perm = "prompt", answer = "granted", hour = null, size = [390, 844] }) {
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme, serviceWorkers: "block",
    ...(native ? { userAgent: UA } : {}),
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.addInitScript({
    content: `if (!sessionStorage.getItem("p5.seeded")) {
      (${seed.toString()})(${JSON.stringify({ theme, session })});
      ${hour === null ? "" : `{ const p = JSON.parse(localStorage.getItem("ethos.prefs") || "{}"); p.reminderHour = ${hour}; localStorage.setItem("ethos.prefs", JSON.stringify(p)); }`}
      sessionStorage.setItem("p5.seeded", "1");
    }`,
  });
  if (native) {
    await context.addInitScript(
      ({ perm, answer }) => {
        const ln = (window.__ln = { calls: [], listeners: {}, perm: sessionStorage.getItem("p5.perm") ?? perm });
        const methods = ["checkPermissions", "requestPermissions", "schedule", "cancel", "getPending", "removeListener"];
        // What the shell injects before the page's first script.
        window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
        window.Capacitor = {
          isNativePlatform: () => true,
          getPlatform: () => "ios",
          Plugins: {},
          PluginHeaders:
            perm === "missing"
              ? []
              : [{ name: "LocalNotifications", methods: [...methods.map((name) => ({ name, rtype: "promise" })), { name: "addListener", rtype: "callback" }] }],
          nativePromise(plugin, method, options) {
            const shown = JSON.parse(JSON.stringify(options ?? {}));
            ln.calls.push({ plugin, method, options: shown, t: performance.now(), path: location.pathname });
            if (plugin !== "LocalNotifications") return Promise.reject({ code: "UNIMPLEMENTED" });
            if (method === "checkPermissions") return Promise.resolve({ display: ln.perm });
            if (method === "requestPermissions") {
              if (ln.perm === "prompt") ln.perm = answer;
              sessionStorage.setItem("p5.perm", ln.perm);
              return Promise.resolve({ display: ln.perm });
            }
            if (method === "schedule") return Promise.resolve({ notifications: (options.notifications ?? []).map((n) => ({ id: n.id })) });
            return Promise.resolve({});
          },
          nativeCallback(plugin, method, options, cb) {
            ln.calls.push({ plugin, method, options: JSON.parse(JSON.stringify(options ?? {})), path: location.pathname });
            if (plugin === "LocalNotifications" && method === "addListener") ln.listeners[options.eventName] = cb;
            return String(ln.calls.length);
          },
        };
      },
      { perm, answer }
    );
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
const calls = (page, method) => page.evaluate((m) => window.__ln.calls.filter((c) => c.plugin === "LocalNotifications" && (!m || c.method === m)), method);
const lastBooking = async (page) => (await calls(page, "schedule")).filter((c) => c.options.notifications?.[0]?.id !== 4399).at(-1)?.options.notifications ?? [];
const shot = async (page, name) => {
  if (OUT) await page.screenshot({ path: `${OUT}/${name}.png` });
};
const placeholder = (text) => /Not yet|later update/i.test(text);
const sizes = [[390, 844], [320, 568]];

/** One booking, read the way iOS would ring it. */
function judge(label, list, window) {
  const days = new Set();
  let wrong = [];
  const now = Date.now();
  for (const n of list) {
    const at = new Date(n.schedule.at);
    const local = new Date(at.toLocaleString("en-US", { timeZone: "Australia/Melbourne" }));
    days.add(local.toDateString());
    if (!(at.getTime() > now + 50_000)) wrong.push(`${n.id} in the past`);
    if (local.getMinutes() !== 0) wrong.push(`${n.id} off the hour`);
    if (!window.includes(local.getHours())) wrong.push(`${n.id} at ${local.getHours()}`);
    if (!n.title || /—|–/.test(`${n.title} ${n.body}`)) wrong.push(`${n.id} words`);
    if (!n.sound) wrong.push(`${n.id} silent`);
    if (n.extra?.kind !== "ethos-daily") wrong.push(`${n.id} kind`);
  }
  ok(`${label}: 27 or 28 booked, one a day, on the hour, in the window, ahead, sounding`, list.length >= 27 && list.length <= 28 && days.size === list.length && wrong.length === 0, `${list.length} booked; ${wrong.slice(0, 4).join(", ")}`);
}

for (const theme of ["light", "dark"]) {
  for (const size of sizes) {
    const tag = `${theme}-${size[0]}`;
    const first = size[0] === 390 && theme === "light";

    /* A fresh phone: never asked, no hour. */
    {
      const { context, page, errors } = await open({ theme, size, perm: "prompt" });
      await page.goto(`${BASE}/settings`, { waitUntil: "networkidle" });
      await settle(page);
      const row = (await page.locator('a[href="/settings/notifications"]').innerText()).replace(/\s+/g, " ");
      ok(`${tag}: Settings' Notifications row holds no placeholder`, !placeholder(row) && /Off/.test(row), row);
      await shot(page, `settings-${tag}`);

      await page.goto(`${BASE}/settings/notifications`, { waitUntil: "networkidle" });
      await settle(page);
      const body = await page.locator("main").innerText();
      ok(`${tag}: Notifications holds no placeholder and has the switch`, !placeholder(body) && (await page.getByRole("switch", { name: /Daily reminder/ }).count()) === 1, body.replace(/\s+/g, " ").slice(0, 120));
      ok(`${tag}: nothing asked or booked on load`, (await calls(page, "requestPermissions")).length === 0 && (await calls(page, "schedule")).length === 0);
      await shot(page, `notifications-off-${tag}`);

      // A build from before C5 has no switch to walk (its before shots).
      const walkable = (await page.getByRole("switch", { name: /Daily reminder/ }).count()) === 1;
      if (walkable) {
      await page.getByRole("switch", { name: /Daily reminder/ }).click();
      await page.waitForSelector("[data-reminder-line]:has-text('Next:')", { timeout: 8000 }).catch(() => {});
      await sleep(400);
      const asked = await calls(page, "requestPermissions");
      const books = await calls(page, "schedule");
      ok(`${tag}: the switch asks iOS from the tap, then books`, asked.length === 1 && books.length >= 1 && asked[0].t < books[0].t);
      const line = await page.locator("[data-reminder-line]").first().innerText().catch(() => "");
      ok(`${tag}: says when it rings next, and that the phone rings it`, /^Next: \w{3}, .+\. It rings on this phone with Ethos closed\./.test(line), line);
      if (first) judge("switched on at 8 pm", await lastBooking(page), [20, 21]);
      await shot(page, `notifications-on-${tag}`);

      if (first) {
        // The hour moves the booking.
        await page.locator("select[data-reminder-hour]").selectOption("18");
        await sleep(1200);
        judge("moved to 6 pm", await lastBooking(page), [18, 19, 20]);
        // Send a test: one, about ten seconds out.
        await page.getByRole("button", { name: /Send a test/ }).click();
        await sleep(500);
        const test = (await calls(page, "schedule")).at(-1)?.options.notifications?.[0];
        const secs = test ? (new Date(test.schedule.at).getTime() - Date.now()) / 1000 : 0;
        ok("Send a test rings one in about ten seconds", test?.id === 4399 && secs > 7 && secs <= 11, `${test?.id} in ${secs.toFixed(1)} s`);
        ok("Send a test says when", /arrives in 10 seconds/.test(await page.getByRole("button", { name: /Send a test/ }).innerText()));
        // Help, in the app.
        await page.goto(`${BASE}/settings/help`, { waitUntil: "networkidle" });
        await settle(page);
        await page.getByText("Why didn't my reminder come?").click();
        await sleep(300);
        const help = await page.locator("main").innerText();
        ok("Help's reminder answer: no Home Screen, no later update, where to look", !placeholder(help) && !/Home Screen/.test(help) && /Settings, Notifications, Ethos/.test(help));
        // Off clears it, and books nothing more.
        await page.goto(`${BASE}/settings/notifications`, { waitUntil: "networkidle" });
        await settle(page);
        const before = (await calls(page, "schedule")).length;
        await page.getByRole("switch", { name: /Daily reminder/ }).click();
        await sleep(800);
        const cancels = await calls(page, "cancel");
        ok("off clears all 28 ids and books nothing", cancels.at(-1)?.options.notifications?.length === 28 && (await calls(page, "schedule")).length === before);
        ok("no page errors on the walk", errors.length === 0, errors.join(" | "));
      }
      }
      if (theme === "light" || size[0] === 390) {
        await page.goto(`${BASE}/settings/help`, { waitUntil: "networkidle" });
        await settle(page);
        await page.getByText("Why didn't my reminder come?").click();
        await sleep(300);
        await shot(page, `help-${tag}`);
      }
      await context.close();
    }

    /* iOS said no. */
    {
      const { context, page } = await open({ theme, size, perm: "prompt", answer: "denied" });
      await page.goto(`${BASE}/settings/notifications`, { waitUntil: "networkidle" });
      await settle(page);
      await page.getByRole("switch", { name: /Daily reminder/ }).click({ timeout: 3000 }).catch(() => {});
      await sleep(900);
      const line = await page.locator("[data-reminder-line]").first().innerText().catch(() => "");
      ok(`${tag}: denied books nothing and says where to turn it on`, (await calls(page, "schedule")).length === 0 && /Settings, Notifications, Ethos/.test(line), line);
      await shot(page, `notifications-denied-${tag}`);
      await context.close();
    }

    /* An hour kept from before (the account's), iOS never asked. */
    {
      const { context, page } = await open({ theme, size, perm: "prompt", hour: 18 });
      await page.goto(`${BASE}/settings/notifications`, { waitUntil: "networkidle" });
      await settle(page);
      ok(`${tag}: a kept hour iOS was never asked about offers Allow notifications, and asks nothing on load`, (await page.getByRole("button", { name: "Allow notifications" }).count()) === 1 && (await calls(page, "requestPermissions")).length === 0 && (await calls(page, "schedule")).length === 0);
      await shot(page, `notifications-kept-${tag}`);
      if (first && (await page.getByRole("button", { name: "Allow notifications" }).count()) === 1) {
        await page.getByRole("button", { name: "Allow notifications" }).click();
        await sleep(1200);
        judge("Allow notifications on a kept 6 pm", await lastBooking(page), [18, 19, 20]);
      }
      await context.close();
    }
  }
}

/* Launch with it on: booked again, nothing asked; a tap opens Today. */
{
  const { context, page, errors } = await open({ perm: "granted", hour: 18 });
  await page.goto(`${BASE}/settings`, { waitUntil: "networkidle" });
  await settle(page);
  await sleep(1500);
  const books = await calls(page, "schedule");
  ok("launch books the reminder again without asking", books.length >= 1 && (await calls(page, "requestPermissions")).length === 0, `${books.length} bookings`);
  judge("launch at 6 pm", await lastBooking(page), [18, 19, 20]);
  const row = (await page.locator('a[href="/settings/notifications"]').innerText()).replace(/\s+/g, " ");
  ok("Settings' row names the window's hour", /6/.test(row) && !placeholder(row), row);
  const listening = await page.evaluate(() => typeof window.__ln.listeners.localNotificationActionPerformed === "function");
  ok("the shell listens for a tap on the reminder", listening);
  if (listening) {
    await page.evaluate(() => window.__ln.listeners.localNotificationActionPerformed({ actionId: "tap", notification: { id: 4301, extra: { kind: "ethos-daily", url: "/" } } }));
    await page.waitForURL((u) => u.pathname === "/", { timeout: 8000 }).catch(() => {});
    ok("a tap on the reminder opens Today", new URL(page.url()).pathname === "/", page.url());
  }
  ok("no page errors at launch", errors.length === 0, errors.join(" | "));
  await context.close();
}

/* A build without the plugin (TestFlight 5.1 and 7, or a 1.0 cut without it at D2): the reminder is gone (review fix F6). */
{
  const { context, page } = await open({ perm: "missing", hour: 18 });
  await page.goto(`${BASE}/settings`, { waitUntil: "networkidle" });
  await settle(page);
  ok("a build without the plugin: Settings has no Notifications row", (await page.locator('a[href="/settings/notifications"]').count()) === 0 && (await page.locator('a[href="/settings/plan"]').count()) === 1);
  await shot(page, "settings-old-build-light-390");
  await page.goto(`${BASE}/settings/help`, { waitUntil: "networkidle" });
  await settle(page);
  ok("a build without the plugin: Help asks no reminder question", (await page.getByText("Why didn't my reminder come?").count()) === 0);
  await page.goto(`${BASE}/settings/notifications`, { waitUntil: "networkidle" });
  await page.waitForURL((u) => u.pathname === "/settings", { timeout: 5000 }).catch(() => {});
  await settle(page);
  const body = await page.locator("main").innerText();
  ok("a build without the plugin: an old link to Notifications goes back to Settings, with no switch and no placeholder", new URL(page.url()).pathname === "/settings" && (await page.getByRole("switch").count()) === 0 && !placeholder(body) && !/can't set one/.test(body), page.url());
  await context.close();
}

/* A browser keeps the web's page. */
{
  const { context, page } = await open({ native: false });
  await page.goto(`${BASE}/settings/notifications`, { waitUntil: "networkidle" });
  await settle(page);
  const body = await page.locator("main").innerText();
  ok("browser: Notifications keeps its switch and says nothing of the phone", (await page.getByRole("switch", { name: /Daily reminder/ }).count()) === 1 && !/on this phone with Ethos closed|later update/.test(body));
  await shot(page, "notifications-web-light-390");
  await context.close();
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
