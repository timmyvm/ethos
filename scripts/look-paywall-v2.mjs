/**
 * Paywall v2's camera (docs/paywall-v2/plan.md, WP5's look loop and WP6's
 * integrated one): the iPhone app's Premium sheet as the app's web view
 * draws it, on the App Store stub scripts/check-app-money.mjs asserts
 * against (scripts/app-store-stub.mjs), so the shots and the gate see the
 * same sheet. Light and dark, at 320x568, 390x844 and 430x932 unless
 * LOOK_SIZES says otherwise (320x692 under an iPhone's 59/34 insets is
 * `320x692i`).
 *
 *   before  v1, in the 1.0 shell: the ready sheet, the free-trial offer it
 *           ignores, and its "You're in". Shoot it on the untouched base.
 *   after   v2, in the 1.0 shell (17 Dec: v2 is the default, NEXT_PUBLIC_APP_PAYWALL_V2
 *           unset): the three plans with Yearly, Monthly and Weekly picked,
 *           an Apple Account past its trial, every state in plan 3.4, the
 *           trial's "You're in" under each notification permission with
 *           its reminder booked by itself, a paid "You're in", one
 *           question open, the trial's "You're in" over /boss, and
 *           Settings, Plan during a trial and after its cancel. StoreKit
 *           prices it in Australia's storefront (Timothy's prices) unless
 *           LOOK_STOREFRONT=US.
 *   strip   frame strips (0, 80, 160, 240 and 400 ms after the moment,
 *           frame 0 the frame before it): the product landing on the
 *           trial's shelf (the loading-to-trial morph) and the purchase
 *           landing on the trial's "You're in". Each strip is laid side by
 *           side through scripts/sheet.mjs.
 *
 * Name scenes after the mode to shoot only those. Files land in LOOK_OUT
 * (docs/look/paywall-v2 by default) as `<mode>-<scene>-<size>-<theme>.png`.
 * A scene whose sheet never showed is said, and the run exits 1.
 *
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:4457 node scripts/look-paywall-v2.mjs after [scene ...]
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { billingApiRoute, billingMode, json, resetPlan, seed, supabaseRoute } from "./look-fixtures.mjs";
import { ANON_SESSION, STORE_SESSION, UA, withStore } from "./app-store-stub.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:4457";
const OUT = process.env.LOOK_OUT ?? "docs/look/paywall-v2";
const [mode = "after", ...only] = process.argv.slice(2);
if (!["before", "after", "strip"].includes(mode)) {
  console.error("usage: node scripts/look-paywall-v2.mjs <before|after|strip> [scene ...]");
  process.exit(1);
}
const SIZES = (process.env.LOOK_SIZES ?? "320x568,390x844,430x932").split(",").map((s) => {
  const [w, h] = s.replace(/i$/, "").split("x").map(Number);
  return { w, h, insets: s.endsWith("i") ? { top: 59, bottom: 34 } : null, name: s };
});
const THEMES = (process.env.LOOK_THEMES ?? "light,dark").split(",");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SHEET = '[role="dialog"][aria-label="Premium"]';
const V2 = '[data-look="paywall-v2"]';
/** The sheet this mode photographs: v1's dialog before, v2's root after. */
const ROOT = mode === "before" ? SHEET : V2;
const look = (name) => `${ROOT} [data-look="${name}"]`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

/** LOOK_SCALE=3 at 393x852 is an iPhone's own 1179x2556 (App Store review screenshots). */
async function open({ size, theme, store = {}, plan = "free", anon = false, agent = UA, scale = Number(process.env.LOOK_SCALE ?? 2) }) {
  resetPlan(plan);
  billingMode.checkout = "account";
  const context = await browser.newContext({
    viewport: { width: size.w, height: size.h }, deviceScaleFactor: scale, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: theme, serviceWorkers: "block", userAgent: agent,
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/billing/**", billingApiRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.addInitScript(seed, { theme, session: anon ? ANON_SESSION : STORE_SESSION });
  // The dev overlay's badge, should the server be `next dev`.
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  await withStore(context, { storefront: process.env.LOOK_STOREFRONT ?? "AU", ...store });
  const page = await context.newPage();
  if (size.insets) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { ...size.insets, left: 0, right: 0 } });
  }
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, errors };
}

async function sheetAt(page, path, until = "paywall-terms") {
  await page.goto(`${BASE}${path}`);
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 15000 }).catch(() => {});
  const up = await page.waitForSelector(ROOT, { timeout: 12000 }).then(() => true, () => false);
  if (up && until) await page.waitForSelector(look(until), { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await sleep(1200);
  return up;
}
const tapSubscribe = (page) => page.locator(look("paywall-subscribe")).click({ timeout: 5000 });
/** Pick a plan by its period ("year", "month", "week"). */
const pick = (period) => async (page) => {
  if (!(await sheetAt(page, "/?paywall=1"))) return false;
  await page.locator(look(`paywall-plan-${period}`)).click({ timeout: 5000 });
  await sleep(500);
  return true;
};
const tapRestore = (page) => page.locator(`${ROOT} button`, { hasText: /^Restore$/ }).click({ timeout: 5000 });
/** "You're in", shot once it has landed: v1's carries on 900ms after it, so it is shot at 300. */
const youreIn = (page, after = 1200) => page.waitForSelector(look("paywall-youre-in"), { timeout: 10000 }).then(() => sleep(after));
const youreInFrom = (path = "/?paywall=1", after = 1200) => async (page) => {
  if (!(await sheetAt(page, path))) return false;
  await tapSubscribe(page);
  await youreIn(page, after);
  return true;
};
/** Open a question's row in place. */
const askAt = (which) => async (page) => {
  if (!(await sheetAt(page, "/?paywall=1"))) return false;
  const row = page.locator(look(`paywall-q-${which}`)).first();
  const own = await row.evaluate((el) => el.matches("button, summary, [role=button]")).catch(() => false);
  await (own ? row : row.locator("button, summary, [role=button]").first()).click({ timeout: 3000 });
  await sleep(700);
  await row.scrollIntoViewIfNeeded().catch(() => {});
  await sleep(400);
  return true;
};
const settingsPlan = async (page) => {
  await page.goto(`${BASE}/settings/plan`);
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 15000 }).catch(() => {});
  await sleep(1200);
  return true;
};

/** Each scene: what opens it, and the walk to the moment it is shot at. */
const SCENES = {
  before: {
    ready: { store: {}, go: (p) => sheetAt(p, "/?paywall=1") },
    "trial-offer": { store: { intro: "trial" }, go: (p) => sheetAt(p, "/?paywall=1") },
    "youre-in": { store: { trial: "free_trial", notify: "granted" }, go: youreInFrom("/?paywall=1", 300) },
  },
  after: {
    /* The three plans (17 Dec): Yearly picked on open, then Monthly, then Weekly; and an Apple Account past its trial. */
    "plans-yearly": { store: { intro: "trial", notify: "granted" }, go: (p) => sheetAt(p, "/?paywall=1") },
    "plans-monthly": { store: { intro: "trial", notify: "granted" }, go: pick("month") },
    "plans-weekly": { store: { intro: "trial", notify: "granted" }, go: pick("week") },
    "plans-ineligible": { store: { intro: "used", notify: "granted" }, go: (p) => sheetAt(p, "/?paywall=1") },
    "plans-youre-in": {
      store: { intro: "trial", trial: "free_trial", trialEnv: "Production", notify: "granted" },
      go: async (p) => {
        if (!(await youreInFrom()(p))) return false;
        await p.waitForFunction((root) => /Reminder set for/.test(document.querySelector(root)?.textContent ?? ""), ROOT, { timeout: 5000 }).catch(() => {});
        await sleep(600);
        return true;
      },
    },
    trial: { store: { intro: "trial", notify: "granted" }, go: (p) => sheetAt(p, "/?paywall=1") },
    "no-trial": { store: { intro: "used", notify: "granted" }, go: (p) => sheetAt(p, "/?paywall=1") },
    loading: { store: { intro: "trial", products: "hang" }, go: (p) => sheetAt(p, "/?paywall=1", null) },
    "no-product": { store: { intro: "trial", products: "none" }, go: (p) => sheetAt(p, "/?paywall=1", null) },
    pending: { store: { intro: "trial", purchase: "pending" }, go: async (p) => (await sheetAt(p, "/?paywall=1")) && (await tapSubscribe(p), await sleep(1800), true) },
    kept: { store: { intro: "trial", verify: "down" }, go: async (p) => (await sheetAt(p, "/?paywall=1")) && (await tapSubscribe(p), await sleep(1800), true) },
    other: { store: { intro: "trial", verify: "other" }, go: async (p) => (await sheetAt(p, "/?paywall=1")) && (await tapSubscribe(p), await sleep(1800), true) },
    have: { store: { intro: "trial" }, plan: "code", go: (p) => sheetAt(p, "/?paywall=1", null) },
    failed: { store: { intro: "trial", purchase: "fail" }, go: async (p) => (await sheetAt(p, "/?paywall=1")) && (await tapSubscribe(p), await sleep(1800), true) },
    "test-only": { store: { intro: "trial", verify: "testOnly" }, go: async (p) => (await sheetAt(p, "/?paywall=1")) && (await tapSubscribe(p), await sleep(1800), true) },
    "restore-none": { store: { intro: "trial", owned: false }, go: async (p) => (await sheetAt(p, "/?paywall=1")) && (await tapRestore(p), await sleep(1800), true) },
    restoring: { store: { intro: "trial", restore: "hang" }, go: async (p) => (await sheetAt(p, "/?paywall=1")) && (await tapRestore(p), await sleep(900), true) },
    "needs-account": { store: { intro: "trial" }, anon: true, go: async (p) => (await sheetAt(p, "/?paywall=1")) && (await tapSubscribe(p), await sleep(1800), true) },
    "youre-in-granted": { store: { intro: "trial", trial: "free_trial", notify: "granted" }, go: youreInFrom() },
    "youre-in-prompt": { store: { intro: "trial", trial: "free_trial", notify: "prompt" }, go: youreInFrom() },
    "youre-in-denied": { store: { intro: "trial", trial: "free_trial", notify: "denied" }, go: youreInFrom() },
    "youre-in-no-plugin": { store: { intro: "trial", trial: "free_trial", notify: "absent" }, go: youreInFrom() },
    "youre-in-set": {
      store: { intro: "trial", trial: "free_trial", notify: "granted" },
      go: async (p) => {
        // Booked by itself once the trial is verified (17 Dec): no tap.
        if (!(await youreInFrom()(p))) return false;
        await p.waitForFunction((root) => /Reminder set for/.test(document.querySelector(root)?.textContent ?? ""), ROOT, { timeout: 5000 }).catch(() => {});
        await sleep(500);
        return true;
      },
    },
    "youre-in-paid": { store: { intro: "trial", trial: "none", notify: "granted" }, go: youreInFrom("/?paywall=1", 300) },
    "question-forget": { store: { intro: "trial", notify: "granted" }, go: askAt("forget") },
    "question-worth": { store: { intro: "trial", notify: "granted" }, go: askAt("worth") },
    "youre-in-boss": { store: { intro: "trial", trial: "free_trial", notify: "granted" }, go: youreInFrom("/boss?paywall=1") },
    "plan-trial": { store: { apple: "trialRenews", notify: "granted" }, page: true, go: settingsPlan },
    "plan-trial-set": {
      store: { apple: "trialRenews", notify: "granted" },
      page: true,
      go: async (p) => {
        await settingsPlan(p);
        const row = p.locator('[data-look="plan-trial-remind"]');
        const own = await row.evaluate((el) => el.matches("button, a, [role=button]")).catch(() => false);
        await (own ? row : row.locator("button, [role=button]").first()).click({ timeout: 3000 }).catch(() => {});
        await sleep(1200);
        return true;
      },
    },
    "plan-trial-cancelled": { store: { apple: "trialEnding", notify: "granted" }, page: true, go: settingsPlan },
    /* The review of 16 Dec: the timeline where no reminder can ring, the Questions while a purchase is out, and a Sandbox trial on Settings, Plan (#778, #779). */
    "trial-denied": { store: { intro: "trial", notify: "denied" }, go: (p) => sheetAt(p, "/?paywall=1") },
    "pending-questions": {
      store: { intro: "trial", purchase: "pending" },
      go: async (p) => {
        if (!(await sheetAt(p, "/?paywall=1"))) return false;
        await tapSubscribe(p);
        await sleep(1800);
        for (const which of ["worth", "cancel"]) {
          const row = p.locator(look(`paywall-q-${which}`)).first();
          const own = await row.evaluate((el) => el.matches("button, summary, [role=button]")).catch(() => false);
          await (own ? row : row.locator("button, summary, [role=button]").first()).click({ timeout: 3000 }).catch(() => {});
          await sleep(500);
        }
        await p.locator(look("paywall-questions")).scrollIntoViewIfNeeded().catch(() => {});
        await sleep(400);
        return true;
      },
    },
    "plan-trial-sandbox": { store: { apple: "trialSandbox", intro: "used", notify: "granted" }, page: true, go: settingsPlan },
  },
};

/** The strips: what opens the sheet, and the moment (frame 0 is shot just before it). */
const STRIPS = {
  "morph-loading-to-trial": {
    store: { intro: "trial", products: "held", notify: "granted" },
    ready: (p) => sheetAt(p, "/?paywall=1", null),
    moment: (p) => p.evaluate(() => window.__np.release?.()),
  },
  "purchase-to-youre-in": {
    store: { intro: "trial", trial: "free_trial", notify: "granted" },
    ready: (p) => sheetAt(p, "/?paywall=1"),
    moment: async (p) => {
      await tapSubscribe(p);
      // StoreKit's sheet and the server take their time; the strip starts as the moment lands.
      await p.waitForSelector(look("paywall-youre-in"), { state: "attached", timeout: 10000 });
    },
  },
};

let missing = 0;
const shot = async (page, file) => {
  await page.screenshot({ path: file });
  console.log(`shot  ${file}`);
};

if (mode === "strip") {
  const FRAMES = [80, 160, 240, 400];
  for (const [name, strip] of Object.entries(STRIPS)) {
    if (only.length && !only.includes(name)) continue;
    for (const size of SIZES) {
      for (const theme of THEMES) {
        const { context, page } = await open({ size, theme, store: strip.store });
        try {
          if (!(await strip.ready(page))) {
            console.log(`MISSING  strip ${name} ${size.name} ${theme}: the sheet never showed`);
            missing++;
            continue;
          }
          const base = join(OUT, `strip-${name}-${size.name}-${theme}`);
          const files = [`${base}-0000.png`];
          await shot(page, files[0]);
          await strip.moment(page);
          const t0 = Date.now();
          for (const ms of FRAMES) {
            await sleep(Math.max(0, ms - (Date.now() - t0)));
            const f = `${base}-${String(ms).padStart(4, "0")}.png`;
            await shot(page, f);
            files.push(f);
          }
          const sheetScript = fileURLToPath(new URL("./sheet.mjs", import.meta.url));
          try {
            execFileSync(process.execPath, [sheetScript, `${base}.jpg`, "5", "260", "900", ...files.map((f, i) => `${["0", ...FRAMES][i]}ms=${f}`)], {
              stdio: "inherit",
              env: { ...process.env, SHEET_GROUND: theme },
            });
          } catch (e) {
            console.log(`(no strip sheet for ${base}: ${e.message.slice(0, 80)})`);
          }
        } finally {
          await context.close();
        }
      }
    }
  }
} else {
  for (const [name, scene] of Object.entries(SCENES[mode])) {
    if (only.length && !only.includes(name)) continue;
    for (const size of SIZES) {
      for (const theme of THEMES) {
        const { context, page, errors } = await open({ size, theme, store: scene.store, plan: scene.plan ?? "free", anon: !!scene.anon });
        try {
          const reached = await scene.go(page).catch((e) => {
            console.log(`  (${name}: ${e.message.split("\n")[0].slice(0, 120)})`);
            return false;
          });
          const there = scene.page ? true : (await page.locator(ROOT).count()) > 0;
          if (!reached || !there) {
            console.log(`MISSING  ${mode} ${name} ${size.name} ${theme}: ${scene.page ? "the walk failed" : "the sheet never showed"}`);
            missing++;
          }
          await shot(page, join(OUT, `${mode}-${name}-${size.name}-${theme}.png`));
          if (errors.length) console.log(`  page errors: ${errors.join(" | ")}`);
        } finally {
          await context.close();
        }
      }
    }
  }
}

await browser.close();
console.log(missing ? `${missing} scene(s) missing` : "all shot");
process.exit(missing ? 1 : 0);
