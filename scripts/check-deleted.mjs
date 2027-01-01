/**
 * What is deleted, and what one person leaves on a phone, never comes back
 * (lib/what-is-kept.ts, lib/going.ts), in a real browser against the look fixtures:
 *
 *   log       deleted on its own page, which goes with it: they are in the Log, it is not listed,
 *             and it is offered back there for as long as they stay. They leave, and the server is
 *             asked; not listed while it still has it, nor once it has not
 *   undo      offered back and taken: it is in its place, and nothing is ever asked
 *   away      the phone put away while Undo stands: the server is asked at once
 *   refused   the server will not, and they have moved on: it is back in the Log, and the
 *             strip over the tabs says so
 *   offline   no internet: off the screen, owed, and done the moment there is some
 *   later     owed from last time: done on the next open, for the account that asked and
 *             no other
 *   tomorrow  the day after, the recorder does not open on a sentence out of it
 *   two       two people and one phone: each is offered the one they left part way, and a
 *             third is offered none
 *
 *   node scripts/check-deleted.mjs [scene ...]        (the server as for scripts/peek.mjs)
 */
import { json, reps, supabaseRoute } from "./look-fixtures.mjs";
import { LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let failed = 0;
const ok = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };

const ID = "rep-22";
const LINE = { text: "I told my doctor ‖ I had stopped", at: 12 };
const cue = (givenOn) => ({ v: 1, cue: { kind: "filler", word: "um", from: 4, last: 4, givenOn, answeredOn: null, tries: 0, line: LINE }, aside: [], at: "2026-01-01T09:00:00.000Z" });

/** A phone, and a server that has every recording until it is asked to delete one and has had `slow` ms to. */
async function start({ says = () => json({ ok: true, deleted: 1 }), slow = 0, ...more } = {}) {
  const at = await phone(browser, more);
  const s = { ...at, asked: [], gone: new Set(), off: false };
  await at.context.route("**/api/recordings/*", async (r) => {
    if (s.off) return r.abort("internetdisconnected").catch(() => {});
    s.asked.push(r.request().url().split("/").pop());
    await sleep(slow);
    const answer = says();
    if (answer.status === 200) s.gone.add(s.asked.at(-1));
    await r.fulfill(answer).catch(() => {});
  });
  /* the rows as they are when they are asked for, not when the answer goes out */
  await at.context.route("http://supabase.local/rest/v1/reps**", async (r) => {
    const had = new Set(s.gone);
    let out;
    await supabaseRoute({ request: () => r.request(), fulfill: async (x) => { out = x; }, continue: async () => {}, abort: async () => {} });
    if (!out) return r.fallback();
    try { const rows = JSON.parse(out.body); if (Array.isArray(rows)) out.body = JSON.stringify(rows.filter((x) => !had.has(x.id))); } catch {}
    return r.fulfill(out);
  });
  return s;
}
/* The Log is a month of days (DECISIONS #987), and each of these was made on a day of its own: so a recording is in it where a day has its score. */
const DAYS = ".log-day[data-spoken]";
const scoreOf = (id) => String(reps.find((r) => r.id === id).ethos_index);
const listed = (page, id = ID) => page.locator(DAYS).evaluateAll((days, score) => days.filter((d) => d.textContent.trim() === score).length, scoreOf(id));
const strip = (page) => page.evaluate(() => document.querySelector("[data-strip=refused] .toast")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const owed = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem("ethos.going") ?? "[]")).map((g) => g.id).join());
/** From the Log into it, as people do, and deleted there: the red words, the question, and back in the Log without it. */
async function press({ page, said }, before = async () => {}) {
  await wake(page, "/history?view=daily", said, DAYS);
  await page.locator(DAYS, { hasText: scoreOf(ID) }).first().tap();
  await page.locator(`[data-look=log-day] a[href*="/rep/${ID}"]`).tap();
  await page.waitForSelector('[data-stored=""]', { timeout: 30000 });
  await sleep(900);
  await before();
  await page.getByRole("button", { name: "Delete this recording" }).tap();
  await sleep(1200); /* a red key takes no press in its first second (components/press/second-tap.ts) */
  await page.getByRole("button", { name: "Delete it" }).tap();
  await page.waitForURL(/\/history/, { timeout: 20000 });
  await page.waitForSelector("[data-strip=undo] .toast", { timeout: 9000 });
  await sleep(700);
}
const leave = async (page) => { await page.locator('nav.tabs a[href="/you"]').tap(); await page.waitForURL(/\/you/, { timeout: 20000 }); await sleep(700); };
const toLog = async (page) => { await page.locator("nav.tabs a", { hasText: "Log" }).tap(); await page.waitForURL(/\/history/, { timeout: 20000 }); await page.waitForSelector(DAYS, { timeout: 20000 }); };

const SCENES = {
  async log() {
    const s = await start({ slow: 5000 });
    await press(s); await sleep(2000);
    ok("log: gone from the Log, offered back there, and nothing is asked while it is", (await listed(s.page)) === 0 && (await s.page.locator("[data-strip=undo] .toast .key").count()) === 1 && s.asked.length === 0, s.asked.join());
    await leave(s.page); await toLog(s.page); await sleep(400);
    ok("log: they left, and it is not listed while the server still has it", (await listed(s.page)) === 0 && !s.gone.has(ID));
    await sleep(6000);
    ok("log: and once it has not", (await listed(s.page)) === 0 && s.gone.has(ID) && s.asked.length === 1, s.asked.join());
    return s;
  },
  async undo() {
    const s = await start();
    await press(s);
    await s.page.locator("[data-strip=undo] .toast .key").tap(); await sleep(900);
    ok("undo: it is in its place again", (await listed(s.page)) === 1 && (await s.page.locator(DAYS).last().innerText()).trim() === scoreOf(ID) && (await owed(s.page)) === "");
    await leave(s.page); await sleep(1500);
    ok("undo: and nothing is ever asked", s.asked.length === 0, s.asked.join());
    return s;
  },
  async away() {
    const s = await start();
    await press(s); ok("away: nothing is asked while it can be undone", s.asked.length === 0);
    await s.page.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
    await sleep(600);
    ok("away: the phone put away, the server is asked at once", s.asked.join() === ID, s.asked.join());
    /* back before the server has answered: an Undo would put back a row there is nothing behind */
    await s.page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
    await sleep(500);
    ok("away: and it is not offered back once it has been asked for", (await s.page.locator("[data-strip=undo] .toast .key").count()) === 0 && (await listed(s.page)) === 0);
    return s;
  },
  async refused() {
    const s = await start({ says: () => json({ error: "That didn’t delete. Try again." }, 502) });
    await press(s); await leave(s.page);
    await s.page.waitForSelector("[data-strip=refused] .toast", { timeout: 15000 }).catch(() => {});
    ok("refused: said on the strip, with a way to ask again", (await strip(s.page)) === "That recording didn’t delete It’s still in your Log Try again", await strip(s.page));
    await toLog(s.page); await sleep(400);
    ok("refused: and it is back in the Log", (await listed(s.page)) === 1 && (await owed(s.page)) === "");
    return s;
  },
  async offline() {
    const s = await start();
    await press(s, async () => { s.off = true; await s.context.setOffline(true); await sleep(400); });
    ok("offline: off the Log, and it is owed", (await listed(s.page)) === 0 && (await owed(s.page)) === ID);
    await sleep(7200);
    ok("offline: and still offered back, however long they take", (await s.page.locator("[data-strip=undo] .toast .key").count()) === 1 && s.asked.length === 0);
    await leave(s.page);
    ok("offline: they have left it, and it is owed still", (await owed(s.page)) === ID);
    s.off = false; await s.context.setOffline(false); await sleep(2500);
    ok("offline: done as soon as there is a network", s.asked.includes(ID) && (await owed(s.page)) === "", s.asked.join());
    return s;
  },
  async later() {
    const s = await start();
    await s.page.addInitScript(() => { if (sessionStorage.getItem("later")) return; sessionStorage.setItem("later", "1"); const at = Date.now() - 90_000; localStorage.setItem("ethos.going", JSON.stringify([{ id: "rep-21", sent: null, of: "u1", at, offered: true }, { id: "rep-20", sent: null, of: "somebody-else", at, offered: false }])); });
    await wake(s.page, "/history", s.said, DAYS); await sleep(4000);
    ok("later: finished on the next open", s.asked.join() === "rep-21" && (await listed(s.page, "rep-21")) === 0, s.asked.join());
    ok("later: never as somebody else, whose own it goes on waiting for", (await owed(s.page)) === "rep-20", await owed(s.page));
    return s;
  },
  async tomorrow() {
    const s = await start();
    await s.page.addInitScript((c) => { if (sessionStorage.getItem("cue")) return; sessionStorage.setItem("cue", "1"); localStorage.setItem("ethos.cue", c); }, JSON.stringify({ uid: "u1", state: cue("2026-01-01") }));
    const recorder = async () => { await wake(s.page, "/rep?topic=t2&ready=1&back=%2F", s.said, 'main button[data-record="start"]'); await sleep(1500); const says = async () => (await s.page.locator("main").innerText()).replace(/\s+/g, " "), first = await says();
      /* the sentence to say first has the page to itself, and what it is about comes after it, over the topic */
      const skip = s.page.getByRole("button", { name: "Skip" }); if (!(await skip.count())) return first; await skip.first().tap(); await sleep(1200); return `${first} ${await says()}`; };
    const before = await recorder();
    await press(s); await leave(s.page); await sleep(1500);
    const after = await recorder();
    ok("tomorrow: it opened on what they said", /I had stopped/.test(before), before.slice(0, 160));
    ok("tomorrow: the number stands, and the words are not theirs", /“um” 4 times/.test(after) && !/doctor|stopped/.test(after) && !/doctor|stopped/.test(await s.page.evaluate(() => JSON.stringify(localStorage))), after.slice(0, 160));
    return s;
  },
  async two() {
    const s = await start();
    await wake(s.page, "/about", s.said);
    await s.page.evaluate(async () => {
      const db = await new Promise((res) => { const r = indexedDB.open("ethos-kept", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes", { keyPath: "id" }); r.onsuccess = () => res(r.result); });
      const d = new Date(), keptOn = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
      const tx = db.transaction("takes", "readwrite");
      for (const [owner, seconds] of [["u1", 34], ["u2", 41]]) tx.objectStore("takes").put({ id: owner, href: "/rep?lesson=the-landing&q=1", name: "The landing", seconds, keptOn, rep: { id: owner, createdAt: Date.now() - 60_000, audio: new Blob([new Uint8Array(4000)], { type: "audio/webm" }), filename: "rep.webm", fields: {}, owner } });
      await new Promise((res) => { tx.oncomplete = res; });
      db.close();
    });
    const offered = {};
    for (const id of ["u1", "u2", "u3"]) {
      await s.page.addInitScript((id) => { for (const k of ["sb-supabase-auth-token", "sb-supabase.local-auth-token"]) { const t = JSON.parse(localStorage.getItem(k)); t.user.id = id; localStorage.setItem(k, JSON.stringify(t)); } }, id);
      await wake(s.page, "/", s.said, "[data-look=today]"); await sleep(2400);
      offered[id] = /\d:\d\d recording is still here/.exec(await s.page.locator(".today-foot").innerText())?.[0] ?? "none";
    }
    ok("two: each is offered their own, and a third none", offered.u1 === "0:34 recording is still here" && offered.u2 === "0:41 recording is still here" && offered.u3 === "none", JSON.stringify(offered));
    return s;
  },
};
const want = process.argv.slice(2);
for (const [name, scene] of Object.entries(SCENES)) {
  if (want.length && !want.includes(name)) continue;
  const s = await scene().catch((e) => { ok(`${name}: ran`, false, e.message.split("\n")[0]); return null; });
  if (s) { const threw = s.said.filter((x) => x.startsWith("THREW") && !/Unexpected (token|end)|localStorage/.test(x)); ok(`${name}: no page errors`, threw.length === 0, threw.join(" | ")); await s.context.close(); }
}
await browser.close();
console.log(failed ? `\n${failed} to fix` : "\nall of it stays gone");
process.exit(failed ? 1 : 0);
