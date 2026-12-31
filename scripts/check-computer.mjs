/**
 * Ethos on a computer (#911; the `computer` area at the end of app/globals.css): the tabs
 * down the left, the page laid out for the room beside them with the window's whole height, a
 * sheet as a dialog, and a mouse and a keyboard that are each answered as themselves.
 *
 *   rail      at seven windows: the tabs are a rail at the left edge, as tall as the window,
 *             with the mark round the one you are on; the page is clear of it, in the middle
 *             of what it leaves, and nothing scrolls sideways. From 1080 to 1240 (an iPad on its
 *             side) it is their four pictures, and the name of each comes out for a keyboard and
 *             is there for a screen reader. Under 900 it is the phone's bar
 *   halves    from 1080: Today, Games, the Log, You and the Shop are two halves, side by side
 *             and 56 apart, begin and end at the same two edges, and have on the first screen
 *             what they are about. What stays while the list of the Log goes by, stays. No
 *             figure on You runs out of its pane, however long it is
 *   stored    so is a recording from the Log, between the Log's own edges, and what it came to stays
 *             while its words go by
 *   talk      and so is every page from Talk to home: the recorder, the wait, a try that failed, the
 *             score, what he heard, the days in a row and the record are the same two edges in the
 *             middle of the window, the words and the one key in 400 of it and the booth in the rest,
 *             the score the other way round. Under 1080 they are one column, and the same one. The
 *             booth does not move on Stop, and nothing of it is cut
 *   first     and You before anything is recorded: his booth, and beside it the five
 *   upright   an iPad held upright: the column is 600, in the middle, and no line, no row of
 *             things and no key stops in mid-air at the edge of it
 *   pen       the pen game fills the window, and every word he says is on it
 *   alone     a page with no tabs has no rail, and its column in the middle of the window
 *   leaves    going to one, the tabs go off to the side, and come back; and no key of the
 *             page is cut at its edge as it slides in
 *   across    on the way from Today to the recorder and home the rail goes and comes back, so the
 *             booth goes over by half of it: the record stays in the middle of it, no word is under
 *             the rail or cut at it, and the topic goes over on the same lines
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
/* four pictures where it would starve the two halves beside it */
const railAt = (w) => (w >= 1080 && w < 1240 ? 76 : 232), RAIL = 232, TABS = ["/", "/games", "/history", "/you"];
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
    for (const [w, h] of [[900, 700], [1024, 768], [1080, 810], [1180, 820], [1280, 720], [1440, 900], [1920, 1080]]) for (const [i, path] of TABS.entries()) {
      const { context, page } = await at(path, w, h), RAIL = railAt(w);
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
    /* where they are four pictures */
    const small = await at("/", 1180, 820), name = (n) => small.page.evaluate((n) => { const e = document.querySelectorAll(".tab small")[n], r = e.getBoundingClientRect(); return { seen: +getComputedStyle(e).opacity, l: r.left, said: e.textContent }; }, n);
    const said = await Promise.all(TABS.map((_, n) => small.page.getByRole("link", { name: ["Today", "Games", "Log", "You"][n], exact: true }).count()));
    ok("on an iPad's side the rail is four pictures, and each still has its name", said.every((n) => n === 1) && (await name(1)).seen === 0, said.join());
    await small.page.keyboard.press("Tab"); await small.page.locator(".tab").nth(1).focus(); await sleep(120);
    const out = await name(1); ok("which comes out beside it for a keyboard", out.seen === 1 && out.l >= 76 && out.said === "Games", JSON.stringify(out));
    await small.page.locator(".tab").nth(2).hover(); await sleep(120); ok("and for a mouse", (await name(2)).seen === 1); await small.context.close();
  },
  async halves() {
    /** What each of them is made of: the first thing at the left, and what stands beside it at the right. */
    const PAGES = { "/": [".today-ask", ".rc-deck"], "/games": [".boss-face", ".game-keys"], "/history": [".log-top", ".log-list"], "/you": [".you-halves > :first-child", ".you-halves > :last-child"], "/shop": [".mirror", ".tiles"] };
    for (const [w, h] of [[1092, 614], [1280, 800], [1440, 900], [1920, 1080]]) {
      const edges = [];
      for (const [path, [one, two]] of Object.entries(PAGES)) {
        const { context, page } = await at(path, w, h);
        const [a, b] = [await box(page, one), await box(page, two)], n = `${path} at ${w}x${h}`;
        ok(`${n}: two halves, side by side`, near(b.l - a.r, 56, 2) && a.t < b.b && b.t < a.b, `${Math.round(a.l)} to ${Math.round(a.r)}, and ${Math.round(b.l)} to ${Math.round(b.r)}`);
        ok(`${n}: and both begin on the first screen`, a.t >= 0 && b.t >= 0 && a.t < h * 0.75 && b.t < h * 0.75, `${Math.round(a.t)} and ${Math.round(b.t)}`);
        ok(`${n}: nothing says Search`, !(await page.getByText("Search").count()));
        edges.push([a.l, b.r]);
        if (path === "/") ok(`${n}: nothing scrolls, and the record and its microphone are whole`, await page.evaluate(() => { const mic = document.querySelector(".rc-arm .rc-swing").getBoundingClientRect(), disc = document.querySelector(".rc-disc").getBoundingClientRect(); return document.documentElement.scrollHeight <= innerHeight && mic.top >= 0 && disc.bottom + 12 <= innerHeight && disc.right <= innerWidth; }));
        if (path === "/you") {
          /* the longest each of them can be: a thousand, a year of recordings, and more coins than anybody has */
          const over = await page.evaluate(() => {
            const out = [], panes = [...document.querySelectorAll(".you-held > .pane")], five = document.querySelectorAll(".you-skill > .pane");
            const tries = [[panes[0], "690", null], [panes[0], "888", null], [panes[0], "1,000", "m"], [panes[1], "365", "m"], [panes[1], "1,024", "s"], [panes[2], "340", "m"], [panes[2], "1,250", "s"], [five[3], "155", "s"], [five[3], "188", "s"]];
            for (const [pane, n, size] of tries) { const fig = pane.querySelector(".fig"), r = document.createRange(); if (size) fig.dataset.size = size; else delete fig.dataset.size; fig.textContent = n; r.selectNodeContents(fig); const left = pane.getBoundingClientRect().right - r.getBoundingClientRect().right; if (left < 9) out.push(`${n} ${Math.round(left)}`); }
            return out; });
          ok(`${n}: every figure is held by its pane`, over.length === 0, over.join(", "));
        }
        if (path === "/history") {
          const before = await box(page, ".log-top"); await page.mouse.move(w - 200, h / 2); await page.mouse.wheel(0, 600); await sleep(500);
          const after = await box(page, ".log-top"), list = await box(page, ".log-list"), room = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
          ok(`${n}: the score and the line stay while the list goes by`, near(before.t, after.t, 1) && (room < 1 || list.t <= b.t - Math.min(room, 200) + 1), `${before.t} and ${after.t}, the list ${b.t} and ${list.t}`);
          ok(`${n}: and all of the line is on the screen`, after.b <= h, `${Math.round(after.b)}`);
        }
        await context.close();
      }
      ok(`${w}x${h}: all five begin at the same edge, and end at the same one`, edges.every(([l, r]) => near(l, edges[0][0], 2.5) && near(r, edges[0][1], 2.5)), edges.map((e) => e.map(Math.round).join("-")).join(", "));
    }
  },
  async stored() {
    /* the person every camera has, whose newest one has words, a score and what the coach made of it */
    const was = F.repsMode.rows; F.repsMode.rows = null; const id = F.reps.at(-1).id;
    for (const [w, h] of [[1080, 810], [1280, 800], [1366, 650], [1440, 900]]) {
      const { context, page } = await at(`/rep/${id}`, w, h); await page.waitForSelector("[data-stored='']", { timeout: 60_000 }); await sleep(400);
      const n = `a recording at ${w}x${h}`, a = await box(page, ".take-booth"), b = await box(page, ".take-said"), rows = await box(page, ".take-rows");
      ok(`${n}: what it came to at the left, what was said beside it`, near(b.l - a.r, 56, 2) && near(b.t, a.t, 8) && near(rows.l, b.l) && rows.t >= b.b, `${Math.round(a.l)} to ${Math.round(a.r)}, and ${Math.round(b.l)} to ${Math.round(b.r)}`);
      const room = Math.min(1096, w - railAt(w) - 64), l = (w + railAt(w) - room) / 2;
      ok(`${n}: and it begins and ends where the Log does`, near(a.l, l, 2) && near(b.r, l + room, 2), `${Math.round(a.l)} and ${Math.round(b.r)}, of ${l} and ${l + room}`);
      ok(`${n}: all of its booth is on the screen`, a.b <= h - 8, `${Math.round(a.b)}`);
      const letters = await page.evaluate(() => { const e = document.querySelector(".words"), r = document.createRange(); r.selectNodeContents(e); return Math.round(e.innerText.length / new Set([...r.getClientRects()].map((x) => Math.round(x.bottom / 12))).size); });
      ok(`${n}: a line of it can be read`, letters <= 75, `${letters} letters`);
      await page.mouse.move(w - 120, h / 2); await page.mouse.wheel(0, 500); await sleep(500);
      const after = await box(page, ".take-booth"), bar = await box(page, ".screen-bar"), went = await page.evaluate(() => scrollY);
      ok(`${n}: and it stays while the words go by, clear of the bar`, went > 60 && after.t >= bar.b && after.t <= bar.b + 24, `${Math.round(after.t)}, the bar's foot ${Math.round(bar.b)}`);
      await context.close();
    }
    F.repsMode.rows = was;
  },
  async talk() {
    const was = F.repsMode.rows, { metrics } = F.analyzeBody;
    /* a badge, so there is a page about the record too; and the first of the day, so there is one about the days */
    const body = { ...F.analyzeBody, repId: "rep-live", ethosIndex: 905, metrics: { ...metrics, stars: 3, fillerCount: 2, fillers: [{ word: "um", t: 12 }, { word: "um", t: 44 }], repairCount: 0 } };
    const BOOTH = ".rec-booth > .booth-fill, .wait-booth > .booth-fill, main .booth:not(.pane, .rec-booth, .wait-booth)", KEY = ".shelf > .key, .flow-stands > .key";
    for (const [w, h] of [[1280, 800], [1440, 900], [1024, 768]]) {
      F.repsMode.rows = F.lifeRows(12, "yesterday");
      const { context, page } = await at("/rep?lesson=the-cold-open&q=1", w, h, { mic: true });
      const room = Math.min(1096, w - railAt(w) - 64), [l, r] = w >= 1080 ? [(w - room) / 2 + 16, (w + room) / 2 - 16] : [(w - 560) / 2, (w + 560) / 2], says = (b) => (b ? `${Math.round(b.l)} to ${Math.round(b.r)}` : "none");
      /** `first`: what is read is at the left. The score has its booth there. */
      const holds = async (name, words, first = true) => {
        const [b, k] = [await box(page, BOOTH), words && (await box(page, words))], n = `${name} at ${w}x${h}`;
        const [bl, br, kl] = w < 1080 ? [l, r, l] : first ? [l + 456, r, l] : [l, r - 456, r - 400];
        ok(`${n}: the booth is where every one of them has it`, !!b && near(b.l, bl, 2) && near(b.r, br, 2) && b.t >= 24 && b.b <= h - 24, `${says(b)}, and ${bl} to ${br}`);
        if (words) ok(`${n}: and ${w < 1080 ? "what is read is in the same column" : `what is read is in the 400 at the ${first ? "left" : "right"}`}`, !!k && (w < 1080 ? near(k.l, kl, 2) || near((k.l + k.r) / 2, w / 2, 2) : near(k.l, kl, 2) && k.r <= kl + 402), says(k));
      };
      let answer; const asked = new Promise((go) => { answer = go; }); let fails = true;
      await context.route("**/api/analyze", async (route) => { await asked; if (fails) { fails = false; return route.fulfill(F.json({ error: "no" }, 503)); } F.repsMode.rows = [...F.repsMode.rows, { ...F.repsMode.rows.at(-1), id: "rep-live", created_at: new Date().toISOString(), ethos_index: 905 }]; await route.fulfill(F.json(body)); });
      await holds("the recorder", ".says-top > :not(.invisible) .topic");
      for (let k = 0; k < 9 && !(await page.$("[data-record=stop]")); k++) { await page.evaluate(() => document.querySelector("[data-record=start]")?.click()); await sleep(900); }
      await sleep(3200);
      /* every frame of Stop: the ink, and whether the page it is on is wide enough for it */
      await page.evaluate((sel) => { const out = (window.__stop = []), t0 = performance.now(); const look = () => { const e = [...document.querySelectorAll(sel)].find((e) => !e.closest(".last-page") && e.getBoundingClientRect().width), b = e?.getBoundingClientRect(); let cut = false; for (let up = e?.parentElement; up; up = up.parentElement) if (getComputedStyle(up).overflowX !== "visible") { const c = up.getBoundingClientRect(); cut ||= b.left < c.left - 0.5 || b.right > c.right + 0.5; } if (b) out.push([Math.round(b.left), Math.round(b.right), cut]); if (performance.now() - t0 < 1200) requestAnimationFrame(look); }; look(); document.querySelector("[data-record=stop]").click(); }, BOOTH);
      await sleep(1500); const stop = await page.evaluate(() => window.__stop), first = stop[0];
      ok(`Stop at ${w}x${h}: the booth stays where it is, and is not cut`, stop.length > 5 && stop.every(([a, b, cut]) => near(a, first[0], 1) && near(b, first[1], 1) && !cut), `${[...new Set(stop.map((f) => f.join(" ")))].slice(0, 4).join(", ")}`);
      await holds("the wait", ".wait > .topic");
      answer(); await page.waitForSelector(".wait[data-safe]", { timeout: 20_000 }); await sleep(900); await holds("a try that failed", ".wait > .topic");
      await page.waitForSelector("[data-results]", { timeout: 40_000 }); await sleep(900);
      const seen = [];
      for (let i = 0; i < 8; i++) {
        const step = await page.evaluate(() => document.querySelector("[data-results]")?.dataset.step ?? null);
        if (!step) break;
        if (step === seen.at(-1)) { await sleep(400); continue; }
        seen.push(step); await sleep(500); await page.mouse.click(w / 2, 8);
        await page.waitForFunction((s) => { const k = document.querySelector(s); return k && k.getAttribute("aria-disabled") !== "true"; }, KEY, { timeout: 15_000 }).catch(() => {}); await sleep(700);
        await holds({ score: "the score", heard: "what he heard", stripe: "the days in a row", groove: "the record" }[step] ?? step, KEY, step !== "score");
        await page.locator(KEY).first().click(); await sleep(900);
      }
      ok(`at ${w}x${h} all of them were met`, ["score", "heard", "stripe", "groove"].every((s) => seen.includes(s)), seen.join(", "));
      await context.close();
    }
    F.repsMode.rows = was;
  },
  async first() {
    const was = F.repsMode.rows; F.repsMode.rows = [];
    for (const [w, h] of [[1080, 810], [1280, 800], [1366, 650]]) {
      const { context, page } = await at("/you", w, h); const n = `You on the first evening at ${w}x${h}`;
      const booth = await box(page, '.you-tail[data-tail="first"]'), five = await box(page, ".you-skills"), him = await box(page, ".you-tail .on-key-him"), key = await box(page, ".you-tail .key"), row = await box(page, "[data-look=say-door]");
      ok(`${n}: his booth, and the five beside it`, !!booth && near(five.l - booth.r, 56, 2) && Math.abs(five.t - booth.t) < 48, booth ? `${Math.round(booth.l)} to ${Math.round(booth.r)}, and ${Math.round(five.l)} to ${Math.round(five.r)}` : "no booth");
      ok(`${n}: he is big, whole, and on his key`, him.w >= 240 && him.t > booth.t && near(him.b, key.t, 14) && booth.b <= h, `${Math.round(him.w)} wide`);
      ok(`${n}: and the other half is as full`, row.b >= booth.t + booth.h * 0.75, `${Math.round(row.b)} of ${Math.round(booth.b)}`);
      await context.close();
    }
    F.repsMode.rows = was;
  },
  async upright() {
    /** What is cut at the edge of the column and not at the window's: a line that ends there, or a row of things that goes on past it. */
    const cut = (page) => page.evaluate(() => {
      const main = document.querySelector("main"), c = main.getBoundingClientRect(), out = [];
      for (const e of main.querySelectorAll("*")) {
        for (const at of ["", "::before", "::after"]) { const s = getComputedStyle(e, at || null); if (at && (s.content === "none" || s.content === "normal")) continue; const r = e.getBoundingClientRect(), line = at ? parseFloat(s.height) : r.height, wide = at ? parseFloat(s.width) : r.width; if (s.visibility !== "hidden" && s.display !== "none" && line > 0 && line <= 2 && wide >= c.width - 1 && wide < innerWidth - 1 && s.backgroundColor !== "rgba(0, 0, 0, 0)" && !s.backgroundColor.endsWith(", 0)")) out.push(`${e.className || e.tagName}${at}`); }
        const s = getComputedStyle(e); if (e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(s.overflowX) && e.clientWidth) out.push(`${e.className} goes on`);
      }
      return out; });
    for (const path of ["/", "/games", "/history", "/you", "/shop", "/say", "/settings", "/boss", "/upload", "/rep?lesson=closed-mouth&q=3"]) {
      const { context, page } = await at(path, 768, 1024);
      for (const [w, h] of [[768, 1024], [820, 1180]]) {
        await page.setViewportSize({ width: w, height: h }); await sleep(600);
        const main = await box(page, "main"), n = `${path} at ${w}x${h}`;
        ok(`${n}: a column of 600, in the middle, and nothing sideways`, near(main.w, 600, 2) && near((main.l + main.r) / 2, w / 2, 2) && (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) === 0, `${Math.round(main.l)} to ${Math.round(main.r)}`);
        const short = await cut(page); ok(`${n}: nothing stops in mid-air`, short.length === 0, short.join(", "));
        if (path === "/") { const disc = await box(page, ".rc-disc"); ok(`${n}: the record is the size of the page`, disc.w >= 440, `${Math.round(disc.w)}`); }
        if (path.startsWith("/rep")) { const line = await box(page, ".rec-booth .stage-line"), ring = await box(page, ".rec-ring"), clock = await box(page, ".rec-booth .clock"), over = line.t + line.h / 2 - clock.b, under = ring.t - line.t - line.h / 2; ok(`${n}: the line is in the middle of the room between the clock and the key`, near(over, under, 70), `${Math.round(over)} over it, ${Math.round(under)} under`); }
      }
      await context.close();
    }
  },
  async pen() {
    for (const [w, h] of [[1280, 800], [1366, 650], [768, 1024]]) {
      const { context, page } = await at("/interview", w, h), n = `the pen game at ${w}x${h}`;
      const heard = async (what) => { const b = await box(page, ".room-bubble"), said = await page.evaluate(() => document.querySelector(".room-bubble-text").textContent); ok(`${n}: "${said}" is all on the screen`, !!b && b.t >= 8 && b.l >= 8 && b.r <= w - 8, b ? `${what}, ${Math.round(b.t)} from the top` : "no bubble"); };
      const whole = () => page.waitForFunction(() => { const b = document.querySelector(".room-bubble"), said = b?.querySelector(".room-bubble-text")?.textContent, all = [...(b?.querySelectorAll(".room-bubble-ghost > span") ?? [])].map((x) => x.textContent).join(" "); return !!said && said.length >= all.length && b.dataset.roomLine !== window.__was && (window.__was = b.dataset.roomLine, true); }, null, { timeout: 40_000 });
      await page.locator("[data-room-enter]").click(); await whole(); await sleep(300); await heard("the first");
      const room = await box(page, ".room-window"); ok(`${n}: his office is the window`, near(room.l, 0) && near(room.r, w) && near(room.t, 0) && near(room.b, h), JSON.stringify(room));
      await page.waitForSelector("[data-room-turn]"); await sleep(900); const panel = await box(page, ".room-panel"); ok(`${n}: and what comes up at its foot is a column in the middle`, near(panel.w, Math.min(560, w)) && near((panel.l + panel.r) / 2, w / 2, 2) && near(panel.b, h), `${Math.round(panel.l)} to ${Math.round(panel.r)}`);
      await page.locator("[data-room-turn] .key").click(); await whole(); await sleep(300); await heard("the second"); await whole(); await sleep(300); await heard("the third");
      await page.waitForSelector("[data-room-turn]:not([data-out])"); await sleep(700); await page.locator("[data-room-turn] .key").click(); await whole(); await sleep(300); await heard("the last");
      await page.waitForFunction(() => document.querySelector("main.room").dataset.stage === "ending"); await sleep(1500);
      const him = await box(page, "[data-room-guest]"), foot = await box(page, ".room-panel"), head = await page.evaluate(() => { const r = document.querySelector("[data-room-stage]").getBoundingClientRect(); return r.top + (350 / 1600) * r.height; });
      ok(`${n}: and at the end he and Demos are both in it, over what Demos says`, head >= 0 && him.t >= 0 && him.b <= foot.t + 4 && him.w >= 118, `his head ${Math.round(head)}, Demos ${Math.round(him.w)} wide to ${Math.round(him.b)}, the panel ${Math.round(foot.t)}`);
      await context.close();
    }
  },
  async alone() {
    for (const path of ["/rep?lesson=closed-mouth&q=3", "/lessons/the-landing", "/boss"]) for (const [w, h] of [[1440, 900], [1024, 768]]) {
      const { context, page } = await at(path, w, h); const main = await box(page, "main");
      ok(`${path} at ${w}x${h}: no rail`, !(await box(page, "nav.tabs")));
      const wide = path.startsWith("/lessons") ? (w < 1000 || h < 700 ? 430 : 560) : w >= 1080 ? Math.min(1096, w - 64) : path.startsWith("/rep") ? 592 : Math.min(960, w - 64);
      ok(`${path} at ${w}x${h}: its column is in the middle of the window`, near((main.l + main.r) / 2, w / 2, 2) && near(main.w, wide, 8), `${Math.round(main.l)} to ${Math.round(main.r)}`);
      await context.close();
    }
  },
  async across() {
    const { context, page } = await at("/", 1280, 800);
    /* every frame of the way: where the booth's ink, the record, the topic and the rail are, and whether a word of either page is cut at the side of the page it is in */
    const film = () => page.evaluate(() => {
      /* until most of a second after the next page is there, however long a busy server takes to make it */
      const out = (window.__film = []), from = location.pathname, asked = performance.now(); let t0 = 0; window.__done = false;
      const one = (sels) => sels.flatMap((s) => [...document.querySelectorAll(s)]).find((e) => e.getBoundingClientRect().width && getComputedStyle(e).visibility !== "hidden"), at = (...sels) => { const r = one(sels)?.getBoundingClientRect(); return r ? { l: r.left, t: r.top, r: r.right } : null; };
      const cut = (e) => { const r = e?.getBoundingClientRect(); for (let up = e?.parentElement; up; up = up.parentElement) if (getComputedStyle(up).overflowX !== "visible" && r.left < up.getBoundingClientRect().left - 0.5) return true; return false; };
      const look = () => {
        if (!t0 && location.pathname !== from) t0 = performance.now();
        if (document.querySelector(".last-page")) out.push({ ink: at(".rec-booth > .booth-fill", ".today .rc-deck > .booth-rings"), rc: at(".rc-face > :not(.rc-paper)"), head: at(".topic .keeps > :not(.invisible)", ".today-topic > .head"), panes: at(".today-top"), bar: at(".last-page .flow-bar"), rail: at(".tabs"), cut: cut(one([".topic .keeps > :not(.invisible)", ".today-topic > .head"])) || cut(one([".last-page .flow-bar .ico"])) });
        if (t0 ? performance.now() - t0 < 900 : performance.now() - asked < 25_000) requestAnimationFrame(look); else window.__done = true;
      };
      look();
    });
    const filmed = () => page.waitForFunction(() => window.__done, null, { timeout: 30_000 }).then(() => page.evaluate(() => window.__film));
    const lines = (sel) => page.evaluate((s) => { const e = document.querySelector(s), r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].map((b) => b.width / parseFloat(getComputedStyle(e).fontSize)).map((x) => x.toFixed(1)).join(); }, sel);
    const middle = (all) => Math.max(...all.filter((f) => f.rc && f.ink).map((f) => Math.abs(f.rc.l + f.rc.r - f.ink.l - f.ink.r) / 2)), under = (all) => Math.min(...all.filter((f) => f.rail).flatMap((f) => [f.head, f.panes].filter(Boolean).map((b) => b.l - f.rail.r)));
    const on = await lines(".today-topic > .head");
    await film(); await page.locator("button.rc-disc").click(); await page.waitForSelector("[data-record=start]"); const all = await filmed(); await sleep(600);
    ok("to the recorder: the record stays in the middle of the booth as that goes over", all.length > 2 && middle(all) < 4, `${all.length} frames, at most ${Math.round(middle(all))} from it`);
    ok("and nothing of either page is under the rail as it goes, or cut at it", under(all) > 0 && !all.some((f) => f.cut), `${Math.round(under(all))} clear, ${all.filter((f) => f.cut).length} cut`);
    const there = await lines(".topic .keeps > :not(.invisible)");
    ok("and the topic is on the same lines there, so it goes over as one block", on === there, `${on} and ${there}`);
    const bar = await box(page, ".flow-bar");
    await film(); await page.locator(".flow-bar button").first().click(); const home = await filmed(); await sleep(400);
    ok("and home again: the recorder's cross stands where it stood until it has gone", home.filter((f) => f.bar).length > 2 && home.every((f) => !f.bar || (near(f.bar.l, bar.l, 2) && near(f.bar.t, bar.t, 2))), `${bar.l},${bar.t}`);
    ok("the record stays in the middle of the booth", middle(home) < 4, `at most ${Math.round(middle(home))} from it`);
    ok("and nothing of either page is under the rail as it comes back, or cut at it", under(home) > 0 && !home.some((f) => f.cut), `${Math.round(under(home))} clear, ${home.filter((f) => f.cut).length} cut`);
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
