/**
 * Back closes what is open on top before it leaves the page (lib/back-closes.ts), pressed as a phone
 * presses it: the browser's own back, in Chrome's engine and with --webkit in Safari's.
 *
 *   node scripts/check-back.mjs                 every case
 *   node scripts/check-back.mjs shut twice      these
 *   node scripts/check-back.mjs --webkit
 *
 * shut      a sheet up, back: it goes, the page stays where it was, scroll and all, and one more leaves
 * cross     a sheet shut by its cross, back: the page is left at once, not after a press that does nothing
 * again     three sheets one after another on one page are one place on the history, not three
 * on        out of a sheet to another page, and back: the page, with no sheet, and back again leaves it
 * chevron   a sheet shut, then the arrow at the top: it goes back a page, once
 * twice     a sheet on a sheet: back shuts the small one, back shuts the big one, back leaves
 * leave     "Leave" on a question over the page leaves the page, and not the question alone
 * app       the iPhone app, which has no back: a sheet puts nothing on the history
 *
 * Needs the dev server or a build (LOOK_BASE). It says what it found and leaves with 1 for anything that failed.
 */
import { analyzeBody, json } from "./look-fixtures.mjs";
import { BASE, LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2), WEBKIT = argv.includes("--webkit"), only = argv.filter((a) => !a.startsWith("--"));
const { chromium, webkit } = await playwright();
const browser = await (WEBKIT ? webkit.launch() : chromium.launch(LAUNCH));
let failed = 0, n = 0;
const ok = (name, pass, detail = "") => { n++; if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail && !pass ? `  (${detail})` : ""}`); };

const sheets = (page) => page.locator('[role="dialog"]').count();
const at = (page) => page.evaluate(() => location.pathname);
const gone = (page) => page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 5000 }).then(() => true, () => false);
/** A back of the phone's: nothing of the app's is asked. */
const back = async (page) => { await page.evaluate(() => history.back()); await sleep(900); };
/** and on another page by the end of it, however long that page takes to come */
const leaves = async (page, to) => { await back(page); await page.waitForFunction((to) => location.pathname === to, to, { timeout: 9000 }).catch(() => {}); return (await at(page)) === to; };
const press = async (page, where) => { await page.locator(where).first().waitFor({ timeout: 20_000 }); await sleep(450); await page.locator(where).first().click(); await sleep(900); };
const tab = (href) => `nav a[href='${href}']`;

/** You, reached from Today along the tabs, with one of the sheets its rows open. */
async function onYou(o = {}) {
  const p = await phone(browser, { mic: !WEBKIT, ...o });
  await wake(p.page, "/games", p.said);
  await press(p.page, tab("/you"));
  await p.page.waitForFunction(() => location.pathname === "/you", null, { timeout: 20_000 });
  await p.page.locator("[data-skill]").first().waitFor({ timeout: 20_000 });
  await sleep(600);
  return p;
}
const open = (page, k = 0) => page.locator("[data-skill]").nth(k).click().then(() => page.locator('[role="dialog"]').first().waitFor({ timeout: 8000 })).then(() => sleep(700));

const CASES = {
  async shut() {
    const { context, page } = await onYou();
    await page.evaluate(() => scrollTo(0, 180)); await sleep(200);
    const y = await page.evaluate(() => scrollY);
    await open(page);
    ok("a sheet is up", (await sheets(page)) === 1);
    await back(page);
    ok("back shuts it, and the page stays", (await gone(page)) && (await at(page)) === "/you", `${await sheets(page)} up, on ${await at(page)}`);
    ok("where it was scrolled to", Math.abs((await page.evaluate(() => scrollY)) - y) < 2, `${await page.evaluate(() => scrollY)}, was ${y}`);
    ok("and one more leaves it", await leaves(page, "/games"), await at(page));
    await context.close();
  },
  async cross() {
    const { context, page } = await onYou();
    await open(page);
    /* a key that has just come up hears nothing for a moment */
    for (let k = 0; k < 3 && (await sheets(page)); k++) { await page.locator('[role="dialog"] button[aria-label="Close"]').first().click().catch(() => {}); await sleep(900); }
    ok("its cross shuts it", (await sheets(page)) === 0);
    ok("a sheet shut by its cross, and back leaves the page at once", await leaves(page, "/games"), await at(page));
    await context.close();
  },
  async again() {
    const { context, page } = await onYou();
    const before = await page.evaluate(() => history.length);
    for (const k of [0, 1, 2]) { await open(page, k); await page.keyboard.press("Escape"); await gone(page); await sleep(200); }
    ok("three sheets are one place on the history", (await page.evaluate(() => history.length)) === before + 1, `${before} before, ${await page.evaluate(() => history.length)} after`);
    await open(page, 3); await back(page);
    ok("and the fourth still goes with a back", (await gone(page)) && (await at(page)) === "/you");
    ok("and then the page does", await leaves(page, "/games"), await at(page));
    await context.close();
  },
  async on() {
    const { context, page } = await onYou();
    await open(page);
    const link = page.locator('[role="dialog"] a[href], [role="dialog"] button').filter({ hasText: /Hear the difference/ }).first();
    await link.click(); await page.waitForFunction(() => location.pathname !== "/you", null, { timeout: 20_000 }); await sleep(1500);
    await back(page); await page.waitForFunction(() => location.pathname === "/you", null, { timeout: 8000 }).catch(() => {}); await sleep(900);
    ok("on from a sheet to a page, and back is the page the sheet was over", (await at(page)) === "/you" && (await sheets(page)) === 0, `${await at(page)}, ${await sheets(page)} up`);
    ok("and back again leaves it, in one", await leaves(page, "/games"), await at(page));
    await context.close();
  },
  async chevron() {
    const { context, page } = await onYou();
    await page.locator("a[href='/settings']").first().click(); await page.waitForFunction(() => location.pathname === "/settings", null, { timeout: 20_000 });
    await page.locator("a[href='/settings/account']").first().waitFor({ timeout: 20_000 }); await sleep(600);
    await page.locator("a[href='/settings/account']").first().click(); await page.waitForFunction(() => location.pathname === "/settings/account", null, { timeout: 20_000 });
    const asks = page.locator('main button[aria-haspopup="dialog"], main .key').filter({ hasText: /Sign out|Delete/ }).first(); await asks.waitFor({ timeout: 20_000 }); await sleep(900);
    await asks.click(); await page.locator('[role="dialog"]').first().waitFor({ timeout: 8000 }); await sleep(600);
    await page.keyboard.press("Escape"); await gone(page); await sleep(500);
    await page.locator("a[href='/settings'], button[aria-label='Settings']").first().click(); await page.waitForFunction(() => location.pathname === "/settings", null, { timeout: 8000 }).catch(() => {}); await sleep(1200);
    ok("a sheet shut, then the arrow at the top: one page back", (await at(page)) === "/settings", await at(page));
    ok("and the page before that is under it", await leaves(page, "/you"), await at(page));
    await context.close();
  },
  async twice() {
    if (WEBKIT) return console.log("----  not looked at in Safari's engine: it has no microphone here to get there with");
    const { context, page } = await phone(browser);
    await context.route("**/api/analyze", (r) => r.fulfill(json(analyzeBody)));
    await wake(page, "/games", []); await press(page, tab("/")); await page.waitForFunction(() => location.pathname === "/"); await sleep(600);
    await page.evaluate(() => { location.href = "/rep?lesson=the-cold-open&q=1"; }); await page.waitForSelector("[data-record=start]", { timeout: 60_000 });
    for (let k = 0; k < 9 && !(await page.$("[data-record=stop]")); k++) { await page.evaluate(() => document.querySelector("[data-record=start]")?.click()); await sleep(900); }
    await sleep(3200); await page.evaluate(() => document.querySelector("[data-record=stop]").click());
    const numbers = page.getByRole("button", { name: /^(What made \d+|What I counted)$/ }); await numbers.waitFor({ timeout: 20_000 }); await sleep(1500); await numbers.click();
    const word = page.locator('[role="dialog"] [data-better]').first(); await word.waitFor({ timeout: 8000 }); await sleep(700); await word.click();
    await page.waitForFunction(() => document.querySelectorAll('[role="dialog"]').length === 2, null, { timeout: 8000 }); await sleep(700);
    await back(page);
    ok("a sheet on a sheet: back shuts the small one", (await sheets(page)) === 1 && (await at(page)) === "/rep", `${await sheets(page)} up`);
    await back(page);
    ok("back shuts the big one, and the result is still there", (await sheets(page)) === 0 && (await at(page)) === "/rep" && (await numbers.isVisible()), `${await sheets(page)} up, on ${await at(page)}`);
    await context.close();
  },
  async leave() {
    if (WEBKIT) return console.log("----  not looked at in Safari's engine: it has no microphone here to get there with");
    const { context, page } = await phone(browser);
    await wake(page, "/games", []); await press(page, tab("/")); await page.waitForFunction(() => location.pathname === "/"); await sleep(900);
    await page.locator("[data-look='record'], .rc[role=button], .rc-key, [data-record-key]").first().click().catch(() => page.getByRole("button", { name: /^(Talk|One more)/ }).first().click());
    await page.waitForSelector("[data-record=start]", { timeout: 60_000 }); await sleep(900);
    for (let k = 0; k < 9 && !(await page.$("[data-record=stop]")); k++) { await page.evaluate(() => document.querySelector("[data-record=start]")?.click()); await sleep(900); }
    await sleep(3200); await page.locator(".flow-bar .ico").first().click();
    const go = page.locator("[data-leave]"); await go.waitFor({ timeout: 8000 }); await sleep(700); await go.click();
    await page.waitForFunction(() => location.pathname === "/", null, { timeout: 6000 }).catch(() => {}); await sleep(600);
    ok("the key that leaves does: out of the recorder, past its own question", (await at(page)) === "/" && (await sheets(page)) === 0, `${await at(page)}, ${await sheets(page)} up`);
    await context.close();
  },
  async app() {
    const { context, page } = await phone(browser, { mic: !WEBKIT });
    await context.addInitScript(() => { window.webkit = { messageHandlers: { bridge: { postMessage() {} } } }; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {} }; });
    await wake(page, "/you", []); await page.locator("[data-skill]").first().waitFor({ timeout: 20_000 }); await sleep(600);
    const before = await page.evaluate(() => history.length);
    await open(page);
    ok("in the iPhone app a sheet puts nothing on the history", (await page.evaluate(() => history.length)) === before);
    await context.close();
  },
};
for (const [name, run] of Object.entries(CASES)) if (!only.length || only.includes(name)) { console.log(`\n${name}`); await run().catch((e) => ok(`${name} got to its end`, false, e.message.split("\n")[0])); }
await browser.close();
console.log(`\n${n - failed}/${n} passed${WEBKIT ? " in Safari's engine" : ""}`);
process.exit(failed ? 1 : 0);
