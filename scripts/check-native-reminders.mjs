/**
 * The iPhone app's reminder (C5, lib/native-reminders.ts), walked in
 * Chromium with the shell's user agent and a stand-in bridge that answers
 * for @capacitor/local-notifications the way iOS would: what it was asked,
 * in what order, and what it was handed to ring.
 *
 *   - 2.1(a): no "Not yet" and no "later update" anywhere in the app's
 *     Settings, Reminder or Help;
 *   - the switch asks iOS from the tap and only then books; nothing asks
 *     at launch or on the page's load;
 *   - what is booked: one a day, on the hour, in the window, in the
 *     future, with the day's title and the default sound;
 *   - iOS said no: nothing booked, and the line says where to turn it on;
 *   - an hour kept from before, never asked about: the switch is off,
 *     because nothing would ring, and pressing it books that hour;
 *   - launch with it on: booked again without a prompt; a tap on a
 *     reminder opens Today;
 *   - a build without the plugin: no switch;
 *   - a browser keeps the web's page;
 *   - the free trial's reminder (paywall v2, plan 5.4): the re-check at
 *     launch and on a return asks iOS's pending list and never StoreKit
 *     while no trial reminder is held; with one held it reads the phone's
 *     entitlements and takes it when the plan will not renew, has gone or
 *     has renewed (in Sandbox only when it will not renew); the daily
 *     booking and its Off leave it; a tap on it opens Settings, Plan.
 *
 * Shots (LOOK_OUT=dir): Settings, Reminder (off, on, denied, the
 * kept hour) and Help's answer, 390x844 and 320x568, light and dark.
 *
 *   LOOK_BASE=http://localhost:4406 [LOOK_OUT=dir] [ONLY=light-320] node scripts/check-native-reminders.mjs
 */
import { seed, session, supabaseRoute } from "./look-fixtures.mjs";
import { playwright } from "./phone.mjs";
const { chromium } = await playwright();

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
 *
 * For the trial's legs: `pending` is what iOS already holds to ring (a
 * trial reminder booked on an earlier visit), kept as iOS keeps it across
 * navigations; `store` puts capgo's NativePurchases and Capacitor's App on
 * the bridge, with `store.purchases` as StoreKit's current entitlements
 * (`window.__ln.purchases`, changeable mid-leg) and the shell's daily
 * store check already made today, so every getPurchases is the re-check's.
 */
async function open({ theme = "light", native = true, perm = "prompt", answer = "granted", hour = null, size = [390, 844], pending = [], store = null }) {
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
      ${store ? `{ const d = new Date(); localStorage.setItem("ethos.store.checked", d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")); }` : ""}
      sessionStorage.setItem("p5.seeded", "1");
    }`,
  });
  if (native) {
    await context.addInitScript(
      ({ perm, answer, pending, store }) => {
        const ln = (window.__ln = { calls: [], listeners: {}, app: {}, perm: sessionStorage.getItem("p5.perm") ?? perm });
        const methods = ["checkPermissions", "requestPermissions", "schedule", "cancel", "getPending", "removeListener"];
        // What iOS holds to ring, by id, as getPending hands it back (dates as strings); kept across the tab's navigations.
        ln.pending = JSON.parse(sessionStorage.getItem("p5.pending") ?? JSON.stringify(pending));
        const keep = () => sessionStorage.setItem("p5.pending", JSON.stringify(ln.pending));
        ln.purchases = JSON.parse(sessionStorage.getItem("p5.purchases") ?? JSON.stringify(store?.purchases ?? []));
        const npMethods = ["getProducts", "purchaseProduct", "finishTransaction", "getPurchases", "restorePurchases", "manageSubscriptions", "getUnfinishedTransactions", "removeListener"];
        const callback = { name: "addListener", rtype: "callback" };
        // What the shell injects before the page's first script.
        window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
        window.Capacitor = {
          isNativePlatform: () => true,
          getPlatform: () => "ios",
          Plugins: {},
          PluginHeaders: [
            ...(perm === "missing" ? [] : [{ name: "LocalNotifications", methods: [...methods.map((name) => ({ name, rtype: "promise" })), callback] }]),
            ...(store
              ? [
                  { name: "NativePurchases", methods: [...npMethods.map((name) => ({ name, rtype: "promise" })), callback] },
                  { name: "App", methods: [{ name: "removeListener", rtype: "promise" }, callback] },
                ]
              : []),
          ],
          nativePromise(plugin, method, options) {
            const shown = JSON.parse(JSON.stringify(options ?? {}));
            ln.calls.push({ plugin, method, options: shown, t: performance.now(), path: location.pathname });
            if (store && plugin === "NativePurchases") {
              if (method === "getPurchases") return Promise.resolve({ purchases: ln.purchases });
              if (method === "getUnfinishedTransactions") return Promise.resolve({ transactions: [] });
              return Promise.resolve({});
            }
            if (store && plugin === "App") return Promise.resolve({});
            if (plugin !== "LocalNotifications") return Promise.reject({ code: "UNIMPLEMENTED" });
            if (method === "checkPermissions") return Promise.resolve({ display: ln.perm });
            if (method === "requestPermissions") {
              if (ln.perm === "prompt") ln.perm = answer;
              sessionStorage.setItem("p5.perm", ln.perm);
              return Promise.resolve({ display: ln.perm });
            }
            if (method === "schedule") {
              // iOS replaces a pending request with the same id.
              for (const n of shown.notifications ?? []) ln.pending = [...ln.pending.filter((p) => p.id !== n.id), n];
              keep();
              return Promise.resolve({ notifications: (options.notifications ?? []).map((n) => ({ id: n.id })) });
            }
            if (method === "cancel") {
              const ids = new Set((shown.notifications ?? []).map((n) => n.id));
              ln.pending = ln.pending.filter((p) => !ids.has(p.id));
              keep();
              return Promise.resolve({});
            }
            if (method === "getPending") return Promise.resolve({ notifications: ln.pending });
            return Promise.resolve({});
          },
          nativeCallback(plugin, method, options, cb) {
            ln.calls.push({ plugin, method, options: JSON.parse(JSON.stringify(options ?? {})), path: location.pathname });
            if (plugin === "LocalNotifications" && method === "addListener") ln.listeners[options.eventName] = cb;
            if (plugin === "App" && method === "addListener") ln.app[options.eventName] = cb;
            return String(ln.calls.length);
          },
        };
      },
      { perm, answer, pending, store }
    );
  }
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(180_000);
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
const lastBooking = async (page) => (await calls(page, "schedule")).filter((c) => ![4399, 4390].includes(c.options.notifications?.[0]?.id)).at(-1)?.options.notifications ?? [];
const shot = async (page, name) => {
  if (OUT) await page.screenshot({ path: `${OUT}/${name}.png` });
};
const placeholder = (text) => /Not yet|later update/i.test(text);
const sizes = [[390, 844], [320, 568]];
/** One face of it by itself, "light-320", with everything after the four of them. */
const ONLY = process.env.ONLY ?? null;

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
    if (ONLY && ONLY !== tag) continue;
    const first = size[0] === 390 && theme === "light";

    /* A fresh phone: never asked, no hour. */
    {
      const { context, page, errors } = await open({ theme, size, perm: "prompt" });
      await page.goto(`${BASE}/settings`, { waitUntil: "load" });
      await settle(page);
      const row = (await page.locator('a[href="/settings/notifications"]').innerText()).replace(/\s+/g, " ");
      ok(`${tag}: Settings' Reminder row holds no placeholder`, !placeholder(row) && /Off/.test(row), row);
      await shot(page, `settings-${tag}`);

      await page.goto(`${BASE}/settings/notifications`, { waitUntil: "load" });
      await settle(page);
      const body = await page.locator("main").innerText();
      ok(`${tag}: Reminder holds no placeholder and has the switch`, !placeholder(body) && (await page.getByRole("switch", { name: /Daily reminder/ }).count()) === 1, body.replace(/\s+/g, " ").slice(0, 120));
      ok(`${tag}: off, there is no hour to pick`, (await page.getByRole("spinbutton").count()) === 0);
      ok(`${tag}: nothing asked or booked on load`, (await calls(page, "requestPermissions")).length === 0 && (await calls(page, "schedule")).length === 0);
      await shot(page, `notifications-off-${tag}`);

      // A build from before C5 has no switch to walk (its before shots).
      const walkable = (await page.getByRole("switch", { name: /Daily reminder/ }).count()) === 1;
      if (walkable) {
      await page.getByRole("switch", { name: /Daily reminder/ }).click();
      await page.getByRole("spinbutton").waitFor({ timeout: 45000 }).catch(() => {});
      await sleep(900);
      const asked = await calls(page, "requestPermissions");
      const books = await calls(page, "schedule");
      ok(`${tag}: the switch asks iOS from the tap, then books`, asked.length === 1 && books.length >= 1 && asked[0].t < books[0].t);
      const line = (await page.locator(".ring-says p[role=status]").innerText().catch(() => "")).replace(/\s+/g, " ");
      ok(`${tag}: says between when and when it comes, one a day, and only if they have not talked`, /^One a day, between 8 and 9 in the evening, and only if you haven.t talked\.$/.test(line), line);
      /* the hour is said once on the message, at its right, and never in its title */
      const message = (await page.locator('[data-look="reminder-notice"]').innerText().catch(() => "")).replace(/\s+/g, " ");
      const hour = page.getByRole("spinbutton"), says = await hour.getAttribute("aria-valuetext");
      ok(`${tag}: on, there are fifteen hours to go through, and the message says the one it is set to, once`, (await hour.getAttribute("aria-valuemin")) === "7" && (await hour.getAttribute("aria-valuemax")) === "21" && says === "8 pm" && message.split(says).length === 2, `${says} | ${message}`);
      if (first) judge("switched on at 8 pm", await lastBooking(page), [20, 21]);
      await shot(page, `notifications-on-${tag}`);

      if (first) {
        // The hour moves the booking.
        for (const n of [1, 2]) { await page.getByRole("button", { name: "An hour earlier" }).click(); await sleep(80 * n); }
        await sleep(2000);
        judge("moved to 6 pm", await lastBooking(page), [18, 19, 20]);
        // Send me one now: one, about ten seconds out.
        await page.getByRole("button", { name: /Send me one now/ }).click();
        await sleep(500);
        const test = (await calls(page, "schedule")).at(-1)?.options.notifications?.[0];
        const secs = test ? (new Date(test.schedule.at).getTime() - Date.now()) / 1000 : 0;
        ok("Send me one now rings one in about ten seconds", test?.id === 4399 && secs > 7 && secs <= 11, `${test?.id} in ${secs.toFixed(1)} s`);
        ok("Send me one now says when", /In 10 seconds/.test(await page.locator("main").innerText()));
        // Help, in the app.
        await page.goto(`${BASE}/settings/help`, { waitUntil: "load" });
        await settle(page);
        await page.getByText("Why didn’t my reminder come?").click();
        await sleep(300);
        const help = await page.locator("main").innerText();
        ok("Help's reminder answer: no Home Screen, no later update, where to look", !placeholder(help) && !/Home Screen/.test(help) && /Settings, Notifications, Ethos/.test(help));
        // Off clears it, and books nothing more.
        await page.goto(`${BASE}/settings/notifications`, { waitUntil: "load" });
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
        await page.goto(`${BASE}/settings/help`, { waitUntil: "load" });
        await settle(page);
        await page.getByText("Why didn’t my reminder come?").click();
        await sleep(300);
        await shot(page, `help-${tag}`);
      }
      await context.close();
    }

    /* iOS said no. */
    {
      const { context, page } = await open({ theme, size, perm: "prompt", answer: "denied" });
      await page.goto(`${BASE}/settings/notifications`, { waitUntil: "load" });
      await settle(page);
      await page.getByRole("switch", { name: /Daily reminder/ }).click({ timeout: 3000 }).catch(() => {});
      await sleep(900);
      const line = (await page.locator("main").innerText()).replace(/\s+/g, " ");
      ok(`${tag}: denied books nothing, says who is in the way, and has the key to where that is changed`, (await calls(page, "schedule")).length === 0 && /Your phone is blocking it/.test(line) && (await page.getByRole("button", { name: "Open Settings" }).count()) === 1, line);
      if (first) {
        /* this stand-in cannot open the phone's own page, as an old build cannot: then it is said how by hand */
        await page.getByRole("button", { name: "Open Settings" }).click();
        await sleep(1500);
        const byHand = (await page.locator("main").innerText()).replace(/\s+/g, " ");
        ok("where the phone's page does not open, it says how to get there by hand", /open Notifications, then Ethos, and turn them on/.test(byHand) && (await page.getByRole("button", { name: "Look again" }).count()) === 1, byHand);
        await page.getByRole("button", { name: "Look again" }).click();
        await sleep(700);
        ok("and Look again says so while it is still blocked", /Still blocked/.test(await page.locator("main").innerText()));
      }
      await shot(page, `notifications-denied-${tag}`);
      await context.close();
    }

    /* An hour kept from before (the account's), iOS never asked. */
    {
      const { context, page } = await open({ theme, size, perm: "prompt", hour: 18 });
      await page.goto(`${BASE}/settings/notifications`, { waitUntil: "load" });
      await settle(page);
      const kept = page.getByRole("switch", { name: /Daily reminder/ });
      ok(`${tag}: a kept hour iOS was never asked about reads off, and asks nothing on load`, (await kept.getAttribute("aria-checked")) === "false" && (await calls(page, "requestPermissions")).length === 0 && (await calls(page, "schedule")).length === 0);
      await shot(page, `notifications-kept-${tag}`);
      if (first) {
        await page.goto(`${BASE}/settings`, { waitUntil: "load" });
        await settle(page);
        const row = (await page.locator('a[href="/settings/notifications"]').innerText()).replace(/\s+/g, " ");
        ok("a kept hour iOS was never asked about: Settings' row says Off, never an hour nothing rings at", /Off/.test(row), row);
        await page.goto(`${BASE}/settings/notifications`, { waitUntil: "load" });
        await settle(page);
        await kept.click();
        await sleep(1200);
        ok("the switch asks iOS, and keeps the hour", (await calls(page, "requestPermissions")).length === 1 && (await kept.getAttribute("aria-checked")) === "true");
        judge("the switch on a kept 6 pm", await lastBooking(page), [18, 19, 20]);
      }
      await context.close();
    }
  }
}

/* Launch with it on: booked again, nothing asked; a tap opens Today. */
{
  const { context, page, errors } = await open({ perm: "granted", hour: 18 });
  await page.goto(`${BASE}/settings`, { waitUntil: "load" });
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
    await page.waitForURL((u) => u.pathname === "/", { timeout: 45000 }).catch(() => {});
    ok("a tap on the reminder opens Today", new URL(page.url()).pathname === "/", page.url());
  }
  ok("no page errors at launch", errors.length === 0, errors.join(" | "));
  await context.close();
}

/* A build without the plugin (TestFlight 5.1 and 7, or a 1.0 cut without it at D2): the reminder is gone (review fix F6). */
{
  const { context, page } = await open({ perm: "missing", hour: 18 });
  await page.goto(`${BASE}/settings`, { waitUntil: "load" });
  await settle(page);
  ok("a build without the plugin: Settings has no Reminder row", (await page.locator('a[href="/settings/notifications"]').count()) === 0 && (await page.locator('[data-look="settings-plan"]').count()) === 1);
  await shot(page, "settings-old-build-light-390");
  await page.goto(`${BASE}/settings/help`, { waitUntil: "load" });
  await settle(page);
  ok("a build without the plugin: Help asks no reminder question", (await page.getByText("Why didn’t my reminder come?").count()) === 0);
  await page.goto(`${BASE}/settings/notifications`, { waitUntil: "load" });
  await page.waitForURL((u) => u.pathname === "/settings", { timeout: 5000 }).catch(() => {});
  await settle(page);
  const body = await page.locator("main").innerText();
  ok("a build without the plugin: an old link to Reminder goes back to Settings, with no switch for one and no placeholder", new URL(page.url()).pathname === "/settings" && (await page.getByRole("switch", { name: /Daily reminder/ }).count()) === 0 && !placeholder(body) && !/can't set one/.test(body), page.url());
  await context.close();
}

/* A browser keeps the web's page. */
{
  const { context, page } = await open({ native: false });
  await page.goto(`${BASE}/settings/notifications`, { waitUntil: "load" });
  await settle(page);
  const body = await page.locator("main").innerText();
  /* this browser refuses notifications by itself, so its page is the one that says who is in the way */
  ok("browser: Reminder is the browser's own, and says nothing of the phone", ((await page.getByRole("switch", { name: /Daily reminder/ }).count()) === 1 || /This browser is blocking it/.test(body)) && !/Your phone|later update/.test(body), body.replace(/\s+/g, " ").slice(0, 140));
  await shot(page, "notifications-web-light-390");
  await context.close();
}

/*
 * The free trial's reminder (paywall v2, plan 5.4). Booked on an earlier
 * visit (the trial's "You’re in" or Settings, Plan, from a tap), so iOS
 * holds it when the app opens; the re-check is what these legs walk.
 */
{
  const DAY = 86_400_000;
  const PRODUCT = "com.speakethos.app.premium.monthly";
  const end = new Date(Date.now() + 5 * DAY + 3_600_000);
  const at = new Date(end.getTime() - 2 * DAY);
  at.setHours(9, 0, 0, 0);
  const trial = (environment) => ({
    id: 4390,
    title: "I checked the calendar",
    body: `Your free trial of Ethos Premium ends ${end.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "Australia/Melbourne" }).replace(",", "")}.`,
    schedule: { at: at.toISOString(), allowWhileIdle: true },
    sound: "default",
    threadIdentifier: "ethos-trial",
    extra: { kind: "ethos-trial", url: "/settings/plan", end: end.toISOString(), ...(environment ? { environment } : {}) },
  });
  /** capgo's iOS transaction for the plan (TransactionHelpers.swift): the trial, renewing unless `over` says otherwise. */
  const plan = (over = {}) => ({
    transactionId: "2000000999000002",
    productIdentifier: PRODUCT,
    jwsRepresentation: "eyJ.check.jws",
    purchaseDate: new Date(end.getTime() - 7 * DAY).toISOString(),
    expirationDate: end.toISOString(),
    environment: "Production",
    willCancel: false,
    ...over,
  });
  const held = (page) => page.evaluate(() => window.__ln.pending.some((p) => p.id === 4390));
  const storeAsked = async (page) => (await page.evaluate(() => window.__ln.calls.filter((c) => c.plugin === "NativePurchases" && c.method === "getPurchases"))).length;
  const trialCancels = async (page) => (await calls(page, "cancel")).filter((c) => (c.options.notifications ?? []).some((n) => n.id === 4390));
  const looks = async (page) => (await calls(page, "getPending")).length;
  const back = async (page) => {
    await page.evaluate(() => window.__ln.app.appStateChange?.({ isActive: true }));
    await sleep(900);
  };
  const launch = async (opts) => {
    const run = await open({ perm: "granted", store: { purchases: [] }, ...opts });
    await run.page.goto(`${BASE}/settings`, { waitUntil: "load" });
    await settle(run.page);
    await sleep(1200);
    return run;
  };

  /* No trial reminder held: one look at iOS's list, never StoreKit, at launch and on a return. */
  {
    const { context, page, errors } = await launch({ store: { purchases: [plan()] } });
    ok("trial: with none held, launch looks at iOS's pending list and never asks StoreKit", (await looks(page)) >= 1 && (await storeAsked(page)) === 0, `${await looks(page)} looks, ${await storeAsked(page)} StoreKit reads`);
    const listening = await page.evaluate(() => typeof window.__ln.app.appStateChange === "function");
    ok("trial: the shell listens for a return to the app", listening);
    const before = await looks(page);
    await back(page);
    ok("trial: with none held, a return looks again and still never asks StoreKit", (await looks(page)) === before + 1 && (await storeAsked(page)) === 0, `${(await looks(page)) - before} looks, ${await storeAsked(page)} StoreKit reads`);
    ok("trial: no page errors with the store on the bridge", errors.length === 0, errors.join(" | "));
    await context.close();
  }

  /* Held, the trial running and renewing: kept, StoreKit read once. */
  {
    const { context, page } = await launch({ pending: [trial()], store: { purchases: [plan()] } });
    ok("trial: held while the trial will renew: launch reads StoreKit once and keeps it", (await storeAsked(page)) === 1 && (await held(page)) && (await trialCancels(page)).length === 0, `${await storeAsked(page)} reads`);
    // Cancelled in the phone's Settings meanwhile, and gone from the entitlements: the return takes it, and only it.
    await page.evaluate(() => {
      window.__ln.purchases = [];
    });
    await back(page);
    const gone = await trialCancels(page);
    ok("trial: a return after the plan has gone takes it, and only it", !(await held(page)) && gone.length === 1 && gone[0].options.notifications.length === 1, JSON.stringify(gone.map((c) => c.options)));
    await context.close();
  }

  /* Held, StoreKit says the plan will not renew (needs the phone's fields: WP1's toStoreTransaction). */
  {
    const { context, page } = await launch({ pending: [trial()], store: { purchases: [plan({ willCancel: true })] } });
    ok("trial: held, and the plan will not renew (willCancel true): launch takes it", !(await held(page)) && (await trialCancels(page)).length === 1);
    await context.close();
  }

  /* Held, StoreKit cannot say (willCancel null): kept. */
  {
    const { context, page } = await launch({ pending: [trial()], store: { purchases: [plan({ willCancel: null })] } });
    ok("trial: held, and StoreKit can't say whether it renews (willCancel null): kept", (await held(page)) && (await storeAsked(page)) === 1);
    await context.close();
  }

  /* Held, no current entitlement: taken. */
  {
    const { context, page } = await launch({ pending: [trial()], store: { purchases: [] } });
    ok("trial: held, and no current entitlement for the plan: launch takes it", !(await held(page)) && (await trialCancels(page)).length === 1);
    await context.close();
  }

  /* Held, the plan already renewed past the trial's end (needs the phone's fields: WP1's toStoreTransaction). */
  {
    const renewed = new Date(end.getTime() + 30 * DAY).toISOString();
    const { context, page } = await launch({ pending: [trial()], store: { purchases: [plan({ expirationDate: renewed })] } });
    ok("trial: held, and the plan has renewed past the trial's end: launch takes it", !(await held(page)) && (await trialCancels(page)).length === 1);
    await context.close();
  }

  /* Sandbox, where a week runs in minutes: no entitlement keeps it; only willCancel true takes it. */
  {
    const { context, page } = await launch({ pending: [trial("Sandbox")], store: { purchases: [] } });
    ok("trial: Sandbox, and no current entitlement: kept (periods there run in minutes)", (await held(page)) && (await storeAsked(page)) === 1);
    await context.close();
  }

  /* Beside the daily reminder: booked and switched Off around it. */
  {
    const { context, page, errors } = await launch({ pending: [trial()], store: { purchases: [plan()] }, hour: 18 });
    judge("trial held: the daily reminder at launch, 6 pm", await lastBooking(page), [18, 19, 20]);
    const dailyCancels = (await calls(page, "cancel")).filter((c) => (c.options.notifications ?? []).length === 28);
    ok("trial: the daily booking clears only the 28 daily ids and leaves it", (await held(page)) && dailyCancels.length >= 1 && dailyCancels.every((c) => !c.options.notifications.some((n) => n.id === 4390)) && (await trialCancels(page)).length === 0);
    ok("trial: iOS holds the daily ones and the trial's, at most 29 of its 64", (await page.evaluate(() => window.__ln.pending.length)) >= 28 && (await page.evaluate(() => window.__ln.pending.length)) <= 29, `${await page.evaluate(() => window.__ln.pending.length)} held`);
    await page.goto(`${BASE}/settings/notifications`, { waitUntil: "load" });
    await settle(page);
    await page.locator('main [role=switch][aria-checked="true"]').waitFor({ timeout: 45000 }).catch(() => {});
    await page.getByRole("switch", { name: /Daily reminder/ }).click({ timeout: 15000 }).catch(() => {});
    await sleep(1500);
    const ids = await page.evaluate(() => window.__ln.pending.map((p) => p.id));
    ok("trial: the daily reminder Off clears every daily id and leaves the trial's", ids.length === 1 && ids[0] === 4390 && (await trialCancels(page)).length === 0, JSON.stringify(ids));
    // A tap on the trial's reminder opens Settings, Plan.
    await page.evaluate(() => window.__ln.listeners.localNotificationActionPerformed?.({ actionId: "tap", notification: { id: 4390, extra: { kind: "ethos-trial", url: "/settings/plan" } } }));
    /* where there is no plan any more, as on this phone, that is the sheet over Settings that says so (#963) */
    const planPage = (u) => u.pathname === "/settings/plan" || (u.pathname === "/settings" && u.searchParams.has("plan"));
    await page.waitForURL((u) => planPage(u) || u.pathname === "/settings", { timeout: 45000 }).catch(() => {});
    /* the address is put right as the sheet comes up, and on a finished build that is before anybody can read it */
    const sheetUp = await page.getByRole("dialog", { name: /plan/i }).first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    ok("trial: a tap on its reminder opens Settings, Plan", planPage(new URL(page.url())) || sheetUp, page.url());
    ok("trial: no page errors beside the daily reminder", errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
