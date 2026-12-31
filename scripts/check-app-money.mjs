/**
 * Money, held in a browser (lib/app-money.ts; App Review 3.1.1, 3.1.2, 3.1.3). What every
 * state of it says is held without one, by lib/premium-words.test.ts; this holds what only
 * a browser shows: where anything about money is drawn at all, what a press sends and never
 * sends, what fits on the first screen, and what was said from the first frame.
 *
 * There are three places Premium can be, and all three are walked:
 *
 *   nothing for sale   a browser while Checkout is shut, and a build of the app without the
 *                      App Store in it. No page opens the sheet or says the word: Settings,
 *                      Plan says what the free plan gives, on a sheet of its own, and in a
 *                      browser the last row of Help takes a code.
 *   the iPhone app     the App Store’s three plans at StoreKit’s prices: never a price of
 *                      ours, a code or a way to pay outside it, and no press in it reaches
 *                      Stripe or /api/redeem. A plan bought on the web is said without its
 *                      price or its card.
 *   the website open   ours, whose price goes down every month, paid through Stripe.
 *
 * The App Store is a stub on the shell’s bridge (scripts/app-store-stub.mjs), priced in US$,
 * so a price on the screen is provably StoreKit’s and never lib/pricing.ts’s.
 *
 * Run it on a build with Checkout shut and again on one with NEXT_PUBLIC_CHECKOUT_OPEN=1: it
 * asks the website which it is, and the app’s legs must pass on both. A build with
 * NEXT_PUBLIC_APP_TRIAL_COPY=off is held to a sheet that says no trial; hand this the same.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3124
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     LOOK_BASE=http://localhost:3124 node scripts/check-app-money.mjs            every leg
 *     ... node scripts/check-app-money.mjs offers fit                             some of them
 *     GATE_SLOW=4 LOOK_BASE=http://localhost:3123 ...                             on a dev server
 *     GATE_CHECKOUT=1 GATE_SLOW=4 LOOK_BASE=http://localhost:3123 ...             and with the web open
 *   (a dev server leaves the switch’s name in the page, so it can be answered there; a build has it written in)
 *
 * The legs: shut openers code plan drop paid terms help settings apple offers questions
 * states fit plans buy goes away demos trial redeem.
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import { billingApiRoute, billingMode, json, resetPlan, seed, session, supabaseRoute } from "./look-fixtures.mjs";
import { ANON_SESSION, APPLE_ROWS, MONTHLY, SANDBOX_TRIAL_START, STORE_SESSION, UA, WEEKLY, YEARLY, appleRoutes, cancelByDate, clockAt, dayLabel, lnLog, localDate, npCalls, trialBookings, trialCopyOn, trialFrom, withStore } from "./app-store-stub.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3124";
/** Whether this build may say a trial, read from the variable `next build` read. */
const TRIAL = trialCopyOn(process.env.NEXT_PUBLIC_APP_TRIAL_COPY);
const ONLY = process.argv.slice(2);
const want = (leg) => ONLY.length === 0 || ONLY.includes(leg);
/** How many times longer to wait for a page than a build needs: GATE_SLOW=4 on a busy dev server. */
const SLOW = Number(process.env.GATE_SLOW ?? 1);
const HALF_SAVED = /Invalid or unexpected token|Unexpected end of input|Loading chunk|ChunkLoadError|exist in target module/i;
/** A dev server draws its first page with Checkout shut, and a page told that it is open says the two differ. */
const FAKED = process.env.GATE_CHECKOUT === "1" ? /hydrat/i : null;
const ZONE = "Australia/Melbourne";
console.log(`(a trial ${TRIAL ? "may" : "may not"} be said${ONLY.length ? `; only ${ONLY.join(", ")}` : ""})`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail && !pass ? `  (${String(detail).slice(0, 420)})` : ""}`);
};

/* ---- what may never be said where ---------------------------------------- */
/** Any price, written any way. */
const PRICED = /A\$|\$\s?\d|\d\.\d\d\b/;
/** Ours: the app types no "A$", and the stub’s storefront is the American one. */
const OURS = /A\$|price drops|every month you stay/;
const CODE = /\binvite code|\ba code\b/i;
/** Paying for a plan bought on the web, which the app may not offer (3.1.3). */
const PAYING = /Card and receipts|Update card|Receipts|Keep Premium after all|Stripe|\bcard\b/i;
const TRIAL_WORDS = /\btrial\b|weeks? free|stays free|Cancel by|No payment due/i;
/** CLAUDE.md’s banned words, as words. */
const BANNED = /\b(gym|workouts?|drills?|reps?|training)\b/i;
/** Any request that would sell, bill or unlock outside the App Store. */
const OUTSIDE = /\/api\/billing\/(checkout|portal|resume)|\/api\/redeem|stripe\.(com|test)/;

const SHEET = '[role="dialog"][aria-label="Premium"]';
const PLAN = '[role="dialog"][aria-label="Your plan"]';
const DROP = '[role="dialog"][aria-label="Your price dropped"]';
/** What the free plan gives, over Settings: /settings/plan goes there for somebody who has no plan. */
const FREE = '[role="dialog"] [data-look="free-plan"]';
const at = (name, root = SHEET) => `${root} [data-look="${name}"]`;
const here = (name) => `main [data-look="${name}"]`;

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

/** A fresh phone. `insets`: its safe area, as an installed iPhone reports it. `watch`: selectors whose every text is kept from the first parse, so a line drawn for one frame is caught (`ever`). */
async function open({ app = false, plan = "free", seen = null, w = 390, h = 844, store = null, anon = false, insets = null, watch = null }) {
  resetPlan(plan);
  billingMode.checkout = "open";
  const context = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: ZONE, colorScheme: "light", serviceWorkers: "block",
    ...(app ? { userAgent: UA } : {}),
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/billing/**", billingApiRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.route(/stripe\.(com|test)/, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "stripe" }));
  await context.addInitScript(seed, { theme: "light", session: anon ? ANON_SESSION : store ? STORE_SESSION : session, seen });
  if (process.env.GATE_CHECKOUT === "1") await context.addInitScript(() => { window.process = { env: { NEXT_PUBLIC_CHECKOUT_OPEN: "1" } }; });
  if (app && !store) {
    /* what the shell injects before the page’s first script, with no plugin behind it */
    await context.addInitScript(() => {
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} };
    });
  }
  if (app && store) await withStore(context, store);
  if (watch) {
    await context.addInitScript((watch) => {
      const kept = (window.__ever = {});
      const last = {};
      const look = () => {
        for (const [key, sel] of Object.entries(watch)) {
          const el = document.querySelector(sel);
          const text = (el?.textContent ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
          if (text && text !== last[key]) (kept[key] ??= []).push({ text, t: performance.now(), path: location.pathname });
          last[key] = text;
        }
      };
      new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true });
    }, watch);
  }
  context.setDefaultNavigationTimeout(30000 * SLOW);
  const page = await context.newPage();
  const errors = [], outside = [], loads = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  page.on("request", (r) => {
    if (OUTSIDE.test(r.url())) outside.push(new URL(r.url()).pathname);
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) loads.push(new URL(r.url()).pathname);
  });
  if (insets) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: insets.top ?? 0, bottom: insets.bottom ?? 0, left: 0, right: 0 } });
  }
  /** Go to a page and let it settle. A dev server restarts itself now and then, and serves a file somebody is half way through saving: there a page that did not come whole is asked for again. */
  const go = async (path, still = true) => {
    for (let n = 1; ; n++) {
      const came = await page.goto(`${BASE}${path}`).then(() => null, (e) => e);
      if (SLOW > 1 && !came) await sleep(1200);
      if (!came && !(SLOW > 1 && errors.some((e) => HALF_SAVED.test(e)))) break;
      if (SLOW === 1 || n === 6) { if (came) throw came; break; }
      errors.length = 0;
      await sleep(8000);
    }
    loads.length = 0;
    if (still) await settle(page);
  };
  return { context, page, go, errors, outside, loads };
}

const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 15000 * SLOW }).catch(() => {});
  await sleep(700);
};

/** One phone for one leg: whatever it threw is a failure, and so is anything it asked for outside the App Store unless the leg `pays`. */
async function leg(what, opts, walk) {
  const it = await open(opts);
  try {
    await walk(it);
  } catch (e) {
    ok(`${what}: walked to its end`, false, String(e?.message ?? e).split("\n")[0]);
  }
  const threw = it.errors.filter((e) => !(SLOW > 1 && HALF_SAVED.test(e)) && !FAKED?.test(e));
  ok(`${what}: threw nothing`, threw.length === 0, threw.join(" | "));
  if (!opts.pays) ok(`${what}: nothing went to Stripe or to a code`, it.outside.length === 0, it.outside.join(", "));
  await it.context.close();
}

/** What stands at `sel`: every word of it, hidden ones and labels too (`all`), or what somebody is given to read or hear. Straight apostrophes, single spaces. */
const read = (page, sel, all = false) =>
  page.evaluate(([sel, all]) => {
    const root = document.querySelector(sel);
    if (!root) return "";
    const out = [];
    const walk = (el) => {
      const style = getComputedStyle(el);
      if (!all && (style.display === "none" || (el.getAttribute("aria-hidden") ?? "false") !== "false")) return;
      for (const a of all ? ["aria-label", "aria-valuetext", "title", "placeholder"] : ["aria-valuetext"]) if (el.hasAttribute(a)) out.push(` ${el.getAttribute(a)} `);
      for (const n of el.childNodes) if (n.nodeType === 3) out.push(n.data); else if (n.nodeType === 1) walk(n);
      if (!/^(inline|contents)/.test(style.display)) out.push(" ");
    };
    walk(root);
    return out.join("").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
  }, [sel, all]);
const count = (page, sel) => page.locator(sel).count();
const has = async (page, sel) => (await count(page, sel)) > 0;
const ever = async (page, key) => (await page.evaluate((k) => window.__ever?.[k] ?? [], key));
const up = (page, sel, ms = 12000) => page.waitForSelector(sel, { timeout: ms * SLOW }).then(() => true, () => false);
const gone = (page, sel = "[role=dialog]") => page.waitForSelector(sel, { state: "detached", timeout: 5000 * SLOW }).then(() => true, () => false);
const press = (page, sel) => page.locator(sel).first().click({ timeout: 5000 }).catch(() => {});
const until = (page, sel, words, ms = 8000) => page.waitForFunction(([sel, words]) => (document.querySelector(sel)?.textContent ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").includes(words), [sel, words], { timeout: ms * SLOW }).then(() => true, () => false);
/** The sheet, open and at rest. False, and said, where it never came. */
async function sheet({ go, page }, what, path = "/you?paywall=1", wait = at("paywall-terms")) {
  await go(path);
  const came = await up(page, SHEET);
  if (!came) return ok(`${what}: the sheet opens`, false), false;
  if (wait) await up(page, wait, 8000);
  await page.evaluate(() => document.fonts.ready);
  await sleep(1100);
  return true;
}
/** What was not said the way COPY-RULES has it: a long dash, a banned word, nothing written as a price. */
const said = (what, words) => {
  const hit = words.match(/[\u2013\u2014]/) ?? words.match(BANNED) ?? words.match(/\S*0\.00\S*|\$\s?0(?![\d.])/);
  ok(`${what}: said the way the app says things`, !hit, hit?.[0]);
};

/** Whether this build’s website sells Premium: the free plan has a key to it. */
let sells = null;
async function webSells() {
  if (sells !== null) return sells;
  const it = await open({});
  await it.go("/settings/plan");
  await up(it.page, FREE);
  sells = await has(it.page, `${FREE} [data-look="premium-door"]`);
  await it.context.close();
  console.log(`(the website ${sells ? "sells" : "does not sell"} Premium here)`);
  return sells;
}

/* ---- dates, as the app writes them --------------------------------------- */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const short = (d) => `${d.d} ${MON[d.m - 1]}`;
const long = (d) => `${d.d} ${MONTHS[d.m - 1]}`;
const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
/** What a trial bought at `t` is said by: the day it ends, the day it can still be stopped by, and the two in “You’re in”. */
const trialAt = (t, end = trialFrom(t)) => {
  const ends = localDate(end, ZONE), by = cancelByDate(end, ZONE);
  const on = by.m === ends.m ? `the ${nth(by.d)}` : long(by);
  return { ends, by, free: `Free until ${long(ends)}.`, rings: `I'll remind you on ${on}.`, keep: `Cancel by ${on} and you pay nothing.` };
};
/** The same from one end of a press to the other, in case midnight is between them. */
const trialsAt = (...ts) => ts.map((t) => trialAt(t));

/* ---- the App Store’s sheet ------------------------------------------------ */
const PRICE = { year: "US$49.99 a year", month: "US$9.99 a month", week: "US$2.99 a week" };
const RENEWS = "Renews automatically until you cancel in Settings, Plan.";
const EULA = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
const HEADLINE = "Every recording scored, every day";
const TRIALS = { intro: "trial", trial: "free_trial", trialEnv: "Production", notify: "granted" };

/** How big things stand, and whether they are whole on the first screen: inside the phone less its safe area, and inside every box that clips them. */
const measure = (page, insets) =>
  page.evaluate(({ SHEET, top0, bottom0 }) => {
    const root = document.querySelector(SHEET);
    const shown = (el) => !!el && el.getBoundingClientRect().height > 0 && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const whole = (el) => {
      if (!shown(el)) return false;
      let top = top0, bottom = innerHeight - bottom0;
      for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
        if (getComputedStyle(a).overflowY === "visible") continue;
        const r = a.getBoundingClientRect();
        top = Math.max(top, r.top);
        bottom = Math.min(bottom, r.bottom);
      }
      const r = el.getBoundingClientRect();
      return r.top >= top - 0.5 && r.bottom <= bottom + 0.5;
    };
    const px = (el) => parseFloat(getComputedStyle(el).fontSize);
    const q = (name) => root.querySelector(`[data-look="${name}"]`);
    const leaves = [...root.querySelectorAll("*")].filter((e) => shown(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
    const sizeOf = (re) => leaves.filter((e) => re.test(e.textContent)).map((e) => ({ px: px(e), text: e.textContent.trim().slice(0, 40) }));
    const buttons = [...root.querySelectorAll("button, a")];
    const notNow = buttons.find((b) => b.textContent.trim() === "Not now");
    const list = {
      title: root.querySelector(".sell [data-sheet-head] h2") ?? root.querySelector("[data-sheet-head] h2"), "the trial's dates": q("paywall-timeline"), "what it opens": q("paywall-crate"),
      ...Object.fromEntries([...root.querySelectorAll('[role="radio"]')].map((r) => [r.getAttribute("data-look"), r])),
      "the staircase": root.querySelector('[role="slider"]'), "the law": q("paywall-terms"), "the two documents": q("paywall-links"), "the key": q("paywall-subscribe") ?? q("paywall-done") ?? q("paywall-start"), "the line": q("paywall-in-line"), "Not now": notNow ?? null,
    };
    /* the foot’s edge falls between two rows: whatever it goes through */
    const edge = root.querySelector("[data-sheet-scroll]")?.getBoundingClientRect().bottom ?? Infinity;
    const through = Object.entries(list).filter(([, el]) => shown(el) && el.closest("[data-sheet-scroll]")).filter(([, el]) => { const r = el.getBoundingClientRect(); return r.top < edge - 1 && r.bottom > edge + 1; }).map(([k]) => k);
    return {
      through,
      whole: Object.fromEntries(Object.entries(list).filter(([, el]) => el).map(([k, el]) => [k, whole(el)])),
      keyTall: Math.round(list["the key"]?.getBoundingClientRect().height ?? 0),
      law: px(q("paywall-terms") ?? root), free: sizeOf(/\bfree\b/i), money: sizeOf(/\$\s?\d|\d\.\d\d\b/),
      keys: [...root.querySelectorAll('.key[data-tone="card"]')].filter((e) => shown(e) && e.getAttribute("aria-disabled") !== "true").map((e) => e.textContent.trim()),
    };
  }, { SHEET, top0: insets?.top ?? 0, bottom0: insets?.bottom ?? 0 });

/** Every one of him on the screen, and how many of those are on the sheet: one of him on a screen (DESIGN.md). */
const demos = (page) =>
  page.evaluate((SHEET) => {
    const all = [...document.querySelectorAll('[data-demos]:not([data-crop="bust"], [data-crop="head"])')];
    const shown = all.filter((f) => !all.some((g) => g !== f && f.contains(g))).filter((f) => {
      const r = f.getBoundingClientRect();
      return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && f.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    });
    return { all: shown.length, on: shown.filter((f) => !!f.closest(SHEET)).length };
  }, SHEET);
const oneOfHim = async (what, page) => { const him = await demos(page); ok(`${what}: one of him, and he is on the sheet`, him.all === 1 && him.on === 1, JSON.stringify(him)); };

const buy = (page) => press(page, at("paywall-subscribe"));
const buys = (page) => npCalls(page, "purchaseProduct");
const finished = (page) => npCalls(page, "finishTransaction");
const verifies = (page) => { const seen = []; page.on("request", (r) => { if (r.url().includes("/api/billing/apple/verify")) seen.push(r.postData()); }); return seen; };
/** Fold `name` open and read the whole of the questions. */
async function ask(page, name) {
  const row = page.locator(`${at(`paywall-q-${name}`)} button`).first();
  if (!(await row.count())) return "";
  await row.scrollIntoViewIfNeeded().catch(() => {});
  await row.click({ timeout: 4000 }).catch(() => {});
  await sleep(400);
  return read(page, at(`paywall-q-${name}`));
}

/* ==========================================================================
 * Nothing for sale: every browser while Checkout is shut, and the app with no
 * App Store in it. No page says the word, and a code is asked for at the foot of Help.
 * ======================================================================== */
const PAGES = ["/", "/games", "/history", "/you", "/boss", "/hostile", "/say", "/shop"];
if (want("shut")) for (const app of [true, false]) {
  if (!app && (await webSells())) continue;
  const where = app ? "app with no store" : "web, shut";
  for (const path of PAGES) await leg(`${where}, ${path}`, { app }, async ({ page, go }) => {
    /* an old link asks for the sheet by name */
    await go(`${path}?paywall=1`);
    await sleep(1500);
    ok(`${where}, ${path}: an old link opens nothing`, !(await has(page, SHEET)));
    const words = await read(page, "main", true);
    ok(`${where}, ${path}: it says nothing of Premium or of money`, !/premium|A\$|US\$/i.test(words) && !CODE.test(words), (words.match(/.{0,50}(premium|[AS]\$|\bcode\b).{0,40}/i) ?? [""])[0]);
    ok(`${where}, ${path}: and nothing violet on it`, (await count(page, 'main .royal, main [data-tone="royal"]')) === 0);
  });
  await leg(`${where}, Settings, Plan`, { app }, async ({ page, go }) => {
    await go("/settings/plan?paywall=1");
    await up(page, FREE);
    await sleep(900);
    const words = await read(page, FREE), page_ = await read(page, "main", true);
    ok(`${where}, Settings, Plan: what the free plan gives, on a sheet over Settings, and nothing else`, words === "You're on the free plan 3 scores a day, and stars after that. The last 7 days of your Log, and day 1. All 15 lessons, and games every day." && (await page.evaluate(() => location.pathname + location.search)) === "/settings", words);
    ok(`${where}, Settings, Plan: no sheet that sells, no key to one, and no word of it`, !(await has(page, SHEET)) && !(await has(page, '[data-look="premium-door"]')) && !/premium|open yet|A\$|US\$/i.test(`${words} ${page_}`) && !CODE.test(`${words} ${page_}`), words);
    ok(`${where}, Settings, Plan: nothing to restore from a store that is not there`, !(await has(page, '[data-look="restore"]')));
    await go("/settings/help");
    ok(`${where}, Help: ${app ? "no word of a code" : "and its last row is for a code"}`, app ? !(await has(page, here("premium-code-door"))) && !CODE.test(await read(page, "main", true)) : await page.evaluate((door) => { const rows = [...document.querySelectorAll("main .go-row")]; return !!rows.length && rows.at(-1).matches(door); }, '[data-look="premium-code-door"]'));
    await go("/about");
    await sleep(600);
    const about = await read(page, "main", true);
    ok(`${where}, About: what everybody gets, and nothing of Premium, a price or a code`, /What you get/.test(about) && !/premium/i.test(about) && !PRICED.test(about) && !CODE.test(about), (about.match(/.{0,50}(premium|[AS]\$|\bcode\b).{0,40}/i) ?? [about])[0]);
  });
}

/* ==========================================================================
 * Where it is for sale: the sheet, from every page that opens it.
 * ======================================================================== */
const OPENERS = [["Games", "/games"], ["the Log", "/history"], ["You", "/you"], ["the boss", "/boss"], ["Hostile Q&A", "/hostile"], ["Settings, Plan", "/settings/plan"]];
if (want("openers")) for (const app of [true, false]) {
  if (!app && !(await webSells())) continue;
  for (const [name, path] of OPENERS) {
    const what = `${app ? "app" : "web, open"}, from ${name}`;
    await leg(what, { app, store: app ? {} : null, pays: !app }, async (it) => {
      const { page } = it;
      if (!(await sheet(it, what, `${path}?paywall=1`))) return;
      const all = await read(page, SHEET, true);
      if (app) {
        ok(`${what}: StoreKit's prices, never one of ours, and no code`, Object.values(PRICE).every((p) => all.includes(p)) && !OURS.test(all) && !CODE.test(all) && !(await has(page, `${SHEET} input`)) && !(await has(page, `${SHEET} [role="slider"]`)), all.slice(0, 300));
        /* App Review 3.1.2: its name, how long it runs, what that costs, that it renews by itself and where it is stopped, and the two documents */
        const law = await read(page, `${SHEET} .law`);
        ok(`${what}: what the key agrees to stands over it`, all.includes("Ethos Premium") && law.includes(`${PRICE.year}. ${RENEWS}`) && law.endsWith("Terms of Use, Privacy"), law);
        const links = await page.locator(`${at("paywall-links")} a`).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
        ok(`${what}: Apple's licence and our Privacy`, links.join() === `${EULA},/privacy`, links.join());
        ok(`${what}: nothing is bought or restored by opening it`, (await buys(page)).length === 0 && (await npCalls(page, "restorePurchases")).length === 0);
      } else {
        const law = await read(page, at("paywall-terms"));
        ok(`${what}: seven months, a price each, and what the key agrees to`, (await count(page, `${SHEET} [role="slider"] [data-month]`)) === 7 && /A\$12\.99/.test(all) && /A\$6\.99/.test(all) && /^Renews monthly until you cancel/.test(law), law);
        ok(`${what}: four things in the crate, a line for the rest, and a row for a code`, (await count(page, `${at("paywall-benefits")} > li`)) === 4 && (await has(page, at("paywall-more"))) && (await has(page, at("paywall-code"))));
        ok(`${what}: what it costs is the title`, (await read(page, at("paywall-price"))) === "A$12.99 a month, and less each month", await read(page, at("paywall-price")));
        if (name === "You") {
          const key = await read(page, at("paywall-start"));
          await press(page, at("paywall-start"));
          await sleep(1500);
          ok(`${what}: "${key}" asks Checkout`, key === "Start Premium" && it.outside.some((p) => p.endsWith("/checkout")), it.outside.join());
        }
      }
      if (!it.outside.length) {
        await press(page, `${SHEET} button:has-text("Not now")`);
        ok(`${what}: Not now puts it away`, await gone(page, SHEET));
      }
    });
  }
}

/* ==========================================================================
 * An invite code, in a browser: from the foot of Help down to “You’re in”.
 * ======================================================================== */
if (want("code")) {
  const YAY = "Yay! You've got Premium 🎉";
  const codeSheet = async ({ page, go }) => { await go("/settings/help"); await press(page, here("premium-code-door")); await up(page, "#premium-code"); await sleep(900); };
  /* while it is down it says what it wants, so it is found by being the one that is white */
  const unlock = `${SHEET} .key[data-tone="card"]`;
  const down = (page) => page.locator(unlock).first().getAttribute("aria-disabled");
  /** The route’s answer, when the leg says so. A yes puts Premium on the account, as the server does. */
  const answers = async (context) => {
    let say;
    const answer = new Promise((r) => (say = r));
    await context.route("**/api/redeem", async (route) => {
      const said = await answer;
      if (said === true) resetPlan("code");
      await route.fulfill(said === true ? json({ ok: true }) : json({ error: said }, 400));
    });
    return say;
  };

  await leg("web, a wrong code", { pays: true }, async (it) => {
    const { page, context } = it;
    const say = await answers(context);
    await codeSheet(it);
    ok("web, a wrong code: the field has the keyboard, and the key is down and says why", (await page.evaluate(() => document.activeElement?.id)) === "premium-code" && (await down(page)) !== null && (await read(page, unlock)) === "Type your code", await read(page, unlock));
    await page.fill("#premium-code", "not-a-code");
    await sleep(200);
    ok("web, a wrong code: typed, it comes up and says what it does", (await down(page)) === null && (await read(page, unlock)) === "Unlock", await read(page, unlock));
    say("That code isn’t right.");
    await press(page, unlock);
    await until(page, SHEET, "That code isn't right.");
    ok("web, a wrong code: said under the field, and what they typed is still there", (await read(page, SHEET)).includes("That code isn't right.") && (await page.inputValue("#premium-code")) === "not-a-code");
    /* a sheet goes down under a stray thumb: what was typed is still in it (#445) */
    await page.keyboard.press("Escape");
    await gone(page, SHEET);
    await press(page, here("premium-code-door"));
    await up(page, "#premium-code");
    ok("web, a wrong code: put away and opened again, it is still in the field", (await page.inputValue("#premium-code")) === "not-a-code");
  });

  await leg("web, a code that works", { pays: true }, async (it) => {
    const { page, context, loads } = it;
    const say = await answers(context);
    await codeSheet(it);
    await page.fill("#premium-code", "FRIEND");
    say(true);
    await press(page, unlock);
    ok("web, a code that works: You're in", await up(page, at("paywall-youre-in")));
    await sleep(900);
    ok("web, a code that works: said with Everything's open and nothing for sale", (await read(page, SHEET)) === "You're in Everything's open. Done", await read(page, SHEET));
    await oneOfHim("web, a code that works", page);
    await press(page, at("paywall-done"));
    await gone(page, SHEET);
    ok("web, a code that works: the page behind was never loaded again", loads.length === 0, `${loads.length} loads`);
    await it.go("/settings/plan");
    ok("web, a code that works: and their plan is his line for it", await until(page, "main", YAY), await read(page, "main"));
    /* from Settings, which has read whose they are, as everybody comes to it */
    await it.go("/settings");
    await press(page, 'main a[href="/settings/help"]');
    await page.waitForFunction(() => location.pathname === "/settings/help", null, { timeout: 10000 * SLOW }).catch(() => {});
    await sleep(1200);
    ok("web, a code that works: nobody who has it is asked for one", !(await has(page, here("premium-code-door"))));
  });

  /* Put away while it is still out: the page it was over has it by itself, and one they have gone on to is left alone. */
  for (const on of [false, true]) {
    const what = `web, a code accepted with its sheet put away${on ? " and another page open" : ""}`;
    await leg(what, { pays: true }, async (it) => {
      const { page, context, loads } = it;
      const say = await answers(context);
      await codeSheet(it);
      await page.fill("#premium-code", "FRIEND");
      await press(page, unlock);
      await sleep(300);
      await page.keyboard.press("Escape");
      await gone(page, SHEET);
      if (on) { await press(page, 'nav.tabs a[href="/games"]'); await page.waitForFunction(() => location.pathname === "/games", null, { timeout: 10000 * SLOW }).catch(() => {}); }
      loads.length = 0;
      say(true);
      await sleep(1800);
      ok(`${what}: nothing was loaded again under them, and nothing came up`, loads.length === 0 && !(await has(page, "[role=dialog]")), `${loads.length} loads`);
      if (on) return;
      await it.go("/settings/plan");
      ok(`${what}: and it is on their plan`, await until(page, "main", YAY), await read(page, "main"));
    });
  }
}

/* ==========================================================================
 * A plan bought on the web, in every state it can be in: You’s row, the sheet it
 * opens, cancelling, and the page in Settings. In the app no price, no card.
 * ======================================================================== */
const DATE = String.raw`\d{1,2} [A-Z][a-z]{2}`;
const PLANS = {
  active3: { app: `^Your plan Premium, renews ${DATE}$`, web: String.raw`^Your plan Premium, A\$9\.99 from ${DATE}$`, title: "Premium", cancels: "Cancelled" },
  floor: { app: `^Your plan Premium, renews ${DATE}$`, web: String.raw`^Your plan Premium, A\$6\.99 a month$`, title: "Premium", cancels: "Cancelled" },
  ending: { app: `^Your plan Premium until ${DATE}$`, web: `^Your plan Premium until ${DATE}$`, title: "Cancelled" },
  pastdue: { app: "^Your plan Payment declined$", web: "^Your plan Card declined$", title: ["Your payment was declined", "Your card was declined"], cancels: "Your plan has ended" },
  pastdueending: { app: "^Your plan Payment declined, set to end$", web: "^Your plan Card declined, set to end$", title: "Cancelled" },
  unpaid: { app: "^Your plan Payment declined$", web: "^Your plan Card declined$", title: ["Your payment was declined", "Your card was declined"], cancels: "Your plan has ended" },
  unpaidending: { app: `^Your plan Payment declined, ends ${DATE}$`, web: `^Your plan Card declined, ends ${DATE}$`, title: "Cancelled" },
  incomplete: { app: "^Your plan Your bank is still checking$", web: "^Your plan Your bank is still checking$", title: "Your bank is still checking" },
};
const titled = (is, app) => (Array.isArray(is) ? is[app ? 0 : 1] : is);
if (want("plan")) for (const [plan, is] of Object.entries(PLANS)) for (const app of [true, false]) {
  const what = `${app ? "app" : "web"}, ${plan}`;
  await leg(what, { app, plan, pays: !app }, async ({ page, go, outside }) => {
    await go("/you");
    await up(page, here("plan-row"));
    const row = await read(page, here("plan-row"));
    ok(`${what}: You's row says where it stands`, new RegExp(app ? is.app : is.web).test(row), row);
    await press(page, here("plan-row"));
    ok(`${what}: it opens your plan`, await up(page, PLAN));
    await sleep(700);
    const words = await read(page, PLAN);
    ok(`${what}: "${titled(is.title, app)}" is what it is called`, words.startsWith(titled(is.title, app)), words.slice(0, 120));
    const all = await read(page, PLAN, true);
    if (app) ok(`${what}: no price on it, and nothing that pays`, !PRICED.test(all) && !PAYING.test(all) && !(await has(page, `${PLAN} .stairs`)), all.slice(0, 200));
    else ok(`${what}: ${is.title === "Premium" ? "its staircase, and its card and receipts" : plan.startsWith("pastdue") || plan.startsWith("unpaid") ? "its card" : "its card and receipts"}`, (await count(page, `${PLAN} .stairs`)) === (is.title === "Premium" ? 1 : 0) && /Card and receipts|Update card/.test(words), words.slice(0, 200));
    said(what, words);
    if (app && titled(is.title, app) === "Your payment was declined") ok(`${what}: it can be looked for again, and that is all the app can do about it`, (await count(page, at("plan-look", PLAN))) === 1);
    ok(`${what}: Cancel Premium ${is.cancels ? "is on it, in plain sight" : "has nothing left to cancel"}`, (await count(page, at("cancel-plan", PLAN))) === (is.cancels ? 1 : 0));
    if (is.cancels) {
      await press(page, at("cancel-plan", PLAN));
      await up(page, at("cancel-now", PLAN), 4000);
      await sleep(700);
      const asks = await read(page, PLAN);
      ok(`${what}: what goes and what stays, before the press`, asks.startsWith("Cancel Premium?") && /Goes /.test(asks) && /Stays /.test(asks) && (app ? !PRICED.test(asks) : /A new plan starts at A\$12\.99\./.test(asks)), asks);
      await press(page, at("cancel-now", PLAN));
      const came = await until(page, `${PLAN} [data-sheet-head]`, is.cancels);
      await sleep(600);
      const now = await read(page, PLAN);
      ok(`${what}: and then "${is.cancels}", on the same sheet`, came && (!app || !PRICED.test(now)), now.slice(0, 160));
      if (!app && is.cancels === "Cancelled") {
        await press(page, at("plan-keep", PLAN));
        ok(`${what}: Keep Premium after all brings it back`, await until(page, `${PLAN} [data-sheet-head]`, "Premium"));
      }
    } else if (!app && is.title !== "Cancelled" && plan !== "incomplete") {
      await press(page, at("plan-card", PLAN));
      await sleep(900);
      ok(`${what}: Update card asks Stripe for it`, outside.some((p) => p.endsWith("/portal")), outside.join());
    }
  });
  await leg(`${what}, Settings`, { app, plan }, async ({ page, go }) => {
    await go("/settings/plan");
    await sleep(600);
    const words = await read(page, "main");
    ok(`${what}, Settings, Plan: the same plan as a page`, words.includes(titled(is.title, app)), words.slice(0, 160));
    if (app) ok(`${what}, Settings, Plan: no price on it, and nothing that pays`, !PRICED.test(await read(page, "main", true)) && !PAYING.test(words), words.slice(0, 200));
    await go("/settings");
    const row = await read(page, here("settings-plan"));
    ok(`${what}, Settings: its row, with no price`, /^Plan\b/.test(row) && !PRICED.test(row), row);
  });
}

/* ==========================================================================
 * The month the price goes down: once, on Today or on You, in a browser, and never
 * over anything else that is up. In the app our price is not said at all.
 * ======================================================================== */
if (want("drop")) {
  for (const [app, path] of [[false, "/you"], [false, "/"], [true, "/you"], [true, "/"]]) {
    const what = `${app ? "app" : "web"}, ${path === "/" ? "Today" : "You"}: the month's price drop`;
    await leg(what, { app, plan: "drop4", seen: 3 }, async ({ page, go }) => {
      await go(path);
      await sleep(1800);
      ok(`${what} ${app ? "never comes up" : "comes up"}`, (await has(page, DROP)) === !app);
      if (app) return;
      await sleep(1200);
      ok(`${what}: what it was and what it is`, /It was A\$10\.99\. Now it's A\$9\.99\./.test(await read(page, DROP)), await read(page, DROP));
      await press(page, at("drop-nice", DROP));
      ok(`${what}: and it goes, and this phone knows it has been said`, (await gone(page)) && (await page.evaluate(() => localStorage.getItem("ethos.ladder.seen"))) === "4");
    });
  }
  const what = "web, the month's price drop with something else up";
  await leg(what, { plan: "drop4", seen: 3 }, async ({ page, go, context }) => {
    /* the plan takes five seconds to be read, which is less than a page waits for it, and something is up by then */
    await context.route("http://supabase.local/rest/v1/billing**", async (r) => { await sleep(5000); await r.fallback(); });
    await go("/you", false);
    await up(page, here("you-name"));
    await sleep(900);
    await press(page, here("you-name"));
    const first = await up(page, "[role=dialog]", 5000);
    await sleep(6500);
    const names = () => page.evaluate(() => [...document.querySelectorAll("[role=dialog]")].map((d) => d.getAttribute("aria-label")));
    const over = await names();
    ok(`${what}: it waits`, first && over.length === 1 && over[0] !== "Your price dropped", over.join(" + "));
    await page.keyboard.press("Escape");
    ok(`${what}: and comes once that is put away`, (await up(page, DROP, 6000)) && (await names()).length === 1, (await names()).join(" + "));
  });
}

/* Back from paying: one sync, and “You’re in” when it shows. Until then it is the first thing on You. */
if (want("paid")) {
  for (const app of [false, true]) {
    const what = `${app ? "app" : "web"}, back from Stripe`;
    await leg(what, { app, plan: "month1" }, async ({ page, go }) => {
      const syncs = [];
      page.on("request", (r) => { if (r.url().includes("/api/billing/sync")) syncs.push(r.url()); });
      await go("/you?checkout=done");
      const inside = app ? false : await up(page, at("paywall-youre-in"));
      await sleep(1500);
      ok(`${what}: ${app ? "neither asked about nor celebrated" : "asked about once, and You're in"}`, app ? syncs.length === 0 && !(await has(page, "[role=dialog]")) : syncs.length === 1 && inside, `${syncs.length} syncs`);
      ok(`${what}: its flag is gone from the address`, !/checkout=/.test(await page.evaluate(() => location.search)));
    });
  }
  const what = "web, paid, and it has not shown yet";
  await leg(what, { plan: "free" }, async ({ page, go }) => {
    await go("/you?checkout=done", false);
    ok(`${what}: said first on the page`, await up(page, here("plan-news")));
    await sleep(900);
    const words = await read(page, "main");
    ok(`${what}: and nothing is sold beside it`, !(await has(page, here("premium-door"))) && !PRICED.test(words), words.slice(0, 200));
    resetPlan("month1");
    ok(`${what}: and when it shows, You're in, by itself`, await up(page, at("paywall-youre-in"), 15000));
  });
}

/* ==========================================================================
 * Terms: our price and Stripe’s in a browser, the App Store’s in the app, and no price
 * in the page the server sends, because it cannot know which it is.
 * ======================================================================== */
if (want("terms")) {
  const html = (await (await fetch(`${BASE}/terms`)).text()).replace(/<script[\s\S]*?<\/script>/g, "");
  ok("terms, as the server sends them: talking is free, and no price", /Talking is free/.test(html) && !/A\$|price drops/.test(html), (html.match(/A\$[\d.]+|price drops/) ?? [""])[0]);
  const LEADS = { billing: "Billing. Apple charges your Apple Account when you confirm the purchase", trial: "or when the free trial ends if you start with one", cancel: "In Ethos, Settings, Plan, then Manage it with Apple opens your Apple Account's subscriptions" };
  const legs = [
    { name: "web", app: false },
    { name: "app with no store", app: true, store: null },
    { name: "app, an offer", app: true, store: { intro: "trial" }, trial: true },
    { name: "app, no offer", app: true, store: {}, trial: false },
    { name: "app, no offer, and StoreKit slow to say so", app: true, store: { products: "slow", productsDelay: 2500 }, trial: false },
    { name: "app, StoreKit failing", app: true, store: { products: "fail" }, trial: true },
  ];
  for (const t of legs) await leg(`terms, ${t.name}`, { app: t.app, store: t.store ?? null, watch: { terms: "[data-terms-billing]" } }, async ({ page, go }) => {
    await go("/terms");
    await page.waitForSelector('[data-terms-billing]:not([data-terms-billing="unknown"])', { timeout: 8000 * SLOW }).catch(() => {});
    if (t.store) await page.waitForSelector('[data-look="terms-app-store"]:not([aria-busy])', { timeout: 9000 }).catch(() => {});
    const words = await read(page, "[data-terms-billing]");
    const frames = (await ever(page, "terms")).map((f) => f.text).join("\n");
    ok(`terms, ${t.name}: what is earned is never for sale`, /Coins, stars, days in a row and scores are never for sale\./.test(words));
    if (!t.app) return ok("terms, web: our price month by month, and Stripe's terms", /A\$12\.99/.test(words) && /A\$6\.99/.test(words) && /price drops each month/.test(words) && /Stripe charges your card/.test(words), words.slice(0, 200));
    ok(`terms, ${t.name}: no price of ours, not for a frame`, !/A\$|price drops/.test(frames), (frames.match(/.{0,40}(A\$|price drops).{0,20}/) ?? [""])[0]);
    if (!t.store) return ok(`terms, ${t.name}: that this version can't sell it`, words.includes("Premium can't be bought in this version of the app."), words.slice(0, 200));
    ok(`terms, ${t.name}: sold, billed, stopped and refunded by Apple`, /sold through the App Store/.test(words) && words.includes(LEADS.billing) && words.includes(LEADS.cancel) && /Apple handles refunds/.test(words) && (await has(page, `main a[href="${EULA}"]`)), words.slice(0, 300));
    ok(`terms, ${t.name}: ${t.trial ? "what a free trial does" : "not a word of a trial, not for a frame"}`, t.trial ? words.includes(LEADS.trial) : !/\btrial\b/i.test(frames), (frames.match(/.{0,40}\btrial\b.{0,20}/i) ?? [""])[0]);
  });
}

/* Help says one thing about cancelling, true wherever Premium came from, and it is where the way out really is. */
if (want("help")) for (const [name, opts, row] of [["web", { plan: "active3" }, "cancel-plan"], ["app, a web plan", { app: true, plan: "active3" }, "cancel-plan"], ["app, an App Store plan", { app: true, store: { apple: "renews" } }, "plan-apple"]]) {
  await leg(`help, ${name}`, opts, async ({ page, go }) => {
    await go("/settings/help");
    const words = await read(page, "main", true);
    const q = page.getByText("How do I cancel Premium?").first();
    await q.click({ timeout: 4000 }).catch(() => {});
    await sleep(400);
    ok(`help, ${name}: how it is cancelled`, (await read(page, "main")).includes("Settings, Plan, then Cancel Premium, or Manage it with Apple. It stays on until what you've paid for runs out. After a declined payment, it ends at once."), words.slice(0, 200));
    if (opts.app) ok(`help, ${name}: no price and no code anywhere in it`, !/A\$|\$\s?\d/.test(words) && !CODE.test(words), (words.match(/.{0,40}(\$\s?\d|\bcode\b).{0,30}/i) ?? [""])[0]);
    await go("/settings/plan");
    const last = await page.locator("main .plan-rows > *").last().evaluate((el) => (el.matches("[data-look]") ? el : el.querySelector("[data-look]"))?.getAttribute("data-look")).catch(() => null);
    ok(`help, ${name}: and that is the last row there`, last === row, String(last));
  });
}

/* ==========================================================================
 * Settings, Plan where Premium came some other way, or is catching up; and Restore.
 * ======================================================================== */
if (want("settings")) {
  const GOT = "Yay! You've got Premium 🎉", CATCHING = "Your plan is being updated. It's right again in a minute.";
  for (const app of [true, false]) for (const s of [
    { name: "Premium from a code", plan: "code", says: GOT },
    { name: "an App Store plan past its end, Apple's word on its way", apple: "lapsed", says: CATCHING },
    { name: "a web plan Stripe ended, its Premium not yet cleared", plan: "lapsed", says: CATCHING },
    { name: "an App Store plan past its end that Apple may renew", apple: "lapsedRenews", says: "Apple bills it.", manage: true },
  ]) {
    const what = `${app ? "app" : "web"}, Settings, Plan, ${s.name}`;
    await leg(what, { app, plan: s.plan ?? "free", store: app ? (s.apple ? { apple: s.apple } : {}) : null, watch: { main: "main" } }, async ({ page, go, context }) => {
      if (!app && s.apple) await appleRoutes(context, { apple: s.apple });
      await go("/settings/plan");
      await sleep(600);
      const words = await read(page, "main");
      ok(`${what}: "${s.says}"`, words.includes(s.says), words.slice(0, 200));
      if (s.says !== GOT) ok(`${what}: never taken for a code, not for a frame`, !(await ever(page, "main")).some((f) => f.text.includes(GOT)));
      ok(`${what}: ${s.manage ? "Apple's to manage" : "nothing to manage"}`, (await count(page, here("plan-apple"))) === (s.manage ? 1 : 0) && !(await has(page, here("cancel-plan"))));
      if (s.manage && app) {
        await press(page, here("plan-apple"));
        await sleep(500);
        ok(`${what}: and its row opens Apple's own`, (await npCalls(page, "manageSubscriptions")).length === 1);
      }
    });
  }
  for (const [name, store, line] of [["it finds it", { owned: true, remembers: true }, null], ["it finds nothing", { owned: false }, "Nothing to restore on this Apple Account. If another one paid, sign in to it in the Settings app, then try again."]]) await leg(`app, Restore purchases, ${name}`, { app: true, store, w: 320, h: 568 }, async ({ page, go }) => {
    const row = `${FREE} [data-look="restore"]`, said = `${FREE} [data-look="restore-line"]`;
    await go("/settings/plan");
    await up(page, row);
    await sleep(700);
    ok(`app, Restore purchases, ${name}: Apple is not asked until it is pressed`, (await npCalls(page, "restorePurchases")).length === 0);
    await press(page, row);
    if (line) ok(`app, Restore purchases, ${name}: said under its own name`, await until(page, said, line), await read(page, said));
    else ok(`app, Restore purchases, ${name}: You're in, in the place of the free plan`, (await up(page, at("paywall-youre-in"))) && !(await has(page, FREE)));
    ok(`app, Restore purchases, ${name}: Apple asked once`, (await npCalls(page, "restorePurchases")).length === 1);
    await sleep(700);
    if (!line) {
      await press(page, at("paywall-done"));
      ok(`app, Restore purchases, ${name}: and then their plan, on its page`, (await until(page, "main", "Apple bills it.", 8000)) && (await page.evaluate(() => location.pathname)) === "/settings/plan", await page.evaluate(() => location.href));
      return;
    }
    const under = await page.evaluate(([line, key]) => { const it = document.querySelector(line), foot = document.querySelector(key); return it && foot ? it.getBoundingClientRect().bottom - foot.getBoundingClientRect().top : 0; }, [said, `${FREE} [data-look="premium-door"]`]);
    ok(`app, Restore purchases, ${name}: and all of it over the key on the smallest phone`, under <= 0, `${Math.round(under)}px of it is under it`);
  });
}

/* ==========================================================================
 * An App Store plan, in each of Apple’s states: Apple’s to change, in a browser too.
 * ======================================================================== */
if (want("apple")) for (const [state, is] of Object.entries({
  renews: { row: `Premium, renews ${DATE}, billed by Apple$`, title: "Premium" },
  ending: { row: `Premium until ${DATE}$`, title: "Cancelled" },
  grace: { row: "Payment declined$", title: "Your payment was declined" },
  retry: { row: "Payment declined$", title: "Your payment was declined" },
  ended: { row: null, title: "You're on the free plan" },
})) for (const app of [true, false]) {
  const what = `${app ? "app" : "web"}, an App Store plan, ${state}`;
  await leg(what, { app, store: app ? { apple: state } : null }, async ({ page, go, context }) => {
    if (!app) await appleRoutes(context, { apple: state });
    await go("/you");
    await sleep(500);
    if (!is.row) ok(`${what}: no plan on You`, !(await has(page, here("plan-row"))));
    else {
      const row = await read(page, here("plan-row"));
      ok(`${what}: You's row`, new RegExp(is.row).test(row) && !PRICED.test(row), row);
      await press(page, here("plan-row"));
      await up(page, PLAN);
      await sleep(700);
      const words = await read(page, PLAN);
      ok(`${what}: your plan is Apple's to change, and nothing here cancels it or pays for it`, words.startsWith(is.title) && (await count(page, at("plan-apple", PLAN))) === 1 && !(await has(page, at("cancel-plan", PLAN))) && !PRICED.test(words) && !PAYING.test(words), words);
      if (app) {
        await press(page, at("plan-apple", PLAN));
        await sleep(500);
        ok(`${what}: Manage it with Apple opens Apple's own`, (await npCalls(page, "manageSubscriptions")).length === 1);
      }
    }
    await go("/settings/plan");
    if (!is.row) await up(page, FREE);
    await sleep(500);
    const words = await read(page, is.row ? "main" : FREE);
    ok(`${what}: Settings, Plan says the same`, words.includes(is.title) && (app ? !PRICED.test(words) : !/A\$/.test(words)), words.slice(0, 200));
  });
}

/* ==========================================================================
 * The App Store’s sheet, for every offer StoreKit can answer.
 * ======================================================================== */
if (want("offers")) for (const intro of ["trial", "used", "unknown", "none", "paid"]) {
  const trial = intro === "trial" && TRIAL;
  const what = `app, StoreKit's offer ${intro}`;
  await leg(what, { app: true, store: { intro, notify: "granted" } }, async (it) => {
    const { page } = it;
    const t0 = Date.now();
    if (!(await sheet(it, what))) return;
    const words = await read(page, SHEET);
    const plans = await page.locator(`${SHEET} [role="radio"]`).evaluateAll((rs) => rs.map((r) => ({ look: r.getAttribute("data-look"), on: r.getAttribute("aria-checked"), text: r.textContent.replace(/\s+/g, " ").trim() })));
    ok(`${what}: Yearly, Monthly, Weekly, and Yearly is picked`, plans.map((p) => `${p.look}:${p.on}`).join() === "paywall-plan-year:true,paywall-plan-month:false,paywall-plan-week:false", JSON.stringify(plans));
    ok(`${what}: each at StoreKit's price; Yearly with what that is a month and what it saves`, /^Yearly.*Save 58%.*US\$49\.99.*a year.*US\$4\.17 a month$/.test(plans[0]?.text ?? "") && /^Monthly.*US\$9\.99.*a month$/.test(plans[1]?.text ?? "") && /^Weekly.*US\$2\.99.*a week$/.test(plans[2]?.text ?? ""), JSON.stringify(plans));
    const law = await read(page, at("paywall-terms")), key = await read(page, at("paywall-subscribe"));
    const m = await measure(page);
    if (trial) {
      ok(`${what}: the offer is the title, and what it costs is in it`, words.startsWith("2 weeks free, then US$49.99 a year"), words.slice(0, 100));
      /* 3.1.2: the free weeks never stand bigger than what is paid after them */
      const paid = Math.max(...m.money.map((x) => x.px));
      ok(`${what}: nothing says free in a bigger size than the price`, m.free.length > 0 && m.free.every((x) => x.px <= paid), JSON.stringify({ paid, free: m.free }));
      ok(`${what}: nothing is due now, and then what it renews into`, (await read(page, at("paywall-no-payment"))) === "No payment due now." && law === `2 weeks free, then ${PRICE.year}. ${RENEWS}`, law);
      ok(`${what}: the key says how long is free`, key === "Start 2 weeks free", key);
      const when = await read(page, at("paywall-timeline"));
      ok(`${what}: the trial's dates in one breath`, trialsAt(t0, Date.now()).some((d) => when === `Free until ${short(d.ends)}. I'll remind you on ${short(d.by)}. Cancel by then and it costs nothing.`), when);
      ok(`${what}: "What if I forget to cancel?" is asked`, (await has(page, at("paywall-q-forget"))) && !(await has(page, at("paywall-q-cancel"))));
    } else {
      ok(`${what}: what Premium does is the title, and nothing says a trial`, words.startsWith(HEADLINE) && !TRIAL_WORDS.test(words) && !(await has(page, at("paywall-timeline"))), (words.match(TRIAL_WORDS) ?? [words.slice(0, 80)])[0]);
      ok(`${what}: the plain terms, and Subscribe`, law === `${PRICE.year}. ${RENEWS}` && key === "Subscribe", `${law} | ${key}`);
      ok(`${what}: "How do I cancel?" is asked`, (await has(page, at("paywall-q-cancel"))) && !(await has(page, at("paywall-q-forget"))));
    }
    ok(`${what}: what it opens, four of them, and none of them video`, (await count(page, `${at("paywall-benefits")} > li`)) === 4 && !/video|camera/i.test(words));
    /* a sleeve is pressed, and says the rest of itself. Where Games is the first of them it has come up by itself already, and a press would put it away */
    await page.locator(`${at("paywall-crate")} [aria-expanded="true"]`).first().waitFor({ timeout: 3000 }).catch(() => {});
    if (await count(page, `${at("paywall-crate")} [data-give="games"] [aria-expanded="false"]`)) await press(page, `${at("paywall-crate")} [data-give="games"] button`);
    await sleep(500);
    ok(`${what}: and a sleeve that is pressed says what is in it`, (await read(page, `${at("paywall-crate")} [data-give="games"]`)) === "Every game, every day Speed rush, Interview, and more Hostile Q&A" && (await count(page, `${at("paywall-crate")} [aria-expanded="true"]`)) === 1, await read(page, `${at("paywall-crate")} [data-give="games"]`));
    ok(`${what}: one key that is white, and Not now under it`, m.keys.length === 1 && "Not now" in m.whole, m.keys.join());
    ok(`${what}: never the price of an offer that is not free`, !/1\.99/.test(words));
    ok(`${what}: him nowhere beside a price`, (await demos(page)).on === 0);
    said(what, words);
  });
}

if (want("questions")) for (const notify of ["granted", "prompt", "denied", "absent"]) {
  const what = `app, the questions, notifications ${notify}`;
  await leg(what, { app: true, store: { intro: "trial", notify } }, async (it) => {
    const { page } = it;
    const t0 = Date.now();
    if (!(await sheet(it, what))) return;
    const row = await page.locator(`${at("paywall-q-worth")} button`).first().boundingBox();
    ok(`${what}: a row as tall as a finger`, (row?.height ?? 0) >= 44, JSON.stringify(row));
    const worth = await ask(page, "worth"), refund = await ask(page, "refund");
    ok(`${what}: what it is worth is their own days, or the day to decide by`, /On \d+ of your last 14 days you went past your 3 free scores\.|then decide by|Free gives you 3 scores a day/.test(worth), worth);
    ok(`${what}: refunds are Apple's`, refund.includes("refunds go through Apple: reportaproblem.apple.com"), refund);
    if (TRIAL) {
      const forget = await ask(page, "forget");
      const by = (d) => dayLabel(d.by);
      const says = { granted: (d) => `I remind you at 9 am on ${by(d)}. To cancel: `, prompt: (d) => `Once you start, I ask to send you notifications, then remind you at 9 am on ${by(d)}. To cancel: `, denied: (d) => `Notifications are off for Ethos on this phone. So keep the date: cancel by ${by(d)} in `, absent: (d) => `Keep the date: cancel by ${by(d)} in ` }[notify];
      ok(`${what}: what this phone can do about forgetting, and the way to cancel`, trialsAt(t0, Date.now()).some((d) => forget.includes(says(d))) && forget.endsWith("Settings, Plan, then Manage it with Apple."), forget);
      const when = await read(page, at("paywall-timeline"));
      const rings = { granted: "I'll remind you on", prompt: "I can remind you on" }[notify] ?? "Cancel by";
      ok(`${what}: and so do its dates`, when.includes(rings) && (rings === "Cancel by" ? !/remind/.test(when) : true), when);
    }
    ok(`${what}: reading asks nothing of iOS`, !(await lnLog(page)).some((c) => c.method === "requestPermissions" || c.method === "schedule"));
    said(what, await read(page, SHEET));
  });
}

/* ==========================================================================
 * Everything a press on it can come to.
 * ======================================================================== */
if (want("states")) {
  await leg("app, before StoreKit answers", { app: true, store: { intro: "trial", products: "hang" } }, async (it) => {
    const { page } = it;
    if (!(await sheet(it, "app, before StoreKit answers", "/you?paywall=1", null))) return;
    const words = await read(page, SHEET);
    ok("app, before StoreKit answers: its shape is held and no trial is said", (await has(page, at("paywall-plans-hold"))) && (await has(page, `${SHEET} .shelf .skeleton`)) && !TRIAL_WORDS.test(words), words.slice(0, 160));
    ok("app, before StoreKit answers: the key is down", (await page.locator(at("paywall-subscribe")).first().getAttribute("aria-disabled")) !== null);
  });

  await leg("app, StoreKit with nothing", { app: true, store: { intro: "trial", products: "none" } }, async (it) => {
    const { page } = it;
    if (!(await sheet(it, "app, StoreKit with nothing", "/you?paywall=1", at("paywall-lost")))) return;
    const words = await read(page, SHEET);
    ok("app, StoreKit with nothing: a page that did not load, and nothing for sale", words.endsWith("Premium didn't load The App Store didn't answer. Try again") && !(await has(page, at("paywall-plans"))), words);
    const reads = (await npCalls(page, "getProducts")).length;
    await press(page, at("paywall-subscribe"));
    const again = await until(page, SHEET, "Still nothing from the App Store.");
    ok("app, StoreKit with nothing: Try again asks it again, and then there is somebody to write to", again && (await npCalls(page, "getProducts")).length > reads && /^mailto:hello@speakethos\.com/.test((await page.locator(at("paywall-email")).first().getAttribute("href").catch(() => "")) ?? ""));
  });

  /* what a purchase comes to takes the place of what was for sale */
  for (const s of [
    { name: "waiting for a yes", store: { purchase: "pending" }, look: "paywall-pending", says: "Waiting for a yes It turns on by itself when they say so. Done" },
    { name: "not confirmed yet", store: { verify: "down" }, look: "paywall-kept", says: "Your money is safe Apple has it and I can't see it yet. Look again Write to me", mail: "not confirmed", kept: true },
    { name: "refused by our server", store: { verify: "refused" }, look: "paywall-refused", says: "Your money is safe Apple has it, and something on my side won't match it to you. Write to me and I'll put it right. Write to me Not now", mail: "refused", kept: false },
    { name: "another account's", store: { verify: "other" }, look: "paywall-other", says: "This plan is on t•••@gmail.com Sign in there to use it. What's on this account stays on this account. Sign in there Not now", kept: true },
    { name: "no account yet", store: {}, anon: true, says: "Premium needs an account Make one and you'll come back here. Create an account I already have one", unasked: true },
  ]) await leg(`app, ${s.name}`, { app: true, anon: s.anon, store: { intro: "trial", ...s.store } }, async (it) => {
    const { page } = it, what = `app, ${s.name}`;
    if (!(await sheet(it, what))) return;
    await buy(page);
    if (s.look) await up(page, at(s.look), 8000); else await until(page, SHEET, s.says.slice(0, 24));
    await sleep(900);
    const words = await read(page, SHEET);
    /* said once to a screen reader as the sheet turns, and then it is there to read */
    ok(`${what}: "${s.says.slice(0, 60)}…"`, words.endsWith(s.says), words);
    ok(`${what}: nothing for sale on it, and no date of a trial nobody has confirmed`, !PRICED.test(words) && !TRIAL_WORDS.test(words) && !(await has(page, at("paywall-plans"))));
    ok(`${what}: ${s.unasked ? "Apple was not asked" : "bought once"}`, (await buys(page)).length === (s.unasked ? 0 : 1));
    if (s.kept !== undefined) ok(`${what}: ${s.kept ? "still Apple's to hand back" : "finished, so it is not refused again at every start"}`, (await finished(page)).length === (s.kept ? 0 : 1));
    if (s.mail) {
      const mail = decodeURIComponent((await page.locator(at("paywall-email")).first().getAttribute("href").catch(() => "")) ?? "");
      ok(`${what}: a letter that says what it is and when it was`, mail.startsWith("mailto:hello@speakethos.com") && mail.includes(`a Premium purchase that is ${s.mail}`), mail);
    }
    said(what, words);
  });

  /* asked again, by Restore’s way, never by buying it twice */
  {
    const what = "app, Look again", store = { intro: "trial", verify: "down", owned: true };
    await leg(what, { app: true, store }, async (it) => {
      const { page } = it, seen = verifies(page);
      if (!(await sheet(it, what))) return;
      await buy(page);
      await up(page, at("paywall-check-again"), 8000);
      /* a key that has only just come answers nobody for a moment: that press was meant for the one before it */
      await sleep(900);
      await press(page, at("paywall-check-again"));
      ok(`${what}: still not there, said as news`, await until(page, SHEET, "Not yet. I look again each time Ethos opens"));
      store.verify = "ok";
      await sleep(900);
      await press(page, at("paywall-check-again"));
      ok(`${what}: and once our server answers, You're in, from the purchase already made`, (await up(page, at("paywall-youre-in"), 8000)) && (await buys(page)).length === 1 && seen.length === 3, `${seen.length} verifies`);
    });
  }

  /* what stopped it is one line over the key, and the key is still there */
  for (const s of [
    { name: "it fails", store: { purchase: "fail" }, says: "The App Store didn't take it.", again: "Still no luck. Write to me" },
    { name: "with no signal", store: { purchase: "offline" }, says: "You're offline. Connect, then try again.", again: "You're offline. Connect, then try again." },
    { name: "a test purchase", store: { verify: "testOnly" }, says: "Test purchases only work on test accounts." },
  ]) await leg(`app, ${s.name}`, { app: true, store: { intro: "trial", ...s.store } }, async (it) => {
    const { page } = it, what = `app, ${s.name}`;
    if (!(await sheet(it, what))) return;
    const before = await page.locator(at("paywall-subscribe")).first().boundingBox();
    await buy(page);
    await until(page, at("paywall-store-line"), s.says);
    await sleep(500);
    ok(`${what}: "${s.says}"`, (await read(page, at("paywall-store-line"))) === s.says, await read(page, at("paywall-store-line")));
    const after = await page.locator(at("paywall-subscribe")).first().boundingBox();
    ok(`${what}: and the key did not move`, !!before && !!after && Math.abs(before.y - after.y) <= 1, `${before?.y} ${after?.y}`);
    if (!s.again) return;
    await sleep(600);
    await buy(page);
    await sleep(1200);
    ok(`${what}, twice: "${s.again}"`, (await read(page, at("paywall-store-line"))) === s.again, await read(page, at("paywall-store-line")));
  });

  /* somebody who has it already is never sold a second (3.1.2(b)) */
  for (const [name, opts] of [["a code", { plan: "code", store: { intro: "trial" } }], ["an App Store plan", { store: { intro: "trial", apple: "renews" } }], ["a plan bought on the web", { plan: "active3", store: { intro: "trial" } }]]) await leg(`app, Premium already on, from ${name}`, { app: true, ...opts }, async (it) => {
    const { page } = it, what = `app, Premium already on, from ${name}`;
    if (!(await sheet(it, what, "/you?paywall=1", at("paywall-youre-in")))) return;
    ok(`${what}: You're in, and nothing to buy`, (await has(page, at("paywall-youre-in"))) && !(await has(page, at("paywall-subscribe"))) && !PRICED.test(await read(page, SHEET)), (await read(page, SHEET)).slice(0, 160));
  });

  /* Restore, the last thing on the sheet */
  await leg("app, Restore on the sheet", { app: true, store: { intro: "trial", owned: false } }, async (it) => {
    const { page } = it;
    if (!(await sheet(it, "app, Restore on the sheet"))) return;
    await page.locator(at("restore")).scrollIntoViewIfNeeded();
    await press(page, at("restore"));
    ok("app, Restore on the sheet: what came of it is its second line", await until(page, at("restore-line"), "Nothing to restore on this Apple Account."), await read(page, at("restore-line")));
  });
}

/* ==========================================================================
 * What the first screen holds, on every phone it runs on: the offer, what it opens, the
 * trial’s dates, as many of the plans as there is room for whole, what the key agrees to, the
 * key and the way out. The foot’s edge never goes through a row.
 * ======================================================================== */
const PHONES = [
  { w: 320, h: 568 }, { w: 375, h: 667, insets: { top: 20, bottom: 0 } }, { w: 360, h: 740 }, { w: 375, h: 812, insets: { top: 50, bottom: 34 } },
  { w: 390, h: 844, insets: { top: 47, bottom: 34 } }, { w: 393, h: 852, insets: { top: 59, bottom: 34 } }, { w: 430, h: 932, insets: { top: 59, bottom: 34 } },
];
/* the web's sheet, once it is open: what it opens and the whole of the staircase */
if (want("fit") && (await webSells())) for (const { w, h, insets } of PHONES) {
  const what = `web, open, ${w}x${h}`;
  await leg(what, { w, h, insets }, async (it) => {
    if (!(await sheet(it, what))) return;
    const m = await measure(it.page, insets);
    const cut = Object.entries(m.whole).filter(([, whole]) => !whole).map(([k]) => k);
    ok(`${what}: whole on the first screen`, cut.length === 0 && ["the staircase", "what it opens", "the key", "Not now"].every((k) => k in m.whole), `cut: ${cut.join(", ")}`);
  });
}
if (want("fit")) for (const { w, h, insets } of PHONES) for (const intro of TRIAL ? ["trial", "used"] : ["used"]) {
  const what = `app, ${w}x${h}, ${intro === "trial" ? "with a trial" : "with none"}`;
  await leg(what, { app: true, w, h, insets, store: { ...TRIALS, intro } }, async (it) => {
    const { page } = it;
    if (!(await sheet(it, what))) return;
    const m = await measure(page, insets);
    const cut = Object.entries(m.whole).filter(([, whole]) => !whole).map(([k]) => k);
    /* what is a thumb away: the last plan on a short phone or a narrow one, the last two on the shortest */
    const further = h < 620 ? ["paywall-plan-month", "paywall-plan-week"] : h < 740 ? ["paywall-plan-week"] : [];
    ok(`${what}: whole on the first screen${further.length ? `, but for ${further.length} of the plans` : ""}`, cut.join() === further.join() && ["what it opens", "the key", "Not now", "paywall-plan-year"].every((k) => m.whole[k]), `cut: ${cut.join(", ")}`);
    ok(`${what}: and the foot's edge falls between two rows`, m.through.length === 0, m.through.join(", "));
    ok(`${what}: the key is as tall as any, and the law under it never smaller than 13`, m.keyTall >= 44 && m.law >= 13, JSON.stringify({ key: m.keyTall, law: m.law }));
    if (intro !== "trial") return;
    await buy(page);
    await up(page, at("paywall-youre-in"), 10000);
    await until(page, at("paywall-in-line"), "I'll remind you", 6000);
    await sleep(900);
    const after = await measure(page, insets);
    ok(`${what}: and You're in is whole, with its line`, Object.values(after.whole).every(Boolean) && "the line" in after.whole && "the key" in after.whole, JSON.stringify(after.whole));
  });
}

/* ==========================================================================
 * Picking a plan: the title, the law and what is bought are that plan’s.
 * ======================================================================== */
if (want("plans")) {
  for (const [period, id] of [["month", MONTHLY], ["week", WEEKLY], ["year", YEARLY]]) await leg(`app, ${period} picked`, { app: true, store: { ...TRIALS } }, async (it) => {
    const { page } = it, what = `app, ${period} picked`;
    if (!(await sheet(it, what))) return;
    await press(page, at(`paywall-plan-${period}`));
    await sleep(700);
    const law = await read(page, at("paywall-terms")), title = await read(page, `${SHEET} .sell [data-sheet-head] h2`);
    ok(`${what}: the title and the law are that plan's`, law === `${TRIAL ? "2 weeks free, then " : ""}${PRICE[period]}. ${RENEWS}` && title === (TRIAL ? `2 weeks free, then ${PRICE[period]}` : HEADLINE), `${title} | ${law}`);
    await buy(page);
    await up(page, at("paywall-youre-in"), 10000);
    const bought = await buys(page);
    ok(`${what}: and that is what is bought`, bought.length === 1 && bought[0].options.productIdentifier === id, JSON.stringify(bought.map((b) => b.options.productIdentifier)));
  });
  await leg("app, the plans by keyboard", { app: true, store: { ...TRIALS } }, async (it) => {
    const { page } = it;
    if (!(await sheet(it, "app, the plans by keyboard"))) return;
    await page.locator(at("paywall-plan-year")).focus();
    await page.keyboard.press("ArrowDown");
    await sleep(300);
    ok("app, the plans by keyboard: down is Monthly, and the keyboard is on it", (await page.locator(`${SHEET} [role="radio"][aria-checked="true"]`).getAttribute("data-look")) === "paywall-plan-month" && (await page.evaluate(() => document.activeElement?.getAttribute("data-look"))) === "paywall-plan-month");
  });
}

/* ==========================================================================
 * Bought: StoreKit, then our server, then the transaction is finished; then “You’re in”
 * with the one line a trial adds, and the reminder it promises.
 * ======================================================================== */
/** What “You’re in” says of a trial, and what was booked for it. */
async function trialSaid(what, page, t0, notify = "granted") {
  const rings = notify === "granted" || notify === "prompt";
  await until(page, at("paywall-in-line"), rings ? "I'll remind you" : "Cancel by", 6000);
  await sleep(500);
  const line = await read(page, at("paywall-in-line"));
  const d = trialsAt(t0, Date.now()).find((d) => line === `${d.free} ${rings ? d.rings : d.keep}`);
  ok(`${what}: You're in says when it stops being free, and ${rings ? "that he will say so" : "the day to stop it by"}`, !!d, `${line} | want ${trialAt(t0).free} ${rings ? trialAt(t0).rings : trialAt(t0).keep}`);
  const log = await lnLog(page), booked = trialBookings(log);
  const asks = log.filter((c) => c.method === "requestPermissions").length;
  ok(`${what}: iOS is asked ${notify === "prompt" ? "once, there" : "nothing"}`, asks === (notify === "prompt" ? 1 : 0), `${asks} asks`);
  if (!rings) return ok(`${what}: and nothing is booked`, booked.length === 0);
  const when = Date.parse(booked.at(-1)?.schedule?.at);
  ok(`${what}: booked for 9 that morning, and it says one date`, booked.length >= 1 && !!d && clockAt(when, ZONE) === "09:00" && short(localDate(when, ZONE)) === short(d.by) && booked.at(-1).extra?.kind === "ethos-trial", JSON.stringify(booked.at(-1) ?? null));
}
if (want("buy")) {
  if (TRIAL) for (const notify of ["granted", "prompt", "denied", "absent"]) {
    const what = `app, a free trial, notifications ${notify}`;
    /* Sandbox runs its two weeks in three minutes: the dates are the customer’s all the same */
    await leg(what, { app: true, store: { ...TRIALS, trialEnv: notify === "granted" ? "Sandbox" : "Production", notify, remembers: true } }, async (it) => {
      const { page, loads } = it, seen = verifies(page);
      if (!(await sheet(it, what))) return;
      const t0 = Date.now();
      await buy(page);
      ok(`${what}: You're in`, await up(page, at("paywall-youre-in"), 10000));
      await sleep(900);
      const bought = await buys(page);
      ok(`${what}: bought for the account, looked at by our server, and only then finished`, bought.length === 1 && /^[0-9a-f-]{36}$/.test(bought[0].options.appAccountToken ?? "") && bought[0].options.autoAcknowledgePurchases === false && seen.length === 1 && (await finished(page)).length === 1, JSON.stringify({ options: bought[0]?.options, verifies: seen.length }));
      await trialSaid(what, page, t0, notify);
      await oneOfHim(what, page);
      const m = await measure(page);
      ok(`${what}: one key, and nothing for sale beside him`, m.keys.join() === "Done" && !PRICED.test(await read(page, SHEET)), m.keys.join());
      await press(page, at("paywall-done"));
      await gone(page, SHEET);
      ok(`${what}: You behind it has the trial already, and was never loaded again`, (await until(page, here("plan-row"), "Premium, free until")) && loads.length === 0, `${loads.length} loads; ${await read(page, here("plan-row"))}`);
      ok(`${what}: and he is back where he was`, !(await page.evaluate(() => document.documentElement.hasAttribute("data-premium-moment"))));
    });
  }
  /* Paid, or an answer that says nothing of a trial, where one was offered: no line is made up. */
  for (const trial of ["none", undefined]) {
    const what = `app, ${trial ? "a paid answer" : "an answer that says nothing of a trial"} where one was offered`;
    await leg(what, { app: true, store: { intro: "trial", trial, notify: "granted" } }, async (it) => {
      const { page } = it;
      if (!(await sheet(it, what))) return;
      await buy(page);
      await up(page, at("paywall-youre-in"), 10000);
      await sleep(1200);
      const words = await read(page, SHEET);
      ok(`${what}: You're in, and not a word of a trial`, words.endsWith("You're in Everything's open. Done") && !(await has(page, at("paywall-in-line"))) && trialBookings(await lnLog(page)).length === 0, words);
      await oneOfHim(what, page);
    });
  }
}

/* The key on “You’re in” does what it says: it goes where they were going, with no load of the page and nothing left up behind it. */
if (want("goes")) {
  await leg("web, Explore, on a code", { plan: "code" }, async ({ page, go, loads }) => {
    const what = "web, Explore, on a code";
    await go("/you");
    await press(page, here("premium-explore"));
    await up(page, at("paywall-youre-in"));
    await sleep(1200);
    ok(`${what}: You're in, and a key that says where`, (await read(page, at("paywall-done"))) === "Go to Games", await read(page, at("paywall-done")));
    await press(page, at("paywall-done"));
    const there = await page.waitForFunction(() => location.pathname === "/games", null, { timeout: 10000 * SLOW }).then(() => true, () => false);
    await sleep(900);
    ok(`${what}: and it goes there`, there && loads.length === 0 && !(await has(page, "[role=dialog]")), `${page.url()}, ${loads.length} loads`);
  });
  await leg("app, bought for a game", { app: true, store: { ...TRIALS, remembers: true } }, async ({ page, go, loads }) => {
    const what = "app, bought for a game";
    await go("/games");
    await press(page, 'main [aria-haspopup="dialog"] >> nth=-1');
    await up(page, at("paywall-terms"));
    await sleep(1100);
    await buy(page);
    await up(page, at("paywall-youre-in"), 10000);
    await sleep(1200);
    const says = await read(page, at("paywall-done"));
    ok(`${what}: the key is the game`, /^Play /.test(says), says);
    await press(page, at("paywall-done"));
    const there = await page.waitForFunction(() => /[?&]game=/.test(location.search), null, { timeout: 10000 * SLOW }).then(() => true, () => false);
    ok(`${what}: and it plays it`, there && loads.length === 0, `${page.url()}, ${loads.length} loads`);
  });
}

/* ==========================================================================
 * The sheet put away at every moment of a purchase (lib/bought.ts): whatever Apple took is
 * still said, once, by a sheet that comes back up, and nothing is sold beside it.
 * ======================================================================== */
if (want("away") && TRIAL) {
  const OUT = { escape: (page) => page.keyboard.press("Escape"), dim: (page) => page.mouse.click(195, 12), notNow: (page) => press(page, `${SHEET} button:has-text("Not now")`) };
  await leg("app, put away before Apple is asked", { app: true, store: { ...TRIALS } }, async (it) => {
    const { page } = it;
    if (!(await sheet(it, "app, put away before Apple is asked"))) return;
    await page.evaluate((s) => { document.querySelector(s).click(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); }, at("paywall-subscribe"));
    await sleep(2500);
    ok("app, put away before Apple is asked: it isn't, and nothing comes back", (await buys(page)).length === 0 && !(await has(page, SHEET)));
  });
  for (const [when, how, rest] of [["Apple has it", "escape", { purchaseAfter: 2500 }], ["our server has it", "dim", { verifyAfter: 3000 }], ["our server has it, iOS never asked", "notNow", { verifyAfter: 3000, notify: "prompt" }]]) {
    const what = `app, put away while ${when}`;
    await leg(what, { app: true, store: { ...TRIALS, ...rest } }, async (it) => {
      const { page } = it, seen = verifies(page);
      if (!(await sheet(it, what))) return;
      const t0 = Date.now();
      await buy(page);
      await sleep(900);
      await OUT[how](page);
      ok(`${what}: it goes`, await gone(page, SHEET));
      ok(`${what}: and comes back up to say it`, await up(page, at("paywall-youre-in"), 9000));
      await sleep(900);
      await trialSaid(what, page, t0, rest.notify ?? "granted");
      ok(`${what}: bought once, looked at once, finished once`, (await buys(page)).length === 1 && seen.length === 1 && (await finished(page)).length === 1);
      await oneOfHim(what, page);
      await press(page, at("paywall-done"));
      await sleep(3500);
      ok(`${what}: Done, and it does not come back`, !(await has(page, SHEET)));
    });
  }
  /* On to another tab, with a microphone open for a while. */
  await leg("app, put away, and on to another screen", { app: true, store: { ...TRIALS, verifyAfter: 4000 } }, async (it) => {
    const { page } = it, what = "app, put away, and on to another screen";
    if (!(await sheet(it, what))) return;
    const t0 = Date.now();
    await buy(page);
    await sleep(700);
    await OUT.escape(page);
    await gone(page, SHEET);
    await page.evaluate(() => { const m = document.createElement("i"); m.setAttribute("data-live", ""); m.id = "live"; document.body.append(m); });
    await press(page, 'nav.tabs a[href="/history"]');
    await page.waitForFunction(() => location.pathname === "/history", null, { timeout: 8000 * SLOW }).catch(() => {});
    await sleep(5500);
    ok(`${what}: never over an open microphone, and the reminder is booked all the same`, !(await has(page, SHEET)) && trialBookings(await lnLog(page)).length === 1);
    await page.evaluate(() => document.getElementById("live")?.remove());
    ok(`${what}: said where they are once it is free`, (await up(page, at("paywall-youre-in"), 9000)) && new URL(page.url()).pathname === "/history", page.url());
    await sleep(900);
    await trialSaid(what, page, t0);
  });
  /* Everything else Apple took, and what it did not. */
  for (const [name, rest, look] of [["not confirmed yet", { verify: "down" }, "paywall-kept"], ["refused by our server", { verify: "refused" }, "paywall-refused"], ["another account's", { verify: "other" }, "paywall-other"], ["paid, with no trial", { trial: "none" }, "paywall-youre-in"], ["declined", { purchase: "fail", purchaseAfter: 2500 }, null]]) {
    const what = `app, put away, and it comes to: ${name}`;
    await leg(what, { app: true, store: { ...TRIALS, verifyAfter: 2500, ...rest } }, async (it) => {
      const { page } = it;
      if (!(await sheet(it, what))) return;
      await buy(page);
      await sleep(900);
      await OUT.escape(page);
      await gone(page, SHEET);
      if (!look) { await sleep(3500); return ok(`${what}: nothing was bought, so nothing comes back`, !(await has(page, SHEET))); }
      ok(`${what}: it comes back up, and nothing is for sale on it`, (await up(page, at(look), 9000)) && !(await has(page, at("paywall-plans"))) && !PRICED.test(await read(page, SHEET)));
      ok(`${what}: no reminder of a trial`, trialBookings(await lnLog(page)).length === 0);
      if (look === "paywall-youre-in") return;
      await sleep(900);
      await OUT.escape(page);
      await gone(page, SHEET);
      await sleep(1500);
      ok(`${what}: closed, it stays closed`, !(await has(page, SHEET)));
    });
  }
  /* The app closed on it: Apple hands it back at the next start, and it is said then, once. */
  await leg("app, closed before our server heard of it", { app: true, store: { ...TRIALS, unfinished: true } }, async (it) => {
    const { page, go } = it, what = "app, closed before our server heard of it";
    const t0 = Date.now();
    await go("/");
    ok(`${what}: said at the next start`, await up(page, at("paywall-youre-in"), 9000));
    await sleep(900);
    await trialSaid(what, page, t0);
  });
}

/* One of him: “You’re in” over a page that has him on it already. */
if (want("demos")) {
  const what = "app, You're in over the boss";
  await leg(what, { app: true, store: { ...TRIALS } }, async (it) => {
    const { page } = it;
    if (!(await sheet(it, what, "/boss?paywall=1"))) return;
    const before = await demos(page);
    await buy(page);
    await up(page, at("paywall-youre-in"), 10000);
    await sleep(1200);
    ok(`${what}: he was on the page under it`, before.all - before.on >= 1, JSON.stringify(before));
    await oneOfHim(what, page);
  });
}

/* ==========================================================================
 * A free trial on your plan: the day it can be stopped by, and the reminder for it. In
 * Sandbox Apple ends it after three minutes, and the dates are still the customer’s (#779).
 * ======================================================================== */
if (want("trial")) {
  const rowSays = (d) => `Premium, free until ${short(d.ends)}`;
  const lineSays = (d) => `Cancel by ${dayLabel(d.by)} and it stays free`;
  for (const [apple, d] of [["trialRenews", trialAt(0, Date.parse(APPLE_ROWS.trialRenews.expires_at))], ["trialSandbox", trialAt(Date.parse(SANDBOX_TRIAL_START))]]) {
    const what = `app, your plan in a trial (${apple})`;
    await leg(what, { app: true, store: { apple, intro: "used", notify: "granted" } }, async ({ page, go }) => {
      await go("/settings/plan");
      await up(page, here("plan-trial-remind"));
      await sleep(700);
      const words = await read(page, "main");
      ok(`${what}: the day it can be stopped by, then the day it renews`, words.includes(lineSays(d)) && words.includes(`Then it renews on ${long(d.ends)}, and Apple bills it.`), words.slice(0, 260));
      ok(`${what}: a row that reminds them`, (await read(page, here("plan-trial-remind"))).startsWith("Remind me that morning"), await read(page, here("plan-trial-remind")));
      await press(page, `${here("plan-trial-remind")} button`);
      await until(page, here("plan-trial-remind"), "Reminder set");
      const booked = trialBookings(await lnLog(page)), when = Date.parse(booked[0]?.schedule?.at);
      ok(`${what}: booked for 9 that morning, from the press`, booked.length === 1 && clockAt(when, ZONE) === "09:00" && short(localDate(when, ZONE)) === short(d.by), booked[0]?.schedule?.at);
      ok(`${what}: said, with a way to take it off`, (await read(page, here("plan-trial-remind"))).startsWith("Reminder set That morning, 9 am"), await read(page, here("plan-trial-remind")));
      await press(page, `${here("plan-trial-remind")} button`);
      await until(page, here("plan-trial-remind"), "Remind me that morning");
      ok(`${what}: Remove takes it off the phone`, (await lnLog(page)).some((c) => c.method === "cancel" && (c.options?.notifications ?? []).some((n) => n.id === 4390)));
      await go("/you");
      ok(`${what}: You's row`, await until(page, here("plan-row"), rowSays(d)), await read(page, here("plan-row")));
    });
  }
  /* StoreKit slow, late or silent: Apple’s three minutes are never drawn while an answer can still come (#783, #791). */
  const d = trialAt(Date.parse(SANDBOX_TRIAL_START)), apples = () => long(localDate(Date.parse(APPLE_ROWS.trialSandbox.expires_at), ZONE));
  for (const [name, delay] of [["1.5 s slow", 1500], ["later than the wait for it", 5500]]) {
    const what = `app, a Sandbox trial with StoreKit ${name}`;
    await leg(what, { app: true, watch: { line: here("plan-line") }, store: { apple: "trialSandbox", intro: "used", notify: "granted", products: "slow", productsDelay: delay } }, async ({ page, go }) => {
      await go("/settings/plan", false);
      await until(page, here("plan-line"), long(d.ends), 12000);
      await sleep(600);
      const lines = await ever(page, "line"), asked = await npCalls(page, "getProducts"), after = (l) => l.t - asked[0].t;
      if (delay < 4000) ok(`${what}: the first line drawn is the customer's, and it waited for it`, lines.length > 0 && lines[0].text.includes(long(d.ends)) && after(lines[0]) >= delay - 50 && lines.every((l) => !l.text.includes(apples())), JSON.stringify(lines));
      else ok(`${what}: Apple's once the wait is over, and the customer's when it comes, on the same page`, lines.length >= 2 && lines[0].text.includes(apples()) && after(lines[0]) >= 1900 && lines.at(-1).text.includes(long(d.ends)) && lines.every((l) => l.path === "/settings/plan"), JSON.stringify(lines.map((l) => ({ text: l.text, after: Math.round(after(l)) }))));
    });
  }
  await leg("app, a trial that has been cancelled", { app: true, store: { apple: "trialEnding", notify: "granted" } }, async ({ page, go }) => {
    const end = long(localDate(Date.parse(APPLE_ROWS.trialEnding.expires_at), ZONE));
    await go("/settings/plan");
    await sleep(600);
    const words = await read(page, "main");
    ok("app, a trial that has been cancelled: on until it ends, and nothing to be reminded of", words.includes("Cancelled") && words.includes(`It's on until ${end}.`) && !/Cancel by/.test(words) && !(await has(page, here("plan-trial-remind"))), words.slice(0, 200));
  });
}

/* /api/redeem refuses the app before anything else, whatever drew the key. */
if (want("redeem")) {
  const post = (agent) => fetch(`${BASE}/api/redeem`, { method: "POST", headers: { "content-type": "application/json", "user-agent": agent, authorization: "Bearer tok_none" }, body: JSON.stringify({ code: "anything" }) });
  const fromApp = await post(UA), body = await fromApp.json().catch(() => ({}));
  ok("redeem: the app is refused, 403", fromApp.status === 403 && /can’t be used in the app/.test(body.error ?? ""), `${fromApp.status} ${body.error}`);
  const fromWeb = await post("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1");
  ok("redeem: a browser gets as far as who it is, 401", fromWeb.status === 401, String(fromWeb.status));
}

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
