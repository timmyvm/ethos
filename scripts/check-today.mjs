/**
 * Today under a finger, in a browser (components/home/Today.tsx). How it looks is
 * scripts/look-today.mjs, what its words are is lib/home.test.ts, and what a press
 * feels like is scripts/check-press.mjs. This is what the page promises:
 *
 *   fits      nothing scrolls and nothing is under the fold on any iPhone there has
 *             been a build for, with and without its insets, on the first day and after
 *             a year; the words are never cut, and nothing lies over anything
 *   still     the record does not move or change size when the topic changes, whatever
 *             it is, or when something else takes the row; and the topic comes in two
 *             sizes, not in as many as there are topics. Every one there is fits whole,
 *             and only the odd long one is small
 *   talk      pressing the record opens the next practice of the lesson they are on
 *   turn      a finger that goes across it turns it, and starts nothing and swipes nowhere
 *   swap      another topic keeps the lesson, and is never the one they talked about last
 *   lessons   the row opens them; so do /lessons and /path; nothing is locked; Escape
 *             gives the keyboard back what it had
 *   gold      what is behind the record opens the shelf
 *   first     a fresh open has the record in its first frame, before anything is read
 *   days      the days in a row say whether today is one of them, and are the way to You
 *   held      a recording that has not been sent has a key that sends it, stays down while
 *             it goes, and says its score on a strip that stands; its words lead to the Log
 *   lost      one that nobody was heard in is offered again, on what it was about
 *   left      one they left part way is a row that scores it
 *   boss      has the row once on the day it opens
 *
 *   node scripts/check-today.mjs [name...]
 */
import { readFileSync } from "node:fs";
import { LAUNCH, phone, playwright, sleep } from "./phone.mjs";
import { analyzeBody, json, lifeRows, repsMode } from "./look-fixtures.mjs";
import { BASE, BUSY, REST, arrive, awake, forgetChunks, kept, lastMonday, never, older, quietly, refuse, seeded, settle, waiting } from "./today-kit.mjs";

const want = process.argv.slice(2);
const { chromium } = await playwright();
let browser = await chromium.launch(LAUNCH);
/* a machine short of memory shuts one down between pages */
const alive = async () => { if (!browser.isConnected()) browser = await chromium.launch(LAUNCH); return browser; };
let passed = 0, failed = 0, name = "";
/* what one phone has said so far: printed once it is through, so a page taken again is not counted twice */
let heard = [];
const ok = (what, pass, detail = "") => heard.push([what, !!pass, detail]);

/** every topic there is to talk about, as it is printed */
const TOPICS = [...readFileSync(new URL("../lib/topics.ts", import.meta.url), "utf8").matchAll(/prompt:\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`).replace(/'/g, "’"));
/** a topic is this big or bigger: 20 and 17 are its own steps (components/home/Today.tsx STEPS), and what is under them is for the longest two */
const floor = (wide) => (wide < 350 ? 15 : 17);

const DISC = "button.rc-disc", ROW = "[data-look='today-row']", SWAP = "[aria-label='Another topic']", SHEET = "[data-look=lessons]";
const talk = (page) => page.getAttribute(".rc-deck", "data-talk");
const topic = (page) => page.textContent("h1");
const box = (page, sel) => page.locator(sel).first().boundingBox();
const query = (href) => Object.fromEntries(new URL(href, "http://x").searchParams);
const asks = (href, for_) => JSON.stringify(Object.entries(query(href)).sort()) === JSON.stringify(Object.entries(for_).sort());

/** One phone on Today, however many times the server needs. `how` says what is on the record, and what comes back. */
async function on(how, run) {
  for (let go = 0; ; go++) {
    heard = [];
    repsMode.rows = lifeRows(how.life ?? 12, how.spoke, how.clock?.getTime());
    const { context, page, said } = await phone(await alive(), { scale: 1, ...how.phone });
    let bad = null;
    try {
      await settle(context);
      for (const [glob, answer] of Object.entries(how.routes ?? {})) await context.route(glob, answer);
      if (how.clock) await page.clock.install({ time: how.clock });
      if (how.seed) await seeded(page, how.seed);
      await arrive(page, how.path ?? "/", said);
      await awake(page);
      await sleep(600);
      await run(page, context, said);
    } catch (e) { bad = e.message.split("\n")[0]; }
    await context.close().catch(() => {});
    const complaints = quietly(said);
    if (go < 3 && (complaints.some((x) => BUSY.test(x)) || (bad && BUSY.test(bad)))) { forgetChunks(); await sleep(4000); continue; }
    if (bad) ok("got to the end", false, bad);
    const threw = complaints.find((x) => /THREW|SAID/.test(x));
    if (threw) ok("nothing thrown", false, threw);
    for (const [what, pass, detail] of heard) { if (pass) passed++; else failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}: ${what}${detail && !pass ? `  (${String(detail).slice(0, 260)})` : ""}`); }
    return;
  }
}

/** where everything on the page is, and whether any of it is cut or lies over something else */
const layout = (page) => page.evaluate(() => {
  const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x * 2) / 2, y: Math.round(b.y * 2) / 2, w: Math.round(b.width * 2) / 2, b: Math.round(b.bottom * 2) / 2, r: Math.round(b.right * 2) / 2 }; };
  const nav = [...document.querySelectorAll("nav")].map((n) => n.getBoundingClientRect()).filter((b) => b.height > 30 && b.top > innerHeight / 2).at(-1);
  const h1 = document.querySelector("h1"), topic = document.querySelector(".today-topic");
  const cut = [...document.querySelectorAll(".today h1, .today-top p, .today-days > *, .today-ask .tip, .up-next b, .up-next small")].filter((e) => e.getClientRects().length && !e.classList.contains("sr-only") && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" || e.getBoundingClientRect().right > innerWidth)).map((e) => e.textContent.slice(0, 40));
  return {
    wide: innerWidth, up: [...document.querySelectorAll(".today-top > p:first-child .inline-block")].slice(0, 1).every((x) => x.getBoundingClientRect().bottom <= x.closest("p").getBoundingClientRect().bottom + 1), over: { w: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight - innerHeight }, top: r(".today-top"), h1: r("h1"), size: parseFloat(getComputedStyle(h1).fontSize), room: topic.clientHeight, tall: h1.offsetHeight,
    days: r(".today-days"), disc: r("button.rc-disc"), him: r(".rc-him"), row: r("[data-look='today-row']"), lines: Math.round(document.querySelector(".up-next small").getBoundingClientRect().height / parseFloat(getComputedStyle(document.querySelector(".up-next small")).lineHeight)), swap: r("[aria-label='Another topic']"), word: parseFloat(getComputedStyle(document.querySelector(".rc-label > span")).fontSize), nav: nav?.top ?? innerHeight, cut,
  };
});
const fitting = (l) => [
  l.over.w > 0 && `${l.over.w} wide of the phone`, l.over.h > 0 && `scrolls ${l.over.h}`, l.cut.length && `cut: ${l.cut.join(" | ")}`, l.tall > l.room + 1 && "the topic is taller than its room",
  l.row.b > l.nav + 0.5 && `the row ends at ${l.row.b}, the tabs start at ${l.nav}`, l.disc.b + 11 > l.row.y + 5 && `the record is ${Math.round(l.disc.b + 12 - l.row.y)} into the row`, l.him && l.him.y < l.h1.b - 8 && `he is over the topic by ${Math.round(l.h1.b - l.him.y)}`,
  !l.up && "how far up it is has no room",
  l.lines > 1 && l.wide >= 360 && "the row's line does not fit on one line",
  l.h1.r > l.swap.x && l.h1.y < l.swap.b && "the topic is under the swap key", l.disc.x < 0 && "the record is off the side", l.size < floor(l.wide) - 2 && `the topic is ${l.size} px`, l.word < 19 && `the word on the label is ${l.word} px, and white on orange needs 19`,
].filter(Boolean);

/* 320x692 and 349x755 are a 390 iPhone with its text turned up two steps and one (lib/text-size.ts lays it out as a narrower phone) */
const SIZES = [[320, 568, 0], [320, 692, 2], [349, 755, 2], [360, 640, 0], [375, 667, 1], [375, 812, 2], [390, 844, 2], [393, 852, 2], [402, 874, 2], [430, 932, 2], [440, 956, 2]];
const CHECKS = {
  async fits() {
    /* nineteen is the longest line the row says every day: "Restarts, 1 of 9. See all 15 lessons" */
    /* and thirteen hundred is years of days beside a number that is a long way up */
    for (const [w, h, inset] of SIZES) for (const life of w < 380 ? [0, 19, 311, 1300] : [0, 311]) {
      await on({ life, phone: { w, h, insets: inset === 2 } }, async (page) => {
        const l = await layout(page);
        const wrong = fitting(l);
        ok(`${w}x${h}, ${life} recordings: one screen, and nothing over anything`, !wrong.length, wrong.join("; ") || `record ${l.disc.w}, topic ${l.size}`);
        ok(`${w}x${h}, ${life} recordings: the record has the room`, l.disc.w >= Math.min(w * 0.68, h * 0.4), `${l.disc.w} of ${w}`);
      });
    }
  },
  async still() {
    /* and once with less motion: a size read inside a 1ms transition is the size before it, and the topic fell to its floor */
    for (const [w, h, reduce] of [[320, 568], [375, 667], [393, 852], [393, 852, true]]) await on({ phone: { w, h, reduce } }, async (page) => {
      const at = `${w}x${h}${reduce ? ", less motion" : ""}`;
      const first = await layout(page);
      const moved = [], wrong = [], seen = new Set(), sizes = [];
      for (let i = 0; i < 40; i++) {
        await page.click(SWAP);
        await sleep(40);
        const l = await layout(page);
        seen.add(await topic(page));
        if (JSON.stringify(l.disc) !== JSON.stringify(first.disc)) moved.push(await topic(page));
        wrong.push(...fitting(l));
        sizes.push(l.size);
      }
      const common = [...new Set(sizes)].sort((a, b) => b - a);
      ok(`${at}: the topics are two sizes, but for the odd long one`, common.length <= 4 && sizes.filter((s) => s >= common[1]).length >= 34, sizes.join());
      ok(`${at}: the record is where it was after forty other topics`, !moved.length && seen.size > 35, moved[0] ?? `${seen.size} different ones`);
      ok(`${at}: every one of them fits`, !wrong.length, wrong[0]);
      ok(`${at}: the row's line is one line`, first.lines === 1 || w < 360, `${first.lines}`);
      /* and all of them, not the forty that came up: put in one after another, and the page sizes each as it does when it changes or its room does */
      const all = await page.evaluate(async (topics) => {
        const h1 = document.querySelector(".today-topic > h1"), room = h1.parentElement, got = [];
        /* less motion makes this nudge a transition of 1ms as well, and the page would be sizing the topic after the one it is asked about */
        room.style.setProperty("transition", "none", "important");
        for (const [i, t] of topics.entries()) {
          h1.textContent = t; room.style.paddingRight = i % 2 ? "0" : "0.05px";
          await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
          got.push({ t, size: parseFloat(getComputedStyle(h1).fontSize), whole: h1.offsetHeight <= room.clientHeight + 1 && h1.scrollWidth <= h1.clientWidth });
        }
        return got;
      }, TOPICS);
      const cut = all.filter((x) => !x.whole), little = all.filter((x) => x.size < floor(w));
      ok(`${at}: every one of the ${all.length} there are is whole`, all.length > 300 && !cut.length, cut.slice(0, 3).map((x) => x.t).join(" | "));
      ok(`${at}: and ${floor(w)} px or bigger, but for the longest two`, little.length <= 2 && all.every((x) => x.size >= 13), little.map((x) => `${x.size}: ${x.t}`).join(" | "));
    });
  },
  async talk() {
    await on({}, async (page) => {
      const href = await talk(page);
      ok("the address is the next practice of the lesson they are on", asks(href, { lesson: "inside-or-after", q: "1", ready: "1", back: "/" }), href);
      ok("the record is named by what pressing it does", (await page.getAttribute(DISC, "aria-label")) === `Talk for a minute about: ${await topic(page)}`, await page.getAttribute(DISC, "aria-label"));
      const b = await box(page, DISC);
      await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.8);
      await page.mouse.down();
      await sleep(80);
      const down = await box(page, DISC);
      ok("it goes down under a finger, by its lip", Math.round(down.y - b.y) === 12, `${Math.round(down.y - b.y)}`);
      await page.mouse.up();
      await sleep(60);
      ok("and stays down while the recorder comes", await page.evaluate(() => { const d = document.querySelector("button.rc-disc"); return !d || d.hasAttribute("data-low") || d.getAttribute("aria-busy") === "true"; }));
      await page.waitForURL((u) => u.pathname === "/rep", { timeout: 60000 });
      const at = new URL(page.url());
      ok("it opens the recorder there", at.pathname + at.search === href, at.pathname + at.search);
    });
    await on({ life: 12 }, async (page) => {
      await page.focus(DISC);
      await page.keyboard.press("Enter");
      await page.waitForURL((u) => u.pathname === "/rep", { timeout: 60000 });
      ok("so does Enter on it", true);
    });
    /* until they have talked, it is what they picked at the end of the first run (scripts/phone.mjs: the easy one, half a minute) */
    await on({ life: 0 }, async (page) => {
      ok("somebody's first ever is the one they picked, for as long as they picked, and says it is their first", asks(await talk(page), { lesson: "the-cold-open", q: "1", topic: "t95", goal: "30", first: "1", back: "/" }), await talk(page));
      ok("and what stands over it says how long that is", (await page.textContent(".today-ask .tip")) === "Take 30 seconds to", await page.textContent(".today-ask .tip"));
    });
    await on({ life: 0, phone: { set: { "ethos.onboarding": "" } } }, async (page) => ok("with nothing picked it is the first practice there is, and says so too", asks(await talk(page), { lesson: "the-cold-open", q: "1", ready: "1", first: "1", back: "/" }), await talk(page)));
  },
  async turn() {
    await on({ life: 38 }, async (page) => {
      const b = await box(page, DISC);
      const at = (deg, r = 0.42) => [b.x + b.width / 2 + b.width * r * Math.cos((deg * Math.PI) / 180), b.y + b.height / 2 + b.height * r * Math.sin((deg * Math.PI) / 180)];
      await page.mouse.move(...at(160));
      await page.mouse.down();
      for (let d = 160; d >= 20; d -= 7) { await page.mouse.move(...at(d)); await sleep(12); }
      const mid = await page.evaluate(() => ({ turning: document.querySelector("button.rc-disc").hasAttribute("data-turning"), deg: document.querySelector(".rc-spin").style.transform, top: document.querySelector("button.rc-disc").getBoundingClientRect().top }));
      ok("a finger going round it turns it", mid.turning && /rotate\(-?\d/.test(mid.deg), mid.deg);
      ok("and it has come back up, so letting go starts nothing", Math.abs(mid.top - b.y) < 1);
      await page.mouse.up();
      await sleep(900);
      ok("letting go starts nothing", new URL(page.url()).pathname === "/");
      await page.mouse.move(b.x + 20, b.y + b.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width - 20, b.y + b.height / 2, { steps: 14 });
      await page.mouse.up();
      await sleep(1200);
      ok("a finger straight across it goes to no other tab", new URL(page.url()).pathname === "/");
    });
  },
  async swap() {
    await on({}, async (page) => {
      const own = query(await talk(page));
      const last = repsMode.rows.at(-1).lesson_id;
      const seen = [];
      for (let i = 0; i < 30; i++) { await page.click(SWAP); await sleep(30); seen.push([await topic(page), query(await talk(page))]); }
      ok("another topic keeps the lesson and its practice, and says which topic", seen.every(([, q]) => q.lesson === own.lesson && q.q === own.q && /^t\d+$/.test(q.topic)), JSON.stringify(seen[0]?.[1]));
      ok("thirty of them are thirty", new Set(seen.map(([t]) => t)).size === 30, String(new Set(seen.map(([t]) => t)).size));
      ok("and never the one they talked about last", last === "lesson:the-landing:3" && seen.every(([t]) => !/something you changed your mind/i.test(t)), last);
      const mine = await topic(page);
      await page.click("nav a[href='/games']");
      await page.waitForURL((u) => u.pathname === "/games", { timeout: 60000 });
      await sleep(400);
      await page.click("nav a[href='/']");
      await page.waitForSelector("h1", { timeout: 60000 });
      await page.waitForFunction((t) => document.querySelector("h1")?.textContent === t, mine, { timeout: 8000 }).catch(() => {});
      ok("it is still theirs when they come back along the tabs", (await topic(page)) === mine, `${mine} / ${await topic(page)}`);
    });
  },
  async lessons() {
    await on({}, async (page) => {
      const named = await page.locator(ROW).innerText();
      await page.focus(ROW);
      await page.keyboard.press("Enter");
      await page.waitForSelector(SHEET);
      await sleep(500);
      const tabs = await page.locator("[role=tab]").evaluateAll((els) => els.map((e) => `${e.getAttribute("aria-label")}${e.getAttribute("aria-selected") === "true" ? "*" : ""}`));
      ok("the row says that there are fifteen, and opens them on the skill they are on", /^Pause between sentences\s+Pausing, 3 of 9\. See all 15 lessons$/.test(named) && tabs.join() === "Fillers, 9 of 9,Pausing, 3 of 9*,Restarts, 0 of 9,Pace, 0 of 9,Variety, 0 of 9", tabs.join());
      const links = await page.locator("a[data-lesson]").evaluateAll((els) => els.map((e) => [e.dataset.lesson, e.getAttribute("href"), e.closest("[inert]") ? "" : e.innerText.replace(/\s+/g, " ")]));
      const head = await page.evaluate((sel) => { const s = document.querySelector(sel); const next = [...s.querySelectorAll(".today-next")].find((e) => !e.closest("[inert]")); const title = next?.previousElementSibling; const line = (el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getClientRects()[0]; return b.bottom; }; return { title: s.querySelector("h2").textContent, cross: !!s.querySelector("[data-look=sheet-done]"), fact: [...s.querySelectorAll(".today-marks")].find((e) => !e.closest("[inert]")).textContent, off: next && Math.abs(line(next) - line(title)) }; }, SHEET);
      ok("it has its name and its cross, and says what is there", head.title === "Pick a lesson" && head.cross && /^\d+ clean pauses? in your 3 recordings here\.$/.test(head.fact), JSON.stringify(head));
      ok("next is on the lesson's own line", head.off !== undefined && head.off < 4, `${head.off}`);
      ok("all fifteen are there and every one opens", links.length === 15 && links.every(([id, href]) => query(href).lesson === id));
      ok("each says which of its three are done", links.filter(([, , t]) => t).map(([, , t]) => /All 3 done|Not started|\d of 3 done/.test(t)).join() === "true,true,true", links.find(([, , t]) => t)?.[2]);
      const tall = await box(page, SHEET), marks = () => page.evaluate((sel) => [...document.querySelectorAll(`${sel} .today-marks`)].find((e) => !e.closest("[inert]")).textContent, SHEET);
      await page.click("#skill-fillers");
      await sleep(200);
      ok("each skill counts what is its own: Fillers the fillers", /^\d+ (um|filler)s? in your 9 recordings here\.$/.test(await marks()), await marks());
      await page.keyboard.press("ArrowRight");
      await sleep(200);
      await page.click("#skill-range");
      await sleep(200);
      ok("and one they have not begun says so", (await marks()) === "Nothing recorded here yet.", await marks());
      ok("the sheet is as tall for every skill", Math.abs((await box(page, SHEET)).height - tall.height) < 1);
      ok("and one skill's lessons are up at a time", (await page.locator("[role=tabpanel]:not([inert])").count()) === 1 && (await page.getAttribute("[role=tabpanel]:not([inert])", "id")) === "lessons-range");
      await page.keyboard.press("Escape");
      await sleep(700);
      ok("Escape puts it away and the keyboard is back on the row", (await page.locator(SHEET).count()) === 0 && (await page.evaluate(() => document.activeElement?.getAttribute("data-look"))) === "today-row");
    });
    for (const path of ["/lessons", "/path", "/lessons?from=you"]) await on({ path }, async (page) => {
      await page.waitForSelector(SHEET, { timeout: 30000 });
      ok(`${path} is Today with the lessons up`, new URL(page.url()).pathname === "/");
      await page.keyboard.press("Escape");
      await sleep(900);
      ok(`${path}: putting them away leaves Today at its own address`, page.url() === `${BASE}/`, page.url());
      await page.reload();
      await sleep(1500);
      ok(`${path}: and they do not come back by themselves`, (await page.locator(SHEET).count()) === 0);
    });
  },
  async gold() {
    await on({ life: 311 }, async (page) => {
      const b = await box(page, "button.rc-gold");
      await page.mouse.click(b.x + b.width * 0.2, b.y + b.height * 0.16);
      await page.waitForSelector(".today-shelf");
      await page.waitForFunction(() => !document.querySelector(".today-shelf [data-reading]"), null, { timeout: 20000 });
      const said = await page.locator(".today-shelf figcaption").evaluateAll((els) => els.map((e) => e.textContent));
      ok("what is behind the record opens the shelf, one for every forty five", said.length === 6 && said.every((s, i) => s.startsWith(`Record ${i + 1}, `)), said.join(" | "));
      ok("each has its own grooves", (await page.locator(".today-shelf svg").evaluateAll((els) => new Set(els.map((e) => e.innerHTML.replace(/<text.*$/, ""))).size)) === 6);
      await page.click("[data-look='shelf'] .key");
      await sleep(700);
      ok("Close closes it", (await page.locator(".today-shelf").count()) === 0);
    });
  },
  async first() {
    await on({ life: 82 }, async (page, context) => {
      await sleep(900);
      /* the next open, with nothing coming back from anywhere */
      await context.route("http://supabase.local/**", never);
      await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(ROW, { timeout: 45000 });
      const got = await page.evaluate(() => ({ reading: !!document.querySelector(".rc[data-reading]"), grooves: document.querySelectorAll(".rc-disc g path").length, gold: !!document.querySelector(".rc-gold"), row: document.querySelector("[data-look='today-row'] b").textContent, bars: document.querySelectorAll(".skeleton").length }));
      ok("an open with nothing read yet has their whole record on it", !got.reading && got.grooves > 60 && got.gold && got.bars === 0 && got.row === "Name it once", JSON.stringify(got));
      const kept = await page.evaluate(() => localStorage.getItem("ethos.held") ?? "");
      ok("what the phone keeps of it has no word they said", kept.length > 100 && !/transcript|"(um|uh|like)"/.test(kept), `${kept.length} characters`);
    });
  },
  async days() {
    const DAYS = "a.today-days";
    for (const [how, label, today] of [[{}, "11 days in a row, not yet today", false], [{ spoke: "now" }, "11 days in a row", true]]) await on(how, async (page) => {
      const got = await page.evaluate((sel) => { const a = document.querySelector(sel); const b = a?.querySelector("b"); const hit = a && getComputedStyle(a, "::after"); return { label: a?.getAttribute("aria-label"), colour: b && getComputedStyle(b).color, ink: getComputedStyle(document.querySelector("h1")).color, hollow: !!a?.querySelector('path[stroke="var(--ground)"]'), tall: a && a.getBoundingClientRect().height - parseFloat(hit.top) - parseFloat(hit.bottom) }; }, DAYS);
      ok(`${today ? "spoken" : "not yet"}: it says so`, got.label === label, got.label);
      ok(`${today ? "spoken" : "not yet"}: and it is seen, in the stripe at the tip and in the number`, got.hollow === !today && (got.colour === got.ink) === today, JSON.stringify(got));
      ok(`${today ? "spoken" : "not yet"}: 44 to a finger`, got.tall >= 44, `${got.tall}`);
      if (today) return;
      await page.click(DAYS);
      await page.waitForURL((u) => u.pathname === "/you", { timeout: 60000 });
      ok("pressing it goes to You", true);
    });
    await on({ spoke: "4" }, async (page) => ok("with none in a row there is no tail and no nought", (await page.locator(".today-top > *").count()) === 1));
  },
  async held() {
    const WAITS = "[data-row=waiting]", KEY = ".today-foot .key", STRIP = "[data-outbox-landed]";
    let sends = 0;
    await on({ seed: waiting, routes: { "**/api/analyze": async (r) => { sends++; await sleep(900); await r.fulfill(json({ ...analyzeBody, repId: "rep-live" })); } } }, async (page) => {
      await page.waitForSelector(WAITS, { timeout: 20000 });
      const said = await page.locator(".today-foot").innerText();
      ok("a recording that has not been sent has the row, and a key that sends it", /^1:02 is safe here\s+Not sent yet\s+Send it$/.test(said), said.replace(/\n/g, " / "));
      ok("nothing on the page deletes it", !/delete/i.test(await page.locator("body").innerText()) && (await page.locator(".today [data-danger]").count()) === 0);
      const up = await box(page, KEY);
      sends = 0;
      await page.click(KEY);
      await sleep(350);
      const down = await page.evaluate((sel) => { const k = document.querySelector(sel); return k && { busy: k.getAttribute("aria-busy"), line: document.querySelector("[data-row=waiting] small")?.textContent }; }, KEY);
      const b = await box(page, KEY);
      ok("it goes down and stays there while it is sent, and the line says so", down?.busy === "true" && down.line === "Sending now" && Math.abs(b.x + b.width - up.x - up.width) < 1.5, JSON.stringify(down));
      await page.waitForSelector(STRIP, { timeout: 15000 });
      await page.waitForFunction((sel) => !document.querySelector(sel), WAITS, { timeout: 15000 });
      ok("sent once, and its score is on the strip", sends === 1 && /^Your 1:02 recording scored \d+\.\s+See it$/.test(await page.locator(STRIP).innerText()), `${sends} sent, ${await page.locator(STRIP).innerText()}`);
      await page.evaluate((sel) => Promise.all(document.querySelector(sel).getAnimations().map((a) => a.finished)), STRIP);
      const dock = await box(page, STRIP), nav = await box(page, "nav.tabs");
      ok("the strip is as wide as the tabs and stands on them", Math.abs(dock.x - nav.x) < 1 && Math.abs(dock.width - nav.width) < 1 && Math.abs(dock.y + dock.height - nav.y) < 1, JSON.stringify([dock, nav]));
      await sleep(7000);
      ok("it is the score they waited for, so it does not leave by itself", (await page.locator(STRIP).count()) === 1);
      await page.click(`${STRIP} .key`);
      await page.waitForURL((u) => u.pathname === "/rep/rep-live", { timeout: 60000 });
      ok("See it opens that recording", true);
    });
    await on({ seed: waiting }, async (page) => {
      await page.waitForSelector(WAITS, { timeout: 20000 });
      await page.click(WAITS);
      await page.waitForURL((u) => u.pathname === "/history", { timeout: 60000 });
      const there = await page.waitForSelector("[data-log-waiting]", { timeout: 20000 }).then(() => page.locator("[data-log-waiting]").innerText(), () => "");
      ok("its words lead to the Log, where it can be sent or deleted", /Not sent yet\s+Send it\s+Delete/.test(there), there.replace(/\n/g, " / "));
    });
  },
  async lost() {
    await on({ seed: older, routes: { "**/api/analyze": refuse(422, { error: "x", unheard: true }) } }, async (page) => {
      const strip = await page.waitForSelector("[data-outbox-landed=lost]", { timeout: 20000 });
      ok("one nobody was heard in says so, and offers it again", /^Ethos heard no speech in your 1:02 recording, so it wasn’t kept\.\s+Record it again$/.test(await strip.innerText()), await strip.innerText());
      ok("on what it was about", asks(await page.getAttribute("[data-outbox-landed] a", "href"), { lesson: "the-landing", q: "1", ready: "1", back: "/" }), await page.getAttribute("[data-outbox-landed] a", "href"));
      await sleep(7000);
      ok("and stands until it is pressed", (await page.locator("[data-outbox-landed=lost]").count()) === 1);
    });
  },
  async left() {
    await on({ seed: kept }, async (page) => {
      await page.waitForSelector("[data-row=kept]", { timeout: 20000 });
      const said = await page.locator("[data-row=kept]").innerText();
      ok("one they left has the row, and says until when", /^0:14 is still here\s+Score it before midnight$/.test(said), said.replace(/\n/g, " / "));
      const href = await page.getAttribute("[data-row=kept]", "href");
      ok("and the row is where it is scored", /^\/rep\?lesson=the-landing&q=1&back=%2F&kept=\d+/.test(href), href);
    });
  },
  async boss() {
    await on({ clock: lastMonday(), spoke: "3" }, async (page) => {
      ok("the week's boss has the row on the day it opens", (await page.getAttribute(ROW, "data-row")) === "boss", await page.locator(ROW).innerText());
      ok("and leads to it, and back here", (await page.getAttribute(ROW, "href")) === "/boss?from=today");
      await page.click("nav a[href='/games']");
      await page.waitForURL((u) => u.pathname === "/games", { timeout: 60000 });
      await sleep(400);
      await page.click("nav a[href='/']");
      await page.waitForSelector(ROW, { timeout: 60000 });
      await sleep(600);
      ok("once: after that the row is the way to the lessons again", (await page.getAttribute(ROW, "data-row")) === "lessons", await page.getAttribute(ROW, "data-row"));
    });
  },
};

for (name of want.length ? want : Object.keys(CHECKS)) await CHECKS[name]();
await browser.close();
console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
