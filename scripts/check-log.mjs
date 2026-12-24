/**
 * The Log, driven (app/history/page.tsx). What a picture cannot hold:
 *
 *   1. on both sides at five widths, every row is one height, no title runs into its
 *      number, no day is cut, not even the longest of the year, the number is on the
 *      middle of its row and on the page's own margin, and there is not a topic in
 *      lib/topics.ts that is cut;
 *   2. the way to day one brings it on to the screen from anywhere, puts the
 *      keyboard on it, and the bar says which month they are in; and a recording
 *      opened from half way down is come back from to the same place;
 *   3. the free plan holds back what is older than its days and nothing else: day
 *      one is there to be played, and what holds the rest back opens the sheet; and
 *      somebody back after a month finds the last thing they said first of all;
 *   4. another tab and back: the same place, nothing moving, nothing asked twice;
 *   5. the switch is kept, and both sides open recordings;
 *   6. in the first week of January, when all they have made wears its year, no day is
 *      cut on either side at any of the five.
 *
 *   7. a recording opens as the row that was pressed: its title, its day, its number and
 *      its groove are there in the page's first frame, where they stay, and only its words
 *      are waited for. And one that never comes is still called what it is called.
 *
 *   node scripts/check-log.mjs          with the dev server scripts/peek.mjs wants
 *   node scripts/check-log.mjs 2 5      only those parts
 */
import { readFileSync } from "node:fs";
import { dayIso, gamesMode, reps, repsMode, resetPlan, supabaseRoute } from "./look-fixtures.mjs";
import { BASE, LAUNCH, phone, playwright, sleep } from "./phone.mjs";

const ONLY = process.argv.slice(2).map(Number);
const part = async (n, run) => { if (!ONLY.length || ONLY.includes(n)) await run(); };

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let failed = 0, passed = 0;
const ok = (name, pass, detail = "") => { pass ? passed++ : failed++; console.log(`${pass ? "✓" : "✗"} ${name}${detail && !pass ? `  (${detail})` : ""}`); };

const base = reps[reps.length - 1];
/** Every topic there is to talk about, as it is printed. */
const TOPICS = [...readFileSync(new URL("../lib/topics.ts", import.meta.url), "utf8").matchAll(/prompt:\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`).replace(/'/g, "’"));
/** Nearly four months of them, one a day, the last of them yesterday. */
const MANY = Array.from({ length: 110 }, (_, i) => ({ ...base, id: `log-${i}`, client_id: `log-${i}`, created_at: dayIso(110 - i), lesson_id: `topic:t${1 + (i % 60)}`, ethos_index: 560 + (i % 90) }));

async function open(opts, path = "/history?view=daily") {
  const p = await phone(browser, { ...opts });
  p.page.setDefaultNavigationTimeout(90_000);
  opts.plan?.();
  for (let i = 0; i < 4; i++) {
    p.said.length = 0;
    await p.page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
    if (await p.page.locator("#log-recordings, .log-game").first().waitFor({ timeout: 25_000 }).then(() => true, () => false)) break;
  }
  await p.page.evaluate(() => document.fonts.ready);
  await sleep(400);
  return p;
}
const y = (page) => page.evaluate(() => Math.round(window.scrollY));
/** Every row told on the longest day there is ("Wed 20 June"), so that what fits on the day this is run fits on any other. */
const longDays = (page) => page.evaluate(() => {
  const cx = document.createElement("canvas").getContext("2d"); cx.font = getComputedStyle(document.querySelector("a[data-rep] small")).font;
  const longest = (how) => Array.from({ length: 366 }, (_, i) => new Date(2028, 0, 1 + i).toLocaleDateString(undefined, how)).reduce((a, b) => (cx.measureText(b).width > cx.measureText(a).width ? b : a));
  const day = `${longest({ weekday: "short" })} ${longest({ day: "numeric", month: "short" })}`;
  for (const small of document.querySelectorAll("a[data-rep] small")) for (const n of small.childNodes) if (n.nodeType === 3) n.data = n.data.replace(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2} [A-Z][a-z]+|\b(?:today|yesterday)\b/i, day);
  return day;
});

/* ---- 1. five widths */
await part(1, async () => {
  repsMode.rows = null;
  for (const w of [320, 360, 375, 393, 430]) for (const side of ["daily", "games"]) await width(w, side);
  gamesMode.on = false;
});
async function width(w, side) {
  gamesMode.on = side === "games";
  const { context, page, said } = await open({ w, h: w < 375 ? 640 : 852, plan: () => resetPlan("code") }, `/history?view=${side}`);
  const at = `${side} at ${w}`;
  await longDays(page);
  const rows = await page.evaluate(() => [...document.querySelectorAll('main a[href^="/rep/"]')].map((a) => {
    const title = a.querySelector(".log-title"), day = a.querySelector("small"), n = a.querySelector(".log-n").getBoundingClientRect(), box = a.getBoundingClientRect(), t = title.getBoundingClientRect();
    return { h: Math.round(box.height), clear: t.right <= n.left && t.top >= box.top && day.getBoundingClientRect().bottom <= box.bottom, day: day.scrollWidth <= day.clientWidth + 1, mid: Math.abs(n.top + n.height / 2 - box.top - box.height / 2) <= 2, edge: Math.round(innerWidth - n.right), says: `${title.textContent} / ${day.textContent}` };
  }));
  const bad = (how) => JSON.stringify(rows.filter((r) => !how(r)).slice(0, 4));
  ok(`${at}: ${rows.length} rows, all one height, ${rows[0]?.h}`, rows.length >= (side === "daily" ? 22 : 9) && new Set(rows.map((r) => r.h)).size === 1 && rows[0].h >= 44, JSON.stringify(rows.map((r) => r.h)));
  ok(`${at}: every title is inside its row and clear of the number`, rows.every((r) => r.clear), bad((r) => r.clear));
  ok(`${at}: no day is cut, every number is on the middle of its row and on the page's own margin`, rows.every((r) => r.day && r.mid && r.edge === 16), bad((r) => r.day && r.mid && r.edge === 16));
  if (side === "daily") {
    const cut = await page.evaluate((topics) => { const el = document.querySelector(".log-row .log-title"); return topics.filter((t) => { el.textContent = t; return el.scrollHeight > el.clientHeight + 1; }); }, TOPICS);
    ok(`${at}: none of the ${TOPICS.length} topics is cut${w < 360 ? ", but the longest" : ""}`, TOPICS.length > 300 && cut.length <= (w < 360 ? 1 : 0), JSON.stringify(cut.slice(0, 4)));
  }
  ok(`${at}: nothing is wider than the phone, and nothing threw`, (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) && !said.some((s) => /THREW/.test(s)), said.join(" | "));
  await context.close();
}

/* ---- 2. down it and back */
await part(2, async () => {
  repsMode.rows = MANY;
  const { context, page } = await open({ plan: () => resetPlan("code") });
  await page.getByRole("button", { name: "Go to day 1" }).click();
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-day-one"), null, { timeout: 8000 }).catch(() => {});
  const one = await page.evaluate(() => { const a = document.querySelector("[data-day-one]"); const r = a.getBoundingClientRect(); return { seen: r.top > 100 && r.bottom < document.querySelector("nav.tabs").getBoundingClientRect().top, on: document.activeElement === a, groove: !!a.querySelector(".groove path"), last: a === [...document.querySelectorAll('main a[href^="/rep/"]')].at(-1) }; });
  ok("day one is brought on to the screen, with its groove, and the keyboard is on it", one.seen && one.on && one.last && one.groove, JSON.stringify(one));
  const bar = () => page.evaluate(() => document.querySelector(".screen-bar-title").textContent.trim());
  const month = await page.evaluate(() => { const at = document.querySelector(".screen-bar").getBoundingClientRect().bottom + 2; return [...document.querySelectorAll("[data-month]")].find((m) => { const r = m.getBoundingClientRect(); return r.top <= at && r.bottom > at; })?.dataset.month; });
  ok("the bar says which month is under it", !!month && (await bar()) === month, `${await bar()} over ${month}`);
  await page.evaluate(() => window.scrollTo(0, 2600));
  await sleep(500);
  const before = await y(page);
  const link = page.locator('main a[href^="/rep/"]').nth(27);
  await link.scrollIntoViewIfNeeded();
  const left = await y(page);
  await link.click();
  await page.waitForURL(/\/rep\/log-/, { timeout: 60_000 });
  await sleep(1200);
  await page.goBack();
  await page.waitForSelector("#log-recordings", { timeout: 60_000 });
  await sleep(900);
  ok("a recording opened from half way down is come back from to the same place", Math.abs((await y(page)) - left) <= 3 && before > 1000, `${left} then ${await y(page)}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(400);
  ok("at the top the bar is the page's own again", (await bar()) === "Log", await bar());
  await context.close();
});

/* ---- 3. the free plan */
await part(3, async () => {
  repsMode.rows = MANY;
  const { context, page } = await open({ plan: () => resetPlan("free") });
  await page.locator(".log-paid").waitFor({ timeout: 15_000 });
  const list = await page.evaluate(() => { const rows = [...document.querySelectorAll('main a[href^="/rep/"]')]; const paid = document.querySelector(".log-paid").closest("button"); return { n: rows.length, day: rows.at(-1).hasAttribute("data-day-one"), under: !!(paid.compareDocumentPosition(rows.at(-1)) & Node.DOCUMENT_POSITION_FOLLOWING), over: !!(paid.compareDocumentPosition(rows.at(-2)) & Node.DOCUMENT_POSITION_PRECEDING), says: paid.textContent, count: document.querySelector(".section-head-count").textContent }; });
  ok("the free plan lists its seven days, then what is older, then day one", list.day && list.under && list.over && list.n >= 7 && list.n <= 9, JSON.stringify(list));
  ok("every recording is counted, and the held ones add up", list.count === "110" && Number(list.says.match(/^\d+/)[0]) + list.n === 110, JSON.stringify(list));
  await page.locator(".log-paid").click();
  ok("what is older opens the Premium sheet", await page.locator('[role="dialog"]').first().waitFor({ timeout: 20_000 }).then(() => true, () => false));
  await context.close();
  /* the newest of these is ten weeks old */
  repsMode.rows = MANY.slice(0, 40);
  const away = await open({ plan: () => resetPlan("free") });
  await away.page.locator(".log-paid").waitFor({ timeout: 15_000 });
  const met = await away.page.evaluate(() => ({ kinds: [...document.querySelectorAll(".log-list .log-row")].map((r) => (r.hasAttribute("data-day-one") ? "day one" : r.hasAttribute("data-rep") ? "recording" : "older")), n: document.querySelector(".log-row .log-n").textContent, top: document.querySelector(".log-top .huge").textContent, says: document.querySelector(".log-paid").closest("button").textContent }));
  ok("back after ten weeks: the last thing they said, then what is held back, then day one", met.kinds.join(", ") === "recording, older, day one" && met.says.startsWith("38 older"), JSON.stringify(met));
  ok("and it is the one the number at the top came from", met.n === met.top, JSON.stringify(met));
  await away.context.close();
});

/* ---- 4. another tab and back */
await part(4, async () => {
  repsMode.rows = MANY;
  const { context, page } = await open({ plan: () => resetPlan("code") });
  await page.evaluate(() => window.scrollTo(0, 1400));
  await sleep(500);
  await page.locator('nav.tabs a[href="/games"]').click();
  await page.waitForURL(/\/games/, { timeout: 60_000 });
  await sleep(2500);
  let asked = 0;
  await context.route("http://supabase.local/rest/v1/reps*", (r) => { asked++; return supabaseRoute(r); });
  await page.locator('nav.tabs a[href="/history"]').click();
  await page.waitForSelector("#log-recordings", { timeout: 60_000 });
  const back = await page.evaluate(async () => { let moving = 0; const t0 = performance.now(); while (performance.now() - t0 < 700) { await new Promise((r) => requestAnimationFrame(r)); moving = Math.max(moving, document.querySelector("main").getAnimations({ subtree: true }).filter((a) => a.playState === "running" && Number.isFinite(Number(a.effect.getComputedTiming().endTime))).length); } return { moving, ghosts: document.querySelectorAll("main .skeleton").length }; });
  ok("another tab and back: drawn whole, with nothing moving", back.moving === 0 && back.ghosts === 0, JSON.stringify(back));
  ok("in the same place, with nothing asked twice", Math.abs((await y(page)) - 1400) <= 3 && asked === 0, `${await y(page)}, ${asked} asked`);
  await context.close();
});

/* ---- 5. the switch */
await part(5, async () => {
  repsMode.rows = null;
  gamesMode.on = true;
  const { context, page } = await open({}, "/history?view=daily");
  await page.getByRole("radio", { name: "Games" }).click();
  await page.waitForSelector(".log-game", { timeout: 20_000 });
  ok("the switch puts the side in the address", new URL(page.url()).searchParams.get("view") === "games", page.url());
  await page.goto(`${BASE}/history`, { waitUntil: "domcontentloaded" });
  ok("and it is kept on this phone", await page.waitForSelector(".log-game", { timeout: 40_000 }).then(() => true, () => false));
  const rush = page.locator('section[data-game="rush"]');
  const more = rush.getByRole("button", { name: /^\d+ more$/ });
  const rows = rush.locator('a[href^="/rep/"]');
  const had = await rows.count();
  /* a key does not hear a tap in its first moments (components/press/Key.tsx) */
  await sleep(600);
  await more.click();
  await sleep(300);
  ok("a game shows its newest three, and the rest when it is asked", had === 3 && (await rows.count()) === 8 && (await rows.nth(3).evaluate((a) => a === document.activeElement)), `${had} then ${await rows.count()}`);
  gamesMode.on = false;
  await context.close();
});

/* ---- 6. New Year */
await part(6, async () => {
  const year = new Date().getFullYear();
  const jan = new Date(year + 1, 0, 2, 9);
  const short = { transcript: "Um, so, I think that", ethos_index: null, fillers: [], filler_count: 0, duration_s: 6, pauses: [], stars: 0 };
  /* one month of them, so none is named over them and each says its own year: day one is their best, and one is too short */
  const december = Array.from({ length: 6 }, (_, i) => ({ ...base, id: `year-${i}`, client_id: `year-${i}`, created_at: new Date(year, 11, 10 + i, 18).toISOString(), lesson_id: `topic:t${1 + i}`, ethos_index: i ? 600 + i : 720, ...(i === 3 ? short : {}) }));
  for (const [side, plan] of [["daily", "code"], ["daily", "free"], ["games", "free"]]) for (const w of [320, 360, 375, 393, 430]) {
    repsMode.rows = side === "daily" ? december : null;
    gamesMode.on = side === "games";
    const { context, page } = await phone(browser, { w, h: w < 375 ? 640 : 852 });
    resetPlan(plan);
    await page.clock.setFixedTime(jan);
    await page.goto(`${BASE}/history?view=${side}`, { waitUntil: "domcontentloaded" });
    await page.locator("#log-recordings, .log-game").first().waitFor({ timeout: 25_000 });
    await page.evaluate(() => document.fonts.ready);
    await sleep(600);
    await longDays(page);
    const days = await page.evaluate(() => [...document.querySelectorAll("a[data-rep] small")].map((s) => ({ says: s.textContent, cut: s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1 })));
    const wrong = days.filter((d) => d.cut || !/\b20\d\d\b/.test(d.says));
    ok(`${side}${side === "daily" ? `, the ${plan === "free" ? "free plan" : "whole of it"},` : ""} at ${w} on 2 January: each of ${days.length} wears its year, and no day is cut`, days.length >= (plan === "free" && side === "daily" ? 2 : 6) && !wrong.length, JSON.stringify(wrong.map((d) => d.says)));
    await context.close();
  }
  repsMode.rows = null;
  gamesMode.on = false;
});

/* ---- 7. it opens as itself */
await part(7, async () => {
  repsMode.rows = MANY;
  const { context, page } = await open({ w: 393, h: 852, plan: () => resetPlan("code") });
  let hold = 900, fails = false;
  await context.route((u) => u.host === "supabase.local" && u.pathname.endsWith("/reps") && /[?&]id=eq\./.test(decodeURIComponent(u.search)), async (r) => { await sleep(hold); return fails ? r.abort() : r.fallback(); });
  /** The first frame of it, and every one until its words are there. */
  const film = () => page.evaluate(() => {
    const out = (window.__film = []);
    const at = (e) => { const r = e?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.top + scrollY)] : null; };
    const look = () => {
      if (/^\/rep\//.test(location.pathname)) { const m = document.querySelector("main"), q = (s) => m.querySelector(s); out.push({ t: performance.now(), title: q("h1, .large-title")?.innerText.replace(/\s+/g, " "), number: q(".huge")?.innerText ?? null, where: [at(q("h1, .large-title")), at(q(".huge")), at(q("[data-came] svg"))], groove: !!q("[data-came] svg"), stars: q(".stars") ? getComputedStyle(q(".stars")).visibility : null, words: !!document.querySelector("[data-stored]") }); }
      if (out.length < 400 && !out.at(-1)?.words) requestAnimationFrame(look);
    };
    look();
  });
  const press = async (i) => { const row = page.locator("a[data-rep]").nth(i), said = { title: (await row.locator(".log-title").innerText()).replace(/\s+/g, " "), n: await row.locator(".log-n").innerText() }; await film(); await row.click(); return said; };
  await sleep(600);
  const said = await press(2);
  await page.waitForSelector("[data-stored]", { timeout: 20_000 }); await sleep(500);
  const all = await page.evaluate(() => window.__film), [first, last] = [all[0], all.at(-1)];
  ok("in its first frame it is called what the row called it, with its number and its groove", first.title === said.title && first.number === said.n && first.groove, JSON.stringify([said, first]));
  ok("and it was not waited for: its words came later", !first.words && last.words && last.t - first.t > 500, `${Math.round(last.t - first.t)} ms`);
  ok("nothing of that moves when they do", all.every((f) => f.title === first.title && f.number === first.number && f.where.every((w, i) => !w || !last.where[i] || (Math.abs(w[1] - last.where[i][1]) <= 1 && (f.t - first.t < 420 || Math.abs(w[0] - last.where[i][0]) <= 1)))), JSON.stringify([first.where, last.where]));
  ok("and it says nothing yet that its words could take back", first.stars === "hidden" && last.stars === "visible", `${first.stars} then ${last.stars}`);
  /* and one that does not come */
  await page.locator('main a[href="/history"], main .back').first().click().catch(() => {}); await page.waitForSelector("a[data-rep]", { timeout: 20_000 }); await sleep(900);
  fails = true; hold = 60;
  const lost = await press(3);
  await page.waitForFunction(() => /didn.t load|try again/i.test(document.querySelector("main")?.innerText ?? ""), null, { timeout: 20_000 }).catch(() => {});
  const is = await page.evaluate(() => document.querySelector("main").innerText.replace(/\s+/g, " "));
  ok("one whose words do not come is still called what it is called", is.includes(lost.title) && /didn.t load/i.test(is), is.slice(0, 160));
  repsMode.rows = null;
  await context.close();
});

console.log(`\n${passed}/${passed + failed} passed`);
await browser.close();
process.exitCode = failed ? 1 : 0;
