/**
 * Everything about money, in every state it can be in (docs/duo/audit/CHECKLIST.md,
 * section L): a browser while Checkout is shut, which is what the free plan gives, on a
 * sheet over Settings, and a code, at the foot of Help; the Premium sheet on the web once it is open; the iPhone app's, on the App
 * Store stub scripts/check-app-money.mjs asserts against; "You’re in"; your plan, on
 * its page in Settings and on You; a payment on its way; the month's price drop; Terms.
 *
 *   node scripts/look-premium.mjs                    what there is to look at
 *   node scripts/look-premium.mjs shut               a group: shut web app plan terms
 *   node scripts/look-premium.mjs web-open app-trial --size 320x568,430x932 --theme dark
 *   node scripts/look-premium.mjs plan --dir <folder> --out plans --cols 6
 *
 * Needs the dev server (scripts/peek.mjs says how to start one). It shoots the
 * light and the dark one of each scene side by side, lays them all on one sheet,
 * and says aloud whatever the page threw, and what the foot's edge cuts through. A scene that never got where it was
 * going is said, and the run exits 1.
 *
 * The web's launch switch is read at build time (NEXT_PUBLIC_CHECKOUT_OPEN). A dev
 * server that was started without it leaves the name in the page, so `checkout`
 * answers it there.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { billingMode, resetPlan } from "./look-fixtures.mjs";
import { ANON_SESSION, STORE_SESSION, UA, appleRoutes, withStore } from "./app-store-stub.mjs";
import { BASE, LAUNCH, phone, playwright, sleep } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const DIR = String(flag("dir", process.env.PEEK_DIR ?? "/tmp/peek")).replace(/\/?$/, "/");
const OUT = flag("out", "premium"), COLS = Number(flag("cols", 6)), SCALE = Number(flag("scale", 1.5));
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light,dark")).split(",");
const REDUCE = !!flag("reduce", false);

const SHEET = '[role="dialog"][aria-label="Premium"]';
const look = (name) => `${SHEET} [data-look="${name}"]`;
const PLAN = '[role="dialog"][aria-label="Your plan"]';

/* ---- how to get somewhere ---- */
const at = async (page, sel, ms = 25000) => { await page.waitForSelector(sel, { timeout: ms }); await sleep(900); };
const press = (page, sel) => page.locator(sel).first().click({ timeout: 6000 });
const rest = async (page) => { await at(page, SHEET); };
const subscribe = async (page) => { await at(page, look("paywall-terms")); await press(page, look("paywall-subscribe")); };
const restore = async (page) => { await at(page, look("paywall-terms")); await press(page, look("restore")); };
const said = async (page) => { await page.waitForSelector(`${look("paywall-store-line")}:not(:empty)`, { timeout: 8000 }); await sleep(700); };
const start = async (page) => { await at(page, SHEET); await press(page, look("paywall-start")); };
/** On a short phone the staircase is further down the sheet: pressed where it was, the press was the key's under it, and the sheet had gone. */
const month = (n) => async (page) => { await at(page, SHEET); const bar = page.locator(`${SHEET} [role="slider"] [data-month="${n}"]`); await bar.scrollIntoViewIfNeeded(); await sleep(300); const box = await bar.boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForSelector(`${SHEET} [role="slider"][aria-valuenow="${n}"]`, { timeout: 4000 }); await sleep(700); };
/** The code's sheet: from the last row of Settings, Help, or from the row on the sheet that sells. */
const code = (words, door = "premium-code-door") => async (page) => { const row = page.locator(`[data-look="${door}"]`).first(); await row.waitFor({ timeout: 25000 }); await sleep(700); await row.scrollIntoViewIfNeeded(); await row.click({ timeout: 6000 }); await at(page, "#premium-code"); if (words) await page.locator("#premium-code").fill(words); };
/** The free plan: a sheet over Settings, which its row opens and /settings/plan goes to. */
const FREE = '[data-look="free-plan"]';
const free = async (page) => { await at(page, FREE); };
const redeem = (words) => async (page) => { await code(words)(page); await page.locator(`${SHEET} button`, { hasText: /^Unlock$/ }).click({ timeout: 6000 }); await sleep(1000); };
const question = (which) => async (page) => { await at(page, look("paywall-terms")); const row = page.locator(`${look(`paywall-q-${which}`)} button`).first(); await row.scrollIntoViewIfNeeded(); await row.click({ timeout: 6000 }); await sleep(500); await row.evaluate((el) => el.scrollIntoView({ block: "center" })); };
/** A sleeve, up out of the crate. */
const sleeve = (which) => async (page) => { await at(page, look("paywall-terms")); await sleep(700); await press(page, `${look("paywall-crate")} [data-give="${which}"] button`); await sleep(700); };
const youreIn = async (page) => { await subscribe(page); await at(page, look("paywall-youre-in")); await sleep(1400); };
/* put away while our server still has it, and back up by itself to say what it came to (lib/bought.ts) */
const putAway = async (page) => { await subscribe(page); await sleep(700); await page.keyboard.press("Escape"); await page.waitForSelector(SHEET, { state: "detached", timeout: 6000 }); };
const back = (name) => async (page) => { await putAway(page); await at(page, look(name)); await sleep(1400); };
const foot = async (page) => page.evaluate(() => { const s = document.querySelector('[role="dialog"] [data-sheet-scroll]'); if (s) s.scrollTop = s.scrollHeight; });
/* the plan: its page in Settings, and its sheet, which You's row opens */
const page_ = async (page) => { await page.waitForSelector("main h1:not(:has(.skeleton))", { timeout: 25000 }); await sleep(1100); };
const manage = async (page) => { await at(page, '[data-look="plan-row"]'); await press(page, '[data-look="plan-row"]'); await at(page, PLAN); };
const cancelling = async (page) => { await manage(page); await press(page, `${PLAN} [data-look="cancel-plan"]`); await sleep(700); };
const cancelled = async (page) => { await cancelling(page); await press(page, `${PLAN} [data-look="cancel-now"]`); await sleep(500); };
const sure = async (page) => { await page_(page); await press(page, '[data-look="cancel-plan"]'); await at(page, '[data-look="plan-cancel"]'); };
const row = async (page) => { await page.locator('[data-look="plan-row"]').first().waitFor({ timeout: 25000 }); await page.locator('[data-look="plan-row"]').first().scrollIntoViewIfNeeded({ timeout: 8000 }); await sleep(500); };
const terms = async (page) => { await page.evaluate(() => { document.querySelector("[data-terms-billing]").scrollIntoView(); window.scrollBy(0, -100); }); await sleep(500); };

/* ---- what there is ---- */
const web = (go, more = {}) => ({ path: "/settings/plan?paywall=1", go, checkout: "slow", ...more });
const app = (store, go, more = {}) => ({ path: "/settings/plan?paywall=1", store: { storefront: "AU", notify: "granted", intro: "trial", ...store }, go, ...more });
const shut = (go, more = {}) => ({ path: "/settings/help", go, ...more });
const sheet = (name, go = manage, more = {}) => ({ path: "/you", plan: name, go, ...more });
const page = (name, more = {}) => ({ path: "/settings/plan", plan: name, go: page_, ...more });

export const SCENES = {
  /* a browser while Checkout is shut, which is every browser today: nothing says Premium, and a code opens it */
  shut: {
    "row-free": { path: "/settings", plan: "free", go: async (p) => { await p.locator('[data-look="settings-plan"] .aside', { hasText: "Free" }).waitFor({ timeout: 25000 }); await p.locator('[data-look="settings-plan"]').evaluate((el) => el.scrollIntoView({ block: "center" })); await sleep(400); } },
    "page-free": page("free", { go: free }),
    "row-code-door": shut(async (p) => { const row = p.locator('[data-look="premium-code-door"]'); await row.waitFor({ timeout: 25000 }); await row.scrollIntoViewIfNeeded(); await sleep(500); }),
    "web-code": shut(code("")),
    "web-code-wrong": shut(redeem("not-a-code"), { redeem: "wrong" }),
    "web-code-busy": shut(redeem("friday"), { redeem: "slow" }),
    "web-in": shut(async (p) => { await redeem("friday")(p); await at(p, look("paywall-youre-in")); await sleep(1400); }, { redeem: "ok" }),
    "page-code": page("code"),
    /* Premium that a paid plan wrote, whose own row has moved on first */
    "page-settling": page("lapsed"),
    "row-code": { path: "/you", plan: "code", go: async (p) => { await at(p, '[data-look="premium-explore"]'); await p.locator('[data-look="premium-explore"]').scrollIntoViewIfNeeded(); await sleep(400); } },
    "row-none": { path: "/you", plan: "free", go: async (p) => { await sleep(1500); await p.evaluate(() => window.scrollTo(0, 1e6)); await sleep(400); } },
    "old-link": { path: "/you?paywall=1", go: async () => sleep(1500) },
  },
  /* and once it is open */
  web: {
    "web-open": web(rest),
    "web-month-4": web(month(4)),
    "web-month-7": web(month(7)),
    "web-key": web(async (p) => { await rest(p); await p.locator(`${SHEET} [role="slider"]`).focus(); await p.keyboard.press("ArrowRight"); await p.keyboard.press("ArrowRight"); await sleep(700); }),
    "web-sleeve": web(async (p) => { await rest(p); await press(p, `${look("paywall-crate")} [data-give="games"] button`); await sleep(700); }),
    "web-foot": web(async (p) => { await rest(p); await foot(p); await sleep(400); }),
    "web-open-code": web(code("fri", "paywall-code")),
    "web-busy": web(async (p) => { await start(p); await sleep(700); }),
    "web-error": web(async (p) => { await start(p); await sleep(1200); }, { checkout: "error" }),
    "web-account": web(async (p) => { await start(p); await sleep(1200); }, { checkout: "account" }),
    "web-unpaid": web(async (p) => { await at(p, look("paywall-held")); }, { plan: "unpaid" }),
    "web-pending": web(async (p) => { await at(p, look("paywall-held")); }, { plan: "incomplete" }),
    "page-free-open": page("free", { checkout: "slow", go: free }),
  },
  app: {
    /* a build of the app with no store in it */
    "app-closed": page("free", { shell: true, go: free }),
    "page-free-app": page("free", { store: { storefront: "AU", notify: "granted" }, go: free }),
    /* and from it to what is for sale, on the one sheet */
    "page-free-sell": page("free", { store: { storefront: "AU", notify: "granted", intro: "trial" }, go: async (p) => { await free(p); await press(p, `${FREE} [data-look="premium-door"]`); await at(p, look("paywall-terms")); } }),
    "app-loading": app({ products: "hang" }, async (p) => { await rest(p); }),
    "app-trial": app({}, rest),
    "app-sleeve": app({}, sleeve("games")),
    "app-sleeve-last": app({}, sleeve("skills")),
    "app-foot": app({}, async (p) => { await rest(p); await foot(p); await sleep(400); }),
    "app-more": app({}, async (p) => { await rest(p); await p.evaluate(() => { document.querySelector('[role="dialog"] [data-sheet-scroll]').scrollTop = 300; }); await sleep(400); }),
    "app-no-trial": app({ intro: "used" }, rest),
    "app-monthly": app({}, async (p) => { await at(p, look("paywall-terms")); await press(p, look("paywall-plan-month")); await sleep(700); }),
    "app-weekly": app({ intro: "used" }, async (p) => { await at(p, look("paywall-terms")); await press(p, look("paywall-plan-week")); await sleep(500); }),
    /* as long as a price gets: a shop whose money has no small coin */
    "app-long-price": app({ storefront: "ID" }, rest),
    "app-long-price-none": app({ storefront: "ID", intro: "used" }, rest),
    "app-denied": app({ notify: "denied" }, rest),
    /* iOS has not been asked yet, which is most phones: the longest thing the middle day says */
    "app-unasked": app({ notify: "prompt" }, rest),
    "app-worth": app({}, question("worth")),
    "app-forget": app({}, question("forget")),
    "app-refund": app({}, question("refund")),
    "app-no-product": app({ products: "none" }, async (p) => { await rest(p); await said(p); }),
    "app-busy": app({ purchase: "hang" }, async (p) => { await subscribe(p); await sleep(300); }),
    "app-failed": app({ purchase: "fail" }, async (p) => { await subscribe(p); await said(p); }),
    "app-failed-again": app({ purchase: "fail" }, async (p) => { await subscribe(p); await said(p); await press(p, look("paywall-subscribe")); await sleep(1200); }),
    "app-offline": app({ purchase: "offline" }, async (p) => { await subscribe(p); await said(p); }),
    "app-test-only": app({ verify: "testOnly" }, async (p) => { await subscribe(p); await said(p); }),
    "app-pending": app({ purchase: "pending" }, async (p) => { await subscribe(p); await at(p, look("paywall-pending")); }),
    "app-restoring": app({ restore: "hang" }, async (p) => { await restore(p); await sleep(700); }),
    "app-restore-none": app({ owned: false }, async (p) => { await restore(p); await p.waitForSelector(`${look("restore-line")}:not(:empty)`, { timeout: 8000 }); await foot(p); await sleep(500); }),
    "app-kept": app({ verify: "down" }, async (p) => { await subscribe(p); await at(p, look("paywall-kept")); }),
    "app-looked": app({ verify: "down", owned: true }, async (p) => { await subscribe(p); await at(p, look("paywall-kept")); await press(p, look("paywall-check-again")); await sleep(1600); }),
    /* asked again (by Restore's way, components/premium/AppSheet.tsx), and the answer on its way */
    "app-checking": app({ verify: "down", restore: "hang" }, async (p) => { await subscribe(p); await at(p, look("paywall-kept")); await press(p, look("paywall-check-again")); await p.waitForSelector(`${look("paywall-check-again")} .dots`, { timeout: 4000 }); }),
    "app-refused": app({ verify: "refused" }, async (p) => { await subscribe(p); await at(p, look("paywall-refused")); }),
    "app-other": app({ verify: "other" }, async (p) => { await subscribe(p); await at(p, look("paywall-other")); }),
    "app-account": app({}, async (p) => { await subscribe(p); await at(p, `${SHEET} a[href*="signup"]`); }, { anon: true }),
    "app-have": app({}, async (p) => { await rest(p); await at(p, look("paywall-youre-in")); }, { plan: "code" }),
    "app-in-paid": app({ trial: "none" }, youreIn),
    "app-in-trial": app({ trial: "free_trial", trialEnv: "Production" }, youreIn),
    "app-in-asked": app({ trial: "free_trial", notify: "prompt" }, youreIn),
    "app-in-denied": app({ trial: "free_trial", notify: "denied" }, youreIn),
    "app-in-absent": app({ trial: "free_trial", notify: "absent" }, youreIn),
    "app-back-in": app({ trial: "free_trial", trialEnv: "Production", verifyAfter: 2500 }, back("paywall-youre-in")),
    "app-back-refused": app({ verify: "refused", verifyAfter: 2500 }, back("paywall-refused")),
    "app-out-again": app({ trial: "free_trial", verifyAfter: 60000 }, async (p) => { await putAway(p); await free(p); await press(p, '[data-look="premium-door"]'); await at(p, look("paywall-terms")); }),
  },
  /* somebody's own plan: the page in Settings, the row and the sheet on You */
  plan: {
    "page-month-1": page("month1"),
    "page-month-3": page("active3"),
    "page-floor": page("floor"),
    "page-ending": page("ending"),
    "page-declined": page("pastdue"),
    "page-unpaid": page("unpaid"),
    "page-pending": page("incomplete"),
    "page-app": page("active3", { shell: true }),
    "page-app-declined": page("pastdue", { shell: true }),
    /* "Look again", and it is as it was: he shakes his head */
    "page-app-looked": page("pastdue", { shell: true, go: async (p) => { await page_(p); await press(p, '[data-look="plan-look"]'); await sleep(900); } }),
    "page-apple": page("free", { apple: "renews" }),
    "page-apple-app": page("free", { apple: "renews", store: { notify: "granted" }, shell: true }),
    "page-apple-ending": page("free", { apple: "ending" }),
    "page-apple-retry": page("free", { apple: "retry" }),
    "settings-trial": page("free", { apple: "trialRenews", shell: true, store: { notify: "granted" } }),
    "settings-trial-over": page("free", { apple: "trialEnding", shell: true, store: { notify: "granted" } }),
    /* "Remind me that morning", pressed */
    "settings-trial-set": page("free", { apple: "trialRenews", shell: true, store: { notify: "granted" }, go: async (p) => { await page_(p); const key = p.locator('[data-look="plan-trial-remind"] .key').first(); await key.scrollIntoViewIfNeeded(); await key.click({ timeout: 6000 }); await p.waitForSelector('[data-look="paywall-reminder-set"]', { timeout: 8000 }); await sleep(500); } }),
    "page-restored": { path: "/settings/plan", plan: "free", store: { notify: "granted", owned: false }, go: async (p) => { await free(p); await press(p, '[data-look="restore"]'); await p.waitForSelector('[data-look="restore-line"]:not(:empty)', { timeout: 8000 }); await sleep(400); } },
    "page-sure": page("active3", { go: sure }),
    "page-sure-declined": page("pastdue", { go: sure }),
    "page-loading": page("free", { hang: true, go: async () => sleep(1500) }),
    "page-failed": page("free", { fail: true, go: async (p) => { await at(p, "[data-stuck]"); } }),
    "plan-month-1": sheet("month1"),
    "plan-month-3": sheet("active3"),
    "plan-floor": sheet("floor"),
    "plan-ending": sheet("ending"),
    "plan-declined": sheet("pastdue"),
    "plan-declined-ending": sheet("pastdueending"),
    "plan-unpaid": sheet("unpaid"),
    "plan-unpaid-ending": sheet("unpaidending"),
    "plan-pending": sheet("incomplete"),
    "plan-cancel": sheet("active3", cancelling),
    "plan-cancel-declined": sheet("pastdue", cancelling),
    "plan-cancel-busy": sheet("active3", cancelled, { billing: "slow" }),
    "plan-cancelled": sheet("active3", async (p) => { await cancelled(p); await sleep(700); }, { alone: true }),
    "plan-ended": sheet("pastdue", async (p) => { await cancelled(p); await sleep(700); }, { alone: true }),
    "plan-kept": sheet("ending", async (p) => { await manage(p); await press(p, `${PLAN} [data-look="plan-keep"]`); await sleep(1100); }, { alone: true }),
    "plan-error": sheet("active3", async (p) => { await cancelled(p); await sleep(700); }, { billing: "error" }),
    "plan-app": sheet("active3", manage, { shell: true }),
    "plan-app-cancel": sheet("active3", cancelling, { shell: true }),
    "plan-apple": sheet("free", manage, { apple: "renews" }),
    "plan-apple-ending": sheet("free", manage, { apple: "ending" }),
    "plan-apple-grace": sheet("free", manage, { apple: "grace" }),
    "plan-apple-retry": sheet("free", manage, { apple: "retry" }),
    "plan-apple-trial": sheet("free", manage, { apple: "trialRenews" }),
    "plan-dropped": { path: "/you", plan: "drop4", seen: "3", go: async (p) => { await at(p, '[role="dialog"][aria-label="Your price dropped"]'); await sleep(1800); } },
    "plan-dropped-floor": { path: "/you", plan: "floor", seen: "5", go: async (p) => { await at(p, '[role="dialog"][aria-label="Your price dropped"]'); await sleep(1800); } },
    "row-month-3": { path: "/you", plan: "active3", go: row },
    "row-declined": { path: "/you", plan: "pastdue", go: row },
    "row-pending": { path: "/you", plan: "incomplete", go: row },
    "row-apple": { path: "/you", plan: "free", apple: "renews", go: row },
    "row-failed": { path: "/you", plan: "active3", fail: true, go: async (p) => { await sleep(3500); await p.evaluate(() => window.scrollTo(0, 1e6)); await sleep(500); } },
    /* back from paying: the first thing on You, then after two minutes, then what it becomes */
    "news-soon": { path: "/you?checkout=done", plan: "free", go: async (p) => { await at(p, '[data-look="plan-news"]'); } },
    "news-slow": { path: "/you?checkout=done", plan: "free", late: 121000, go: async (p) => { await at(p, '[data-look="plan-news"] a'); } },
    "news-in": { path: "/you?checkout=done", plan: "month1", go: async (p) => { await at(p, look("paywall-youre-in")); await sleep(1400); } },
  },
  terms: {
    "terms-web": { path: "/terms", go: async (p) => { await terms(p); } },
    "terms-app": { path: "/terms", shell: true, store: {}, go: async (p) => { await terms(p); } },
    /* before the page knows where it is: the server's page, with nothing of it awake */
    "terms-first": { path: "/terms", asleep: true, go: async (p) => { await terms(p); } },
  },
};
const ALL = Object.assign({}, ...Object.values(SCENES));

const wanted = argv.flatMap((a) => (SCENES[a] ? Object.keys(SCENES[a]) : ALL[a] ? [a] : (console.log(`no scene called ${a}`), [])));
if (!wanted.length) { for (const [g, s] of Object.entries(SCENES)) console.log(`${g}: ${Object.keys(s).join(" ")}\n`); process.exit(argv.length ? 1 : 0); }

mkdirSync(DIR, { recursive: true });
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let missed = 0;
const shots = [];

async function shoot(name, w, h, theme, again = 1) {
  const s = ALL[name];
  const file = `${OUT}-${name}-${w}x${h}-${theme}`;
  const inApp = !!(s.shell || s.store);
  const { context, page, said: heard } = await phone(browser, { w, h, theme, scale: SCALE, reduce: REDUCE, set: s.seen ? { "ethos.ladder.seen": s.seen } : {} });
  resetPlan(s.plan ?? "free");
  billingMode.checkout = s.checkout ?? "account";
  /* the names a build would have had written into it, for a server that was started without them */
  await context.addInitScript((open) => { window.process = { env: { ...(open ? { NEXT_PUBLIC_CHECKOUT_OPEN: "1" } : {}) } }; }, !!s.checkout);
  /* a page left open: its own clock runs on, so nobody waits two minutes for a picture */
  if (s.late) await context.addInitScript((ms) => { const later = window.setTimeout.bind(window); window.setTimeout = (fn, t, ...a) => later(fn, t >= 60000 ? Math.max(400, t - ms) : t, ...a); }, s.late);
  if (s.hang) await context.route(/supabase\.local\/rest\/v1\/(billing|profiles|apple_subscriptions)/, () => sleep(30000));
  if (s.fail) await context.route(/supabase\.local\/rest\/v1\/billing/, (r) => r.fulfill({ status: 500, headers: { "access-control-allow-origin": "*" }, body: "{}" }));
  if (s.asleep) await context.route(/\/_next\/static\/.*\.js/, (r) => r.abort());
  if (s.redeem) await context.route("**/api/redeem", async (r) => { if (s.redeem === "slow") return sleep(20000); return r.fulfill({ status: s.redeem === "ok" ? 200 : 404, contentType: "application/json", body: JSON.stringify(s.redeem === "ok" ? { ok: true } : { error: "That code doesn’t match. Check it and try again." }) }); });
  if (s.billing) await context.route(/\/api\/billing\/(cancel|resume|sync)/, async (r) => { if (s.billing === "slow") return sleep(20000); return r.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "Stripe didn’t answer. Your plan is as it was. Try again." }) }); });
  if (inApp) {
    await context.addInitScript((session) => { for (const k of ["sb-supabase-auth-token", "sb-supabase.local-auth-token"]) localStorage.setItem(k, JSON.stringify(session)); }, s.anon ? ANON_SESSION : STORE_SESSION);
    if (s.store) await withStore(context, { ...s.store, ...(s.apple ? { apple: s.apple } : {}) });
    else await context.addInitScript(() => { window.webkit = { messageHandlers: { bridge: { postMessage() {} } } }; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; });
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setUserAgentOverride", { userAgent: UA });
  }
  if (s.apple && !s.store) await appleRoutes(context, { apple: s.apple });
  let went = true;
  try {
    await page.goto(`${BASE}${s.path}`, { waitUntil: "domcontentloaded", timeout: 90000 });
    if (!s.hang && !s.asleep) await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await s.go(page);
    await sleep(500);
  } catch (e) {
    went = false;
    heard.push(`NEVER GOT THERE ${e.message.split("\n")[0]}`);
  }
  /* the foot's edge falls between two rows: whatever it cuts through is said */
  const under = () => page.evaluate(() => {
    const part = document.querySelector('[role="dialog"] [data-sheet-scroll]');
    if (!part?.querySelector(".sell") || part.scrollTop > 0) return null;
    const edge = part.getBoundingClientRect().bottom;
    const cut = [...part.querySelectorAll(".sell h2, .crate, .sell-says, .sell .choice, .sell-line, .sell-more h3, .sell-more button")].find((el) => { const b = el.getBoundingClientRect(), lip = el.matches(".choice") ? 4 : 0; return b.height && b.top < edge - 1 && b.bottom + lip > edge + 1; });
    return cut ? `${cut.textContent.trim().slice(0, 40)}, ${Math.round(edge - cut.getBoundingClientRect().top)} of ${Math.round(cut.getBoundingClientRect().height)}` : null;
  }).catch(() => null);
  let cut = await under();
  /* a sheet whose code came late is still growing into its room */
  if (cut) { await sleep(900); cut = await under(); }
  if (cut) heard.push(`CUT by the foot's edge: ${cut}`);
  if (!went && again > 0) { await context.close(); await sleep(4000); return shoot(name, w, h, theme, again - 1); }
  if (!went) missed++;
  await page.screenshot({ path: `${DIR}${file}.png` }).catch(() => {});
  shots.push({ file, name, w, h, theme });
  /* a server that was started with Checkout shut draws its first page without it, and this one is told that it is open */
  for (const x of [...new Set(heard)].filter((x) => !/api\/avatar|HTTP 404 .*redeem|HTTP \d+ .*api\/billing/.test(x) && !(s.checkout && /Hydration failed/.test(x)))) console.log(`${name} ${w}x${h} ${theme}: ${x}`);
  await context.close();
}
/* The plan the mock answers with is one for the whole script, so scenes go one at a time. The two themes of one go together, unless it changes the plan. */
for (const [w, h] of SIZES) for (const name of wanted) {
  if (ALL[name].alone) for (const t of THEMES) await shoot(name, w, h, t);
  else await Promise.all(THEMES.map((t) => shoot(name, w, h, t)));
}

const order = SIZES.flatMap(([w, h]) => wanted.flatMap((n) => THEMES.map((t) => `${OUT}-${n}-${w}x${h}-${t}`)));
shots.sort((a, b) => order.indexOf(a.file) - order.indexOf(b.file));
if (shots.length > 1) {
  const cols = Math.min(COLS, shots.length);
  const page = await browser.newPage({ viewport: { width: cols * 330 + 16, height: 900 }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${shots.map((s) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(`${DIR}${s.file}.png`).toString("base64")}"><figcaption style="padding:4px 0">${s.name} ${s.w}x${s.h}</figcaption></figure>`).join("")}`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${DIR}${OUT}.png`, fullPage: true });
  console.log(`${DIR}${OUT}.png  (${shots.length} pictures${missed ? `, ${missed} never got there` : ""})`);
} else console.log(`${DIR}${shots[0].file}.png`);
await browser.close();
process.exitCode = missed ? 1 : 0;
