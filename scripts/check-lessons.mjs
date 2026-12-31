/**
 * A lesson and a skill, end to end, in a real browser.
 *
 * A lesson is only a lesson if its three practices join up, so this walks the join: the
 * lesson, its next practice, the recorder, and what the recording is filed as, which is
 * the only record there is of having done it (lib/lesson-progress.ts). Then the ways in and
 * out of it: the sheet that opens it is what is under it, and one in a skill they have never
 * recorded in is heard before it is tried. Then what the page says while what is done is not
 * known, whose topics it shows, and a skill told from its first screen to the recording it
 * leads to: he asks which of two was better, nothing sounds until it is pressed, he answers what
 * they say, and nobody who has not talked is shown a number for it. Once it is done it is closed:
 * the phone's own back is where they were before it, and never its microphone. Every address that
 * used to be a page still goes somewhere.
 *
 *   npx next dev -p 3123      (as for scripts/peek.mjs)
 *   node scripts/check-lessons.mjs                 all of it
 *   node scripts/check-lessons.mjs pool skill      some of it: join sheet fifteen unknown pool skill closed asks after old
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
  again: { words: document.querySelector("[data-lesson-again]")?.textContent.trim(), href: document.querySelector("[data-lesson-again]")?.getAttribute("href") },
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
/** What is carried from one page into the next is written on the root while it goes (components/press/carry.ts). A page that took longer than eight seconds to come is simply a new page, so this wants a build, or pages the dev server has made already. */
const crossings = (page) => page.evaluate(() => { window.__crossed = []; new MutationObserver(() => { const how = document.documentElement.dataset.crossing; if (how) window.__crossed.push(how); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-crossing"] }); });
const crossed = (page) => page.evaluate(() => window.__crossed ?? []);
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
  await go(done.page, "/lessons/the-landing", "[data-lesson-again]");
  const d = await lessonAt(done.page);
  ok("one that is done is its record, and the key is the lesson after it", d.allDone && !d.practices.length && (await done.page.locator(".lesson-whole svg").count()) > 0 && /^Next: \S/.test(d.key.words) && /^\/lessons\//.test(d.key.href), JSON.stringify(d.key));
  ok("and it can be done again, from the first of its three", d.again.words === "Again" && /lesson=the-landing&q=1(&|$)/.test(d.again.href) && await done.page.click("[data-lesson-again]").then(() => done.page.waitForSelector(REC, { timeout: 20000 })).then(() => true, () => false), JSON.stringify(d.again));
  await done.context.close();
}

/* Back from a lesson went to Today with nothing over it, and the lesson after it had to be found again. */
if (wants("sheet")) {
  const { context, page, said } = await phone(browser);
  const UP = "[data-look=lessons] [data-on] [data-lesson]", up = () => page.waitForSelector(UP, { timeout: 20000 }).then(() => sleep(700)).then(() => page.locator(UP).count()).then((n) => n === 3, () => false);
  const landing = page.locator("[data-lesson=the-landing]");
  await go(page, "/?lessons", UP); await sleep(600);
  await page.click("#skill-pause"); await sleep(300);
  await landing.click(); await page.waitForSelector("[data-lesson-again]", { timeout: 20000 }); await sleep(500);
  await page.goBack(); ok("back from a lesson is the sheet it was pressed in, on the same skill", (await up()) && (await landing.isVisible()), page.url());
  await sleep(600); await landing.click(); await page.waitForSelector("[data-lesson-again]", { timeout: 20000 }); await sleep(500);
  await page.locator(".screen-bar-back").click(); ok("and so is its own way back", (await up()) && (await landing.isVisible()), page.url());
  await sleep(600); await page.click("[data-look=sheet-done]"); await sleep(900);
  ok("put away, it is Today, and the sheet is not in the address any more", new URL(page.url()).pathname === "/" && !new URL(page.url()).search && !(await page.locator("[data-look=lessons]").count()), page.url());

  await go(page, "/?lessons", UP); await sleep(600);
  await page.click("#skill-pace"); await sleep(300); await page.click("[data-lesson=change-gear]");
  await page.waitForSelector("[data-skill-step=ways] [data-pair]", { timeout: 25000 });
  ok("a lesson in a skill they have never recorded in is the two ways first", /^\/practice\/pace$/.test(new URL(page.url()).pathname) && new URL(page.url()).searchParams.get("lesson") === "change-gear", page.url());
  await page.locator("[data-pair=b]").click(); await page.waitForFunction(() => document.querySelector(".pair-next .key[data-tone=go]:not([aria-disabled=true])"), null, { timeout: 9000 });
  ok("and then its key is Talk", flat(await page.locator(".pair-next .key").textContent()).startsWith("Talk for a minute"));
  await crossings(page); await page.locator(".pair-next .key").click(); await page.waitForSelector(REC, { timeout: 25000 });
  ok("which goes on into the recorder in one move, as the end of the first run does", (await crossed(page)).includes("first"), JSON.stringify(await crossed(page)));
  const at = new URL(page.url()).searchParams;
  ok("on the lesson they pressed, and it comes back to that lesson", at.get("lesson") === "change-gear" && at.get("q") === "1" && at.get("back") === "/lessons/change-gear?from=today", page.url());
  ok("nothing threw", !threw(said).length, threw(said).join(" | "));
  await context.close();
}

/* The last of all fifteen, and the sheet once there is no next one. */
if (wants("fifteen")) {
  F.repsMode.rows = F.lifeRows(45, "now");
  const last = F.repsMode.rows.reduce((a, b) => (a.created_at > b.created_at ? a : b)).lesson_id.split(":")[1];
  const { context, page, said } = await phone(browser);
  await go(page, `/lessons/${last}`, "[data-all-lessons]"); await sleep(900);
  ok("the lesson that finished them says so, over five whole records", flat(await page.textContent("[data-all-lessons] h1")) === "All fifteen lessons done" && flat(await page.textContent("[data-all-lessons]")).includes("45 recordings, five skills.") && (await page.locator(".all-five svg").count()) === 5);
  ok("and the key is the next recording", /^\/rep\?/.test(await page.locator("[data-all-lessons] a.key").getAttribute("href")), await page.locator("[data-all-lessons] a.key").getAttribute("href"));
  await go(page, `/lessons/${last === "the-landing" ? "closed-mouth" : "the-landing"}`, "[data-lesson-done]");
  ok("on any other it does not", !(await page.locator("[data-all-lessons]").count()));
  await go(page, "/?lessons", "[data-look=lessons] [data-on] [data-lesson]"); await sleep(400);
  const tabs = await page.locator("[role=tab]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  ok("and in the sheet there is no next one, and every record is whole", !(await page.locator("[data-next-lesson]").count()) && tabs.length === 5 && tabs.every((t) => / 9 of 9 done$/.test(t)) && (await page.locator("[data-lesson][data-done]").count()) === 15, tabs.join());
  ok("nothing threw", !threw(said).length, threw(said).join(" | "));
  F.repsMode.rows = null;
  await context.close();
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
  await page.waitForSelector("[data-pair=a]", { timeout: 9000 });
  const answered = () => page.evaluate(() => ({ asks: !!document.querySelector("[data-asks]"), named: [...document.querySelectorAll("[data-telling] .play-name")].map((n) => n.textContent.trim()), ticked: [...document.querySelectorAll("[data-telling]")].map((c) => !!c.querySelector(".way-name > svg")), key: !!document.querySelector(".pair-next .key[data-tone=go]:not([aria-disabled=true])") }));
  const first = await answered();
  ok("the two are there with both answers under them, and their names are not", first.asks && first.named.join() === "The first,The second" && !first.key && (await page.locator("[data-pair]:not([aria-disabled=true])").count()) === 2, JSON.stringify(first));
  await sleep(2600);
  ok("and nothing sounds by itself", (await page.locator(".player[data-on]").count()) === 0);
  await page.locator("[data-telling='1'] .play-key").click(); await sleep(500);
  const heard = await answered();
  ok("each is heard with a press, one at a time, and that is not an answer", heard.asks && !heard.ticked.includes(true) && (await page.locator(".player[data-on]").count()) === 1 && (await page.locator("[data-telling='1'] .player[data-on]").count()) === 1, JSON.stringify(heard));
  await page.locator("[data-pair=a]").click(); await page.waitForFunction(() => document.querySelector(".pair-next .key[data-tone=go]:not([aria-disabled=true])"), null, { timeout: 9000 }).catch(() => {}); await sleep(500);
  const other = await answered();
  ok("the other one is theirs, the tick is on the right one, and the key comes up", other.ticked.join() === "false,true" && /yours$/.test(other.named[0]) && !/yours/.test(other.named[1]) && !other.asks && other.key, JSON.stringify(other));
  const says = straight(await page.locator(".speak").innerText().catch(() => ""));
  ok("he says what to listen for, and the better one is played to them there and then", /Listen to the gap in the second one\./.test(says) && (await page.waitForSelector("[data-telling='1'] .player[data-on]", { timeout: 4000 }).then(() => true, () => false)) && !(await page.locator("[data-telling='0'] .player[data-on]").count()), says);
  await key(); await page.waitForSelector("[data-skill-step=how]"); await sleep(1100);
  await page.locator("main .ico").first().click(); await page.waitForSelector("[data-skill-step=ways] [data-telling='1']"); await sleep(1100);
  const back = await answered();
  ok("back from the next screen it is as they left it", back.ticked.join() === "false,true" && back.key, JSON.stringify(back));
  await key();
  await page.waitForSelector("[data-skill-step=how]"); await sleep(900);
  ok("the number they have now is between the three and the key", /^\d/.test(flat(await page.locator(".how-last").textContent().catch(() => ""))));
  const ways = page.locator("[data-skill-step=how] [role=radio]");
  ok("three ways to do it, one of them ready", (await ways.count()) === 3 && (await page.locator("[data-skill-step=how] [role=radio][aria-checked=true]").count()) === 1);
  const picked = straight(await ways.nth(1).textContent()).replace(/my pick/, "").trim(); await ways.nth(1).click(); await crossings(page); await key();
  await page.waitForSelector(REC, { timeout: 25000 });
  ok("the last of its pages goes on into the recorder in one move", (await crossed(page)).includes("first"), JSON.stringify(await crossed(page)));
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

/* Done is done. A lesson that was finished left its microphone under the page they came to, and the phone's own back opened it, ready to record again. */
if (wants("closed")) {
  const { context, page } = await phone(browser);
  await filing(context);
  const key = async () => { await page.waitForFunction(() => { const b = document.querySelector(".shelf .key[data-tone='go']"); return b && !b.getAttribute("aria-disabled"); }, null, { timeout: 25000 }); await page.locator(".shelf .key[data-tone='go']").first().click(); };
  await go(page, "/you", "main"); await go(page, "/practice/pause?from=you", "[data-skill-step=what]"); await key();
  await page.locator("[data-pair=b]").click({ timeout: 15000 }); await key(); await page.waitForSelector("[data-skill-step=how]"); await sleep(900); await key();
  await record(page); await page.waitForSelector("[data-results]", { timeout: 30000 });
  /* a key of the results and no other: the next page has one of its own in the same place */
  for (let i = 0; i < 12 && (await page.locator("[data-results]").count()); i++) { await page.mouse.click(196, 14).catch(() => {}); await sleep(500); await page.locator("[data-results] .shelf .key[data-tone='go']:not([aria-disabled=true])").first().click({ timeout: 6000 }).catch(() => {}); await sleep(1400); }
  await page.waitForSelector("[data-skill-step=after]", { timeout: 30000 }).catch(() => {});
  ok("it comes back to its own last page", new URL(page.url()).pathname === "/practice/pause" && new URL(page.url()).searchParams.get("done") === "1", page.url());
  await key().catch(() => {}); await page.waitForURL((u) => u.pathname === "/you", { timeout: 20000 }).catch(() => {}); await sleep(900);
  ok("Done is back where they came from", new URL(page.url()).pathname === "/you", page.url());
  await page.goBack({ timeout: 5000 }).catch(() => {}); await sleep(900);
  ok("and the phone's own back from there is no page of the lesson", !/^\/(rep|practice)/.test(new URL(page.url()).pathname), page.url());
  await context.close();
}

/* A fourth line of what he asks was once behind what there is to hear. It is clear of it before they answer, and what he says to the answer is clear of it after. */
if (wants("asks")) {
  for (const id of ["fillers", "pause", "repairs", "pace", "range"]) {
    const { context, page } = await phone(browser);
    await go(page, `/practice/${id}`, "[data-skill-step=what]");
    await page.waitForFunction(() => { const b = document.querySelector(".shelf .key[data-tone='go']"); return b && !b.getAttribute("aria-disabled"); }, null, { timeout: 15000 });
    await page.locator(".shelf .key[data-tone='go']").click();
    await page.waitForSelector("[data-pair=b]", { timeout: 15000 }); await sleep(1400);
    const bad = [], SIZES = [[320, 568], [360, 640], [375, 667], [393, 852], [430, 932]];
    /* from the last of what he says to the first of the two, and how tall the line of each is */
    const look = () => page.evaluate(() => { const box = document.querySelector("[data-body]"); box.scrollTop = 0; const says = [...document.querySelectorAll(".walk-now > .bub")].at(-1).getBoundingClientRect(), clear = Math.round(document.querySelector("[data-telling='0']").getBoundingClientRect().top - says.bottom); box.scrollTop = box.scrollHeight; const why = document.querySelector(".way-note")?.getBoundingClientRect(); return { clear, tall: [...document.querySelectorAll("[data-telling] .play-line")].map((l) => Math.round(l.getBoundingClientRect().height)), why: why ? Math.round(document.querySelector(".shelf").getBoundingClientRect().top - why.bottom) : null }; });
    for (const [w, h] of SIZES) {
      await dress(page, [w, h], "light"); await sleep(300);
      const at = await look();
      if (at.clear < 4 || at.tall.some((t) => t < 60)) bad.push(`${w}, asked: ${JSON.stringify(at)}`);
    }
    await page.locator("[data-pair=b]").click(); await sleep(1200);
    for (const [w, h] of SIZES) {
      await dress(page, [w, h], "light"); await sleep(600);
      const at = await look();
      if (at.clear < 4 || at.why < 4 || at.tall.some((t) => t < 32)) bad.push(`${w}, answered: ${JSON.stringify(at)}`);
    }
    ok(`${id}: what he says is clear of what there is to hear at every width, both lines can be read, and so can what is different`, !bad.length, bad.join(" | "));
    await context.close();
  }
}

/* Leaving the recorder without having talked came back to "Up. That's the right way." over the number of the recording before it, on every iPhone whose Safari cannot say where back goes. */
if (wants("after")) {
  const { context, page, said } = await phone(browser);
  await context.addInitScript(() => { try { Object.defineProperty(window, "navigation", { value: undefined, configurable: true }); } catch {} });
  await go(page, "/rep?lesson=inside-or-after&q=1&back=%2Fpractice%2Fpause%3Fdone%3D1", REC); await sleep(700);
  await page.locator(".flow-bar .ico").first().click(); await page.waitForURL(/\/practice\/pause/, { timeout: 30000 }).catch(() => {}); await sleep(900);
  ok("the cross on the recorder goes back to the walk, and to no number", new URL(page.url()).search === "" && (await page.locator("[data-skill-step=what]").count()) === 1, page.url());
  ok("nothing threw", !threw(said).length, threw(said).join(" | "));
  /* so many of them that the line is as full as it gets, and not one um in the last: he has come for that */
  F.repsMode.rows = F.lifeRows(60, "now");
  await go(page, "/practice/fillers?done=1", ".skill-after .huge"); await sleep(2200);
  ok("he comes for good news: not one of them", (await page.locator(".skill-stage[data-him=up] .skill-him .demos").count()) === 1, await page.locator(".skill-title").textContent());
  const bad = [];
  for (const [w, h] of [[320, 568], [360, 640], [375, 667], [393, 852], [430, 932]]) {
    await dress(page, [w, h], "light"); await sleep(300);
    const at = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const bars = [...document.querySelectorAll(".skill-stage .line > i")], up = bars.filter((b) => b.hasAttribute("data-up")), tops = up.map((b) => b.getBoundingClientRect().top);
      /* on the grid he is drawn on (components/demos/rig.ts), his soles are at 430 of 450; `him` is as wide as his box, and what of him is seen starts a tenth of the way in, or at once with his arms up */
      const him = box(".skill-him .demos"), booth = box(".skill-stage"), from = document.querySelector(".skill-stage[data-him=up]") ? 0.03 : 0.1;
      const began = document.createRange(); began.selectNodeContents(document.querySelector(".skill-ledge > span") ?? document.querySelector(".skill-ledge"));
      return { feet: Math.round(him.top + him.height * (430 / 450) - booth.bottom), key: Math.round(box(".shelf .key").top - booth.bottom), page: Math.round(innerWidth - him.right), last: Math.round(him.left + him.width * from - up.at(-1).getBoundingClientRect().right), bars: up.length, words: Math.round(booth.top - box(".skill-of").bottom), top: Math.round(Math.min(him.top + him.height * 0.06, ...tops) - booth.top), began: Math.round(him.left + him.width * 0.3 - began.getBoundingClientRect().right) };
    });
    if (at.feet < 0 || at.feet > at.key || at.page < 0 || at.last < 0 || at.bars !== 13 || at.words < 0 || at.top < 0 || at.began < 0) bad.push(`${w}: ${JSON.stringify(at)}`);
  }
  F.repsMode.rows = null;
  ok("he stands in front of the booth and over the key, inside the page, past the newest bar and clear of where they began, on every phone", !bad.length, bad.join(" | "));
  /* a few more than the time before: that page is about the number, and the bars have the booth from one end to the other, with what the first was and what the last is under them */
  await dress(page, [393, 852], "light");
  await go(page, "/practice/fillers?done=1", ".skill-after .huge"); await sleep(2200);
  const wide = [];
  for (const [w, h] of [[320, 568], [360, 640], [393, 852], [430, 932]]) {
    await dress(page, [w, h], "light"); await sleep(300);
    const at = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect(), one = (s) => box(document.querySelector(s));
      const booth = one(".skill-stage"), up = [...document.querySelectorAll(".skill-stage .line > i[data-up]")].map(box), says = [...document.querySelectorAll(".skill-ledge > span")].map(box);
      return { him: document.querySelectorAll(".skill-him").length, left: Math.round(up[0].left - booth.left), right: Math.round(booth.right - up.at(-1).right), top: Math.round(Math.min(...up.map((b) => b.top)) - booth.top), ends: says.length, apart: says.length === 2 ? Math.round(says[1].left - says[0].right) : null, in: says.length === 2 ? Math.round(booth.right - says[1].right) : null, falls: up[0].height > up.at(-1).height, words: document.querySelector(".skill-ledge").textContent };
    });
    if (at.him || at.left < 16 || at.left > 24 || at.right < 16 || at.right > 24 || at.top < 0 || at.ends !== 2 || at.apart < 8 || at.in < 8 || !at.falls) wide.push(`${w}: ${JSON.stringify(at)}`);
  }
  ok("where it is no better he is not there, and the bars have the booth from end to end, fewer ums the shorter, with both ends said", !wide.length, wide.join(" | "));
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
