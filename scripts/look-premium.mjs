/**
 * Everything about money, in every state it can be in (docs/duo/audit/CHECKLIST.md,
 * section L): the Premium sheet on the web, with Checkout shut and open; the
 * iPhone app's, on the App Store stub scripts/check-app-money.mjs asserts
 * against; "You’re in"; Your plan; the month's price drop; what Premium gives;
 * and Settings, Plan in a trial.
 *
 *   node scripts/look-premium.mjs                    what there is to look at
 *   node scripts/look-premium.mjs web                a group: web app plan
 *   node scripts/look-premium.mjs web-rest app-trial --size 320x568,430x932 --theme dark
 *   node scripts/look-premium.mjs plan --dir <folder> --out plans --cols 6
 *
 * Needs the dev server (scripts/peek.mjs says how to start one). It shoots the
 * light and the dark one of each scene side by side, lays them all on one sheet,
 * and says aloud whatever the page threw. A scene that never got where it was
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
const PLAN = '[role="dialog"][aria-label="Manage plan"]';

/* ---- how to get somewhere ---- */
const at = async (page, sel, ms = 25000) => { await page.waitForSelector(sel, { timeout: ms }); await sleep(900); };
const press = (page, sel) => page.locator(sel).first().click({ timeout: 6000 });
const subscribe = async (page) => { await at(page, look("paywall-terms")); await press(page, look("paywall-subscribe")); };
const restore = async (page) => { await at(page, look("paywall-terms")); await page.locator(`${SHEET} button`, { hasText: /^Restore$/ }).first().click({ timeout: 6000 }); };
const said = async (page) => { await at(page, look("paywall-store-line")); };
const start = async (page) => { await at(page, SHEET); await page.locator(`${SHEET} button`, { hasText: /^Start at/ }).first().click({ timeout: 6000 }); };
/** On a short phone the line is further down the sheet: pressed where it was, the press was the key's under it, and the sheet had gone. */
const month = (n) => async (page) => { await at(page, SHEET); const bar = page.locator(`${SHEET} [role="slider"] [data-month="${n}"]`); await bar.scrollIntoViewIfNeeded(); await sleep(300); const box = await bar.boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForSelector(`${SHEET} [role="slider"][aria-valuenow="${n}"]`, { timeout: 4000 }); await sleep(700); };
const code = (words) => async (page) => { await at(page, SHEET); await page.locator(`${SHEET} button`, { hasText: /^I have an? (invite )?code/ }).last().click({ timeout: 6000 }); await at(page, "#premium-code"); if (words) await page.locator("#premium-code").fill(words); };
const redeem = (words) => async (page) => { await code(words)(page); await page.locator(`${SHEET} button`, { hasText: /^Unlock$/ }).click({ timeout: 6000 }); await sleep(1000); };
const question = (which) => async (page) => { await at(page, look("paywall-terms")); const row = page.locator(`${look(`paywall-q-${which}`)} button`).first(); await row.scrollIntoViewIfNeeded(); await row.click({ timeout: 6000 }); await sleep(500); await row.evaluate((el) => el.closest("li").scrollIntoView({ block: "center" })); };
const youreIn = async (page) => { await subscribe(page); await at(page, look("paywall-youre-in")); await sleep(2200); };
/* put away while our server still has it, and back up by itself to say what it came to (lib/bought.ts) */
const putAway = async (page) => { await subscribe(page); await sleep(700); await page.keyboard.press("Escape"); await page.waitForSelector(SHEET, { state: "detached", timeout: 6000 }); };
const back = (name) => async (page) => { await putAway(page); await at(page, look(name)); await sleep(2200); };
const manage = async (page) => { await press(page, '[data-look="manage-plan"]'); await at(page, PLAN); };
const cancelling = async (page) => { await manage(page); await press(page, `${PLAN} [data-look="cancel-plan"]`); await sleep(700); };
const cancelled = async (page) => { await cancelling(page); await press(page, `${PLAN} [data-look="cancel-now"]`); await sleep(500); };
const foot = async (page) => page.evaluate(() => { const s = document.querySelector('[role="dialog"] [data-sheet-scroll]'); if (s) s.scrollTop = s.scrollHeight; });
const card = async (page) => { await page.locator('[data-look="plan-card"]').first().scrollIntoViewIfNeeded({ timeout: 8000 }); await sleep(300); };

const terms = async (page) => { await page.evaluate(() => { document.querySelector("[data-terms-billing]").scrollIntoView(); window.scrollBy(0, -100); }); await sleep(500); };

/* ---- what there is ---- */
const web = (go, rest = {}) => ({ path: "/you?paywall=1", go, ...rest });
const app = (store, go, rest = {}) => ({ path: "/you?paywall=1", store: { storefront: "AU", notify: "granted", intro: "trial", ...store }, go, ...rest });
const plan = (name, go = manage, rest = {}) => ({ path: "/settings/plan", plan: name, go, ...rest });
const rest = async (page) => { await at(page, SHEET); };

export const SCENES = {
  web: {
    "web-rest": web(rest),
    "web-foot": web(async (p) => { await rest(p); await foot(p); await sleep(400); }),
    "web-month-4": web(month(4)),
    "web-month-7": web(month(7)),
    "web-key": web(async (p) => { await rest(p); await p.locator(`${SHEET} [role="slider"]`).focus(); await p.keyboard.press("ArrowRight"); await p.keyboard.press("ArrowRight"); await sleep(700); }),
    "web-ask": { path: "/history", go: async (p) => { await press(p, 'button:has-text("older recordings")'); await rest(p); } },
    "web-code": web(code("")),
    "web-code-wrong": web(redeem("not-a-code"), { redeem: "wrong" }),
    "web-code-busy": web(redeem("friday"), { redeem: "slow" }),
    "web-open": web(rest, { checkout: "slow" }),
    "web-open-code": web(code("fri"), { checkout: "slow" }),
    "web-busy": web(async (p) => { await start(p); await sleep(700); }, { checkout: "slow" }),
    "web-error": web(async (p) => { await start(p); await sleep(1200); }, { checkout: "error" }),
    "web-account": web(async (p) => { await start(p); await sleep(1200); }, { checkout: "account" }),
    "web-unpaid": web(async (p) => { await rest(p); await sleep(700); }, { checkout: "slow", plan: "unpaid" }),
    "web-pending": web(async (p) => { await rest(p); await sleep(700); }, { checkout: "slow", plan: "incomplete" }),
    "web-in": web(async (p) => { await redeem("friday")(p); await at(p, look("paywall-youre-in")); await sleep(2200); }, { redeem: "ok" }),
  },
  app: {
    "app-closed": { path: "/you?paywall=1", shell: true, go: rest },
    "app-loading": app({ products: "hang" }, async (p) => { await rest(p); }),
    "app-trial": app({}, rest),
    "app-foot": app({}, async (p) => { await rest(p); await foot(p); await sleep(400); }),
    "app-no-trial": app({ intro: "used" }, rest),
    "app-monthly": app({}, async (p) => { await at(p, look("paywall-terms")); await press(p, look("paywall-plan-month")); await sleep(500); }),
    "app-weekly": app({ intro: "used" }, async (p) => { await at(p, look("paywall-terms")); await press(p, look("paywall-plan-week")); await sleep(500); }),
    "app-denied": app({ notify: "denied" }, rest),
    "app-worth": app({}, question("worth")),
    "app-forget": app({}, question("forget")),
    "app-refund": app({}, question("refund")),
    "app-no-product": app({ products: "none" }, async (p) => { await rest(p); await said(p); }),
    "app-busy": app({ purchase: "hang" }, async (p) => { await subscribe(p); await sleep(300); }),
    "app-failed": app({ purchase: "fail" }, async (p) => { await subscribe(p); await said(p); }),
    "app-offline": app({ purchase: "offline" }, async (p) => { await subscribe(p); await said(p); }),
    "app-test-only": app({ verify: "testOnly" }, async (p) => { await subscribe(p); await said(p); }),
    "app-pending": app({ purchase: "pending" }, async (p) => { await subscribe(p); await said(p); }),
    "app-restoring": app({ restore: "hang" }, async (p) => { await restore(p); await sleep(700); }),
    "app-restore-none": app({ owned: false }, async (p) => { await restore(p); await said(p); }),
    "app-kept": app({ verify: "down" }, async (p) => { await subscribe(p); await at(p, look("paywall-kept")); }),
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
    "app-out-again": app({ trial: "free_trial", verifyAfter: 60000 }, async (p) => { await putAway(p); await press(p, '[data-look="premium-door"]'); await at(p, look("paywall-terms")); }),
  },
  plan: {
    "plan-month-1": plan("month1"),
    "plan-month-3": plan("active3"),
    "plan-floor": plan("floor"),
    "plan-ending": plan("ending"),
    "plan-declined": plan("pastdue"),
    "plan-declined-ending": plan("pastdueending"),
    "plan-unpaid": plan("unpaid"),
    "plan-unpaid-ending": plan("unpaidending"),
    "plan-pending": plan("incomplete"),
    "plan-cancel": plan("active3", cancelling),
    "plan-cancel-declined": plan("pastdue", cancelling),
    "plan-cancel-busy": plan("active3", cancelled, { billing: "slow" }),
    "plan-cancelled": plan("active3", cancelled, { alone: true }),
    "plan-ended": plan("pastdue", async (p) => { await cancelled(p); await sleep(700); }, { alone: true }),
    "plan-kept": plan("ending", async (p) => { await manage(p); await press(p, `${PLAN} button:has-text("Keep my plan")`); await sleep(700); }, { alone: true }),
    "plan-error": plan("active3", async (p) => { await cancelled(p); await sleep(700); }, { billing: "error" }),
    "plan-app": plan("active3", manage, { shell: true }),
    "plan-app-cancel": plan("active3", cancelling, { shell: true }),
    "plan-apple": plan("free", manage, { apple: "renews" }),
    "plan-apple-ending": plan("free", manage, { apple: "ending" }),
    "plan-apple-grace": plan("free", manage, { apple: "grace" }),
    "plan-apple-retry": plan("free", manage, { apple: "retry" }),
    "plan-apple-trial": plan("free", manage, { apple: "trialRenews" }),
    "plan-dropped": { path: "/you", plan: "drop4", seen: "3", go: async (p) => { await at(p, '[role="dialog"][aria-label="Your price dropped"]'); await sleep(1800); } },
    "plan-dropped-floor": { path: "/you", plan: "floor", seen: "5", go: async (p) => { await at(p, '[role="dialog"][aria-label="Your price dropped"]'); await sleep(1800); } },
    "plan-gives": { path: "/you", plan: "code", go: async (p) => { await press(p, '[data-look="premium-explore"]'); await at(p, '[role="dialog"]'); } },
    "card-month-3": { path: "/you", plan: "active3", go: card },
    "card-floor": { path: "/you", plan: "floor", go: card },
    "card-ending": { path: "/you", plan: "ending", go: card },
    "card-declined": { path: "/you", plan: "pastdue", go: card },
    "card-pending": { path: "/you", plan: "incomplete", go: card },
    "card-apple": { path: "/you", plan: "free", apple: "renews", go: card },
    "card-back": { path: "/you?checkout=done", plan: "month1", go: async (p) => { await at(p, '[data-look="checkout-return"]'); await p.locator('[data-look="checkout-return"]').scrollIntoViewIfNeeded(); await sleep(1600); } },
    "card-back-row": { path: "/you?checkout=done", plan: "month1", go: async (p) => { await at(p, look("paywall-youre-in")); await p.waitForSelector(`${look("paywall-done")}:not([aria-disabled="true"])`, { timeout: 8000 }); await press(p, look("paywall-done")); await p.waitForSelector(SHEET, { state: "detached", timeout: 6000 }); await p.locator('[data-look="checkout-return"]').scrollIntoViewIfNeeded(); await sleep(500); } },
    "settings-trial": { path: "/settings/plan", plan: "free", apple: "trialRenews", shell: true, store: { notify: "granted" }, go: async () => sleep(900) },
    "settings-trial-over": { path: "/settings/plan", plan: "free", apple: "trialEnding", shell: true, store: { notify: "granted" }, go: async () => sleep(900) },
    "terms-web": { path: "/terms", go: async (p) => { await terms(p); } },
    "terms-app": { path: "/terms", shell: true, store: {}, go: async (p) => { await terms(p); } },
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
    await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await s.go(page);
    await sleep(500);
  } catch (e) {
    went = false;
    heard.push(`NEVER GOT THERE ${e.message.split("\n")[0]}`);
  }
  if (!went && again > 0) { await context.close(); await sleep(4000); return shoot(name, w, h, theme, again - 1); }
  if (!went) missed++;
  await page.screenshot({ path: `${DIR}${file}.png` }).catch(() => {});
  shots.push({ file, name, w, h, theme });
  for (const x of [...new Set(heard)].filter((x) => !/api\/avatar|HTTP 404 .*redeem|HTTP \d+ .*api\/billing/.test(x))) console.log(`${name} ${w}x${h} ${theme}: ${x}`);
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
