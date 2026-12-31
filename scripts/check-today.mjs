/**
 * Today under a finger, in a browser (components/home/Today.tsx). How it looks is
 * scripts/look-today.mjs, what its words are is lib/home.test.ts, and what a press
 * feels like is scripts/check-press.mjs. This is what the page promises:
 *
 *   fits      nothing scrolls and nothing is under the fold on any iPhone there has
 *             been a build for, with and without its insets, on the first day and after
 *             a year; the words are never cut, and nothing lies over anything. The record
 *             is in its booth, the microphone is over the booth's top edge, and the arrows
 *             and what says how full it is are in the booth's corners, clear of the record
 *   still     the record does not move or change size when the topic changes, whatever it
 *             is, or when something else takes the row. Every topic there is stands whole in
 *             its three lines, and all of them are one size but the odd long one
 *   talk      pressing the record opens the next practice of the lesson they are on
 *   turn      a finger that goes across it turns it, and starts nothing and swipes nowhere
 *   ring      one that rests on a ring is told whose it is, and goes from ring to ring; lifted,
 *             nothing was pressed. Where there is no ring under it, it is a slow press
 *   swap      another topic runs past and stops, keeps the lesson, and is never the one they
 *             talked about last; pressed while it runs it runs on; Back brings the last one back
 *   done      once they have spoken there is no orange left on the page or on its tab, and the
 *             record is a key for one more; part of the way through three minutes it is lit
 *   cut       one made a moment ago goes round under the needle once, and the label counts it
 *             and turns over (app/workbench/cut, because Today does it once a recording). While
 *             it does the record is down and cannot be pressed; a press on anything has it on
 *   ums       the key in the row of today's recording plays every um in it, and the row still opens it
 *   spent     with today's scores had, the row says talk anyway and goes to the microphone
 *   lit       the first they see of a day the orange goes round it, once, and it can be pressed
 *   signs     a guest who has had their one: the record says "Sign up", and does it; the row is only what it costs
 *   lessons   the row opens them; so do /lessons and /path; Escape gives the keyboard back
 *             what it had
 *   gold      what is behind the record opens the shelf, and one of them pressed turns over
 *   first     a fresh open has the whole record on it with nothing read: the dots the server
 *             drew stand up into what the phone kept
 *   reads     with nothing of it on the phone it is rings of dots, lit, and can be pressed
 *   days      the days in a row say whether today is one of them, in the last stripe of their
 *             week, and open his whole tail; with none there is the week and no number;
 *             the score says that it is their last one, no game or boss moves it, and it opens the Log
 *   held      a recording that has not been sent says that it is safe, and leads to the Log
 *   lost      one that nobody was heard in is offered again, on what it was about
 *   left      one they left part way is a row that scores it
 *   boss      has the row on the first day they are here in his week, and on no other
 *
 *   node scripts/check-today.mjs [name...]
 */
import { readFileSync } from "node:fs";
import { LAUNCH, phone, playwright, sleep } from "./phone.mjs";
import { analyzeBody, json, lifeRows, repsMode, session } from "./look-fixtures.mjs";
import { BASE, BUSY, REST, arrive, awake, forgetChunks, kept, never, older, quietly, refuse, seeded, settle, waiting } from "./today-kit.mjs";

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
/** how big a topic is (app/globals.css, .today-ask .head): on a phone, on one laid out no wider than the smallest, and on the smallest and shortest there is (app/look/today.css) */
const sizeOf = (wide, high = 852) => (wide <= 350 ? (high <= 600 ? 22 : 26) : 30);
/** what Today has said on this phone, and when (lib/once-a-day.ts). Unless a case is about it, the day has been lit already. */
const dayKey = (ago = 0) => new Date(Date.now() - ago * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Australia/Melbourne" });
const told = (day, ...said) => JSON.stringify({ day, said });

const DISC = "button.rc-disc", ROW = "[data-look='today-row']", SWAP = "[aria-label='Another topic']", SHEET = "[data-look=lessons]";
const talk = (page) => page.getAttribute(".rc-deck", "data-talk");
const topic = (page) => page.textContent("h1");
/** the reel has stopped, and what it stopped on is the one topic there is */
const landed = (page) => page.waitForFunction(() => document.querySelectorAll(".today-topic h1").length === 1 && document.querySelector(".today-topic > h1"), null, { timeout: 9000 });
const box = (page, sel) => page.locator(sel).first().boundingBox();
const query = (href) => Object.fromEntries(new URL(href, "http://x").searchParams);
const asks = (href, for_) => JSON.stringify(Object.entries(query(href)).sort()) === JSON.stringify(Object.entries(for_).sort());

/** One phone on Today, however many times the server needs. `how` says what is on the record, and what comes back. */
async function on(how, run) {
  for (let go = 0; ; go++) {
    heard = [];
    repsMode.rows = lifeRows(how.life ?? 12, how.spoke);
    const { context, page, said } = await phone(await alive(), { scale: 1, ...how.phone, set: { "ethos.today.once": told(dayKey(), "lit"), ...how.phone?.set } });
    let bad = null;
    try {
      await settle(context);
      for (const [glob, answer] of Object.entries(how.routes ?? {})) await context.route(glob, answer);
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
  /* what is in the panes, and not the panes themselves: what a finger can press of them is wider than their words are */
  const cut = [...document.querySelectorAll(".today h1, .today-top .fig, .today-top .cap, .today-top [data-name], .today-ask .tip, .up-next b, .up-next small, .boss-key b, .today-swap > small, .today-full > *, .rc-label > span > span")].filter((e) => e.getClientRects().length && !e.classList.contains("sr-only") && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" || e.getBoundingClientRect().right > innerWidth)).map((e) => e.textContent.slice(0, 40));
  /* the record, lip and all, as two circles; and how far into either of them each thing in the booth's corners is */
  const disc = document.querySelector("button.rc-disc")?.getBoundingClientRect(), deck = document.querySelector(".today > .rc-deck")?.getBoundingClientRect();
  const lip = disc ? parseFloat(getComputedStyle(document.querySelector("button.rc-disc")).getPropertyValue("--depth")) || 0 : 0;
  const into = (el) => { const b = el.getBoundingClientRect(), R = disc.width / 2, cx = disc.left + R; return Math.max(...[disc.top + R, disc.top + R + lip].map((cy) => R - Math.hypot(Math.max(b.left - cx, 0, cx - b.right), Math.max(b.top - cy, 0, cy - b.bottom)))); };
  const corners = disc ? [...document.querySelectorAll(".today-swap > .swap-key, .today-swap > small, .today-full")].filter((e) => e.getClientRects().length).map((e) => ({ what: e.textContent.trim() || "the arrows", into: Math.round(into(e) * 10) / 10, out: deck ? Math.round(Math.max(deck.left - e.getBoundingClientRect().left, e.getBoundingClientRect().right - deck.right, e.getBoundingClientRect().bottom - deck.bottom) * 10) / 10 : 0 })) : [];
  const arm = [...document.querySelectorAll(".rc-swing")].at(-1)?.getBoundingClientRect();
  return {
    booth: deck && disc && arm ? { in: disc.left >= deck.left && disc.right <= deck.right && disc.top >= deck.top && disc.bottom + lip <= deck.bottom, mic: Math.round(deck.top - arm.top) } : null, corners, high: innerHeight,
    wide: innerWidth, over: { w: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight - innerHeight }, top: r(".today-top"), h1: r("h1"), size: parseFloat(getComputedStyle(h1).fontSize), room: topic.clientHeight, tall: h1.offsetHeight,
    number: r(".today-number"), days: r(".today-days"), disc: r("button.rc-disc"), him: r(".rc-him"), row: r("[data-look='today-row']"), lines: Math.round(document.querySelector(".up-next small").getBoundingClientRect().height / parseFloat(getComputedStyle(document.querySelector(".up-next small")).lineHeight)), swap: r("[aria-label='Another topic']"), word: parseFloat(getComputedStyle(document.querySelector(".rc-label > span")).fontSize), nav: nav?.top ?? innerHeight, cut,
  };
});
const fitting = (l) => [
  l.over.w > 0 && `${l.over.w} wide of the phone`, l.over.h > 0 && `scrolls ${l.over.h}`, l.cut.length && `cut: ${l.cut.join(" | ")}`, l.tall > l.room + 1 && "the topic is taller than its room",
  l.row.b > l.nav + 0.5 && `the row ends at ${l.row.b}, the tabs start at ${l.nav}`, l.disc.b + 11 > l.row.y + 5 && `the record is ${Math.round(l.disc.b + 12 - l.row.y)} into the row`, l.him && l.him.y < l.h1.b - 14 /* the top of his drawing is air, that much of it */ && `he is over the topic by ${Math.round(l.h1.b - l.him.y)}`,
  l.days && l.number.r > l.days.x - 6 && `the number is ${Math.round(l.days.x - l.number.r)} from the days`,
  l.lines > 1 && l.wide >= 360 && "the row's line does not fit on one line",
  l.h1.r > l.swap.x && l.h1.x < l.swap.r && l.h1.b > l.swap.y && l.h1.y < l.swap.b && "the topic is under the swap key", l.disc.x < 0 && "the record is off the side", l.size < sizeOf(l.wide, l.high) - 6 && `the topic is ${l.size} px`,
  /* the booth: the record is in it, the microphone crosses its top edge and nothing else does, and what is in its corners is clear of the record and inside it */
  l.booth && !l.booth.in && "the record is out of its booth", l.booth && l.wide < 1080 && l.booth.mic < 8 && `the microphone is ${l.booth.mic} over the booth's edge`,
  ...l.corners.flatMap((c) => [c.into > -2 && `in the booth, ${c.what} is ${c.into + 2} into the record`, c.out > 0 && `${c.what} is ${c.out} out of the booth`]), l.word < 19 && `the word on the label is ${l.word} px, and white on orange needs 19`,
].filter(Boolean);

/* 320x692 and 349x755 are a 390 iPhone with its text turned up two steps and one (lib/text-size.ts lays it out as a narrower phone) */
const SIZES = [[320, 568, 0], [320, 692, 2], [349, 755, 2], [360, 640, 0], [375, 667, 1], [375, 812, 2], [390, 844, 2], [393, 852, 2], [402, 874, 2], [430, 932, 2], [440, 956, 2]];
const CHECKS = {
  async fits() {
    /* nineteen is a long lesson's name, and thirteen hundred is years of days beside the number */
    for (const [w, h, inset] of SIZES) for (const life of w < 380 ? [0, 19, 311, 1300] : [0, 311]) {
      await on({ life, phone: { w, h, insets: inset === 2 } }, async (page) => {
        const l = await layout(page);
        const wrong = fitting(l);
        ok(`${w}x${h}, ${life} recordings: one screen, and nothing over anything`, !wrong.length, wrong.join("; ") || `record ${l.disc.w}, topic ${l.size}`);
        ok(`${w}x${h}, ${life} recordings: the record has the room`, l.disc.w >= Math.min(w * 0.58, h * 0.34), `${l.disc.w} of ${w}`);
      });
    }
  },
  async still() {
    /* and once with less motion: a size read inside a 1ms transition is the size before it, and the topic fell to its floor */
    for (const [w, h, reduce] of [[320, 568], [375, 667], [393, 852], [393, 852, true]]) await on({ phone: { w, h, reduce } }, async (page) => {
      const at = `${w}x${h}${reduce ? ", less motion" : ""}`;
      const first = await layout(page);
      const moved = [], wrong = [], seen = new Set();
      for (let i = 0; i < 12; i++) {
        await page.click(SWAP); await landed(page); await sleep(40);
        const l = await layout(page);
        seen.add(await topic(page));
        if (JSON.stringify(l.disc) !== JSON.stringify(first.disc)) moved.push(await topic(page));
        wrong.push(...fitting(l));
      }
      ok(`${at}: the record is where it was after a dozen other topics`, !moved.length && seen.size === 12, moved[0] ?? `${seen.size} different ones`);
      ok(`${at}: every one of them fits`, !wrong.length, wrong[0]);
      ok(`${at}: the row's line is one line`, first.lines === 1 || w < 360, `${first.lines}`);
      /* and all of them, not the dozen that came up: put in one after another, and the page sizes each as it does when it changes or its room does */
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
      const cut = all.filter((x) => !x.whole), little = all.filter((x) => x.size !== sizeOf(w, h));
      ok(`${at}: every one of the ${all.length} there are is whole`, all.length > 300 && !cut.length, cut.slice(0, 3).map((x) => x.t).join(" | "));
      ok(`${at}: and all of them ${sizeOf(w, h)} px, but the longest two`, little.length <= 2 && all.every((x) => x.size >= 15), little.map((x) => `${x.size}: ${x.t}`).join(" | "));
    });
    /* whatever has the row, and whether the day is done */
    const where = [];
    for (const how of [{}, { spoke: "now" }, { seed: kept }, { phone: { set: { "ethos.today.once": told(dayKey(), "week", "lit") } } }]) await on(how, async (page) => { where.push([await page.getAttribute(ROW, "data-row"), await box(page, DISC)]); });
    ok("the record is where it is whatever has the row", where.length === 4 && new Set(where.map(([k]) => k)).size === 4 && where.every(([, d]) => JSON.stringify(d) === JSON.stringify(where[0][1])), JSON.stringify(where));
  },
  async talk() {
    await on({}, async (page) => {
      const href = await talk(page);
      /* every second day what they talk about is one of the four for what they came for (lib/next-practice.ts), and the lesson is the same */
      const own = new URL(href, BASE).searchParams.get("topic");
      ok("the address is the next practice of the lesson they are on", asks(href, { lesson: "inside-or-after", q: "1", ready: "1", back: "/", ...(own ? { topic: own } : null) }), href);
      ok("the record is named by what pressing it does", [`Talk for a minute about: ${await topic(page)}`, `Talk for a minute: ${await topic(page)}`].includes(await page.getAttribute(DISC, "aria-label")), await page.getAttribute(DISC, "aria-label"));
      const b = await box(page, DISC);
      await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.8);
      await page.mouse.down();
      await sleep(80);
      const down = await box(page, DISC);
      ok("it goes down under a finger, by its lip", Math.round(down.y - b.y) === 8, `${Math.round(down.y - b.y)}`);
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
  async ring() {
    const at = (b, p) => [b.x + b.width * (0.5 - 0.4 * p), b.y + b.width * (0.5 + 0.3 * p)];
    await on({ life: 38 }, async (page) => {
      const b = await box(page, DISC), said = () => page.locator(".rc-label").innerText();
      await page.mouse.move(...at(b, 0.88)); await page.mouse.down(); await sleep(560);
      const first = (await said()).replace(/\s+/g, " ");
      ok("a finger that rests on a ring is told whose it is", /^(Today|Yesterday|\w{3} \d+ \w{3}) (Fillers|Pausing|Restarts|Pace|Variety)$/.test(first), first);
      ok("and it has come back up under it", Math.abs((await box(page, DISC)).y - b.y) < 1);
      await page.mouse.move(...at(b, 0.6), { steps: 8 }); await sleep(80);
      ok("it goes from one to the next", (await said()).replace(/\s+/g, " ") !== first && !/Talk/.test(await said()), await said());
      await page.mouse.up(); await sleep(700);
      ok("lifted, nothing was pressed, and it says what it did", new URL(page.url()).pathname === "/" && (await said()).trim() === "Talk", `${page.url()} ${await said()}`);
      await page.mouse.click(...at(b, 0.88)); await page.waitForURL((u) => u.pathname === "/rep", { timeout: 60000 });
      ok("and a press there is a press", true);
    });
    await on({ life: 3 }, async (page) => {
      const b = await box(page, DISC);
      await page.mouse.move(...at(b, 0.4)); await page.mouse.down(); await sleep(900);
      ok("where nobody has cut anything it goes on saying Talk", (await page.locator(".rc-label").innerText()).trim() === "Talk");
      await page.mouse.up(); await page.waitForURL((u) => u.pathname === "/rep", { timeout: 60000 });
      ok("and is a press, however slow", true);
    });
  },
  async swap() {
    await on({}, async (page) => {
      const own = query(await talk(page)), at0 = await topic(page);
      const last = repsMode.rows.at(-1).lesson_id;
      const seen = [];
      for (let i = 0; i < 14; i++) { await page.click(SWAP); await landed(page); seen.push([await topic(page), query(await talk(page))]); }
      ok("another topic keeps the lesson and its practice, and says which topic", seen.every(([, q]) => q.lesson === own.lesson && q.q === own.q && /^t\d+$/.test(q.topic)), JSON.stringify(seen[0]?.[1]));
      ok("fourteen of them are fourteen", new Set(seen.map(([t]) => t)).size === 14, String(new Set(seen.map(([t]) => t)).size));
      ok("and never the one they talked about last", last === "lesson:the-landing:3" && seen.every(([t]) => !/decision you nearly didn.t make/i.test(t)), last);
      /* the last few are still there, one after another */
      const back = page.locator(".today-back");
      await back.click(); await landed(page);
      ok("Back brings the last one back", (await topic(page)) === seen.at(-2)[0], `${await topic(page)} / ${seen.at(-2)[0]}`);
      await back.click(); await landed(page);
      ok("and the one before that", (await topic(page)) === seen.at(-3)[0], await topic(page));
      /* while it runs: it runs on, and the record opens what it is stopping on */
      await page.click(SWAP); await sleep(120); await page.click(SWAP); await sleep(60);
      const coming = query(await talk(page)).topic;
      await landed(page);
      ok("pressed again on the way it runs on, and what the record opens is what it stops on", query(await talk(page)).topic === coming && (await topic(page)) !== at0, coming);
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
  async done() {
    /* every colour that is painted anywhere on the page, but his own fur and what is cut in the vinyl */
    const orange = (page) => page.evaluate(() => {
      const go = getComputedStyle(document.documentElement).getPropertyValue("--go").trim(), probe = document.createElement("i"); probe.style.color = go; document.body.append(probe); const want = getComputedStyle(probe).color, lip = (probe.style.color = "var(--go-lip)", getComputedStyle(probe).color); probe.remove();
      return [...document.querySelectorAll(".today *, .tabs *")].filter((e) => !e.closest(".demos, .rc-cut, .rc-new") && e.getClientRects().length).flatMap((e) => { const c = getComputedStyle(e); return ["color", "backgroundColor", "fill", "stroke", "textDecorationColor"].filter((k) => (c[k] === want || c[k] === lip) && !(k === "color" && !e.textContent.trim()) && !(k === "textDecorationColor" && !c.textDecorationLine.includes("underline"))).map((k) => `${k} of ${e.tagName}.${e.getAttribute("class") ?? ""}`).concat(c.boxShadow.includes(want) || c.boxShadow.includes(lip) ? [`shadow of ${e.tagName}.${e.getAttribute("class") ?? ""}`] : []); });
    });
    for (const theme of ["light", "dark"]) {
      await on({ spoke: "now", phone: { theme } }, async (page) => {
        const all = await orange(page);
        ok(`${theme}: there is no orange left on a day that is done`, !all.length, all.slice(0, 5).join(", "));
      });
      await on({ phone: { theme } }, async (page) => ok(`${theme}: and there is on one that is not`, (await orange(page)).length > 3));
    }
    await on({ spoke: "now" }, async (page) => {
      const words = await page.locator(".today-ask").innerText();
      ok("it says so where the topic was, and there is no topic", /^That’s today done\s+Your \d+:\d\d is groove\s12\sof\s45\.$/.test(words) && (await page.locator(SWAP).count()) === 0, words);
      ok("the row is today's recording", (await page.getAttribute(ROW, "data-row")) === "today" && /^\/rep\/[^?]+\?from=today$/.test(await page.getAttribute(ROW, "href")), await page.locator(ROW).innerText());
      const b = await box(page, DISC);
      await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.8); await page.mouse.down(); await sleep(80);
      ok("the record goes down by its own lip", Math.round((await box(page, DISC)).y - b.y) === 6, `${Math.round((await box(page, DISC)).y - b.y)}`);
      const href = await talk(page);
      await page.mouse.up(); await page.waitForURL((u) => u.pathname === "/rep", { timeout: 60000 });
      ok("and is still the key, for one more", new URL(page.url()).pathname + new URL(page.url()).search === href, page.url());
    });
    await on({ spoke: "today", phone: { set: { "ethos.daily": "3" } } }, async (page) => ok("part of the way through three minutes it is lit, and says how far", (await page.getAttribute(".rc", "data-deck")) === "lit" && /^\d:\d\d of 3:00 so far$/.test(await page.textContent(".today-ask .tip")), await page.textContent(".today-ask .tip")));
  },
  async lit() {
    await on({ phone: { set: { "ethos.today.once": told(dayKey(1), "lit") } } }, async (page) => {
      /* the phone has it already: the first they see of a day is from another tab, or as the way in lifts */
      await page.click("nav a[href='/games']"); await page.waitForURL((u) => u.pathname === "/games", { timeout: 60000 }); await sleep(500);
      const once = () => page.evaluate(() => { window.__acts = []; const look = () => { const a = document.querySelector(".rc")?.dataset.act; if (a && window.__acts.at(-1) !== a) window.__acts.push(a); requestAnimationFrame(look); }; look(); });
      await page.evaluate((v) => localStorage.setItem("ethos.today.once", v), told(dayKey(1), "lit"));
      await once(); await page.click("nav a[href='/']"); await page.waitForSelector(DISC); await sleep(2200);
      ok("the first they see of the day the orange goes round it", (await page.evaluate(() => window.__acts.join())) === "waits,lights", await page.evaluate(() => window.__acts.join()));
      ok("and then it is a key like any other", await page.evaluate(() => { const d = document.querySelector("button.rc-disc"); return !d.hasAttribute("data-low") && !document.querySelector(".rc").hasAttribute("data-act"); }));
      await page.click("nav a[href='/games']"); await page.waitForURL((u) => u.pathname === "/games", { timeout: 60000 }); await sleep(500);
      await page.evaluate(() => { window.__acts = []; }); await page.click("nav a[href='/']"); await page.waitForSelector(DISC); await sleep(1500);
      ok("once a day", (await page.evaluate(() => window.__acts.length)) === 0);
      await page.click("nav a[href='/games']"); await page.waitForURL((u) => u.pathname === "/games", { timeout: 60000 }); await sleep(500);
      await page.evaluate((v) => localStorage.setItem("ethos.today.once", v), told(dayKey(1), "lit"));
      await page.click("nav a[href='/']"); await page.waitForSelector(".rc[data-act='lights']", { timeout: 20000 });
      await sleep(300); /* half way round; and nothing that has only just come is pressed by a thumb still on its way (components/press/still.ts) */
      await page.locator(DISC).click(); await page.waitForURL((u) => u.pathname === "/rep", { timeout: 60000 });
      ok("nobody has to wait for it: pressed half way round, it is pressed", true);
    });
  },
  async signs() {
    const LATER = { "ethos.first.scored": "2026-12-01T00:00:00Z", "ethos.first.later": "2026-12-01T00:00:00Z", "ethos.onboarding": JSON.stringify({ answers: { ageBand: "18_24", pains: ["fillers"] }, step: 9, done: true, synced: true }) };
    const guest = { ...session, user: { ...session.user, is_anonymous: true } };
    await on({ life: 1, spoke: "today", phone: { set: { ...LATER, "sb-supabase-auth-token": JSON.stringify(guest), "sb-supabase.local-auth-token": JSON.stringify(guest) } }, routes: { "http://supabase.local/auth/v1/user*": refuse(200, guest.user) } }, async (page) => {
      /* the title has the room over the record, and what an account costs is the row under it */
      const said = `${await page.locator(".today-ask").innerText()}\n${await page.locator(".today-foot").innerText()}`;
      ok("the record says what it does", (await page.locator(".rc-label").innerText()).trim() === "Sign up" && /^The next one needs an account\s+It’s free, and it keeps your first one too\./.test(said), said);
      ok("and nothing else is asked of them: the row is only words", (await page.getAttribute(ROW, "data-row")) === "sign" && (await page.locator(`${ROW}:is(a, button), ${ROW} :is(a, button)`).count()) === 0 && (await page.locator(SWAP).count()) === 0);
      await page.locator(DISC).click(); await page.waitForURL((u) => u.pathname === "/welcome/name", { timeout: 60000 });
      ok("pressing it opens the page that asks for a name, and that one comes back here", new URL(page.url()).searchParams.get("next") === "/", page.url());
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
      ok("the row is the lesson that is next, and opens them on the skill they are on", /^Pause between sentences\s+Your next lesson$/.test(named) && tabs.join() === "Fillers, 9 of 9 done,Pausing, 3 of 9 done*,Restarts, 0 of 9 done,Pace, 0 of 9 done,Variety, 0 of 9 done", tabs.join());
      const links = await page.locator("a[data-lesson]").evaluateAll((els) => els.map((e) => ({ id: e.dataset.lesson, href: e.getAttribute("href"), up: !e.closest("[inert]"), done: e.hasAttribute("data-done"), skill: e.closest("[role=tabpanel]").id.replace("lessons-", ""), tall: e.offsetHeight })));
      const head = await page.evaluate((sel) => { const s = document.querySelector(sel), next = s.querySelector("[data-next-lesson]"); return { title: s.querySelector("h2").textContent, cross: !!s.querySelector("[data-look=sheet-done]"), next: next?.innerText.replace(/\s+/g, " ").trim(), href: next?.getAttribute("href"), tall: next?.offsetHeight }; }, SHEET);
      ok("it has its name and its cross, and the next one is first and the biggest thing on it", head.title === "Lessons" && head.cross && head.next === "Pause between sentences At the end of one, never halfway" && head.href === "/lessons/inside-or-after" && head.tall >= 96, JSON.stringify(head));
      ok("all fifteen are there and every one opens: its own page, or the two ways first in a skill that is new to them", links.length === 15 && links.every((l) => (["fillers", "pause"].includes(l.skill) ? l.href === `/lessons/${l.id}` : l.href.startsWith(`/practice/${l.skill}?`) && query(l.href).lesson === l.id)), JSON.stringify(links.map((l) => l.href)));
      ok("three of them are up, and what is done is ticked", links.filter((l) => l.up).length === 3 && links.filter((l) => l.done).map((l) => l.id).join() === "the-cold-open,closed-mouth,the-crutch,the-landing" && links.every((l) => l.tall >= 64), JSON.stringify(links.filter((l) => l.done).map((l) => l.id)));
      const tall = await box(page, SHEET);
      await page.click("#skill-fillers");
      await page.keyboard.press("ArrowRight");
      await sleep(200);
      ok("the arrows go from one skill to the next", (await page.getAttribute("#skill-pause", "aria-selected")) === "true");
      await page.click("#skill-range");
      await sleep(200);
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
      const said = await page.locator(".gold-turns").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
      ok("what is behind the record opens the shelf, one for every forty five", said.length === 6 && said.every((s, i) => s.startsWith(`Record ${i + 1}, `)), said.join(" | "));
      ok("each has its own grooves", (await page.locator(".gold-turns > span:first-child svg").evaluateAll((els) => new Set(els.map((e) => e.innerHTML.replace(/<text.*$/, ""))).size)) === 6);
      const third = page.locator(".today-shelf figure").nth(2);
      await third.locator("button").click(); await sleep(700);
      const words = (await third.locator("figcaption").innerText()).replace(/\s+/g, " ").trim();
      ok("pressed, one turns over and says which recordings it is", words === "Recordings 91 to 135 Open them in the Log" && (await third.locator("button").getAttribute("aria-pressed")) === "true", words);
      ok("and they can be opened", /^\/history\?at=.+/.test(await third.locator("a").getAttribute("href")));
      await third.locator("button").click(); await sleep(600);
      ok("pressed again it is gold", (await third.locator("a").count()) === 0 && (await third.locator("button").getAttribute("aria-pressed")) === "false");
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
      await page.waitForFunction(() => !document.querySelector(".rc[data-stands]"), null, { timeout: 5000 });
      const got = await page.evaluate(() => ({ reading: !!document.querySelector(".rc-unread"), grooves: document.querySelectorAll(".rc-disc g path").length, gold: !!document.querySelector(".rc-gold"), row: document.querySelector("[data-look='today-row'] b").textContent, bars: document.querySelectorAll(".skeleton").length }));
      ok("an open with nothing read yet has their whole record on it", !got.reading && got.grooves > 60 && got.gold && got.bars === 0 && got.row === "Name it once", JSON.stringify(got));
      const kept = await page.evaluate(() => localStorage.getItem("ethos.held") ?? "");
      ok("what the phone keeps of it has no word they said", kept.length > 100 && !/transcript|"(um|uh|like)"/.test(kept), `${kept.length} characters`);
    });
  },
  async reads() {
    await on({ life: 118, routes: { [`${REST}reps*`]: never }, phone: { set: { "ethos.count": JSON.stringify({ v: 1, uid: "u1", to: new Date(Date.now() - 86_400_000).toISOString(), of: 118, longest: null, slips: null, rate: null, between: 0, held: 0, zone: 0, won: {}, ways: {} }) } }, open: true }, async (page) => {
      const got = await page.evaluate(() => ({ rings: document.querySelectorAll(".rc-unread circle").length, gold: !!document.querySelector(".rc-gold"), deck: document.querySelector(".rc").dataset.deck, low: document.querySelector("button.rc-disc").hasAttribute("data-low"), box: document.querySelector("button.rc-disc").getBoundingClientRect().toJSON() }));
      ok("it is a ring of dots for each the phone has counted, with the gold ones behind it", got.rings === 28 && got.gold, JSON.stringify(got));
      ok("lit, up, and as big as it will be", got.deck === "lit" && !got.low);
      await page.locator(DISC).click(); await page.waitForURL((u) => u.pathname === "/rep", { timeout: 60000 });
      ok("and it can be pressed", true);
    });
    let down = true;
    await on({ life: 12, routes: { [`${REST}reps*`]: (r) => (down ? r.fulfill(json({ code: "XX000" }, 500)) : r.fallback()) } }, async (page) => {
      ok("it did not come: the record is safe, and there is a way to ask again", /^Your record didn’t load\s+It’s safe\. Try again$/.test((await page.locator(ROW).innerText()).trim()), await page.locator(ROW).innerText());
      down = false;
      await page.click(".up-next .try-again");
      await page.waitForFunction(() => document.querySelector("[data-look='today-row']")?.dataset.row === "lessons", null, { timeout: 20000 });
      ok("asked again, it is all there", (await page.locator(".rc-cut path").count()) > 20 && (await page.locator(".today-number b").innerText()) === "656");
    });
  },
  async days() {
    const DAYS = "button.today-days";
    for (const [how, label, today] of [[{}, "11 days in a row, not yet today", false], [{ spoke: "now" }, "11 days in a row", true]]) await on(how, async (page) => {
      /* a pane is as big as it looks; one with a reach of its own past its edges has that as well */
      const got = await page.evaluate((sel) => { const a = document.querySelector(sel); const hit = a && getComputedStyle(a, "::after"), past = (v) => (hit && hit.content !== "none" && Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0); return { label: a?.getAttribute("aria-label"), hollow: !!a?.querySelector(".today-week i[data-today]:not([data-spoken])"), gold: a?.querySelectorAll(".today-week i[data-spoken]").length, tall: a && a.getBoundingClientRect().height - past(hit.top) - past(hit.bottom) }; }, DAYS);
      ok(`${today ? "spoken" : "not yet"}: it says so`, got.label === label, got.label);
      ok(`${today ? "spoken" : "not yet"}: and it is seen, in the stripe at the end of the week`, got.hollow === !today && got.gold === (today ? 7 : 6), JSON.stringify(got));
      ok(`${today ? "spoken" : "not yet"}: 44 to a finger`, got.tall >= 44, `${got.tall}`);
      if (today) return;
      await page.click(DAYS);
      await page.waitForSelector(".tail-sheet", { timeout: 20000 });
      ok("pressing it opens all of his tail", /^11 days in a row/.test((await page.locator(".tail-sheet h2").innerText()).trim()), await page.locator(".tail-sheet").innerText());
      await page.keyboard.press("Escape"); await sleep(700);
      ok("and the keyboard is back on it", await page.evaluate((sel) => document.activeElement === document.querySelector(sel), DAYS));
      const number = await page.locator("a.today-number").innerText();
      ok("the score says that it is their last one", /^656\s*last score$/.test(number.trim()), number);
      await page.click("a.today-number"); await page.waitForURL((u) => u.pathname === "/history", { timeout: 60000 });
      ok("and pressing it goes to the Log", true);
    });
    await on({ spoke: "4" }, async (page) => ok("with none in a row there is no number and no nought: the week by itself", (await page.locator(".today-days").count()) === 0 && /^([SMTWF]\s*){7}$/.test(await page.locator(".today-seven").innerText()), await page.locator(".today-top").innerText()));
    await on({ spoke: "now", routes: { [`${REST}reps*`]: (r) => r.fulfill(json(lifeRows(12, "now").map((x, i, all) => (i === all.length - 1 ? { ...x, lesson_id: "boss:el-nino", mode: "boss", ethos_index: 401 } : x)).reverse())) } }, async (page) => {
      const score = (await page.locator(".today-number").innerText()).trim();
      ok("losing to the boss does not move it", !/^401/.test(score) && /last score$/.test(score), score);
    });
  },
  async held() {
    const WAITS = "[data-row=waiting]";
    await on({ seed: waiting, routes: { "**/api/analyze": never } }, async (page) => {
      await page.waitForSelector(WAITS, { timeout: 20000 });
      const said = await page.locator(".today-foot").innerText();
      ok("a recording that has not been sent says that it is one, and safe", /^Your 1:02 recording is safe\s+(I’ll keep trying|Sending it now)$/.test(said.trim()), said.replace(/\n/g, " / "));
      ok("today is done, and nobody is told that it is on the record", /^That’s today done\s+It goes on the record once it’s sent\.$/.test(await page.locator(".today-ask").innerText()), await page.locator(".today-ask").innerText());
      ok("nothing on the page deletes it", !/delete/i.test(await page.locator("body").innerText()) && (await page.locator(".today [data-danger]").count()) === 0);
      await page.click(WAITS);
      await page.waitForURL((u) => u.pathname === "/history", { timeout: 60000 });
      const there = await page.waitForSelector("[data-log-waiting]", { timeout: 20000 }).then(() => page.locator("[data-log-waiting]").innerText(), () => "");
      ok("it leads to the Log, where it is the first thing on the page", /^Your 1:02 is safe/.test(there), there.replace(/\n/g, " / "));
    });
    await on({ seed: older, routes: { "**/api/analyze": async (r) => { await sleep(900); await r.fulfill(json({ ...analyzeBody, repId: "rep-live" })); } } }, async (page) => {
      const STRIP = "[data-strip=landed] .toast";
      await page.waitForSelector(STRIP, { timeout: 25000 });
      const strip = await page.locator(STRIP).innerText();
      /* one that landed with nobody watching has its whole show still to come, in the recorder (lib/late-show.ts) */
      const to = await page.locator("[data-strip=landed] a").first().getAttribute("href");
      ok("and once it has sent itself, its score is said, and all of the strip opens its show", /665[^]*Your 1:02 from /.test(strip) && /^\/rep\?(.*&)?late=/.test(to), `${strip} ${to}`);
      await sleep(700);
      const dock = await box(page, STRIP), nav = await box(page, "nav.tabs");
      ok("on a strip as wide as the tabs that stands on them", Math.abs(dock.x - nav.x) < 1 && Math.abs(dock.width - nav.width) < 1 && Math.abs(dock.y + dock.height - nav.y) < 1.5, JSON.stringify([dock, nav]));
    });
  },
  async lost() {
    await on({ seed: older, routes: { "**/api/analyze": refuse(422, { error: "x", unheard: true }) } }, async (page) => {
      await page.waitForSelector("[data-row=unheard]", { timeout: 25000 });
      const said = await page.locator(ROW).innerText();
      ok("one nobody was heard in is the row, and offers it again", /^I couldn’t hear your 1:02\s+Say it again and it counts$/.test(said.trim()), said);
      ok("and nothing else on the page says it", (await page.locator(".toast").count()) === 0);
      ok("on what it was about", asks(await page.getAttribute(ROW, "href"), { lesson: "the-landing", q: "1", ready: "1", back: "/" }), await page.getAttribute(ROW, "href"));
      await page.click(ROW); await page.waitForURL((u) => u.pathname === "/rep", { timeout: 60000 });
      ok("pressing it opens the recorder", true);
    });
  },
  async left() {
    await on({ seed: kept }, async (page) => {
      await page.waitForSelector("[data-row=kept]", { timeout: 20000 });
      const said = await page.locator("[data-row=kept]").innerText();
      ok("one they left has the row, and says until when and what for", /^Your 0:14 recording is still here\s+Score it by midnight and it counts for today$/.test(said.trim()), said.replace(/\n/g, " / "));
      const href = await page.getAttribute("[data-row=kept]", "href");
      ok("and the row is where it is scored", /^\/rep\?lesson=the-landing&q=1&back=%2F&kept=\d+/.test(href), href);
    });
  },
  async cut() {
    /** the record as it is, once `when` is true of it, looked at in the page's own frames: a busy machine comes too late for something that takes a second */
    const is = (page, when = "true") => page.waitForFunction((when) => {
      const rc = document.querySelector(".today .rc"), d = rc?.querySelector(".rc-disc");
      if (!d) return null;
      const now = { cuts: rc.dataset.cuts ?? null, down: d.hasAttribute("data-low"), says: rc.querySelector(".rc-label").innerText.replace(/\s+/g, " ").trim(), bars: [...rc.querySelectorAll(".rc-new path")].reduce((n, p) => n + ((p.getAttribute("d") ?? "").match(/L/g) ?? []).length, 0) };
      /* named here and not made of words: a real build runs nothing that was made on the way */
      return ({ true: () => true, w0: (r) => (r.cuts === 'on' || r.cuts === 'over'), w1: (r) => r.cuts === 'goes' && r.bars > 4 && r.bars < 70, w2: (r) => r.cuts === null && !r.down })[when](now) ? now : null;
    }, when, { timeout: 8000, polling: "raf" }).then((h) => h.jsonValue(), () => null);
    for (const [deck, word] of [["done", "One more"], ["lit", "Talk"]]) await on({ path: `/workbench/cut?wait=1&n=14&deck=${deck}` }, async (page) => {
      const before = await is(page);
      ok(`${deck}: it is not there until it is cut`, before?.says === word && before.cuts === null, JSON.stringify(before));
      await page.locator("[data-again]").click();
      const goes = await is(page, "w1");
      ok(`${deck}: as it goes round there is some of it, the label says how many there were, and it is down`, goes?.down && /^13/.test(goes.says), JSON.stringify(goes));
      const on = await is(page, "w0");
      ok(`${deck}: then all of it is on, and there is one more`, on && /(^|\s)14\s/.test(on.says) && on.bars > 80, JSON.stringify(on));
      const after = await is(page, "w2");
      ok(`${deck}: and the label has turned over to what pressing it does, and it is up`, after?.says === word, JSON.stringify(after));
      await page.locator("[data-again]").click();
      await sleep(400);
      const b = await box(page, DISC); await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.8);
      const tapped = await is(page);
      ok(`${deck}: a press has it on at once`, tapped && tapped.cuts !== "goes" && tapped.bars > 80, JSON.stringify(tapped));
    });
    await on({ path: "/workbench/cut?wait=1&n=14", phone: { reduce: true } }, async (page) => {
      await page.locator("[data-again]").click(); await sleep(200);
      const got = await is(page);
      ok("with less motion it is simply there", got && got.cuts === null && got.says === "One more" && !got.down && got.bars > 80, JSON.stringify(got));
    });
  },
  async ums() {
    await on({ spoke: "now" }, async (page) => {
      const KEY = ".today-foot .ums-key";
      await page.waitForSelector(KEY, { timeout: 20000 });
      ok("the key says how many there are, and the row says it too", (await page.locator(KEY).innerText()).trim() === (await page.locator(ROW).innerText()).trim().split(" ")[0], await page.locator(ROW).innerText());
      /* it stands where a row's picture does, 12 before the chevron, which is the last thing in the row; it lies over the row and is no part of it */
      const [key, words, mark] = [await box(page, KEY), await box(page, `${ROW} > span`), await box(page, `${ROW} > svg`)];
      ok("and stands in the row's own place, clear of its words and 12 before its chevron", key.x >= words.x + words.width && Math.abs(mark.x - (key.x + key.width) - 12) < 1 && (await page.locator(`${ROW} .ums-key`).count()) === 0, JSON.stringify([words, key, mark]));
      await page.click(KEY);
      await page.waitForSelector(`${KEY}[aria-pressed=true]`, { timeout: 4000 }); await sleep(400);
      ok("pressed, they go by, and he stays down behind the record", (await page.getAttribute(".today .rc", "data-him")) === "down", await page.getAttribute(".today .rc", "data-him"));
      ok("and nobody has gone anywhere", new URL(page.url()).pathname === "/");
      await page.click(ROW); await page.waitForURL((u) => /^\/rep\//.test(u.pathname), { timeout: 60000 });
      ok("the rest of the row opens the recording", true);
    });
  },
  async spent() {
    await on({ spoke: "now", phone: { set: { "ethos.scored.left": JSON.stringify({ uid: "u1", day: dayKey(), left: 0 }) } } }, async (page) => {
      ok("it says what talking anyway gets", /^You’ve had today’s 3 scores\s+Talk anyway, it gets stars$/.test((await page.locator(ROW).innerText()).trim()), await page.locator(ROW).innerText());
      const href = await talk(page);
      await page.click(ROW); await page.waitForURL((u) => u.pathname === "/rep", { timeout: 60000 });
      ok("and it goes where the record goes", new URL(page.url()).pathname + new URL(page.url()).search === href, page.url());
    });
  },
  async boss() {
    /* the last they were here was before this week's Monday, whatever day it is */
    await on({ spoke: "9", phone: { set: { "ethos.today.once": told(dayKey(9), "lit") } } }, async (page) => {
      ok("the week's boss has the row the first time they are here in his week", (await page.getAttribute(ROW, "data-row")) === "boss" && /^This week’s boss\s+\S/.test(await page.locator(ROW).innerText()) && /^This week’s boss: /.test(await page.getAttribute(ROW, "aria-label")), await page.locator(ROW).innerText());
      ok("and leads to him, and back here", (await page.getAttribute(ROW, "href")) === "/boss?from=today");
      await page.click("nav a[href='/games']");
      await page.waitForURL((u) => u.pathname === "/games", { timeout: 60000 });
      await sleep(400);
      await page.click("nav a[href='/']");
      await page.waitForSelector(ROW, { timeout: 60000 });
      await sleep(600);
      ok("and has it for the rest of that day", (await page.getAttribute(ROW, "data-row")) === "boss", await page.getAttribute(ROW, "data-row"));
    });
    await on({ phone: { set: { "ethos.today.once": told(dayKey(1), "week", "lit") } } }, async (page) => ok("on the next it is the way to the lessons", new Date().getDay() === 1 || (await page.getAttribute(ROW, "data-row")) === "lessons", await page.getAttribute(ROW, "data-row")));
  },
};

for (name of want.length ? want : Object.keys(CHECKS)) await CHECKS[name]();
await browser.close();
console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
