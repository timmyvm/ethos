/**
 * The Log, driven (app/history/page.tsx). What a picture cannot hold:
 *
 *   1. on both sides at five widths: every bar is inside the page, the best of their scores as tall
 *      as the line, and nothing is printed on them; there is as much ground between any two rows
 *      (the games' own, and on Daily the rows of the day that is pressed), whatever they say, no title
 *      runs into its number, no day is cut, not even the longest of the year, and there is not a topic
 *      in lib/topics.ts that is cut;
 *   2. a thumb on the line has the line: the number is always the number of the bar that is dark, and
 *      neither the page nor the tab moves; let go, and it stays, and the month's ring is on its day (the
 *      games' list goes on from there); it is there still when they come back from it, or from another
 *      tab; pressing the number, or the tab they are on, goes back to now; a thumb that sets off up from
 *      it scrolls the page, and picks nothing; the arrow keys go along it too, and a mouse only has to
 *      be over one;
 *   3. along the months and back (Daily is a month of days since #987): the month says which it is, a
 *      key goes back one and the one that cannot go further is down, a recording opened from another
 *      month is come back from to that month and the tab pressed again is this one, one opened from some
 *      way down is come back from to the same place, the first month there is has day one in it, and one
 *      that is asked for by name (`?at=`, from a full record on Today) comes up as the sheet of its day;
 *   4. the free plan holds back what is older than its days and nothing else: the days it opens are keys,
 *      every other day they spoke on is there flat in gold's tint, and the row under the month says how
 *      many are held. Where nothing is for sale that row says that they are safe and what is open, and pressed
 *      it says no, as a held day does; in the app it opens the sheet; and somebody back after a month
 *      finds the last thing they said on a day they can open;
 *   5. another tab and back: the same place, nothing moving, nothing asked twice;
 *   6. the switch is kept, and turning from one side to the other keeps the number where it was. The
 *      games are one list, the newest first, and a thumb on their line takes the list with it too;
 *   7. in the first week of January, when all they have made wears its year (or the month over it does),
 *      no day is cut on either side at any of the five;
 *   8. a recording opens as the row that was pressed: its title, its day, its number and its record
 *      are there in the page's first frame, where they stay, and only its words are waited for. And
 *      one that never comes says so, and that it is safe;
 *   9. one that waits is the first thing on the page, whatever a server has to say, with one key,
 *      and nothing that deletes it is on it: that is on its sheet, behind a question, and Undo
 *      brings it back. And when it has gone, the number is the new one, whichever they were
 *      looking at, and today is a day of the month with its score on it;
 *  10. the first screen ends on a whole row over the tabs, on fourteen phones: never through a key, a
 *      date or the month's name, and what the dashes mean is clear of the two days it stands between;
 *  11. the first days of a month, from the 1st to the 15th: there is always a week with their days in it,
 *      no week that is all still to come, and nothing on the page moves when what was read lands.
 *
 *   node scripts/check-log.mjs          with the dev server scripts/peek.mjs wants
 *   node scripts/check-log.mjs 2 6      only those parts
 */
import { readFileSync } from "node:fs";
import { analyzeBody, dayIso, extraReps, gamesMode, json, lifeRows, reps, repsMode, resetPlan, supabaseRoute } from "./look-fixtures.mjs";
import { BASE, LAUNCH, dress, phone, playwright, sleep, wake } from "./phone.mjs";
import { quietly, seeded, waiting } from "./today-kit.mjs";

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
  /* a dev server that has run out of memory starts itself over, and for a while nobody answers */
  for (let i = 0; i < 8; i++) {
    p.said.length = 0;
    if (!(await p.page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" }).then(() => true, () => false))) { await sleep(5000); continue; }
    /* a row on the games' side; on Daily a practised day of the month, or the line where this month has none yet */
    if (await p.page.locator("a.log-row, button.log-day[data-spoken], .log-line[role=slider]").first().waitFor({ timeout: 25_000 }).then(() => true, () => false)) break;
  }
  await p.page.evaluate(() => document.fonts.ready);
  await sleep(400);
  return p;
}
const y = (page) => page.evaluate(() => Math.round(window.scrollY));
/** A day in words, as a pattern: "Sun 27 Dec", and from the first of January "27 Dec 2026" (lib/log.ts `dayWords`). */
const DAY = (n = "\\d+") => `(?:[A-Z][a-z]{2} ${n} [A-Z][a-z]+|${n} [A-Z][a-z]+ 20\\d\\d)`;
/** A practised day of the month, and one the plan opens. */
const SPOKEN = "button.log-day[data-spoken]", OPEN = "button.log-day[data-spoken]:not([data-shut])";
/** The number as it is read: the wheels it is on say only the figures that show. */
const bigNumber = (page) => page.evaluate(() => document.querySelector(".log-wheels").textContent);
/** One finger, put down, moved and lifted as a finger is. */
async function finger(context, page) {
  const cdp = await context.newCDPSession(page);
  return (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type: `touch${type}`, touchPoints: type === "End" ? [] : [{ x, y, id: 1 }] });
}
/** Every row told on the longest day there is ("Wed 20 June"), so that what fits on the day this is run fits on any other. */
const longDays = (page) => page.evaluate(() => {
  /* a row in the sheet of its day may have no second line at all: its day is the sheet's title */
  const some = document.querySelector("a[data-rep] small"); if (!some) return "";
  const cx = document.createElement("canvas").getContext("2d"); cx.font = getComputedStyle(some).font;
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
  const top = await page.evaluate(() => {
    const line = document.querySelector(".log-line"), l = line.getBoundingClientRect(), bars = [...line.querySelectorAll(".line > i[data-up]")].map((b) => b.getBoundingClientRect());
    const n = document.querySelector(".log-wheels").getBoundingClientRect(), says = document.querySelector(".log-said"), range = document.createRange();
    range.selectNodeContents(says);
    return { bars: bars.length, left: Math.min(...bars.map((b) => b.left)), right: Math.max(...bars.map((b) => b.right)), tall: Math.round(Math.max(...bars.map((b) => b.height))), line: Math.round(l.height), under: line.textContent, number: [Math.round(n.left), Math.round(n.right)], cut: range.getBoundingClientRect().bottom > l.top, wide: innerWidth };
  });
  ok(`${at}: ${top.bars} bars inside the page, ${side === "daily" ? "the best as tall as the line" : "none taller than the line"}, and nothing printed under them`, top.bars > 5 && top.left >= 15 && top.right <= top.wide - 15 && (side === "daily" ? Math.abs(top.tall - top.line) <= 1 : top.tall <= top.line + 1) && top.under === "", JSON.stringify(top));
  /* the number is in the booth, 16 in from its edge, which is 16 in from the page's */
  ok(`${at}: the number starts on the booth's own margin and what stands under it is clear of the line`, Math.abs(top.number[0] - 32) <= 4 && top.number[1] < top.wide - 32 && !top.cut, JSON.stringify(top));
  /* Daily is a month of days since #987: its rows are in the sheet of the day that is pressed. The games' rows are the page's own. */
  const ROWS = side === "daily" ? "[data-look=log-day] a.log-row" : "main a.log-row";
  if (side === "daily") { await page.locator(OPEN).last().click(); await page.locator(ROWS).first().waitFor({ timeout: 9000 }); await sleep(600); }
  await longDays(page);
  const rows = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((a) => {
    const title = a.querySelector(".log-title"), day = a.querySelector("small"), n = a.querySelector(".log-n")?.getBoundingClientRect() ?? null, box = a.getBoundingClientRect(), t = title.getBoundingClientRect(), words = a.querySelector(".log-words").getBoundingClientRect(), disc = a.querySelector(".log-mark").getBoundingClientRect();
    return { h: Math.round(box.height), ground: Math.round(box.height - Math.max(words.height, disc.height)), clear: (!n || t.right <= n.left) && t.top >= box.top && (!day || day.getBoundingClientRect().bottom <= box.bottom), day: !day || day.scrollWidth <= day.clientWidth + 1, mid: !n || Math.abs(n.top + n.height / 2 - box.top - box.height / 2) <= 2, edge: n ? Math.round(innerWidth - n.right) : 16, says: `${title.textContent} / ${day?.textContent ?? ""}` };
  }), ROWS);
  const bad = (how) => JSON.stringify(rows.filter((r) => !how(r)).slice(0, 4));
  ok(`${at}: ${rows.length} rows, with twenty between any two, whatever they say`, rows.length >= (side === "daily" ? 1 : 9) && rows.every((r) => r.ground === 20 && r.h >= 44), JSON.stringify(rows.map((r) => [r.h, r.ground])));
  ok(`${at}: every title is inside its row and clear of the number`, rows.every((r) => r.clear), bad((r) => r.clear));
  ok(`${at}: no day is cut, every number is on the middle of its row and on the page's own margin`, rows.every((r) => r.day && r.mid && r.edge === 16), bad((r) => r.day && r.mid && r.edge === 16));
  if (side === "daily") {
    const cut = await page.evaluate(([topics, sel]) => { const el = document.querySelector(`${sel} .log-title`); return topics.filter((t) => { el.textContent = t; return el.scrollHeight > el.clientHeight + 1; }); }, [TOPICS, ROWS]);
    ok(`${at}: none of the ${TOPICS.length} topics is cut`, TOPICS.length > 300 && !cut.length, JSON.stringify(cut.slice(0, 4)));
  }
  ok(`${at}: nothing is wider than the phone, and nothing threw`, (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) && !said.some((s) => /THREW/.test(s)), said.join(" | "));
  await context.close();
}

/* ---- 2. a thumb on the line */
await part(2, async () => {
  /* thirty, and every one of them another number, so which one is said can be told */
  repsMode.rows = Array.from({ length: 30 }, (_, i) => ({ ...MANY[80 + i], ethos_index: 500 + ((i * 37) % 211) }));
  const numbers = repsMode.rows.map((r) => String(r.ethos_index)), now = numbers.at(-1);
  const { context, page, said } = await open({ plan: () => resetPlan("code") });
  await sleep(900);
  const ink = await page.evaluate(() => { const bars = [...document.querySelectorAll(".log-line .line > i[data-up]")], of = (el) => getComputedStyle(el).backgroundColor, is = (v) => { const p = document.createElement("p"); p.style.color = `var(${v})`; document.querySelector(".log-top").append(p); const c = getComputedStyle(p).color; p.remove(); return c; }; const [rest, dark, gold] = ["--ink-3", "--ink", "--gold"].map(is); return { dark: bars.flatMap((x, i) => (of(x) === dark ? [i] : [])), gold: bars.filter((x) => of(x) === gold).length, rest: bars.filter((x) => of(x) === rest).length, all: bars.length }; });
  ok("the booth's ink: the last is at full strength because the number is its own, the best is gold, and every other is at rest", ink.dark.join() === "29" && ink.gold === 1 && ink.rest === 28, JSON.stringify(ink));
  const to = await finger(context, page);
  const b = await page.locator(".log-line").boundingBox();
  const mid = b.y + b.height * 0.5, x = (i) => b.x + (b.width / 31) * (i + 0.5);
  /* at rest the bar the number is about is dark as well, and nothing is chosen */
  const lit = () => page.evaluate(() => ({ i: document.querySelector(".log-line[data-on]") ? [...document.querySelectorAll(".log-line .line > i")].findIndex((el) => el.hasAttribute("data-this")) : -1, n: document.querySelector(".log-wheels").textContent, y: Math.round(scrollY), at: location.pathname, tab: document.querySelector("nav.tabs [aria-current=page]")?.textContent }));
  await to("Start", x(4), mid);
  await sleep(140);
  const seen = [await lit()];
  for (let i = 5; i <= 24; i++) { await to("Move", x(i), mid + (i % 5) * 9); await sleep(24); if (i % 5 === 4) { await sleep(60); seen.push(await lit()); } }
  ok("under a thumb the number is the number of the bar that is dark, all the way along", seen.map((s) => s.i).join() === "4,9,14,19,24" && seen.every((s) => s.n === numbers[s.i]), JSON.stringify(seen));
  ok("and neither the page nor the tab has moved, whichever way the thumb drifted", seen.every((s) => s.y === 0 && s.at === "/history" && s.tab === "Log"), JSON.stringify(seen));
  await to("End");
  await sleep(500);
  /* Daily is a month of days since #987. Where the list went on from the row of the one that was let go of, the month turns to its day, and that day's key has the ring: null where they are at now. */
  const first = () => page.evaluate(() => { const k = document.querySelector("button.log-day[data-lit]"); return k ? { n: k.querySelector("b").textContent, day: k.closest(".log-cell").querySelector(".log-date").textContent } : null; });
  const chosen = repsMode.rows[24];
  const says = () => page.evaluate(() => document.querySelector(".log-said").textContent.replace(/\s+/g, " ").trim());
  const left = await lit(), row = await first();
  ok("let go of, it stays, and the month's ring is on its day", left.i === 24 && left.n === numbers[24] && !!row && row.n === left.n && Number(row.day) === new Date(chosen.created_at).getDate(), JSON.stringify([left, row]));
  ok("its day and what it was for are under it, and where they are now is across from it", new RegExp(`^${DAY(row?.day)}, a topic$`).test(await says()) && (await page.locator(".log-now").textContent()) === `${now} now`, await says());
  /* its day, pressed, has its row, and the row opens it */
  await page.locator("button.log-day[data-lit]").click();
  await page.locator("[data-look=log-day] a.log-row").first().click();
  await page.waitForURL(new RegExp(`/rep/${chosen.id}`), { timeout: 60_000 });
  await sleep(1000);
  await page.goBack();
  await page.waitForSelector(".log-line[role=slider]", { timeout: 60_000 });
  await sleep(900);
  /* which bar, its number, and the day with the ring: where the page is now is where they went down the month to press it */
  const still = async () => { const l = await lit(); return JSON.stringify([l.i, l.n, await first()]); }, was = JSON.stringify([left.i, left.n, row]);
  ok("opened and come back from, it is the one that is lit still", (await still()) === was, JSON.stringify([await lit(), await first()]));
  const tab = async (href) => { await page.locator(`nav.tabs a[href="${href}"]`).click(); await page.waitForURL((u) => u.pathname === href, { timeout: 60_000 }); await sleep(1100); };
  await tab("/you"); await tab("/history");
  ok("another tab and back is the same place as well", (await still()) === was, JSON.stringify([await lit(), await first()]));
  await page.locator('nav.tabs a[href="/history"]').click();
  await sleep(900);
  ok("the tab they are on, pressed again, is now", (await lit()).i === -1 && (await bigNumber(page)) === now && (await first()) === null, JSON.stringify([await lit(), await first()]));
  await to("Start", x(6), mid); await sleep(140); await to("End"); await sleep(400);
  await page.locator(".log-number").click();
  await page.waitForFunction((n) => document.querySelector(".log-wheels").textContent === n && !document.querySelector(".log-now"), now, { timeout: 4000 }).catch(() => {});
  await sleep(300);
  ok("pressing the number goes back to now, and the month with it", (await bigNumber(page)) === now && (await lit()).i === -1 && (await first()) === null && /^your last score, out of 1000/.test(await says()), JSON.stringify([await lit(), await first(), await says()]));
  /* up from it: that is somebody reading on */
  await to("Start", x(12), b.y + b.height * 0.8);
  for (let i = 1; i <= 12; i++) { await to("Move", x(12) + i / 3, b.y + b.height * 0.8 - i * 14); await sleep(12); }
  const up = await lit();
  await to("End");
  await sleep(500);
  ok("a thumb that sets off up from it scrolls the page, and picks nothing", up.y > 60 && up.i === -1 && up.n === now && (await y(page)) > 60, JSON.stringify([up, await y(page)]));
  await page.evaluate(() => scrollTo(0, 0));
  /* and with the keys of a keyboard */
  await page.locator(".log-line").focus();
  await page.keyboard.press("Home");
  await sleep(200);
  const one = [await lit(), await first(), await page.locator(".log-line").getAttribute("aria-valuetext")];
  await page.keyboard.press("ArrowRight");
  await sleep(200);
  ok("Home is day 1 and an arrow the next one, and each is said", one[0].i === 0 && one[0].n === numbers[0] && one[2].startsWith(`${numbers[0]}, `) && (await lit()).i === 1, JSON.stringify(one));
  await page.keyboard.press("Escape");
  await sleep(900);
  ok("Escape is now again, and nothing threw", (await lit()).i === -1 && (await bigNumber(page)) === now && !said.some((s) => /THREW/.test(s)), said.join(" | "));
  await context.close();
  /* on a computer it is enough to be over one */
  const desk = await open({ w: 1280, h: 800, desk: true, plan: () => resetPlan("code") });
  await sleep(900);
  const d = await desk.page.locator(".log-line").boundingBox();
  /* the number over the line, and the score in the day of the month that has the ring, if one has */
  const mouse = async (i, down = 0) => { await desk.page.mouse.move(d.x + (d.width / 31) * (i + 0.5), d.y + 60 + down, { steps: 6 }); await sleep(260); return [await bigNumber(desk.page), await desk.page.evaluate(() => document.querySelector("button.log-day[data-lit] b")?.textContent ?? null)]; };
  const passed = [await mouse(9), await mouse(20), await mouse(20, 400)];
  await mouse(12); await desk.page.mouse.down(); await desk.page.mouse.up();
  ok("a mouse over one says it, and off it all is as it was; pressed, it stays", JSON.stringify([...passed, await mouse(20, 400)]) === JSON.stringify([[numbers[9], null], [numbers[20], null], [now, null], [numbers[12], numbers[12]]]), JSON.stringify([...passed, await mouse(20, 400)]));
  await desk.context.close();
});

/* ---- 3. along the months and back */
/*
 * Daily is a month of days since #987, and on a phone the bar over the title is only the ground under the clock
 * (app/look/log.css). So where the bar named the month the list had got to, the month names itself and two keys go
 * along the months; where the list ended with day one, the first month there is has it; and one that is asked for
 * by name comes up as the sheet of its day.
 */
await part(3, async () => {
  repsMode.rows = MANY;
  const { context, page } = await open({ plan: () => resetPlan("code") });
  const month = () => page.evaluate(() => { const key = (name) => document.querySelector(`.log-cal-key[aria-label="${name}"]`); return { name: document.querySelector(".log-cal-nav h2").textContent, days: document.querySelectorAll("button.log-day[data-spoken]").length, back: key("Previous month")?.getAttribute("aria-disabled") ?? null, on: key("Next month")?.getAttribute("aria-disabled") ?? null }; });
  const along = async (name) => { await page.getByRole("button", { name }).click(); await sleep(300); };
  const here = await month();
  await along("Previous month");
  const before = await month();
  ok("the month says which it is, a key goes back a month, and the one that cannot go further is down", here.name !== before.name && here.on === "true" && here.back === null && before.on === null && before.days >= 28, JSON.stringify([here, before]));
  /* three recordings from last month are not three times the way back to it */
  await page.locator(SPOKEN).nth(5).click();
  await page.locator("[data-look=log-day] a.log-row").first().click();
  await page.waitForURL(/\/rep\/log-/, { timeout: 60_000 });
  await sleep(1000);
  await page.goBack();
  await page.waitForSelector("#log-recordings", { timeout: 60_000, state: "attached" });
  await sleep(900);
  const again = await month();
  if (await page.locator("[data-look=log-day]").count()) { await page.keyboard.press("Escape"); await sleep(600); }
  await page.locator('nav.tabs a[href="/you"]').click(); await page.waitForURL(/\/you/, { timeout: 60_000 }); await sleep(900);
  await page.locator('nav.tabs a[href="/history"]').click(); await page.waitForSelector("#log-recordings", { timeout: 60_000, state: "attached" }); await sleep(900);
  const tabbed = await month();
  await page.locator('nav.tabs a[href="/history"]').click();
  await sleep(700);
  ok("a month they turned to is there still when they come back from a recording of it, and from another tab, and the Log's own tab pressed again is this one", again.name === before.name && tabbed.name === before.name && (await month()).name === here.name, JSON.stringify([before.name, again.name, tabbed.name, (await month()).name]));
  await page.evaluate(() => window.scrollTo(0, 300));
  await sleep(400);
  await page.locator(SPOKEN).nth(3).click();
  await page.locator("[data-look=log-day] a.log-row").first().waitFor({ timeout: 9000 });
  await sleep(500);
  const left = await y(page);
  await page.locator("[data-look=log-day] a.log-row").first().click();
  await page.waitForURL(/\/rep\/log-/, { timeout: 60_000 });
  await sleep(1200);
  await page.goBack();
  await page.waitForSelector("#log-recordings", { timeout: 60_000, state: "attached" });
  await sleep(900);
  ok("a recording opened from some way down is come back from to the same place", Math.abs((await y(page)) - left) <= 3 && left > 100, `${left} then ${await y(page)}`);
  if (await page.locator("[data-look=log-day]").count()) { await page.keyboard.press("Escape"); await sleep(600); }
  for (let i = 0; i < 8 && (await month()).back === null; i++) await along("Previous month");
  const first = await month();
  await page.locator(SPOKEN).first().click();
  await page.locator("[data-look=log-day] a.log-row").first().waitFor({ timeout: 9000 });
  const one = await page.locator("[data-look=log-day] a.log-row").first().evaluate((a) => ({ one: a.hasAttribute("data-day-one"), says: a.querySelector("small").textContent }));
  /* the sheet's title is the day, so the row says "Day 1" and then what it was for, where it was for a skill or a game: never the day again */
  ok("the first month there is has day one in it, and there is no way back from it", first.back === "true" && first.on === null && one.one && /^Day 1(?:, [A-Za-z]|$)/.test(one.says), JSON.stringify([first, one]));
  const brought = async () => {
    for (let i = 0; i < 4; i++) { await page.goto(`${BASE}/history?at=log-40`, { waitUntil: "domcontentloaded" }).catch(() => {}); if (await page.locator(".log-line[role=slider]").waitFor({ timeout: 25_000 }).then(() => true, () => false)) break; }
    await sleep(1800);
    return page.evaluate(() => ({ sheet: document.querySelector("[data-look=log-day] a.log-row")?.dataset.rep ?? null, month: document.querySelector(".log-cal-nav h2").textContent, at: location.search }));
  };
  const there = await brought();
  ok("asked to open at one of them, the sheet of its day is up with it, and the address is the Log's own again", there.sheet === "log-40" && there.month !== here.name && there.at === "", JSON.stringify(there));
  resetPlan("free");
  const held = await brought();
  ok("and at one the free plan holds back, the month is its month, nothing of it opens, and the address is the Log's own", held.sheet === null && held.month === there.month && held.at === "", JSON.stringify(held));
  await context.close();
});

/* ---- 4. the free plan */
/*
 * Daily is a month of days since #987. The days the free plan opens are keys; every other day they spoke on is the
 * same disc, flat and in gold's tint, so the month never says less than they did; and the row under the month still
 * says how many are held back, and that they are safe.
 */
await part(4, async () => {
  repsMode.rows = MANY;
  const older = (page) => page.evaluate(() => { const held = document.querySelector(".log-older"), keys = [...document.querySelectorAll("button.log-day[data-spoken]")]; return { open: keys.filter((k) => !k.hasAttribute("data-shut")).length, shut: keys.filter((k) => k.hasAttribute("data-shut")).length, spoken: document.querySelectorAll(".log-cell:not([data-today]):not([data-ahead]) > .log-date").length, after: !keys.length || !!(keys.at(-1).compareDocumentPosition(held) & Node.DOCUMENT_POSITION_FOLLOWING), is: held.tagName, says: held.innerText.replace(/\s+/g, " ").trim(), count: Number(held.innerText.match(/^\d+/)?.[0]) }; });
  const { context, page } = await open({ plan: () => resetPlan("free") });
  await page.locator(".log-older").waitFor({ timeout: 15_000 });
  const list = await older(page);
  ok("the free plan opens its seven days as keys, every other day they spoke on is there flat, and the row that says how many are held is under them", list.open <= 8 && list.open + list.shut === list.spoken && (list.spoken < 9 || list.shut > 0) && list.after, JSON.stringify(list));
  /* a hundred and ten of them: the seven days, day one, and what is held */
  ok("and the held ones add up", 110 - list.count >= 7 && 110 - list.count <= 9, JSON.stringify(list));
  ok("where nothing is for sale that row says that they are safe, and what is open", /^\d+ older recordings Kept safe\. The free plan opens the last 7 days and day 1$/.test(list.says), JSON.stringify(list));
  await page.locator(".log-older").scrollIntoViewIfNeeded();
  await sleep(300);
  const row = await page.locator(".log-older").boundingBox();
  await page.touchscreen.tap(row.x + 120, row.y + row.height / 2);
  /* the words that say why are in the page's own ink while it says no: the month's name is what that is (the row's own title is grey, as what cannot be opened is) */
  const no = await page.evaluate(() => { const held = document.querySelector(".log-older"); return { says: held.hasAttribute("data-says-no"), why: getComputedStyle(held.querySelector("[data-why]")).color === getComputedStyle(document.querySelector(".log-cal-nav h2")).color, shut: held.getAttribute("aria-disabled") }; });
  await sleep(500);
  ok("and pressed, it says no, with the words that say why, and nothing opens", no.says && no.why && no.shut === "true" && (await page.locator('[role="dialog"]').count()) === 0 && page.url().includes("/history"), JSON.stringify(no));
  /* a day that is held back says no as well, and the same words say why */
  await sleep(1800);
  const day = page.locator("button.log-day[data-shut]").last();
  if (await day.count()) {
    await day.scrollIntoViewIfNeeded();
    const d = await day.boundingBox();
    await page.touchscreen.tap(d.x + d.width / 2, d.y + d.height / 2);
    const said = await page.evaluate(() => { const k = document.querySelector("button.log-day[data-says-no]"), ink = (el) => getComputedStyle(el).color; return { says: !!k, shut: k?.getAttribute("aria-disabled"), why: ink(document.querySelector(".log-older [data-why]")) === ink(document.querySelector(".log-cal-nav h2")), own: !!k && ink(k) === ink(document.querySelector(".log-cal-nav h2")), named: k?.getAttribute("aria-label") }; });
    await sleep(500);
    ok("a day that is held back says no, its score and the row's words stand out, and nothing opens", said.says && said.shut === "true" && said.why && said.own && /, kept safe$/.test(said.named) && (await page.locator('[role="dialog"]').count()) === 0, JSON.stringify(said));
  } else ok("a day that is held back says no (none in this month: it is the first days of it)", true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(300);
  /* one of them on the line: its number and its day are theirs, and nothing of it opens */
  const to = await finger(context, page), b = await page.locator(".log-line").boundingBox();
  await to("Start", b.x + b.width * 0.4, b.y + 60); await sleep(140); await to("End"); await sleep(400);
  const shut = await page.evaluate(() => ({ says: document.querySelector(".log-said").textContent.replace(/\s+/g, " ").trim(), link: !!document.querySelector(".log-said a"), rows: document.querySelectorAll("a.log-row").length, sheet: !!document.querySelector("[data-look=log-day]") }));
  ok("one that is held back says its day on the line and that it is safe, and nothing opens it", new RegExp(`^${DAY()}, a topicKept safe$`).test(shut.says) && !shut.link && shut.rows === 0 && !shut.sheet, JSON.stringify(shut));
  await context.close();
  /* the newest of these is ten weeks old */
  repsMode.rows = MANY.slice(0, 40);
  const away = await open({ plan: () => resetPlan("free") }, "/history?view=daily");
  await away.page.locator(".log-older").waitFor({ timeout: 15_000 });
  const met = await away.page.evaluate(() => ({ top: document.querySelector(".log-wheels").textContent, says: document.querySelector(".log-older").innerText, talk: !!document.querySelector("a.log-day[data-talk]"), here: document.querySelectorAll("button.log-day[data-spoken]").length }));
  ok("back after ten weeks: this month has today's key in it and nothing else, and what is held back is said under it", met.talk && met.here === 0 && met.says.replace(/\s+/g, " ").startsWith("38 older"), JSON.stringify(met));
  for (let i = 0; i < 6 && !(await away.page.locator(OPEN).count()); i++) { await away.page.getByRole("button", { name: "Previous month" }).click(); await sleep(300); }
  const newest = await away.page.locator(`${OPEN} b`).last().textContent().catch(() => null);
  ok("and the last thing they said is a day they can open, with the number at the top on it", newest === met.top, JSON.stringify([newest, met]));
  await away.context.close();
});

/* ---- 5. another tab and back */
await part(5, async () => {
  repsMode.rows = MANY;
  const { context, page } = await open({ plan: () => resetPlan("code") });
  /* a month of days is not as long as the list was, and in its first days it is shorter: some way down it, or as far as it goes */
  await page.evaluate(() => window.scrollTo(0, 300));
  await sleep(500);
  const down = await y(page);
  await page.locator('nav.tabs a[href="/games"]').click();
  await page.waitForURL(/\/games/, { timeout: 60_000 });
  await sleep(2500);
  let asked = 0;
  await context.route("http://supabase.local/rest/v1/reps*", (r) => { asked++; return supabaseRoute(r); });
  await page.locator('nav.tabs a[href="/history"]').click();
  await page.waitForSelector("#log-recordings", { timeout: 60_000, state: "attached" });
  const back = await page.evaluate(async () => { let moving = 0; const t0 = performance.now(); while (performance.now() - t0 < 700) { await new Promise((r) => requestAnimationFrame(r)); moving = Math.max(moving, document.querySelector("main").getAnimations({ subtree: true }).filter((a) => a.playState === "running" && Number.isFinite(Number(a.effect.getComputedTiming().endTime))).length); } return { moving, ghosts: document.querySelectorAll("main .skeleton").length }; });
  ok("another tab and back: drawn whole, with nothing moving", back.moving === 0 && back.ghosts === 0, JSON.stringify(back));
  ok("in the same place, with nothing asked twice", down > 100 && Math.abs((await y(page)) - down) <= 3 && asked === 0, `${down} then ${await y(page)}, ${asked} asked`);
  await context.close();
});

/* ---- 6. the switch */
await part(6, async () => {
  repsMode.rows = null;
  gamesMode.on = true;
  const { context, page } = await open({}, "/history?view=daily");
  await sleep(700);
  const top = () => page.evaluate(() => { const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; }; return { switch: r(".log-halves"), number: r(".log-wheels"), line: r(".log-line") }; });
  const was = await top();
  await page.evaluate(() => { document.querySelector(".log-wheels").dataset.same = ""; });
  await page.getByRole("radio", { name: "Games" }).click();
  await page.waitForSelector(".log-sleeve", { timeout: 20_000 });
  await sleep(500);
  ok("the switch puts the side in the address", new URL(page.url()).searchParams.get("view") === "games", page.url());
  ok("the number rolls over where it stands: nothing over the list has moved, and it is the same number", JSON.stringify(await top()) === JSON.stringify(was) && (await page.locator(".log-wheels[data-same]").count()) === 1, JSON.stringify([was, await top()]));
  const many = await page.evaluate(() => [Number(document.querySelector(".log-wheels").textContent), document.querySelectorAll(".log-line .line > i[data-up]").length, document.querySelector(".log-said").textContent, [...document.querySelectorAll("a.log-row .log-n small")].length]);
  ok("and it is how many of them they won, with a bar for every one they played", many[0] > 3 && many[1] > many[0] && many[2] === `won of ${many[1]} games` && many[3] === many[0], JSON.stringify(many));
  await page.goto(`${BASE}/history`, { waitUntil: "domcontentloaded" });
  ok("and it is kept on this phone", await page.waitForSelector(".log-sleeve", { timeout: 40_000 }).then(() => true, () => false));
  await sleep(700);
  const list = () => page.evaluate(() => ({ rows: document.querySelectorAll("a.log-row").length, first: (() => { const a = document.querySelector("a.log-row"); return `${a.querySelector(".log-n")?.firstChild?.textContent} ${[...a.querySelectorAll(".log-words > small")].at(-1).textContent.split(",")[0]}`; })() }));
  const all = await list();
  ok("the games are one list: every one they have played, each in the sleeve of its own", all.rows === many[1] && (await page.locator("a.log-row .log-sleeve .log-mark").count()) === all.rows, JSON.stringify(all));
  const to = await finger(context, page), b = await page.locator(".log-line").boundingBox();
  await to("Start", b.x + b.width * 0.4, b.y + 60); await sleep(140); await to("End"); await sleep(500);
  const at = await page.evaluate(() => ({ n: document.querySelector(".log-wheels").textContent, says: document.querySelector(".log-said p").textContent, back: document.querySelector(".log-now")?.textContent }));
  const from = await list();
  ok("and a thumb on their line takes the list with it, as on the other side", from.rows < all.rows && from.first === `${at.n} ${at.says.split(",")[0]}` && at.back === `${many[0]} won`, JSON.stringify([at, from]));
  gamesMode.on = false;
  await context.close();
});

/* ---- 7. New Year */
await part(7, async () => {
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
    /* the line is what says the page is up: a slow server is asked again, as `open` does */
    for (let i = 0; i < 4; i++) { await page.goto(`${BASE}/history?view=${side}`, { waitUntil: "domcontentloaded" }).catch(() => {}); if (await page.locator("a.log-row, .log-line[role=slider]").first().waitFor({ timeout: 25_000 }).then(() => true, () => false)) break; }
    await page.evaluate(() => document.fonts.ready);
    await sleep(600);
    /* Daily's rows are in the sheet of a day that is pressed: last year's, so the way back along the months first */
    if (side === "daily") { await page.getByRole("button", { name: "Previous month" }).click(); await sleep(300); await page.locator(OPEN).first().click(); await page.locator("[data-look=log-day] a.log-row").first().waitFor({ timeout: 9000 }); await sleep(500); }
    await longDays(page);
    const days = await page.evaluate(() => [...document.querySelectorAll("a[data-rep] .log-words")].map((w) => [w, [...w.querySelectorAll("small")].at(-1)]).map(([w, s]) => { const over = w.closest(".log-part")?.querySelector("h3") ?? w.closest("[data-look=log-day]")?.querySelector("h2"); return { says: s?.textContent ?? "", over: over?.textContent ?? "", cut: !!s && (s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1) || (!!over && over.scrollWidth > over.clientWidth + 1) }; }));
    /* or the month that stands over it does; on Daily that is the title of the day's sheet, which is where a row's day is said */
    const wrong = days.filter((d) => d.cut || !/\b20\d\d\b/.test(`${d.says} ${d.over}`));
    ok(`${side}${side === "daily" ? `, the ${plan === "free" ? "free plan" : "whole of it"},` : ""} at ${w} on 2 January: each of ${days.length} wears its year, and no day is cut`, days.length >= (side === "daily" ? 1 : 6) && !wrong.length, JSON.stringify(wrong.map((d) => d.says)));
    await context.close();
  }
  repsMode.rows = null;
  gamesMode.on = false;
});

/* ---- 8. it opens as itself */
await part(8, async () => {
  repsMode.rows = MANY;
  const { context, page } = await open({ w: 393, h: 852, plan: () => resetPlan("code") });
  let hold = 900, fails = false;
  await context.route((u) => u.host === "supabase.local" && u.pathname.endsWith("/reps") && /[?&]id=eq\./.test(decodeURIComponent(u.search)), async (r) => { await sleep(hold); return fails ? r.abort() : r.fallback(); });
  /** The first frame of it, and every one until its words are there. */
  const film = () => page.evaluate(() => {
    const out = (window.__film = []);
    const at = (e) => { const r = e?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.top + scrollY)] : null; };
    const look = () => {
      /* from the frame the Log has gone: the address can be a moment ahead of the page */
      if (/^\/rep\//.test(location.pathname) && !document.querySelector(".log-page")) { const q = (s) => document.querySelector(`main ${s}`); out.push({ t: performance.now(), title: q("h1")?.innerText.replace(/\s+/g, " "), number: q(".huge")?.innerText ?? null, where: [at(q("h1")), at(q(".huge")), at(q(".tr-disc"))], groove: !!q(".tr-disc rect"), stars: q(".stars") ? getComputedStyle(q(".stars")).visibility : null, words: !!document.querySelector('[data-stored=""]') }); }
      if (out.length < 400 && !out.at(-1)?.words) requestAnimationFrame(look);
    };
    look();
  });
  /* the row of the i-th day of the month that is up: Daily's rows are in the sheet of the day that is pressed */
  const press = async (i) => { await page.locator(OPEN).nth(i).click(); const row = page.locator("[data-look=log-day] a[data-rep]").first(); await row.waitFor({ timeout: 9000 }); await sleep(500); const said = { title: (await row.locator(".log-title").innerText()).replace(/\u2060/g, "").replace(/\s+/g, " "), n: await row.locator(".log-n").innerText() }; await film(); await row.click(); return said; };
  await sleep(600);
  const said = await press(2);
  await page.waitForSelector('[data-stored=""]', { timeout: 20_000 }); await sleep(500);
  const all = await page.evaluate(() => window.__film), [first, last] = [all[0], all.at(-1)];
  /* the record on a recording's own page is drawn with its bars since 28 Dec (components/result/TakeRecord.tsx): those are what is there in the first frame */
  ok("in its first frame it is called what the row called it, with its number and its record", first.title === said.title && first.number === said.n && first.groove, JSON.stringify([said, first]));
  ok("and it was not waited for: its words came later", !first.words && last.words && last.t - first.t > 500, `${Math.round(last.t - first.t)} ms`);
  ok("nothing of that moves when they do", all.every((f) => f.title === first.title && f.number === first.number && f.where.every((w, i) => !w || !last.where[i] || (Math.abs(w[1] - last.where[i][1]) <= 1 && (f.t - first.t < 420 || Math.abs(w[0] - last.where[i][0]) <= 1)))), JSON.stringify([first.where, last.where]));
  ok("and it says nothing yet that its words could take back", first.stars === "hidden" && last.stars === "visible", `${first.stars} then ${last.stars}`);
  /* and one that does not come */
  await page.goBack(); await page.locator(SPOKEN).first().waitFor({ timeout: 20_000 }); await sleep(900);
  /* the sheet of the day it was opened from may be up still: it is put away, so the next day can be pressed */
  if (await page.locator("[data-look=log-day]").count()) { await page.keyboard.press("Escape"); await sleep(600); }
  fails = true; hold = 60;
  const lost = await press(3);
  /* it is asked for four times in seven seconds first, and a busy machine takes as long again to open the page */
  await page.waitForFunction(() => /didn.t load|try again/i.test(document.querySelector("main")?.innerText ?? ""), null, { timeout: 60_000 }).catch(() => {});
  const is = await page.evaluate(() => document.querySelector("main").innerText.replace(/\s+/g, " "));
  ok("one whose words do not come says so, and that it is safe", /didn.t load/i.test(is) && /safe/i.test(is) && /Try again/.test(is), `${lost.title}: ${is.slice(0, 160)}`);
  repsMode.rows = null;
  await context.close();
});

/* ---- 9. one that waits */
await part(9, async () => {
  repsMode.rows = lifeRows(12);
  const { context, page, said } = await phone(browser, {});
  resetPlan("code");
  let sends = false;
  await context.route("**/api/analyze", (r) => {
    if (!sends) return r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"check"}' });
    extraReps.push({ ...base, id: "rep-live", client_id: "rep-live", created_at: new Date().toISOString(), ethos_index: 777 });
    return r.fulfill(json({ ...analyzeBody, repId: "rep-live", ethosIndex: 777 }));
  });
  /* and whether it waits on their yes is a question the server never answers: on a poor signal it is there all the same */
  await context.route("**/api/ai-consent*", () => new Promise(() => {}));
  await seeded(page, waiting);
  ok("one that waits is there before a server has said a word about it", await wake(page, "/history?view=daily", said, "[data-log-waiting]"));
  await page.waitForFunction(() => document.querySelector("[data-log-waiting]")?.dataset.state === "send", null, { timeout: 20_000 }).catch(() => {});
  const box = await page.evaluate(() => { const el = document.querySelector("[data-log-waiting]"), keys = [...el.querySelectorAll(".key")]; return { first: el.getBoundingClientRect().bottom <= document.querySelector(".log-number").getBoundingClientRect().top, says: el.innerText.replace(/\s+/g, " ").trim(), keys: keys.map((k) => k.textContent), red: /delete/i.test(el.innerText) }; });
  ok("one that waits is over the number, with one key, and nothing that deletes it", box.first && /^Your \d+:\d\d is safe/.test(box.says) && box.keys.join() === "Send it" && !box.red, JSON.stringify(box));
  await sleep(500);
  await page.locator("[data-log-waiting] .on-its-way-press").click();
  await page.locator("[data-look=log-waiting]").waitFor({ timeout: 9000 });
  await sleep(700);
  await page.getByRole("button", { name: "Delete this recording" }).click();
  await page.locator("[role=alertdialog], [role=dialog]").nth(1).waitFor({ timeout: 9000 }).catch(() => {});
  /* a red key takes no press in its first second, where the one that asked for it was (components/press/second-tap.ts) */
  await sleep(1150);
  ok("on its sheet it is asked first, and it is there still", (await page.getByRole("button", { name: "Delete it" }).count()) === 1 && (await page.locator("[data-log-waiting]").count()) === 1);
  await page.getByRole("button", { name: "Delete it" }).click();
  await page.waitForFunction(() => !document.querySelector("[data-log-waiting]") && !document.querySelector("[role=dialog]"), null, { timeout: 9000 }).catch(() => {});
  await page.locator(".toast .key").waitFor({ timeout: 9000 }).catch(() => {});
  ok("a yes takes it off the page, and it is offered back", (await page.locator("[data-log-waiting]").count()) === 0 && /Undo/.test(await page.locator(".toast").first().innerText().catch(() => "")));
  await sleep(600);
  await page.locator(".toast .key").click();
  ok("Undo brings it back", await page.locator("[data-log-waiting]").waitFor({ timeout: 9000 }).then(() => true, () => false));
  /* it goes while they are looking at another one */
  sends = true;
  await sleep(700);
  const to = await finger(context, page), b = await page.locator(".log-line").boundingBox();
  await to("Start", b.x + 30, b.y + 60); await sleep(140); await to("End"); await sleep(400);
  const was = await page.locator(".log-now").count();
  /* the signal comes back: the one that is kept was made in a while from now, so that nothing would send it, and now it is made a minute ago */
  await page.evaluate(async () => {
    const db = await new Promise((ok) => { const r = indexedDB.open("ethos-outbox", 1); r.onsuccess = () => ok(r.result); });
    const store = db.transaction("reps", "readwrite").objectStore("reps");
    await new Promise((ok) => { store.getAll().onsuccess = (e) => { for (const { lastTriedAt, ...rep } of e.target.result) store.put({ ...rep, createdAt: Date.now() - 60_000 }); store.transaction.oncomplete = ok; }; });
    db.close();
    window.dispatchEvent(new Event("online"));
  });
  await page.locator(".log-cell[data-today] button.log-day[data-spoken]").waitFor({ timeout: 20_000 }).catch(() => {});
  await sleep(1200);
  const in_ = await page.evaluate(() => ({ n: document.querySelector(".log-wheels").textContent, lit: !!document.querySelector(".log-line[data-on]"), today: document.querySelector(".log-cell[data-today] button.log-day[data-spoken] b")?.textContent ?? null, box: !!document.querySelector("[data-log-waiting]"), bars: document.querySelectorAll(".log-line .line > i[data-up]").length }));
  ok("it lands: the number is the new one, whichever they were on, and today is a day of the month with its score", was === 1 && in_.n === "777" && !in_.lit && in_.today === "777" && !in_.box && in_.bars === 13, JSON.stringify(in_));
  ok("and nothing threw", !quietly(said).some((s) => /THREW/.test(s)), said.join(" | "));
  await context.close();
  /* one they send themselves has the recorder's whole wait and show (lib/late-show.ts): and with nothing else on the Log, it is the page, with that one key */
  extraReps.length = 0;
  repsMode.rows = [];
  const only = await phone(browser, {});
  await only.context.route("**/api/analyze", (r) => r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"check"}' }));
  await seeded(only.page, waiting);
  await wake(only.page, "/history?view=daily", only.said, "[data-log-waiting]");
  await only.page.getByRole("button", { name: "Send it" }).waitFor({ timeout: 20_000 }).catch(() => {});
  const lone = await only.page.evaluate(() => ({ title: document.querySelector(".log-empty h2")?.textContent, keys: [...document.querySelectorAll("main .key")].map((k) => k.textContent), box: document.querySelector("[data-log-waiting]").innerText.replace(/\s+/g, " ").trim() }));
  ok("the only one there is, waiting, is the page: what it needs, that it is safe, and one key", lone.title === "One press from your first score" && lone.keys.join() === "Send it" && /^Your 1:02 is safe/.test(lone.box), JSON.stringify(lone));
  await sleep(500);
  await only.page.getByRole("button", { name: "Send it" }).click();
  ok("and sent by hand, it goes to the recorder, to wait for it there", await only.page.waitForURL((u) => u.pathname === "/rep" && u.searchParams.has("send"), { timeout: 30_000 }).then(() => true, () => false), only.page.url());
  await only.context.close();
  repsMode.rows = null;
});

/* ---- 10. the first screen ends on a whole row */
/*
 * The tabs cut the month's first row through its keys at the sizes of most iPhones (DESIGN.md, section 2). The line gives
 * way for it now (the foot of app/look/log.css), on a phone of any height; this is some of them, as an app and in a browser.
 */
await part(10, async () => {
  repsMode.rows = MANY;
  const { context, page } = await open({ scale: 1, plan: () => resetPlan("free") });
  for (const [w, h] of [[393, 852], [390, 844], [375, 812], [402, 874], [414, 896], [430, 932], [440, 956], [360, 800], [412, 915], [375, 667], [393, 659], [390, 664], [360, 640], [320, 568]]) {
    await dress(page, [w, h], "light");
    await sleep(250);
    const at = await page.evaluate(() => {
      const tabs = document.querySelector("nav.tabs").getBoundingClientRect().top, box = (e) => { const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
      /* everything somebody reads or presses, the lip of a key with it: whole over the tabs, or all of it under them */
      const cut = [...document.querySelectorAll(".log-page :is(.log-date, .log-day, .log-cal-week, .log-cal-nav, .log-sum .pane, .log-foot, .log-title)")].filter((e) => e.offsetParent).map((e) => ({ is: `${e.className} ${e.textContent.trim().slice(0, 12)}`, ...box(e) })).filter((b) => b.top < tabs - 1 && b.bottom + 3 > tabs);
      const last = Math.max(...[...document.querySelectorAll(".log-page :is(.log-day, .log-sum .pane)")].filter((e) => e.offsetParent).map((e) => box(e).bottom + 3).filter((b) => b <= tabs));
      const [first, end] = [...document.querySelectorAll(".log-ends > span")].map(box), means = box(document.querySelector(".log-meant > span"));
      return { cut: cut.map((c) => c.is), air: Math.round(tabs - last), tall: Math.round(document.querySelector(".log-line").getBoundingClientRect().height), clear: Math.round(Math.min(means.left - first.right, end.left - means.right)), wide: document.documentElement.scrollWidth > innerWidth };
    });
    ok(`${w}x${h}: the first screen ends on a whole row, ${at.air} over the tabs, with a line of ${at.tall}, and what the dashes mean is ${at.clear} clear of the days`, !at.cut.length && at.air >= 4 && at.air <= 28 && at.tall >= 76 && at.clear >= 8 && !at.wide, JSON.stringify(at));
  }
  await context.close();
  repsMode.rows = null;
});

/* ---- 11. the first days of a month */
await part(11, async () => {
  /* what is on the page the frame it wakes, with nothing read yet, and what is there once it has been */
  const seen = (page) => page.evaluate(() => { const y = (e) => Math.round(e.getBoundingClientRect().top), cells = [...document.querySelectorAll(".log-cell")].filter((c) => c.querySelector(".log-date")); return { month: document.querySelector(".log-cal-nav h2").textContent, stand: [".log-line", ".log-sum", ".log-cal-nav h2", ".log-cal-week"].map((s) => y(document.querySelector(s))), weeks: [...new Set(cells.map(y))], days: cells.map((c) => c.querySelector(".log-date").textContent), keys: cells.filter((c) => c.querySelector("[data-spoken]")).length, ahead: cells.filter((c) => c.hasAttribute("data-ahead")).length, talk: cells.findIndex((c) => c.querySelector("[data-talk]")) }; });
  for (const [m, d, weeks, keys] of [[0, 1, 3, 18], [0, 5, 4, 22], [0, 14, 5, 31], [0, 15, 3, 14], [2, 1, 3, 14]]) {
    const now = new Date(Date.UTC(2027, m, d - 1, 22));
    /* sixty days in a row, the last of them yesterday */
    repsMode.rows = Array.from({ length: 60 }, (_, i) => ({ ...base, id: `day-${i}`, client_id: `day-${i}`, created_at: new Date(now.getTime() - (60 - i) * 86_400_000).toISOString(), ethos_index: 600 + ((i * 37) % 90) }));
    const { context, page, said } = await phone(browser, { scale: 1 });
    resetPlan("code");
    await page.clock.setFixedTime(now);
    let hold = true;
    await context.route("http://supabase.local/rest/v1/reps*", async (r) => { while (hold) await sleep(60); return supabaseRoute(r).catch(() => {}); });
    /* not `wake`: that waits nine seconds for what is being read, and after ten the page says that it did not come */
    for (let go = 0; go < 4; go++) {
      await page.goto(`${BASE}/history?view=daily`, { waitUntil: "domcontentloaded" }).catch(() => {});
      if (await page.locator(".log-cal[aria-hidden] h2").waitFor({ state: "attached", timeout: 12_000 }).then(() => true, () => false)) break;
    }
    await page.evaluate(() => document.fonts.ready);
    await sleep(400);
    const read = await seen(page);
    hold = false;
    await page.locator(SPOKEN).first().waitFor({ timeout: 30_000 }).catch(() => {});
    await sleep(900);
    const there = await seen(page), name = `${d} ${there.month}`;
    ok(`${name}: ${there.weeks.length} weeks with ${there.keys} of their days in them, today the one orange key, and no week that is all still to come`, there.weeks.length === weeks && there.keys === keys && there.talk === there.days.length - there.ahead - 1 && there.ahead < 7, JSON.stringify(there));
    ok(`${name}: and it is all where it was while it was read`, JSON.stringify([read.stand, read.weeks, read.days]) === JSON.stringify([there.stand, there.weeks, there.days]), JSON.stringify([read, there]));
    await context.close();
  }
  repsMode.rows = null;
});

console.log(`\n${passed}/${passed + failed} passed`);
await browser.close();
process.exitCode = failed ? 1 : 0;
