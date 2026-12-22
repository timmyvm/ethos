/**
 * The iPhone app's App Store, faked for a production build: the shell's
 * bridge with capgo's NativePurchases on it (its methods as Capacitor's
 * PluginHeaders list them), a StoreKit behind it that records every call,
 * and the server's App Store routes. Shared by scripts/check-app-money.mjs
 * (the gate) and scripts/look-paywall-v2.mjs (its camera), so the camera
 * photographs exactly what the gate asserts.
 *
 * Moved here from check-app-money.mjs for paywall v2 (plan WP6) and
 * extended, never replaced: with no option named, every answer is the
 * one it always was, so every leg written before v2 draws what it drew
 * (the v1 golden holds that).
 *
 * `store` (each key off unless a leg names it):
 *   - `products`: "ok" (the default), "none" (StoreKit knows no such
 *     product), "hang" (it never answers: the sheet stays loading),
 *     "fail" (getProducts rejects, as a StoreKit error or no network does),
 *     "held" (it answers when the page calls `window.__np.release()`, so
 *     a camera can shoot the frame before the product lands) or "slow"
 *     (each call answers `productsDelay` ms later, 1500 by default, as
 *     Sandbox's StoreKit round trip often does);
 *   - `getProducts` answers Premium's three plans (lib/premium-plans.ts),
 *     each StoreKit product the ids asked name, in StoreKit's own order
 *     (weekly, monthly, yearly: never the sheet's), priced by `storefront`:
 *     "US" (the default: US$2.99 a week, US$9.99 a month, v1's golden
 *     price, US$49.99 a year) or "AU" (Timothy's: A$4.99, A$12.99,
 *     A$79.99, for the camera; the gate never asks it, since the app may
 *     never type "A$");
 *   - `intro`: the introductory offer on every plan (one group, one
 *     offer). Unset or "none": none, `introductoryPrice: null`, as
 *     StoreKit answers a product with no offer. "trial": a free 2 weeks,
 *     eligible (2). "used": the same 2 weeks, ineligible (1). "unknown":
 *     the same, eligibility 0. "paid": a pay-up-front week at US$1.99,
 *     eligible, which is no free trial. `introOn`, a list of product ids,
 *     puts it on those plans only;
 *   - `purchase`: "ok" (the default), "pending" (Ask to Buy), "fail"
 *     (StoreKit refuses with its own error) or "offline" (StoreKit's
 *     network error, as a phone with no connection gets it);
 *   - `verify`: "ok" (the default), "other" (409, another Ethos account),
 *     "down" (503, kept), "testOnly" (422) or "refused" (422 with no
 *     testOnly: Apple completed the purchase and the server turned it down);
 *   - `trial`: what an "ok" verify says of the purchase (plan 5.3). Unset:
 *     no `trial` field, as v1's route answered. "free_trial": Apple's
 *     signed transaction was an introductory free trial of 2 weeks
 *     (P2W). "none": it was a paid period;
 *   - `trialEnv`: that answer's environment, "Sandbox" (the default: a
 *     trial that expires in 3 minutes, as sandbox runs it, so the dates on
 *     screen must come from the purchase and the period) or "Production"
 *     (it expires 14 days after the purchase);
 *   - `restore`: "ok" (the default) or "hang" (Apple's sync never answers);
 *   - `owned`: StoreKit's current entitlements hold the plan;
 *   - `apple`: the account's App Store row and profile, by state
 *     (`APPLE_ROWS`), or null for none; `appleProduct` its product id
 *     (monthly unless named);
 *   - `notify`: @capacitor/local-notifications on the bridge. Unset or
 *     "absent": not listed, as every leg before v2 ran (a build without
 *     the plugin). "granted", "prompt" or "denied": listed, with iOS's
 *     permission at that, and `answer` ("granted" by default, or
 *     "denied") what a prompt is answered;
 *   - `pending`: what iOS already holds to ring, as `getPending` hands it back.
 *
 * What the page asked is on `window.__np`: `calls` (every plugin call, in
 * order, with its options), `pending` (what iOS holds to ring now) and
 * `perm`. Permission, the pending list and the notifications plugin's
 * calls (`lnLog`) survive the tab's reloads, as iOS keeps the first two.
 */
import { json, profile, session } from "./look-fixtures.mjs";

export const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0";
/** The 1.0.1 shell (plan section 6): the one `new-shell` draws v2 in. */
export const UA_101 = UA.replace(/EthosApp\/1\.0$/, "EthosApp/1.0.1");

/** A Supabase account id is a UUID, which StoreKit's appAccountToken must be; the fixtures' is "u1". */
export const STORE_SESSION = { ...session, user: { ...session.user, id: "6f1d2c3a-0b4e-4f5a-9c8d-7e6f5a4b3c2d" } };
/**
 * A guest's anonymous session whose email account is on its way
 * (`new_email`), so the account gate lets it in (lib/account-gate.ts) and
 * there is still no account a plan can bind to: Subscribe asks for one.
 */
export const ANON_SESSION = { ...STORE_SESSION, user: { ...STORE_SESSION.user, email: "", is_anonymous: true, new_email: "guest@example.com" } };

const DAY = 86_400_000;
export const isoIn = (d) => new Date(Date.now() + d * DAY).toISOString();

/** Premium's three plans (lib/premium-plans.ts), in the sheet's order. */
export const YEARLY = "com.speakethos.app.premium.yearly";
export const MONTHLY = "com.speakethos.app.premium.monthly";
export const WEEKLY = "com.speakethos.app.premium.weekly";
/** The free trial's length on every plan (App Store Connect: FREE_TRIAL, TWO_WEEKS). */
export const TRIAL_DAYS = 14;

/** When `trialSandbox`'s free week started: a minute before this module loaded. */
export const SANDBOX_TRIAL_START = new Date(Date.now() - 60_000).toISOString();

/** App Store rows as migrations 0042 and 0043 keep them, by Apple's state. */
export const APPLE_ROWS = {
  renews: { status: 1, expires_at: isoIn(21), grace_until: null, auto_renew: true, billing_retry: false, revoked_at: null },
  ending: { status: 1, expires_at: isoIn(21), grace_until: null, auto_renew: false, billing_retry: false, revoked_at: null },
  grace: { status: 4, expires_at: isoIn(-2), grace_until: isoIn(14), auto_renew: true, billing_retry: true, revoked_at: null },
  retry: { status: 3, expires_at: isoIn(-20), grace_until: isoIn(-4), auto_renew: true, billing_retry: true, revoked_at: null },
  ended: { status: 2, expires_at: isoIn(-9), grace_until: null, auto_renew: false, billing_retry: false, revoked_at: null },
  /* Set to end, and past its end an hour ago, with Apple's expiry notice still on its way (#805): Premium stays on to the backstop's end. */
  lapsed: { status: 1, expires_at: isoIn(-1 / 24), grace_until: null, auto_renew: false, billing_retry: false, revoked_at: null },
  /* Past its end an hour ago with auto-renew on (#809): Apple renewed it, or is retrying the charge, and neither notice has landed. */
  lapsedRenews: { status: 1, expires_at: isoIn(-1 / 24), grace_until: null, auto_renew: true, billing_retry: false, revoked_at: null },
  /* Paywall v2 (WP2's 0043): a free week started yesterday, renewing, then cancelled in it. Production, so the row's end is the trial's. */
  trialRenews: { status: 1, expires_at: isoIn(6), grace_until: null, auto_renew: true, billing_retry: false, revoked_at: null, in_trial: true, trial_started_at: isoIn(-1), cancelled_in_trial_at: null, environment: "Production" },
  trialEnding: { status: 1, expires_at: isoIn(6), grace_until: null, auto_renew: false, billing_retry: false, revoked_at: null, in_trial: true, trial_started_at: isoIn(-1), cancelled_in_trial_at: isoIn(-0.5), environment: "Production" },
  /* A free week bought a minute before the gate started, in Sandbox (TestFlight, App Review): Apple's row ends it 3 minutes on, so its end is read fresh each time. The plan surfaces draw the customer's end, the start plus StoreKit's week (#779). */
  get trialSandbox() {
    return { status: 1, expires_at: new Date(Date.now() + 3 * 60_000).toISOString(), grace_until: null, auto_renew: true, billing_retry: false, revoked_at: null, in_trial: true, trial_started_at: SANDBOX_TRIAL_START, cancelled_in_trial_at: null, environment: "Sandbox" };
  },
};
/** The states in which the account has Premium now. */
const ON = ["renews", "ending", "grace", "trialRenews", "trialEnding", "trialSandbox", "lapsed", "lapsedRenews"];
/** Premium's end as lib/billing.ts writePaidPremium writes it: the paid time plus 3 days. */
const PREMIUM_UNTIL = { lapsed: isoIn(3 - 1 / 24), lapsedRenews: isoIn(3 - 1 / 24) };

/** The store's bridge and the server's App Store routes, on `context`. */
export async function withStore(context, store) {
  await context.addInitScript((store) => {
    const methods = ["getProducts", "purchaseProduct", "finishTransaction", "getPurchases", "restorePurchases", "manageSubscriptions", "getUnfinishedTransactions", "removeListener"];
    const lnMethods = ["checkPermissions", "requestPermissions", "schedule", "cancel", "getPending", "removeListener"];
    const notify = ["granted", "prompt", "denied"].includes(store.notify) ? store.notify : null;
    const np = (window.__np = { calls: [], listeners: {} });
    // What iOS holds, kept across the tab's reloads as iOS keeps it, and
    // every call to the notifications plugin, kept the same way (`lnLog`).
    const read = (key, fallback) => {
      try {
        const v = sessionStorage.getItem(key);
        return v === null ? fallback : JSON.parse(v);
      } catch {
        return fallback;
      }
    };
    const write = (key, v) => {
      try {
        sessionStorage.setItem(key, JSON.stringify(v));
      } catch {}
    };
    np.perm = read("appstore.perm", notify);
    np.pending = read("appstore.pending", store.pending ?? []);
    const keep = () => {
      write("appstore.perm", np.perm);
      write("appstore.pending", np.pending);
    };
    window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
    window.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => "ios",
      Plugins: {},
      PluginHeaders: [
        { name: "NativePurchases", methods: [...methods.map((name) => ({ name, rtype: "promise" })), { name: "addListener", rtype: "callback" }] },
        ...(notify ? [{ name: "LocalNotifications", methods: [...lnMethods.map((name) => ({ name, rtype: "promise" })), { name: "addListener", rtype: "callback" }] }] : []),
      ],
      nativePromise(plugin, method, options) {
        const shown = JSON.parse(JSON.stringify(options ?? {}));
        np.calls.push({ plugin, method, options: shown, t: performance.now() });
        if (plugin === "LocalNotifications" && notify) {
          write("appstore.lnlog", [...read("appstore.lnlog", []), { method, options: shown, path: location.pathname, at: Date.now() }]);
          if (method === "checkPermissions") return Promise.resolve({ display: np.perm });
          if (method === "requestPermissions") {
            if (np.perm === "prompt") np.perm = store.answer === "denied" ? "denied" : "granted";
            keep();
            return Promise.resolve({ display: np.perm });
          }
          if (method === "schedule") {
            // iOS replaces a pending request with the same id.
            for (const n of shown.notifications ?? []) np.pending = [...np.pending.filter((p) => p.id !== n.id), n];
            keep();
            return Promise.resolve({ notifications: (shown.notifications ?? []).map((n) => ({ id: n.id })) });
          }
          if (method === "cancel") {
            const ids = new Set((shown.notifications ?? []).map((n) => n.id));
            np.pending = np.pending.filter((p) => !ids.has(p.id));
            keep();
            return Promise.resolve({});
          }
          if (method === "getPending") return Promise.resolve({ notifications: np.pending });
          return Promise.resolve({});
        }
        if (plugin !== "NativePurchases") return Promise.reject({ code: "UNIMPLEMENTED", message: "not in this stub" });
        const bought = (options && options.productIdentifier) || "com.speakethos.app.premium.monthly";
        const tx = { transactionId: "2000000999000002", productIdentifier: bought, purchaseDate: new Date().toISOString(), jwsRepresentation: "eyJ.check.jws", willCancel: false };
        if (method === "getProducts") {
          if (store.products === "hang") return new Promise(() => {});
          if (store.products === "fail") return Promise.reject({ message: "Cannot connect to iTunes Store" });
          if (store.products === "none") return Promise.resolve({ products: [] });
          const au = store.storefront === "AU";
          const money = au ? { currencyCode: "AUD", currencySymbol: "$", sign: "A$" } : { currencyCode: "USD", currencySymbol: "$", sign: "US$" };
          // capgo's iOS mapping of a StoreKit introductory offer (Product+CapacitorPurchasesPlugin.swift): a free 2 weeks.
          const free = { identifier: "", type: 0, price: 0, priceString: `${money.sign}0.00`, currencySymbol: "$", currencyCode: money.currencyCode, paymentMode: 0, numberOfPeriods: 1, subscriptionPeriod: { numberOfUnits: 2, unit: 1, unitString: "week" } };
          // A pay-up-front week: an introductory offer that is not a free trial (plan 4.1, Fallbacks).
          const paidWeek = { ...free, price: 1.99, priceString: `${money.sign}1.99`, paymentMode: 1, subscriptionPeriod: { numberOfUnits: 1, unit: 1, unitString: "week" } };
          const intro = { trial: [free, 2], used: [free, 1], unknown: [free, 0], paid: [paidWeek, 2] }[store.intro];
          // StoreKit's own order, never the sheet's: the page sorts them.
          const plans = [
            { identifier: "com.speakethos.app.premium.weekly", price: au ? 4.99 : 2.99, unit: 1 },
            { identifier: "com.speakethos.app.premium.monthly", price: au ? 12.99 : 9.99, unit: 2 },
            { identifier: "com.speakethos.app.premium.yearly", price: au ? 79.99 : 49.99, unit: 3 },
          ];
          const asked = new Set((options && options.productIdentifiers) || []);
          const answer = {
            products: plans
              .filter((p) => asked.has(p.identifier))
              .map((p) => ({
                identifier: p.identifier,
                title: "Ethos Premium",
                description: "",
                price: p.price,
                priceString: `${money.sign}${p.price.toFixed(2)}`,
                currencyCode: money.currencyCode,
                currencySymbol: money.currencySymbol,
                subscriptionPeriod: { numberOfUnits: 1, unit: p.unit },
                discounts: [],
                introductoryPrice: null,
                ...(intro && (!store.introOn || store.introOn.includes(p.identifier)) ? { introductoryPrice: intro[0], introEligibility: intro[1] } : {}),
              })),
          };
          if (store.products === "held") return new Promise((r) => (np.release = () => r(answer)));
          if (store.products === "slow") return new Promise((r) => setTimeout(() => r(answer), store.productsDelay ?? 1500));
          return Promise.resolve(answer);
        }
        if (method === "purchaseProduct") {
          if (store.purchase === "pending") return Promise.reject({ message: "Transaction pending" });
          if (store.purchase === "fail") return Promise.reject({ message: "The App Store is unavailable" });
          if (store.purchase === "offline") return Promise.reject({ message: "The Internet connection appears to be offline." });
          return new Promise((r) => setTimeout(() => r({ ...tx, appAccountToken: options.appAccountToken, needsFinish: true }), 200));
        }
        if (method === "restorePurchases" && store.restore === "hang") return new Promise(() => {});
        if (method === "getPurchases") return Promise.resolve({ purchases: store.owned ? [tx] : [] });
        if (method === "getUnfinishedTransactions") return Promise.resolve({ transactions: [] });
        return Promise.resolve({});
      },
      nativeCallback(plugin, method, options, cb) {
        np.calls.push({ plugin, method, options: JSON.parse(JSON.stringify(options ?? {})), t: performance.now() });
        if (method === "addListener") np.listeners[`${plugin}.${options.eventName}`] = np.listeners[options.eventName] = cb;
        return String(np.calls.length);
      },
    };
  }, store);
  await appleRoutes(context, store);
}

/** What an "ok" verify says of the purchase (plan 5.3), by `store.trial`; undefined for v1's answer. */
function trialAnswer(store, now) {
  const purchasedAt = new Date(now).toISOString();
  if (store.trial === "free_trial") {
    const sandbox = (store.trialEnv ?? "Sandbox") === "Sandbox";
    return { offer: "free_trial", expiresAt: new Date(now + (sandbox ? 3 * 60_000 : TRIAL_DAYS * DAY)).toISOString(), purchasedAt, offerPeriod: "P2W", environment: sandbox ? "Sandbox" : "Production" };
  }
  if (store.trial === "none") return { offer: "none", expiresAt: new Date(now + 30 * DAY).toISOString(), purchasedAt, offerPeriod: null, environment: store.trialEnv === "Production" ? "Production" : "Sandbox" };
  return undefined;
}

/** The server's App Store side: verify per leg, and the account's App Store row and profile for `store.apple`. Registered after the fixtures' routes, so these answer first. */
export async function appleRoutes(context, store) {
  await context.route("**/api/billing/apple/verify", (route) => {
    const v = store.verify ?? "ok";
    if (v === "other") return route.fulfill(json({ error: "This plan is on another Ethos account, t•••@gmail.com.", otherAccount: "t•••@gmail.com" }, 409));
    if (v === "down") return route.fulfill(json({ error: "Ethos couldn't confirm the purchase yet. It's kept, and checked again when Ethos next opens." }, 503));
    if (v === "testOnly") return route.fulfill(json({ error: "Test purchases unlock Premium on test accounts only.", testOnly: true }, 422));
    if (v === "refused") return route.fulfill(json({ error: "This purchase couldn't be verified." }, 422));
    const trial = trialAnswer(store, Date.now());
    if (!trial) return route.fulfill(json({ premium: true, plan: { status: 1, expiresAt: isoIn(30), graceUntil: null, autoRenew: true, environment: "Sandbox" } }));
    return route.fulfill(json({ premium: true, plan: { status: 1, expiresAt: trial.expiresAt, graceUntil: null, autoRenew: true, environment: trial.environment }, trial }));
  });
  await context.route("http://supabase.local/rest/v1/apple_subscriptions**", (route) =>
    route.fulfill(json(store.apple ? [{ original_transaction_id: "2000000999000001", product_id: store.appleProduct ?? MONTHLY, environment: "Sandbox", updated_at: isoIn(-1), ...APPLE_ROWS[store.apple] }] : []))
  );
  if (store.apple) {
    const on = ON.includes(store.apple);
    await context.route("http://supabase.local/rest/v1/profiles**", (route) => {
      const single = /vnd\.pgrst\.object/.test(route.request().headers()["accept"] ?? "");
      const p = { ...profile, premium: on, premium_until: on ? (PREMIUM_UNTIL[store.apple] ?? isoIn(24)) : null, premium_source: on ? "apple" : null };
      return route.fulfill(json(single ? p : [p]));
    });
  }
}

/** Every call the page made to `plugin` (optionally one method), in order. */
export const pluginCalls = (page, plugin, method) =>
  page.evaluate(([p, m]) => (window.__np?.calls ?? []).filter((c) => c.plugin === p && (!m || c.method === m)), [plugin, method ?? null]);

/** Every call to capgo's NativePurchases (optionally one method). */
export const npCalls = (page, method) => pluginCalls(page, "NativePurchases", method);

/**
 * Every call to the notifications plugin in this tab, across its reloads,
 * in order: `{ method, options, path, at }`.
 */
export const lnLog = (page) =>
  page.evaluate(() => {
    try {
      return JSON.parse(sessionStorage.getItem("appstore.lnlog") ?? "[]");
    } catch {
      return [];
    }
  });

/** The trial reminders (id 4390, plan 5.4) a log's `schedule` calls booked. */
export const trialBookings = (log) =>
  log.filter((c) => c.method === "schedule").flatMap((c) => c.options?.notifications ?? []).filter((n) => n.id === 4390);

/* ---- paywall v2's flags, as the build read them ------------------------- */

/**
 * `NEXT_PUBLIC_APP_PAYWALL_V2` as lib/app-money.ts `paywallV2Mode` reads
 * it. A script is told the build's flags by the same variables the build
 * was given: run it with them set as they were for `next build`.
 */
export function paywallV2Mode(flag) {
  const v = (flag ?? "").trim().toLowerCase();
  if (["off", "v1", "false", "0", "no"].includes(v)) return "off";
  return v === "new-shell" ? "new-shell" : "all";
}
/** `NEXT_PUBLIC_APP_TRIAL_COPY` as lib/app-money.ts `trialCopyOn` reads it. */
export const trialCopyOn = (flag) => (flag ?? "").trim().toLowerCase() !== "off";
/**
 * Whether GOLDEN_WRITE may write Terms' App Store golden
 * (scripts/golden/terms-app-store-v1.html, the section 1.0.0 was reviewed
 * with; #794): only from a build with both paywall v2 flags unset, and
 * only when the drawn lines say no trial. Any flag set refuses, whatever
 * is drawn, so the v1 golden can only ever come from a flags-unset build.
 */
export function termsGoldenWritable({ v2Flag, trialCopyFlag, lines }) {
  const set = (f) => (f ?? "").trim() !== "";
  if (set(v2Flag) || set(trialCopyFlag)) return false;
  return !lines.some((l) => /\btrial\b/i.test(l));
}
/** Whether a shell with agent `ua` draws v2 under `mode` (lib/app-money.ts `paywallV2Here`, in the app). */
export function v2For(mode, ua) {
  if (mode === "all") return true;
  if (mode !== "new-shell") return false;
  const v = /\bEthosApp\/(\d+(?:\.\d+)*)/.exec(ua ?? "")?.[1];
  if (!v) return false;
  const a = v.split(".").map(Number);
  const b = [1, 0, 1];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return true;
}

/* ---- the trial's dates, as a person in the context's zone reads them ---- */

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const HOUR = 3_600_000;

/** The calendar date `t` falls on in `zone`, as { y, m, d }. */
export function localDate(t, zone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" })
      .formatToParts(t)
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, Number(p.value)])
  );
  return { y: parts.year, m: parts.month, d: parts.day };
}
const plusDays = (x, n) => {
  const w = new Date(Date.UTC(x.y, x.m - 1, x.d + n));
  return { y: w.getUTCFullYear(), m: w.getUTCMonth() + 1, d: w.getUTCDate() };
};
/** "Sat 19 Dec" (plan 3.2 `{cancelBy}`, `{endShort}`; the year never applies inside a week). */
export const dayLabel = (x) => `${WD[new Date(Date.UTC(x.y, x.m - 1, x.d)).getUTCDay()]} ${x.d} ${MON[x.m - 1]}`;
/**
 * The cancel-by date for a trial ending at `end` (plan 4.1): the latest
 * local date whose next midnight is at or before the end less 25 hours.
 * Outside a clock change that is the day before the one the limit falls on.
 */
export const cancelByDate = (end, zone) => plusDays(localDate(end - 25 * HOUR, zone), -1);
/** A free week bought at `t`: its end, 168 hours on (plan 4.1). */
export const weekFrom = (t) => t + 7 * DAY;
/** The free trial (2 weeks) bought at `t`: its end, 336 hours on. */
export const trialFrom = (t) => t + TRIAL_DAYS * DAY;
/** How many local days from `t`'s date to `end`'s, in `zone`: the timeline's "Day N". */
export const dayNumber = (t, end, zone) => {
  const a = localDate(t, zone);
  const b = localDate(end, zone);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / DAY);
};
/** The local wall clock of `t` in `zone`, "HH:MM". */
export const clockAt = (t, zone) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t);
