/**
 * Ethos on a computer (#911; the `computer` area at the end of app/globals.css): the tabs
 * down the left, the page laid out for the room beside them with the window's whole height, a
 * sheet as a dialog, and a mouse and a keyboard that are each answered as themselves.
 *
 *   rail      at five windows: the tabs are a rail at the left edge, as tall as the window,
 *             with the mark round the one you are on; the page is clear of it, in the middle
 *             of what it leaves, and nothing scrolls sideways. Under 900 it is the phone's bar
 *   halves    from 1080: Today, Games, the Log, You and the Shop are two halves, side by side
 *             and 56 apart, begin and end at the same two edges, and have on the first screen
 *             what they are about. What stays while the list of the Log goes by, stays
 *   alone     a page with no tabs has no rail, and its column in the middle of the window
 *   leaves    going to one, the tabs go off to the side, and come back; and no key of the
 *             page is cut at its edge as it slides in
 *   across    on the way from Today to the recorder and home, the last page stands where it
 *             stood until it has gone, and the topic goes over on the same lines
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
/** Where it is, of what can be seen. */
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
      ok(`${n}: the page is in the middle of what they leave, clear of them`, near((main.l + main.r) / 2, (RAIL + w) / 2, 8) && main.l >= RAIL - 1 && side === 0, `${Math.round(main.l)} to ${Math.round(main.r)}, ${side} sideways`);
      ok(`${n}: the mark is round the one you are on`, near(mark.t, tab.t) && near(mark.h, tab.h) && (await page.locator(".tab").nth(i).getAttribute("aria-current")) === "page", `${mark.t} and ${tab.t}`);
      await context.close();
    }
    const { context, page } = await at("/", 800, 900); const nav = await box(page, "nav.tabs");
    ok("under 900 it is the phone's bar, at the foot", near(nav.b, 900) && nav.h < 120, JSON.stringify(nav)); await context.close();
  },
  async halves() {
    /** What each of them is made of: the first thing at the left, and what stands beside it at the right. */
    const PAGES = { "/": [".today-ask", ".rc"], "/games": [".boss-face", ".game-keys"], "/history": [".log-top", ".log-list"], "/you": [".you-halves > :first-child", ".you-halves > :last-child"], "/shop": [".mirror", ".tiles"] };
    for (const [w, h] of [[1092, 614], [1280, 800], [1440, 900], [1920, 1080]]) {
      const edges = [];
      for (const [path, [one, two]] of Object.entries(PAGES)) {
        const { context, page } = await at(path, w, h);
        const [a, b] = [await box(page, one), await box(page, two)], n = `${path} at ${w}x${h}`;
        /* the record is as big as the window is tall, in the middle of its half; everything else fills its own */
        ok(`${n}: two halves, side by side`, b.l - a.r >= 54 && (path === "/" ? b.l - a.r <= 100 : near(b.l - a.r, 56, 2)) && a.t < b.b && b.t < a.b, `${Math.round(a.l)} to ${Math.round(a.r)}, and ${Math.round(b.l)} to ${Math.round(b.r)}`);
        ok(`${n}: and both begin on the first screen`, a.t >= 0 && b.t >= 0 && a.t < h * 0.75 && b.t < h * 0.75, `${Math.round(a.t)} and ${Math.round(b.t)}`);
        ok(`${n}: nothing says Search`, !(await page.getByText("Search").count()));
        edges.push([a.l, path === "/" ? null : b.r]);
        if (path === "/") ok(`${n}: nothing scrolls, and he and the record are whole`, await page.evaluate(() => { const him = document.querySelector(".rc-him .demos").getBoundingClientRect(), disc = document.querySelector(".rc-disc").getBoundingClientRect(); return document.documentElement.scrollHeight <= innerHeight && him.top >= 0 && disc.bottom + 12 <= innerHeight && disc.right <= innerWidth; }));
        if (path === "/history") {
          const before = await box(page, ".log-top"); await page.mouse.move(w - 200, h / 2); await page.mouse.wheel(0, 600); await sleep(500);
          const after = await box(page, ".log-top"), list = await box(page, ".log-list"), room = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
          ok(`${n}: the score and the line stay while the list goes by`, near(before.t, after.t, 1) && (room < 1 || list.t <= b.t - Math.min(room, 200) + 1), `${before.t} and ${after.t}, the list ${b.t} and ${list.t}`);
          ok(`${n}: and all of the line is on the screen`, after.b <= h, `${Math.round(after.b)}`);
        }
        await context.close();
      }
      ok(`${w}x${h}: all five begin at the same edge, and end at the same one`, edges.every(([l]) => near(l, edges[0][0], 2.5)) && edges.slice(1).every(([, r]) => near(r, edges[1][1], 2.5)), edges.map((e) => e.map((x) => (x === null ? "" : Math.round(x))).join("-")).join(", "));
    }
  },
  async alone() {
    for (const path of ["/rep?lesson=closed-mouth&q=3", "/lessons/the-landing", "/boss"]) for (const [w, h] of [[1440, 900], [1024, 768]]) {
      const { context, page } = await at(path, w, h); const main = await box(page, "main");
      ok(`${path} at ${w}x${h}: no rail`, !(await box(page, "nav.tabs")));
      const wide = path.startsWith("/lessons") ? (w < 1080 ? 430 : 560) : (w < 1080 ? Math.min(960, w - 64) : Math.min(1096, w - 64));
      ok(`${path} at ${w}x${h}: its column is in the middle of the window`, near((main.l + main.r) / 2, w / 2, 2) && near(main.w, wide, 8), `${Math.round(main.l)} to ${Math.round(main.r)}`);
      await context.close();
    }
  },
  async across() {
    const { context, page } = await at("/", 1280, 800);
    /* every frame of the way: where the words at the top of the last page are */
    const film = () => page.evaluate(() => {
      const out = (window.__film = []), t0 = performance.now();
      const at = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width)]; };
      const look = () => { out.push({ path: location.pathname, last: at(".last-page .today-top") ?? at(".last-page .flow-bar") }); if (performance.now() - t0 < 1500) requestAnimationFrame(look); };
      look();
    });
    const lines = (sel) => page.evaluate((s) => { const e = document.querySelector(s), r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].map((b) => b.width / parseFloat(getComputedStyle(e).fontSize)).map((x) => x.toFixed(1)).join(); }, sel);
    const was = await box(page, ".today-top"), on = await lines(".today-topic > .head");
    await film(); await page.locator("button.rc-disc").click(); await page.waitForSelector("[data-record=start]"); await sleep(1600);
    const all = (await page.evaluate(() => window.__film)).filter((f) => f.last);
    ok("to the recorder: Today stands where it stood until it has gone", all.length > 2 && all.every((f) => near(f.last[0], was.l, 2) && near(f.last[1], was.t, 2)), `${was.l},${was.t}, and ${all.map((f) => f.last.slice(0, 2).join()).join(" ")}`);
    const there = await lines(".topic .keeps > :not(.invisible)");
    ok("and the topic is on the same lines there, so it goes over as one block", on === there, `${on} and ${there}`);
    const bar = await box(page, ".flow-bar");
    await film(); await page.locator(".flow-bar button").first().click(); await sleep(1700);
    const home = (await page.evaluate(() => window.__film)).filter((f) => f.last);
    ok("and home again: so does the recorder", home.length > 2 && home.every((f) => near(f.last[0], bar.l, 2) && near(f.last[1], bar.t, 2)), `${bar.l},${bar.t}, and ${home.map((f) => f.last.slice(0, 2).join()).join(" ")}`);
    await context.close();
  },
  async leaves() {
    /** Every frame until half a second after the next page is there, however long a busy server takes to make it: where the tabs are, of what can be seen, and whether a key or a row of the page is cut at the edge it slides in from. */
    const film = (page) => page.evaluate(() => {
      const out = (window.__film = []), from = location.pathname, asked = performance.now(); let t0 = 0; window.__done = false;
      const left = (sel) => { const e = document.querySelector(sel); return e && getComputedStyle(e).visibility !== "hidden" ? Math.round(e.getBoundingClientRect().left) : null; };
      const look = () => {
        const page = document.querySelector("[data-page]"), clips = page && [page, page.parentElement].filter((e) => getComputedStyle(e).overflowX !== "visible").map((e) => e.getBoundingClientRect());
        const cut = clips?.length > 0 && [...page.querySelectorAll(":scope > main :is(.key, .choice, .go-row, h1, .demos)")].map((e) => e.getBoundingClientRect()).some((r) => r.width && clips.some((c) => r.left < c.left - 0.5 || r.right > c.right + 0.5));
        if (!t0 && location.pathname !== from) t0 = performance.now();
        out.push({ path: location.pathname, tabs: left(".tabs"), cut });
        if (t0 ? performance.now() - t0 < 700 : performance.now() - asked < 20_000) requestAnimationFrame(look); else window.__done = true;
      };
      look();
    });
    const { context, page } = await at("/games");
    for (const [sel, from, way] of [['a[href="/boss"]', "/games", "to the boss"], [".flow-bar button, .flow-bar a", "/boss", "and home again"]]) {
      await film(page); await page.locator(sel).first().click(); await page.waitForFunction(() => window.__done, null, { timeout: 25_000 });
      const all = (await page.evaluate(() => window.__film)).filter((f) => f.path !== from), moving = all.filter((f) => f.tabs !== null && f.tabs < -1 && f.tabs > -RAIL + 1);
      ok(`${way}: the tabs go across, and are not cut`, moving.length >= 3, `${moving.length} frames of it, ${all.slice(0, 9).map((f) => f.tabs).join(" ")}`);
      ok(`${way}: nothing of the page is cut as it slides`, all.length > 9 && all.every((f) => !f.cut), `${all.filter((f) => f.cut).length} of ${all.length} frames`);
      const end = all.at(-1);
      ok(`${way}: and that is the end of it`, from === "/games" ? end.tabs === null : end.tabs === 0, JSON.stringify(end));
      await sleep(500);
    }
    await context.close();
  },
  async sheets() {
    const DOORS = { "his tail": ["/", ".today-days"], "a skill": ["/you", "[data-skill=pause]"], "what is earned": ["/you", "[data-look=you-all]"], "a name": ["/you", "[data-look=you-name]"], Premium: ["/you", "[data-look=premium-door]"], search: ["/games", ".tab[href='/games']"] };
    for (const [w, h] of [[1440, 900], [1280, 720], [1024, 640]]) for (const [name, [path, door]] of Object.entries(DOORS)) {
      const { context, page } = await at(path, w, h);
      /* where nothing is for sale there is no door to Premium */
      if (name === "Premium" && !(await page.locator(door).count())) { console.log(`SKIP  ${name} at ${w}x${h}: nothing is for sale here`); await context.close(); continue; }
      await page.locator(door).first().scrollIntoViewIfNeeded(); await page.locator(door).first().focus(); await page.keyboard.press(name === "search" ? "Control+k" : "Enter");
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
    for (const [path, sel, over = sel] of [["/history", "button.log-day[data-spoken]"], ["/settings", "main .go-row"], ["/", "button.rc-disc"], ["/", '.tab[href="/games"]', '.tab[href="/games"] small'], ["/rep?lesson=closed-mouth&q=3", "[data-record=start]"]]) {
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
