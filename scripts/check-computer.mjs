/**
 * Ethos on a computer (#911; the `computer` area at the end of app/globals.css): the tabs
 * down the left, the page in the middle with the window's whole height, a sheet as a dialog,
 * and a mouse and a keyboard that are each answered as themselves.
 *
 *   rail      at five windows: the tabs are a rail at the left edge, as tall as the window,
 *             with the mark round the one you are on; the page is in the middle, clear of
 *             it, and nothing scrolls sideways. Under 900 it is the phone's bar
 *   alone     a page with no tabs has no rail, no Search floating where it was, and its
 *             column where the tabs' pages have theirs
 *   leaves    going to one, the tabs and Search go off to the side together, and come back
 *             together; and the page has room to slide in, so no key of it is cut meanwhile
 *   sheets    each one opens in the middle of the window, whole, with all four corners
 *             round and its last key inside it, and Escape gives the keyboard back to what
 *             opened it
 *   foot      a page's key stands 50 from the bottom of the window, as it does on a phone
 *   mouse     a row, a tab and the record answer as it passes, and it never sees a ring
 *   keys      1 to 4 are the tabs, from the page and from the open list. Enter on the record
 *             lands on Record, with the ring round it, and Space starts and stops
 *
 *   node scripts/check-computer.mjs [leg...]     LOOK_BASE=http://localhost:3124 for a build
 */
import * as F from "./look-fixtures.mjs";
import { LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";

const only = process.argv.slice(2);
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let passed = 0; const wrong = [];
const ok = (what, pass, detail = "") => { if (pass) passed++; else wrong.push(what); console.log(`${pass ? "PASS" : "FAIL"}  ${what}${detail ? `  (${detail})` : ""}`); };
const RAIL = 232, TABS = ["/", "/games", "/history", "/you"];
F.repsMode.rows = F.lifeRows(12);

async function at(path, w = 1440, h = 900, more = {}) {
  const got = await phone(browser, { w, h, scale: 1, desk: true, ...more });
  await wake(got.page, path, got.said); await sleep(1100);
  return got;
}
/** Where it is, of what can be seen: Search waits out of sight at the side the rail goes to. */
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s), r = e?.getBoundingClientRect(); return r && r.width && getComputedStyle(e).visibility !== "hidden" ? { l: r.left, t: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom } : null; }, sel);
const near = (a, b, by = 1.5) => Math.abs(a - b) <= by;

const LEGS = {
  async rail() {
    for (const [w, h] of [[900, 700], [1024, 768], [1280, 720], [1440, 900], [1920, 1080]]) for (const [i, path] of TABS.entries()) {
      const { context, page } = await at(path, w, h);
      const nav = await box(page, "nav.tabs"), main = await box(page, "main"), mark = await box(page, ".nav-well"), tab = await box(page, '.tab[aria-current="page"]');
      const side = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const n = `${path} at ${w}x${h}`;
      ok(`${n}: the tabs are down the left`, near(nav.l, 0) && near(nav.t, 0) && near(nav.h, h) && near(nav.w, RAIL), JSON.stringify(nav));
      ok(`${n}: the page is in the middle, clear of them`, near((main.l + main.r) / 2, w / 2, 8) && main.l >= RAIL - 1 && side === 0, `${Math.round(main.l)} to ${Math.round(main.r)}, ${side} sideways`);
      ok(`${n}: the mark is round the one you are on`, near(mark.t, tab.t) && near(mark.h, tab.h) && (await page.locator(".tab").nth(i).getAttribute("aria-current")) === "page", `${mark.t} and ${tab.t}`);
      await context.close();
    }
    const { context, page } = await at("/", 800, 900); const nav = await box(page, "nav.tabs");
    ok("under 900 it is the phone's bar, at the foot", near(nav.b, 900) && nav.h < 120, JSON.stringify(nav)); await context.close();
  },
  async alone() {
    const { context, page } = await at("/"); const today = await box(page, "main"); await context.close();
    for (const path of ["/rep?lesson=closed-mouth&q=3", "/lessons/the-landing", "/boss"]) {
      const { context, page } = await at(path); const main = await box(page, "main");
      ok(`${path}: no rail, and nothing of it left`, !(await box(page, "nav.tabs")) && !(await box(page, ".command-hint")));
      ok(`${path}: its column is where the tabs' pages have theirs`, near((main.l + main.r) / 2, (today.l + today.r) / 2, 2), `${Math.round(main.l)}, and ${Math.round(today.l)}`);
      await context.close();
    }
  },
  async leaves() {
    /** Every frame of the next half second: where the tabs and Search are, of what can be seen, and whether the page is cut at its column's edge. */
    const film = (page) => page.evaluate(() => {
      const out = (window.__film = []), t0 = performance.now();
      const left = (sel) => { const e = document.querySelector(sel); return e && getComputedStyle(e).visibility !== "hidden" ? Math.round(e.getBoundingClientRect().left) : null; };
      const look = () => {
        const page = document.querySelector("[data-page]"), cut = page && [page, page.parentElement].some((e) => getComputedStyle(e).overflowX !== "visible");
        out.push({ t: performance.now() - t0, path: location.pathname, tabs: left(".tabs"), search: left(".command-hint"), cut });
        if (performance.now() - t0 < 700) requestAnimationFrame(look);
      };
      look();
    });
    const { context, page } = await at("/games");
    for (const [sel, from, way] of [['a[href="/boss"]', "/games", "to the boss"], [".flow-bar button, .flow-bar a", "/boss", "and home again"]]) {
      await film(page); await page.locator(sel).first().click(); await sleep(1100);
      const all = (await page.evaluate(() => window.__film)).filter((f) => f.path !== from), moving = all.filter((f) => f.tabs !== null && f.tabs < -1 && f.tabs > -RAIL + 1);
      ok(`${way}: the tabs go across, and are not cut`, moving.length >= 3, `${moving.length} frames of it, ${all.slice(0, 9).map((f) => f.tabs).join(" ")}`);
      ok(`${way}: and Search with them`, moving.every((f) => f.search !== null && near(f.search - f.tabs, 16, 3)), moving.map((f) => `${f.tabs} ${f.search}`).join(", "));
      ok(`${way}: nothing of the page is cut as it slides`, all.length > 9 && all.every((f) => !f.cut), `${all.filter((f) => f.cut).length} of ${all.length} frames`);
      const end = all.at(-1);
      ok(`${way}: and that is the end of it`, from === "/games" ? end.tabs === null && end.search === null : end.tabs === 0 && end.search === 16, JSON.stringify(end));
      await sleep(500);
    }
    await context.close();
  },
  async sheets() {
    const DOORS = { "his tail": ["/", ".today-days"], "a skill": ["/you", "[data-skill=pause]"], "what is earned": ["/you", "[data-look=you-all]"], "a name": ["/you", "[data-look=you-name]"], Premium: ["/you", "[data-look=premium-door]"], search: ["/games", ".command-hint .key"] };
    for (const [w, h] of [[1440, 900], [1280, 720], [1024, 640]]) for (const [name, [path, door]] of Object.entries(DOORS)) {
      const { context, page } = await at(path, w, h);
      /* where nothing is for sale there is no door to Premium */
      if (name === "Premium" && !(await page.locator(door).count())) { console.log(`SKIP  ${name} at ${w}x${h}: nothing is for sale here`); await context.close(); continue; }
      await page.locator(door).first().scrollIntoViewIfNeeded(); await page.locator(door).first().focus(); await page.keyboard.press("Enter");
      await page.waitForSelector("[role=dialog] .sheet-panel", { timeout: 15_000 }); await sleep(700);
      const s = await box(page, "[role=dialog] .sheet-panel");
      const round = await page.evaluate(() => { const c = getComputedStyle(document.querySelector("[role=dialog] .sheet-panel")); return [c.borderTopLeftRadius, c.borderBottomRightRadius].every((r) => parseFloat(r) >= 12); });
      const cut = await page.evaluate(() => { const p = document.querySelector("[role=dialog] .sheet-panel"), end = p.getBoundingClientRect().bottom; return [...p.querySelectorAll(".shelf .key, .shelf button")].filter((k) => k.getBoundingClientRect().bottom > end - 6).map((k) => k.textContent); });
      ok(`${name} at ${w}x${h}: no key of its foot is cut off`, cut.length === 0, cut.join());
      /* the search hangs from one place, so its field stays where it is as the list under it gets shorter */
      ok(`${name} at ${w}x${h}: in the middle, and whole`, (name === "search" ? near(s.t, Math.max(24, h * 0.14), 3) : near((s.t + s.b) / 2, h / 2, 3)) && near((s.l + s.r) / 2, w / 2, 3) && s.t >= 16 && s.b <= h - 16 && round, JSON.stringify(s));
      await page.keyboard.press("Escape"); await page.waitForFunction(() => !document.querySelector("[role=dialog]"), null, { timeout: 4000 }).catch(() => {}); await sleep(200);
      ok(`${name} at ${w}x${h}: Escape shuts it, and what opened it has the keyboard`, await page.evaluate((d) => !document.querySelector("[role=dialog]") && !!document.activeElement?.closest(d), door), await page.evaluate(() => document.activeElement?.className ?? ""));
      await context.close();
    }
  },
  async foot() {
    for (const [w, h] of [[1440, 900], [1280, 720]]) for (const path of ["/upload", "/boss", "/interview", "/lessons/the-landing"]) {
      const { context, page } = await at(path, w, h);
      const under = await page.evaluate(() => { const ks = [...document.querySelectorAll(".shelf .key, main > div:last-child .key, main .key")].map((k) => ({ r: k.getBoundingClientRect(), lip: parseFloat(getComputedStyle(k).marginBottom) || 0 })).filter(({ r }) => r.height && r.bottom <= innerHeight); return Math.round(innerHeight - Math.max(...ks.map(({ r, lip }) => r.bottom + lip))); });
      /* to the foot of the lip it stands on, and one that is only words has none */
      ok(`${path} at ${w}x${h}: its key's foot is as far from the bottom as on a phone`, near(under, 46, 3), `${under}`); await context.close();
    }
  },
  async mouse() {
    const look = (page, sel) => page.evaluate((s) => { const c = getComputedStyle(document.querySelector(s)); return `${c.backgroundColor} ${c.filter} ${c.color}`; }, sel);
    for (const [path, sel, over = sel] of [["/history", '.log-row[href^="/rep/"]'], ["/settings", "main .go-row"], ["/", "button.rc-disc"], ["/", '.tab[href="/games"]', '.tab[href="/games"] small'], ["/rep?lesson=closed-mouth&q=3", "[data-record=start]"]]) {
      const { context, page } = await at(path); const was = await look(page, over);
      await page.locator(sel).first().hover(); await sleep(250); const is = await look(page, over);
      ok(`${path}: ${sel} answers a mouse`, was !== is, `${was} → ${is}`); await context.close();
    }
    const { context, page } = await at("/"); await page.locator("button.rc-disc").click(); await page.waitForSelector("[data-record=start]"); await sleep(1500);
    ok("and somebody with a mouse never sees a ring", await page.evaluate(() => !document.querySelector(":focus-visible"))); await context.close();
  },
  async keys() {
    const { context, page } = await at("/");
    for (const [i, path] of TABS.entries()) { await page.keyboard.press(String(i + 1)); const there = await page.waitForURL((u) => u.pathname === path, { timeout: 15_000 }).then(() => true, () => false); ok(`${i + 1} is ${path}`, there); await sleep(400); }
    await page.keyboard.press("Control+k"); await page.waitForSelector(".command-input"); await sleep(400); await page.keyboard.press("2");
    ok("and from the open list, where it is drawn", await page.waitForURL((u) => u.pathname === "/games", { timeout: 15_000 }).then(() => true, () => false)); await context.close();
    const two = await at("/", 1440, 900, { mic: true }); const p = two.page;
    await p.locator("button.rc-disc").focus(); await p.keyboard.press("Enter"); await p.waitForSelector("[data-record=start]"); await sleep(1500);
    ok("Enter on the record lands on Record, with the ring round it", await p.evaluate(() => document.activeElement?.matches("[data-record=start]:focus-visible")));
    await p.keyboard.press(" "); const on = await p.waitForSelector("[data-record=stop]", { timeout: 9000 }).then(() => true, () => false); await sleep(2600); await p.keyboard.press(" ");
    ok("Space starts it, and Space stops it", on && (await p.waitForSelector("[data-results], [data-scoring-wait], [data-take-outcome]", { timeout: 20_000 }).then(() => true, () => false))); await two.context.close();
  },
};
for (const [name, leg] of Object.entries(LEGS)) if (!only.length || only.includes(name)) { try { await leg(); } catch (e) { ok(`${name}: it ran`, false, String(e).split("\n")[0]); } }
await browser.close();
console.log(wrong.length ? `\n${passed}/${passed + wrong.length} passed` : `\n${passed}/${passed} passed`);
process.exit(wrong.length ? 1 : 0);
