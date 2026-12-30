/**
 * Navigation the iPhone way, in a real browser (#442, #443).
 *
 *  - Back retraces: the chevron goes back in history when the screen
 *    under this one is where it points, so the parent returns where it
 *    was left, and history does not grow. A cold open, or a screen
 *    reached from somewhere else, keeps the chevron a link.
 *  - A tab keeps its place, the tab you are on goes to its top, and tab
 *    to tab is a swap with no sideways push. Going deeper still pushes;
 *    the chevron's back slides in from the left; the browser's own back
 *    is not drawn a second time.
 *  - The bar says where you are: Say it better and Upload light their tab,
 *    a stored recording keeps the bar with Log lit, the recorder has
 *    none.
 *  - The header's words: no collision at 320, and a back that could only
 *    say "Back" is the chevron alone, still 44 wide and still named.
 *  - On a slow signal a row stays lit until the page it opens is there
 *    (components/press/Coming.tsx).
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   node scripts/check-nav.mjs [back] [cold] [tabs] [bar] [narrow] [word] [cut] [slow]
 */
import { json, seed, session, supabaseRoute, SAVED_ROWS, savedWordsMode } from "./look-fixtures.mjs";
import { playwright } from "./phone.mjs";
const { chromium } = await playwright();

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ONLY = process.argv.slice(2);
const want = (leg) => ONLY.length === 0 || ONLY.includes(leg);
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
async function open(width = 390) {
  const context = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.addInitScript(seed, { theme: "light", session });
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 140)));
  threw.set(page, errors);
  return { context, page, errors };
}
/** A dev server compiles a route the first time it is opened, and under load hands over a page that never wakes: waited for, and asked again. */
const LONG = { timeout: 30000 };
/** What each page has thrown. A load that has to be asked for again does not count. */
const threw = new WeakMap();
const visit = async (page, where) => {
  const before = threw.get(page)?.length ?? 0;
  for (let i = 0; i < 6; i++) {
    await page.goto(`${BASE}${where}`).catch(() => {});
    if (await page.waitForFunction(() => window.__press === true, null, { timeout: 12000 }).then(() => true, () => false)) return;
    threw.get(page)?.splice(before);
    await sleep(2500);
  }
};
const settle = async (page) => {
  await page.waitForSelector("main", LONG);
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(450);
};
const path = (page) => new URL(page.url()).pathname;
const at = (page) => page.evaluate(() => ({
  y: Math.round(window.scrollY),
  entries: window.navigation ? navigation.entries().length : -1,
  index: window.navigation ? navigation.currentEntry.index : -1,
  push: document.querySelector(".push-right") ? "right" : document.querySelector(".push-left") ? "left" : "none",
}));
const tab = (page, href) => page.locator(`nav a[href="${href}"]`);
const lit = (page) => page.evaluate(() => document.querySelector('nav[aria-label="Sections"] a[aria-current="page"]')?.textContent ?? null);

// ---- 1. back retraces ---------------------------------------------------------
if (want("back")) {
  const { context, page, errors } = await open();
  await visit(page, "/history");
  await settle(page);
  await page.locator("button.log-day[data-spoken]").last().click();
  await page.locator('.log-day-takes a[href^="/rep/"]').first().waitFor({ timeout: 15000 });
  await sleep(300);
  const before = await at(page);
  const row = '.log-day-takes a[href^="/rep/"]';
  await page.locator(row).first().click();
  await page.waitForURL((u) => new URL(u).pathname.startsWith("/rep/"), LONG);
  await settle(page);
  const deep = await at(page);
  ok("going deeper pushes in from the right", deep.push === "right" && deep.entries === before.entries + 1, JSON.stringify(deep));
  await page.locator("main a.screen-bar-back").first().click();
  await page.waitForURL((u) => new URL(u).pathname === "/history", LONG);
  await sleep(900);
  const back = await at(page);
  ok("the chevron goes back to the Log where it was left", Math.abs(back.y - before.y) <= 2, `${before.y} then ${back.y}`);
  ok("and history did not grow: it went back, it did not open the Log again", back.entries === deep.entries && back.index === before.index, JSON.stringify(back));
  ok("the chevron's back slides in from the left", back.push === "left");
  // The phone's own back from there would have been a step forward before; now it leaves the recording.
  await page.locator("button.log-day[data-spoken]").last().click();
  await page.locator(row).first().waitFor({ timeout: 15000 });
  await page.locator(row).first().click();
  await page.waitForURL((u) => new URL(u).pathname.startsWith("/rep/"), LONG);
  await settle(page);
  await page.goBack();
  await page.waitForURL((u) => new URL(u).pathname === "/history", LONG);
  await sleep(500);
  const sys = await at(page);
  ok("the browser's own back is not drawn a second time", sys.push === "none", JSON.stringify(sys));
  ok("nothing threw", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 2. a cold open, and a screen reached from somewhere else: still a link -----
if (want("cold")) {
  const { context, page } = await open();
  await visit(page, "/rep/rep-22");
  await settle(page);
  await page.locator("main a.screen-bar-back").first().click();
  await page.waitForURL((u) => new URL(u).pathname === "/history", LONG).catch(() => {});
  ok("a cold open's chevron opens its parent", path(page) === "/history", path(page));

  await visit(page, "/history");
  await settle(page);
  await visit(page, "/settings");
  await settle(page);
  const before = await at(page);
  await page.locator("main a.screen-bar-back").first().click();
  await page.waitForURL((u) => new URL(u).pathname === "/you", LONG).catch(() => {});
  await sleep(400);
  const after = await at(page);
  ok("with another screen under it, the chevron still goes where it says", path(page) === "/you" && after.index === before.index + 1, `${path(page)} ${JSON.stringify(after)}`);
  await context.close();
}

// ---- 3. tabs ----------------------------------------------------------------------
if (want("tabs")) {
  const { context, page } = await open();
  await visit(page, "/history");
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 420));
  await sleep(250);
  // As far as this Log scrolls, if that is short of 420.
  const left = (await at(page)).y;
  await tab(page, "/").click({ force: true });
  await page.waitForURL((u) => new URL(u).pathname === "/", LONG);
  await settle(page);
  const today = await at(page);
  ok("tab to tab is a swap: no sideways push", today.push === "none", JSON.stringify(today));
  ok("a tab never opened starts at its top", today.y === 0);
  await tab(page, "/history").click({ force: true });
  await page.waitForURL((u) => new URL(u).pathname === "/history", LONG);
  await sleep(500);
  const log = await at(page);
  ok("the Log comes back where it was left", left > 40 && Math.abs(log.y - left) <= 2, `${left} then ${log.y}`);
  await tab(page, "/history").click({ force: true });
  await page.waitForFunction(() => window.scrollY === 0, null, { timeout: 4000 }).catch(() => {});
  const top = await at(page);
  ok("the tab you are on goes to its top, and stays on it", top.y === 0 && path(page) === "/history", JSON.stringify(top));
  await tab(page, "/you").click({ force: true });
  await page.waitForURL((u) => new URL(u).pathname === "/you", LONG);
  await settle(page);
  await tab(page, "/history").click({ force: true });
  await page.waitForURL((u) => new URL(u).pathname === "/history", LONG);
  await sleep(500);
  ok("and has no place to come back to after that", (await at(page)).y === 0);
  // A number key is a tab too.
  await page.evaluate(() => window.scrollTo(0, 300));
  await sleep(250);
  /* As far as this Log scrolls, if that is short of 300. */
  const keyed = (await at(page)).y;
  await page.keyboard.press("1");
  await page.waitForURL((u) => new URL(u).pathname === "/", LONG);
  await settle(page);
  await page.keyboard.press("3");
  await page.waitForURL((u) => new URL(u).pathname === "/history", LONG);
  await sleep(500);
  ok("a tab opened by its key keeps its place too", keyed > 40 && Math.abs((await at(page)).y - keyed) <= 2, `${keyed} then ${(await at(page)).y}`);
  await context.close();
}

// ---- 4. the bar says where you are -----------------------------------------------
if (want("bar")) {
  const { context, page } = await open();
  savedWordsMode.rows = SAVED_ROWS.map((r) => ({ ...r }));
  for (const [where, route, want] of [["Say it better", "/say", "You"], ["Settings", "/settings", "You"], ["a stored recording", "/rep/rep-22", "Log"]]) {
    await visit(page, `${route}`);
    await settle(page);
    ok(`${where} lights ${want}`, (await lit(page)) === want, String(await lit(page)));
  }
  const foot = await page.evaluate(() => {
    const main = document.querySelector("main");
    const last = [...main.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().height > 0).pop();
    const nav = document.querySelector("nav.tabs");
    window.scrollTo(0, document.documentElement.scrollHeight);
    return { lastBottom: Math.round(last.getBoundingClientRect().bottom), navTop: Math.round(nav.getBoundingClientRect().top) };
  });
  await sleep(200);
  const clear = await page.evaluate(() => {
    const main = document.querySelector("main");
    const kids = [...main.children].filter((el) => el.getBoundingClientRect().height > 0);
    const last = kids[kids.length - 1].getBoundingClientRect();
    return Math.round(document.querySelector("nav.tabs").getBoundingClientRect().top - last.bottom);
  });
  ok("a stored recording's last line clears the bar", clear >= 8, `${clear}px (${JSON.stringify(foot)})`);
  await visit(page, "/rep?lesson=h4");
  await page.waitForSelector("main", { timeout: 20000 });
  await sleep(500);
  ok("the recorder has no tab bar", (await page.locator("nav.tabs").count()) === 0);
  await context.close();
}

// ---- 5. the header's words ----------------------------------------------------------
if (want("narrow")) {
  const { context, page } = await open(320);
  await visit(page, "/settings/notifications");
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 400));
  await sleep(500);
  const bar = await page.evaluate(() => {
    const back = document.querySelector(".screen-bar .screen-bar-back")?.getBoundingClientRect();
    const title = document.querySelector(".screen-bar .screen-bar-title")?.getBoundingClientRect();
    const bar = document.querySelector(".screen-bar").getBoundingClientRect();
    return back && title ? { gap: Math.round(title.left - back.right), in: title.right <= bar.right + 0.5 && back.left >= bar.left - 0.5 } : null;
  });
  ok("at 320 the bar's title and its back never overlap", !!bar && bar.gap >= 0 && bar.in, JSON.stringify(bar));
  await context.close();
}
if (want("word")) {
  const { context, page } = await open();
  // Sent to the policy from a form: the back can only say "Back".
  await visit(page, "/privacy?from=signup&next=%2Fshop");
  await settle(page);
  const back = await page.evaluate(() => {
    const a = document.querySelector("main .screen-bar-back");
    if (!a) return null;
    const word = a.querySelector("span");
    const r = a.getBoundingClientRect();
    return { name: a.textContent.trim(), hidden: word.classList.contains("sr-only"), w: Math.round(r.width), h: Math.round(r.height) };
  });
  ok("a back that could only say Back is the chevron alone, named and 44 wide", !!back && back.name === "Back" && back.hidden && back.w >= 44 && back.h >= 44, JSON.stringify(back));
  await visit(page, "/settings");
  await settle(page);
  const named = await page.evaluate(() => {
    const word = document.querySelector("main .screen-bar-back span");
    return { text: word?.textContent, hidden: word?.classList.contains("sr-only") };
  });
  ok("a back named for where it goes keeps its name", named.text === "You" && named.hidden === false, JSON.stringify(named));
  await context.close();
}
if (want("slow")) {
  const { context, page } = await open();
  await visit(page, "/history");
  await page.locator("button.log-day[data-spoken]").last().click();
  await page.locator("a[data-rep]").first().waitFor(LONG);
  await sleep(900);
  /* the page a row opens takes four seconds to answer */
  await context.route(/_rsc=/, async (r) => { await sleep(4000); await r.continue().catch(() => {}); });
  const box = await page.locator("a[data-rep]").first().boundingBox();
  await page.touchscreen.tap(box.x + 120, box.y + box.height / 2);
  let dark = 0, lit = 0;
  for (let i = 0; i < 12; i++) {
    await sleep(300);
    const at = await page.evaluate(() => (location.pathname.startsWith("/rep/") ? "there" : document.querySelector("a[data-down]") ? "lit" : "dark")).catch(() => "there");
    if (at === "there") break;
    if (at === "lit") lit++; else dark++;
  }
  ok("a row stays lit for as long as its page is on its way", dark === 0 && lit >= 8, `lit ${lit} times, dark ${dark}`);
  await context.close();
}

if (want("cut")) {
  /* There is one name in the bar at a time. At the top it is the page before's, whole, beside
     the arrow. Once the big title has gone under, it is this page's, in the middle, and the
     arrow stands alone: at least 12 clear of it, and cut between two words where it is long,
     never in the middle of one. Measured on every screen that has a way back, at both ends. */
  const long = { "/rep/rep-3": true };
  for (const width of [390, 320]) {
    const { context, page } = await open(width);
    const wrong = [];
    let backs = 0, names = 0;
    for (const where of ["/shop", "/say", "/settings", "/settings/data", "/settings/data/stored", "/rep/rep-3", "/lessons/the-cold-open", "/privacy?from=settings-data"]) {
      await visit(page, where);
      await settle(page);
      for (const y of [0, 500]) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await sleep(450);
        const bar = await page.evaluate(() => {
          const el = document.querySelector(".screen-bar");
          if (!el) return null;
          const box = (n) => { const r = n?.getBoundingClientRect(); return r && { l: r.left, r: r.right, w: r.width }; };
          const seen = (n) => !!n && Number(getComputedStyle(n).opacity) > 0.5 && n.getBoundingClientRect().width > 0;
          const word = el.querySelector(".screen-bar-back > span:not(.sr-only)"), name = el.querySelector(".screen-bar-title"), all = box(el);
          return {
            gone: el.hasAttribute("data-collapsed"), mid: (all.l + all.r) / 2, arrow: box(el.querySelector(".screen-bar-back > svg")),
            word: seen(word) ? { text: word.textContent.trim(), cut: word.scrollWidth > word.clientWidth + 1 } : null,
            name: seen(name) ? { text: name.textContent.trim(), cut: name.scrollWidth > name.clientWidth + 1, ...box(name) } : null,
            title: (document.querySelector("h1.large-title")?.textContent ?? "").trim(),
          };
        });
        if (!bar) continue;
        const at = `${where} at ${y}: `;
        if (!bar.gone) { if (bar.word) backs++; if (bar.word?.cut) wrong.push(`${at}${bar.word.text} is cut`); if (bar.name) wrong.push(`${at}two names`); continue; }
        names++;
        if (bar.word) wrong.push(`${at}${bar.word.text} is still beside the arrow`);
        if (!bar.name) { wrong.push(`${at}no name`); continue; }
        const { text, l, r, cut } = bar.name, kept = text.replace(/…$/, "");
        if (Math.abs((l + r) / 2 - bar.mid) > 1) wrong.push(`${at}${text} is not in the middle`);
        if (bar.arrow && l - bar.arrow.r < 12) wrong.push(`${at}${text} is ${Math.round(l - bar.arrow.r)} from the arrow`);
        if (cut || (text.endsWith("…") && bar.title.startsWith(kept) && !/^[\s,.;:?!]/.test(bar.title.slice(kept.length)))) wrong.push(`${at}${text} is cut in a word`);
        if (long[where] && !text.endsWith("…")) wrong.push(`${at}${text} was long enough to be cut`);
      }
    }
    ok(`one name in the bar at a time, whole or cut between words, on every screen at ${width}`, backs >= 6 && names >= 2 && wrong.length === 0, wrong.length ? wrong.join(" | ") : `${backs} ways back, ${names} names`);
    await context.close();
  }
}

await browser.close();
const failed = findings.filter((f) => !f.pass);
console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
process.exit(failed.length ? 1 : 0);
