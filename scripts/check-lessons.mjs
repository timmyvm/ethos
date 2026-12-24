/**
 * A lesson and a skill, end to end, in a real browser (DECISIONS #269, #273, #492).
 *
 * A lesson is only a lesson if its three practices join up, so this walks the join: the
 * lesson, its next practice, the recorder, and what the recording is filed as, which is
 * the only record there is of having done it (lib/lesson-progress.ts). Then what the page
 * says while that is not known, whose topics it shows, and a skill told from its first
 * screen to the recording it leads to: he asks which of two was better and waits to be
 * told, and nobody who has not talked is shown a number for it. Every address that used
 * to be a page still goes somewhere.
 *
 *   npx next dev -p 3123      (as for scripts/peek.mjs)
 *   node scripts/check-lessons.mjs                 all of it
 *   node scripts/check-lessons.mjs pool skill      some of it: join unknown pool skill asks after old
 *
 * What it all looks like: scripts/look-lessons.mjs.
 */
import * as F from "./look-fixtures.mjs";
import { BASE, LAUNCH, dress, phone, playwright, sleep, wake } from "./phone.mjs";

const PARTS = process.argv.slice(2);
const wants = (part) => !PARTS.length || PARTS.includes(part);
const findings = [];
const ok = (name, pass, detail = "") => { findings.push(!!pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail && !pass ? `  (${detail})` : ""}`); };

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
/* awake: while the page is still waking its shape has a grey Record, and the longest topic there is standing in for this one */
const REC = 'button[data-record="start"]:not([aria-disabled="true"])', STOP = 'button[data-record="stop"]';
/** What a page threw, but for a script the dev server cut short on the way (scripts/phone.mjs `wake`). */
const threw = (said) => said.filter((s) => s.startsWith("THREW") && !/Invalid or unexpected token|Unexpected end of|Loading chunk/.test(s));
const flat = (s) => (s ?? "").replace(/\s+/g, " ").trim();
const straight = (s) => flat(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

/** The lesson, as somebody reads it. */
const lessonAt = (page) => page.evaluate(() => ({
  practices: [...document.querySelectorAll("[data-practice]")].map((el) => { const words = el.querySelector(".flex-1").cloneNode(true); words.querySelectorAll(".sr-only, small").forEach((x) => x.remove()); return { topic: words.textContent.trim(), said: el.querySelector(".sr-only")?.textContent ?? "", href: el.getAttribute("href"), done: el.hasAttribute("data-done"), memory: !!el.querySelector("small") }; }),
  key: { words: document.querySelector("[data-lesson-key]")?.textContent.trim(), href: document.querySelector("[data-lesson-key]")?.getAttribute("href") },
  allDone: !!document.querySelector("[data-lesson-done]"),
  alert: document.querySelector("main [role=alert]")?.textContent ?? null,
}));
const go = async (page, path, sel) => { if (!(await wake(page, path, [], sel))) throw new Error(`${path} never woke up`); };
/** Until the page knows what is done. */
const known = (page) => page.waitForSelector("a[data-practice]", { timeout: 20000 });
/** Reads what a recording was filed as off the wire, rather than trusting the screen. */
async function filing(context) {
  const wire = { filed: null };
  await context.route("**/api/analyze", async (route) => { wire.filed = /name="lessonId"\r?\n\r?\n([^\r\n]+)/.exec(route.request().postData() ?? "")?.[1] ?? null; await sleep(300); await route.fulfill(F.json(F.analyzeBody)); });
  return wire;
}
const record = async (page) => { await page.waitForSelector(REC, { timeout: 20000 }); await sleep(700); await page.click(REC); await page.waitForSelector(STOP, { timeout: 9000 }); await sleep(2600); await page.click(STOP); };

if (wants("join")) {
  const { context, page, said } = await phone(browser);
  const wire = await filing(context);
  await go(page, "/lessons/closed-mouth", "main h1"); await known(page);
  const l = await lessonAt(page);
  ok("a lesson has three practices, two of them done, and the third is next", l.practices.length === 3 && l.practices.map((p) => p.done).join() === "true,true,false" && /next/.test(l.practices[2].said), JSON.stringify(l.practices.map((p) => p.said)));
  ok("the last is said from memory, and no other", l.practices.map((p) => p.memory).join() === "false,false,true");
  ok("Talk starts that one", l.key.words === "Talk for a minute" && l.key.href === l.practices[2].href && /lesson=closed-mouth&q=3/.test(l.key.href), l.key.href);
  await page.click("[data-lesson-key]"); await page.waitForSelector(REC, { timeout: 20000 });
  ok("the recorder asks what the lesson said it would", straight(await page.textContent("main h1")).includes(straight(l.practices[2].topic)), `${l.practices[2].topic} / ${flat(await page.textContent("main h1"))}`);
  await record(page); for (let i = 0; i < 40 && !wire.filed; i++) await sleep(200);
  ok("and it is filed as that practice", /^lesson:closed-mouth:3(:|$)/.test(wire.filed ?? ""), String(wire.filed));
  ok("nothing threw", !threw(said).length, threw(said).join(" | "));
  await context.close();

  const done = await phone(browser);
  await go(done.page, "/lessons/the-landing", "main h1"); await known(done.page);
  const d = await lessonAt(done.page);
  ok("one that is done says so, and the key goes round again", d.allDone && d.key.words === "Again" && d.practices.every((p) => p.done && p.href), JSON.stringify(d.key));
  ok("a practice that is done can be pressed as well", await done.page.locator("a[data-practice='2']").click().then(() => done.page.waitForSelector(REC, { timeout: 20000 })).then(() => new URL(done.page.url()).searchParams.get("q") === "2", () => false), done.page.url());
  await done.context.close();
}

/* Unknown is not nought. A failed read used to land as "nothing done", and the key said Start on a lesson they may have finished. */
if (wants("unknown")) {
  const { context, page } = await phone(browser);
  const wire = { how: "hold" };
  await context.route("**/rest/v1/reps**", async (r) => { if (wire.how === "hold") return new Promise(() => {}); if (wire.how === "fail") return r.fulfill({ status: 500, contentType: "application/json", body: "{}" }); return r.fallback(); });
  /* not through `wake`, which waits for every bone to go: by then the page has given up on the read (lib/load.ts READ_TIMEOUT_MS) */
  await page.goto(`${BASE}/lessons/closed-mouth`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Object.keys(document.querySelector("main") ?? {}).some((k) => k.startsWith("__react")), null, { timeout: 30000 });
  await sleep(900);
  const held = await lessonAt(page);
  ok("while it is read nothing is done, nothing is next and nothing can be pressed", held.practices.every((p) => !p.done && !p.href && !/done|next/.test(p.said)) && !held.key.href && !held.alert, JSON.stringify(held));
  ok("and one that nobody ever answers is given up on, and it says so", await page.waitForSelector("main [role=alert]", { timeout: 12000 }).then(() => true, () => false));
  wire.how = "fail";
  await go(page, "/lessons/closed-mouth", "main [role=alert]"); await sleep(300);
  const lost = await lessonAt(page);
  ok("where it could not be read it says so, claims nothing, and all three still work", /didn’t load/.test(lost.alert) && lost.practices.every((p) => !p.done && p.href) && !!lost.key.href && !lost.allDone, JSON.stringify(lost));
  wire.how = "ok";
  await page.locator("main [role=alert] button").click();
  await page.waitForSelector("a[data-practice][data-done]", { timeout: 12000 }).catch(() => {});
  ok("and Try again brings it back", (await lessonAt(page)).practices.filter((p) => p.done).length === 2);
  await context.close();
}

/* Six practices named a topic that needs a job (lib/topics.ts `not`). Somebody under 18 is given the lesson's stand-in, on the page and on the recorder; a grown-up the lesson as written; and the server, which knows nobody, names none of the three. */
if (wants("pool")) {
  const SIX = [["closed-mouth", 3], ["finish-it", 2], ["or-rather", 2], ["change-gear", 2], ["short-and-concrete", 1], ["second-pass", 1]];
  const JOB = /worst job you've ever done|Explain your work to a ten-year-old|job you're not qualified for/i;
  const plain = (html) => straight(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"'));
  for (const [who, ageBand] of [["somebody under 18", "u18"], ["a grown-up", "18_24"]]) {
    const { context, page } = await phone(browser, { set: { "ethos.onboarding": JSON.stringify({ answers: { ageBand, goal: "sharper", pains: ["fillers"], level: "some", context: null }, step: 14, done: true, start: "easy", synced: true, walk: 4 }) } });
    const seen = [];
    for (const [id, q] of SIX) {
      const server = JOB.test(plain(await context.request.get(`${BASE}/lessons/${id}`).then((r) => r.text())));
      await go(page, `/lessons/${id}`, "main h1"); await known(page);
      const topic = (await lessonAt(page)).practices[q - 1].topic;
      await go(page, `/rep?lesson=${id}&q=${q}`, REC);
      const asked = straight(await page.textContent("main h1"));
      seen.push({ id, q, server, topic, same: asked.includes(straight(topic)), job: JOB.test(straight(topic)) });
    }
    ok(`the page the server sends names no job on the six (${who})`, seen.every((r) => !r.server), JSON.stringify(seen.filter((r) => r.server)));
    ok(`${who} is given ${ageBand === "u18" ? "the stand-in" : "the six as written"}, the same on the lesson and on its recorder`, seen.every((r) => r.topic && r.same && r.job === (ageBand !== "u18")), JSON.stringify(seen.filter((r) => !(r.topic && r.same && r.job === (ageBand !== "u18")))));
    await context.close();
  }
}

if (wants("skill")) {
  const { context, page, said } = await phone(browser);
  const wire = await filing(context);
  const key = async () => { await page.waitForFunction(() => { const b = document.querySelector(".shelf .key[data-tone='go']"); return b && !b.getAttribute("aria-disabled"); }, null, { timeout: 15000 }); await page.locator(".shelf .key[data-tone='go']").click(); };
  await go(page, "/practice/pause", "[data-skill-step=what]"); await key();
  await page.waitForSelector("[data-telling='1']", { timeout: 9000 }).catch(() => {}); await sleep(900);
  ok("the same thing is said two ways, and each can be heard again", (await page.locator("[data-telling]").count()) === 2 && (await page.locator("[data-telling]").first().getAttribute("aria-label")).includes("(pause)"));
  const goKey = () => page.evaluate(() => document.querySelector(".shelf .key[data-tone='go']").getAttribute("aria-disabled") !== "true");
  const answered = () => page.evaluate(() => ({ asks: !!document.querySelector("[data-asks]"), ticked: [...document.querySelectorAll("[data-telling]")].map((c) => !!c.querySelector(".way-name .land")), good: [...document.querySelectorAll("[data-telling]")].map((c) => c.dataset.mark === "good") }));
  await page.locator("[data-telling='1']").click(); await sleep(400);
  const hurried = await answered();
  ok("nobody has to wait for him to finish: a tap brings both, and is not an answer", hurried.asks && !hurried.ticked.includes(true) && !(await goKey()), JSON.stringify(hurried));
  await page.locator("[data-telling='0']").click(); await sleep(900);
  const other = await answered();
  ok("the other one stays as it is, the tick lands on the right one, and the key comes up", other.ticked.join() === "false,true" && !other.good.includes(true) && !other.asks && (await goKey()), JSON.stringify(other));
  await key(); await page.waitForSelector("[data-skill-step=how]"); await sleep(1100);
  await page.locator("main .ico").first().click(); await page.waitForSelector("[data-skill-step=ways] [data-telling='1']"); await sleep(1100);
  ok("back from the next screen it is as they left it", (await answered()).ticked.join() === "false,true" && (await goKey()));
  await key();
  await page.waitForSelector("[data-skill-step=how]"); await sleep(900);
  const ways = page.locator("[data-skill-step=how] [role=radio]");
  ok("three ways to do it, one of them ready", (await ways.count()) === 3 && (await page.locator("[data-skill-step=how] [role=radio][aria-checked=true]").count()) === 1);
  const picked = straight(await ways.nth(1).textContent()).replace(/my pick/, "").trim(); await ways.nth(1).click(); await key();
  await page.waitForSelector(REC, { timeout: 25000 });
  const at = new URL(page.url()).searchParams;
  ok("Talk opens that skill's own next practice, and comes back here for its number", !!at.get("lesson") && !!at.get("q") && at.get("back") === "/practice/pause?done=1", page.url());
  await sleep(500);
  ok("and the recorder leads with the way they picked", straight(await page.textContent("main")).includes(picked), picked);
  await record(page); for (let i = 0; i < 40 && !wire.filed; i++) await sleep(200);
  ok("so it is on the record like any other", new RegExp(`^lesson:${at.get("lesson")}:${at.get("q")}(:|$)`).test(wire.filed ?? ""), String(wire.filed));
  await go(page, "/practice/pause?done=1", "[data-skill-step=after]"); await page.waitForSelector(".skill-after .huge", { timeout: 15000 }).catch(() => {});
  ok("the number it comes back with is You's", /^\d/.test(await page.locator(".skill-after .huge").textContent().catch(() => "")));
  ok("nothing threw", !threw(said).length, threw(said).join(" | "));
  await context.close();
}

/* He leans on the first of the two and his question stands beside him: a fourth line of it was behind the card. */
if (wants("asks")) {
  for (const id of ["fillers", "pause", "repairs", "pace", "range"]) {
    const { context, page } = await phone(browser);
    await go(page, `/practice/${id}`, "[data-skill-step=what]");
    await page.waitForFunction(() => { const b = document.querySelector(".shelf .key[data-tone='go']"); return b && !b.getAttribute("aria-disabled"); }, null, { timeout: 15000 });
    await page.locator(".shelf .key[data-tone='go']").click();
    await page.waitForSelector("[data-telling='1']", { timeout: 15000 }); await sleep(1400);
    await page.locator("[data-telling='1']").click(); await sleep(400); await page.locator("[data-telling='1']").click(); await sleep(900);
    const bad = [];
    for (const [w, h] of [[320, 568], [360, 640], [375, 667], [393, 852], [430, 932]]) {
      await dress(page, [w, h], "light"); await sleep(200);
      const at = await page.evaluate(() => { const box = document.querySelector("[data-body]"); box.scrollTop = 0; const q = document.querySelector(".speak .bub").getBoundingClientRect(); const top = document.querySelector(".way-card").getBoundingClientRect().top; box.scrollTop = box.scrollHeight; const why = document.querySelector(".way-note").getBoundingClientRect(); return { clear: Math.round(top - q.bottom), why: Math.round(document.querySelector(".shelf").getBoundingClientRect().top - why.bottom) }; });
      if (at.clear < 4 || at.why < 4) bad.push(`${w}: ${JSON.stringify(at)}`);
    }
    ok(`${id}: his question is clear of the first card at every width, and what is different can be read`, !bad.length, bad.join(" | "));
    await context.close();
  }
}

/* Leaving the recorder without having talked came back to "Up. That's the right way." over the number of the recording before it, on every iPhone whose Safari cannot say where back goes. */
if (wants("after")) {
  const { context, page, said } = await phone(browser);
  await context.addInitScript(() => { try { Object.defineProperty(window, "navigation", { value: undefined, configurable: true }); } catch {} });
  await go(page, "/rep?lesson=inside-or-after&q=1&back=%2Fpractice%2Fpause%3Fdone%3D1", REC); await sleep(700);
  await page.locator("[data-under='not-now']").click(); await page.waitForURL(/\/practice\/pause/, { timeout: 30000 }).catch(() => {}); await sleep(900);
  ok("Not now from the recorder goes back to the walk, and to no number", new URL(page.url()).search === "" && (await page.locator("[data-skill-step=what]").count()) === 1, page.url());
  ok("nothing threw", !threw(said).length, threw(said).join(" | "));
  /* a year of them, so the line is as full as it gets */
  F.repsMode.rows = F.lifeRows(80, "now");
  await go(page, "/practice/pause?done=1", ".skill-after .huge"); await sleep(2200);
  const bad = [];
  for (const [w, h] of [[320, 568], [360, 640], [375, 667], [393, 852], [430, 932]]) {
    await dress(page, [w, h], "light"); await sleep(300);
    const at = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect(); const seen = (el) => el.getBoundingClientRect();
      const bars = [...document.querySelectorAll(".skill-end .line > i")], up = bars.filter((b) => b.hasAttribute("data-up"));
      /* on the grid he is drawn on (components/demos/rig.ts), his soles are at 430 of 450 and his ear starts at 48 of 420 */
      const him = box(".skill-end-him"), line = box(".skill-end .line"), feet = him.top + him.height * (430 / 450);
      return { feet: Math.round(line.bottom - 5 - feet), page: Math.round(innerWidth - 16 - him.right), last: Math.round(him.left + him.width * (48 / 420) - seen(up.at(-1)).right), bars: up.length, words: Math.round(him.top + him.height * 0.06 - box(".skill-after").bottom), foot: Math.round(box(".shelf").top - line.bottom) };
    });
    if (Math.abs(at.feet) > 2 || at.page < 0 || at.last < 0 || at.bars !== 26 || at.words < 0 || at.foot < 0) bad.push(`${w}: ${JSON.stringify(at)}`);
  }
  F.repsMode.rows = null;
  ok("he stands on the end of the line, inside the page, past the newest bar and under the words, on every phone", !bad.length, bad.join(" | "));
  await context.close();
}

if (wants("old")) {
  const { context } = await phone(browser);
  const to = async (path) => { const r = await context.request.get(`${BASE}${path}`); return `${r.status()} ${new URL(r.url()).pathname}${new URL(r.url()).search}`; };
  for (const [from, want] of [["/lesson/filler", "200 /lessons/the-cold-open"], ["/lesson/filler?from=log", "200 /lessons/the-cold-open?from=log"], ["/lesson/pause", "200 /lessons/the-landing"], ["/lesson/nothing", "404 /lesson/nothing"], ["/words", "200 /say"], ["/lessons/nothing", "404 /lessons/nothing"], ["/practice/nothing", "404 /practice/nothing"]]) { const got = await to(from); ok(`${from} goes to ${want.slice(4)}${want.startsWith("404") ? ", which is not here" : ""}`, got === want, got); }
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f).length;
console.log(`\n${findings.length - failed}/${findings.length} checks passed`);
process.exit(failed ? 1 : 0);
