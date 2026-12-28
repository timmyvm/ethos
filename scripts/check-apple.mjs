/**
 * Three things a phone's own apps do with the edges of the screen, in a real browser:
 *
 *   title   the bar at the top is empty while the page's large title is there to be read,
 *           draws its rule once something has gone under it, and takes the name over on
 *           the scroll that hides it (components/ui/ScreenHeader.tsx, lib/title-handover.ts)
 *   foot    the four tabs are named whole and apart, on the narrowest phone too, one of
 *           them is the one you are on, and the last thing on every page clears the bar
 *   edge    a sheet with nothing in it to scroll: pulled up past its top it gives and comes
 *           back, a slow short pull goes home, a flick leaves from where it was let go
 *
 * What a finger does to a sheet that scrolls is check-sheet-touch, the swipe between the
 * tabs is check-swipe, where back goes and what lights a tab is check-nav, and all three on
 * a computer, where the tabs are a rail and a sheet is a dialog, is check-computer.
 *
 *   node scripts/check-apple.mjs [title] [foot] [edge]      (the server as for scripts/peek.mjs)
 */
import { LAUNCH, open, phone, playwright, sleep } from "./phone.mjs";

const { chromium } = await playwright();
const ONLY = process.argv.slice(2);
const want = (leg) => !ONLY.length || ONLY.includes(leg);
let passed = 0, failed = 0;
const ok = (name, pass, detail = "") => { if (pass) passed++; else failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const browser = await chromium.launch(LAUNCH);
const threw = (said) => said.filter((s) => s.startsWith("THREW"));

// ---- the bar at the top --------------------------------------------------------------
if (want("title")) for (const theme of ["light", "dark"]) {
  const { context, page, said } = await phone(browser, { w: 375, h: 667, theme });
  let long = 0;
  /* two bars say something else than the page's name: whose page it is stands beside a picture there, and the Log's is the month they are in */
  const SAYS = { "/you": /^You$/, "/history": /^(Log|[A-Z][a-z]+( \d{4})?)$/ };
  for (const path of ["/you", "/games", "/history", "/say", "/settings", "/settings/data", "/settings/help"]) {
    await open(page, path, said);
    await page.waitForSelector("main .large-title");
    await sleep(600);
    /* scrolled a pixel at a time, so it is caught on the one the name goes under */
    const seen = await page.evaluate(async () => {
      const bar = document.querySelector(".screen-bar"), small = bar.querySelector(".screen-bar-title"), big = document.querySelector("main .large-title");
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const rule = () => !/, 0\)$|transparent/.test(getComputedStyle(bar).borderBottomColor);
      const read = () => ({ rule: rule(), over: bar.hasAttribute("data-collapsed"), wide: small.getBoundingClientRect().width });
      const rest = read();
      window.scrollTo(0, 4); await frame();
      const under = read();
      let at = null;
      for (let y = 4; y <= 160 && !at; y++) {
        window.scrollTo(0, y); await frame();
        /* the line of it, not its box: six under the bar's foot */
        const due = big.getBoundingClientRect().bottom - parseFloat(getComputedStyle(big).paddingBottom) - 6 < bar.getBoundingClientRect().bottom;
        const got = bar.hasAttribute("data-collapsed");
        if (due || got) at = { y: Math.round(window.scrollY), due, got };
      }
      await new Promise((r) => setTimeout(r, 300));
      const gone = { ...read(), says: small.textContent.trim(), clear: Number(getComputedStyle(small).opacity), inside: small.scrollWidth <= small.clientWidth + 1 };
      const name = big.textContent.trim(), room = document.documentElement.scrollHeight - innerHeight;
      window.scrollTo(0, 0); await frame(); await new Promise((r) => setTimeout(r, 200));
      return { rest, under, at, gone, name, room, back: read() };
    });
    if (!seen.at) { ok(`${theme} ${path}: too short for its name to go under the bar`, seen.room < 160, `scrolls ${seen.room}px, "${seen.name}"`); continue; }
    long++;
    ok(`${theme} ${path}: the bar is empty while the name is there, and has its rule once something is under it`, !seen.rest.rule && !seen.rest.over && seen.rest.wide < 1 && seen.under.rule && !seen.under.over, JSON.stringify([seen.rest, seen.under]));
    ok(`${theme} ${path}: it takes the name over on the pixel that hides it, whole, and gives it back at the top`, seen.at.due && seen.at.got && seen.gone.clear === 1 && seen.gone.inside && (SAYS[path]?.test(seen.gone.says) ?? seen.gone.says === seen.name) && !seen.back.over && !seen.back.rule, `at ${seen.at.y}px it says "${seen.gone.says}"`);
  }
  ok(`${theme}: the pages that scroll were there to be looked at`, long >= 4, `${long} of them`);
  ok(`${theme}: nothing threw`, !threw(said).length, threw(said).join(" | "));
  await context.close();
}

// ---- the four tabs, and what stands over them ------------------------------------------
if (want("foot")) for (const [w, h] of [[320, 568], [393, 852], [440, 956]]) {
  const { context, page, said } = await phone(browser, { w, h });
  const at = {};
  for (const [path, tab] of [["/", 0], ["/games", 1], ["/history", 2], ["/you", 3], ["/settings", 3], ["/shop", 3], ["/say", 3], ["/settings/data", 3], ["/settings/help", 3]]) {
    await open(page, path, said);
    await page.waitForSelector("nav.tabs .tab");
    await sleep(900);
    const seen = await page.evaluate(async () => {
      const nav = document.querySelector("nav.tabs"), tabs = [...nav.querySelectorAll(".tab")];
      const words = tabs.map((t) => { const r = document.createRange(); r.selectNodeContents(t.querySelector("small")); return { says: t.textContent.trim(), word: r.getBoundingClientRect(), tab: t.getBoundingClientRect() }; });
      const whole = words.every(({ word, tab }, i) => word.width > 8 && word.left >= tab.left && word.right <= tab.right && (!i || word.left - words[i - 1].word.right >= 6));
      const mark = nav.querySelector(".nav-well")?.getBoundingClientRect(), on = tabs.findIndex((t) => t.getAttribute("aria-current") === "page");
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((r) => setTimeout(r, 500));
      /* the last words or thing to press on the page, wherever it is nested: a box's own padding is not what they came for */
      const foot = nav.getBoundingClientRect().top; let last = null;
      for (const el of document.querySelectorAll("main *")) {
        if (el.closest("[aria-hidden=true], .sr-only, [inert]") || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (!own && !el.matches("a[href], button, input, [role=switch]")) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 1 && r.height > 1 && getComputedStyle(el).position !== "fixed" && !el.closest(".toast-dock") && (!last || r.bottom > last.bottom)) last = { bottom: r.bottom, says: (el.getAttribute("aria-label") ?? el.textContent).trim().replace(/\s+/g, " ").slice(0, 40) };
      }
      return { says: words.map((x) => x.says).join(","), whole, on, under: mark ? Math.round((mark.left + mark.width / 2 - (tabs[on].getBoundingClientRect().left + tabs[on].getBoundingClientRect().width / 2)) * 10) / 10 : null, gap: Math.round(foot - last.bottom), last: last.says };
    });
    at[path] = seen;
    /* Today is one screen that never scrolls, and its row stands on the tabs (scripts/check-today.mjs) */
    ok(`${w} ${path}: its last words clear the tabs`, seen.gap >= (path === "/" ? 4 : 20), `${seen.gap}px under "${seen.last}"`);
    if (!seen.whole || seen.on !== tab || Math.abs(seen.under ?? 99) > 1) ok(`${w} ${path}: the four are whole and apart, and the mark is under the one you are on`, false, JSON.stringify(seen));
  }
  ok(`${w}: the four tabs are named whole and apart, and the mark is under the one you are on`, Object.values(at).every((s) => s.whole && s.says === "Today,Games,Log,You" && Math.abs(s.under) <= 1), at["/"].says);
  ok(`${w}: nothing threw`, !threw(said).length, threw(said).join(" | "));
  await context.close();
}

// ---- a sheet's own edge ---------------------------------------------------------------
if (want("edge")) {
  const { context, page, said } = await phone(browser, { w: 390, h: 844 });
  const cdp = await context.newCDPSession(page);
  const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: 195, y, id: 1 }] });
  const PANEL = "[role=dialog] .sheet-panel";
  const y = () => page.$eval(PANEL, (el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42).catch(() => null);
  const drag = async (from, to, ms, steps) => { for (let i = 1; i <= steps; i++) { await touch("touchMove", from + ((to - from) * i) / steps); await sleep(ms / steps); } };
  await open(page, "/you", said);
  const skill = page.locator("main [data-skill=pause]");
  await skill.waitFor();
  await sleep(900);
  await skill.click();
  await page.waitForSelector(PANEL);
  await sleep(1100);
  const top = (await page.$eval(PANEL, (el) => el.getBoundingClientRect().top)) + 24;
  const still = await page.evaluate((s) => [...document.querySelectorAll(`${s} *`)].every((el) => !/auto|scroll/.test(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight + 1), PANEL);
  ok("a skill's sheet has nothing in it to scroll, so a finger on it is the sheet's", still);

  await touch("touchStart", top);
  await drag(top, top - 160, 320, 16);
  const up = await y();
  ok("pulled up past its top it gives, and less than the finger", up < -10 && up > -110, `${Math.round(up)}px for 160 of finger`);
  await touch("touchEnd");
  await sleep(900);
  ok("and goes back", Math.abs((await y()) ?? 99) < 1);

  await touch("touchStart", top);
  await drag(top, top + 70, 700, 24);
  await sleep(200);
  const down = await y();
  await touch("touchEnd");
  await sleep(900);
  ok("a slow short pull follows the finger, and goes home", down > 40 && Math.abs((await y()) ?? 99) < 1, `${Math.round(down)}px down`);

  /* every frame of the way out, from the last the finger was on it */
  await page.evaluate((s) => { const el = document.querySelector(s); window.__edge = []; const look = () => { if (!el.isConnected) return; window.__edge.push(new DOMMatrixReadOnly(getComputedStyle(el).transform).m42); requestAnimationFrame(look); }; look(); }, PANEL);
  await touch("touchStart", top);
  await drag(top, top + 110, 70, 5);
  const let_ = await y();
  await touch("touchEnd");
  const gone = await page.waitForSelector("[role=dialog]", { state: "detached", timeout: 2000 }).then(() => true, () => false);
  const way = (await page.evaluate(() => window.__edge)).slice(1);
  const from = way.findIndex((v) => v >= let_ - 1);
  const jumped = way.slice(from).some((v, i, all) => i && v < all[i - 1] - 1);
  ok("a flick closes it, from where it was let go and never back up first", gone && from >= 0 && !jumped, `let go at ${Math.round(let_)}px, then ${way.slice(from, from + 6).map(Math.round).join(", ")}`);
  ok("the sheet threw nothing", !threw(said).length, threw(said).join(" | "));
  await context.close();
}

await browser.close();
console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
