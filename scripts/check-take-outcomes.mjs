/**
 * What the recorder does after Stop when a recording does not come back scored
 * (the premium-states plan, P1): what happened, what is safe and the next step,
 * every time. Each case is forced in a real browser with the look fixtures and a
 * fake mic, never production. scripts/look-recorder.mjs photographs the same
 * states; this one holds what they do and what they say.
 *
 *   short         stopped at a second: nothing is sent, the recorder is ready
 *                 again and says so under its topic, and Record has the focus
 *   offline       the network gone at Stop: "Your 0:02 is safe", and "Waiting for a signal"
 *                 as news, which is never a key; back online it sends by itself
 *   lapsed        the same on a phone put away for more than an hour, so their token has
 *                 run out as well: the phone has it at once all the same, under their name
 *   500, 503      through the ladder, four sends: a live Send it now
 *   429-day       the day's limit, 429-hour the hour's: "It sends itself at 3:40 pm" as news,
 *                 no way to record another that could not be scored either
 *   401           signed out after the outbox's refresh: Sign in, with the address
 *   consent       Not now: it is safe, it needs their yes, and Read and agree asks again.
 *                 With no signal, and nobody asked: scripts/check-in-transit.mjs o
 *   guest-full    recording without an account is full: Create an account
 *   413-guest     a guest's file over 4 MB: kept, the server's line, /signup
 *   unheard       nobody was heard: "3 seconds of nothing", Play it, on the
 *                 recorder itself, and trying again is pressing Record
 *   413, 400      a file no score can take: the same, and nothing is kept
 *   idb-blocked   the phone would not store it (a private window, a full disk,
 *                 Lockdown Mode): "isn't sent yet", only here, and nothing is said of later.
 *                 Going from it is asked about first, by either way there is
 *   idb-stall     the same with the send held open: nobody is told they can go, and the
 *                 cross asks as well
 *   held          a stream held open: the wait stays and nothing fails
 *   lost          the mic goes at 0:05: the wait says so, and so does the score
 *   count-2, count-0, count-premium, count-first
 *                 what is left of the day's scores: said where this one will get none,
 *                 and to nobody else
 *   stay          the cross half way through: the recording waits, its clock with
 *                 it, and Keep talking goes on from the same second
 *   leave         Leave keeps it: Today has it, nothing is sent until it is
 *                 pressed there, and then it is scored and Today's row is gone (#551)
 *   leave-early   under ten seconds is not kept, and the sheet says so first
 *   mic-late      the cross while the mic is still opening: it is shut as it opens,
 *                 and nothing of anybody is recorded on Today
 *   away, away-early
 *                 an iPhone puts the app away while the sheet asks: what the sheet
 *                 said would happen does, nothing is sent, and the recorder says so
 *   over          Start over from ten seconds on asks first, waits while it does, and
 *                 only then lets it go; over-early goes at once
 *   round         a round's clock runs on under the sheet, on the sheet as well
 *   double        a double tap on Record records
 *   think         somebody who asked for half a minute first: the microphone records all the
 *                 same, "Think first" is a key of its own and starts nothing, the cross puts it
 *                 away, and refused from there, pressing again asks for the mic again
 *   reload        the page goes from under the wait: it opens on that wait again, and
 *                 lands as one recording, sent under one key
 *   behind        one from before lands behind the ready recorder, and was the last with a
 *                 number: it says so
 *   back          Back to another practice half way: kept as what it was
 *
 * In every state: at most one orange key, and one where there is something that
 * can work now; whatever happened is said once in the recorder's always-mounted
 * live region; a kept recording's heading has the focus; and none of the words
 * that were retired are back.
 *
 *   node scripts/check-take-outcomes.mjs                 against http://localhost:3123
 *   ONLY=short,unheard THEMES=light node scripts/check-take-outcomes.mjs
 *   OUT=/tmp/outcomes node scripts/check-take-outcomes.mjs    a picture of each as well
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync } from "node:fs";
import { BASE, IPHONE, LAUNCH, answering, open as visit, phone, playwright, sleep } from "./phone.mjs";
import * as F from "./look-fixtures.mjs";

if (/speakethos\.com/.test(BASE)) throw new Error("never production");
const OUT = process.env.OUT ? process.env.OUT.replace(/\/?$/, "/") : null;
if (OUT) mkdirSync(OUT, { recursive: true });
const ALL = ["short", "offline", "lapsed", "500", "503", "429-day", "429-hour", "401", "consent", "guest-full", "413-guest", "unheard", "413", "400", "idb-blocked", "idb-stall", "held", "lost", "count-2", "count-0", "count-premium", "count-first", "stay", "leave", "leave-early", "mic-late", "away", "away-early", "over", "over-early", "over-twice", "round", "double", "think", "reload", "behind", "back"];
const LEGS = process.env.ONLY ? process.env.ONLY.split(",") : ALL;
const THEMES = (process.env.THEMES ?? "light").split(",");
const RETIRED = /didn't score|Score it again|back tomorrow|about \d+ hours|60 to 90 seconds|No speech heard|the floor/i;
const RECORD = 'main button[data-record="start"]:not([aria-disabled])';
const STOP = 'main button[data-record="stop"]';
const URL_ = "/rep?lesson=the-cold-open&q=1";

let passed = 0; let failed = 0;
/** What a leg found, held until it has run to its end: one the server let down is run again, and is not half counted. */
const found = new Map();
const ok = (name, pass, detail = "") => { const leg = name.split(":")[0]; found.set(leg, [...(found.get(leg) ?? []), [name, pass, detail]]); };
const tell = (leg) => { for (const [name, pass, detail] of found.get(leg) ?? []) { if (pass) passed++; else failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${!pass && detail ? `  (${detail})` : ""}`); } };
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Melbourne" });

/** The recorder's own reading of itself. */
const read = (page) => page.evaluate(() => {
  const shown = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return r.width > 0 && r.height > 0 && c.visibility !== "hidden" && Number(c.opacity) > 0.05; };
  const text = (q) => document.querySelector(`main ${q}`)?.textContent?.replace(/\s+/g, " ").trim() ?? null;
  const rec = document.querySelector('main [data-record]');
  /* what became of the last one, under the topic: its first words are the news */
  const news = document.querySelector("main [data-news=last]"), head = news?.querySelector("b")?.textContent ?? null;
  const tap = document.querySelector("main [data-take-tap]");
  const a = document.activeElement;
  return {
    /* innerText, so nothing out of sight counts as said */
    main: (document.querySelector("main")?.innerText ?? "").replace(/\s+/g, " "),
    orange: [...document.querySelectorAll('main .key[data-tone="go"]:not([aria-disabled]), main .rec:not([aria-disabled]):not([data-tone="royal"])')].filter(shown).length,
    record: shown(rec) ? { kind: rec.getAttribute("data-record"), bottom: Math.round(rec.getBoundingClientRect().bottom) } : null,
    topicTop: Math.round(document.querySelector("main .topic")?.getBoundingClientRect().top ?? -1),
    title: head?.replace(/\.$/, "") ?? null, line: news ? news.textContent.slice(head.length).replace(/\s+/g, " ").trim() : null,
    over: text("[data-record-cue]"), spent: text("[data-news=spent]"),
    outcome: document.querySelector("main [data-take-outcome]")?.getAttribute("data-take-outcome") ?? null,
    about: text("[data-take-about] h1"), body: text("[data-take-about] p"),
    /* what it waits for is ink words, and only what can be pressed is a key */
    tap: tap ? { text: tap.textContent.trim(), news: !tap.matches("button, a") && tap.matches("[role=status]"), href: tap.getAttribute("href") } : null,
    quiet: text("[data-take-links]"),
    play: document.querySelector("main [data-player] .play-key")?.getAttribute("aria-label") ?? null,
    mail: document.querySelector('main a[href^="mailto:"]')?.textContent?.trim() ?? null,
    said: document.querySelector("main [data-recorder-said]")?.textContent ?? null,
    focus: a && a !== document.body ? { tag: a.tagName, record: a.getAttribute("data-record"), text: (a.textContent ?? "").trim().slice(0, 60) } : null,
    wait: !!document.querySelector("main [data-scoring-wait]"), transit: document.querySelector("main [data-in-transit]")?.getAttribute("data-in-transit") ?? null,
    score: document.querySelector("main[data-results]")?.getAttribute("data-step") ?? null,
    alert: !!document.querySelector('main [role="alert"]'),
    h: innerHeight,
  };
});

/** What the phone is holding to send. */
const outbox = (page) => page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open("ethos-outbox", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("reps", { keyPath: "id" });
  r.onerror = () => res(null);
  r.onsuccess = () => { const g = r.result.transaction("reps", "readonly").objectStore("reps").getAllKeys(); g.onsuccess = () => { res(g.result); r.result.close(); }; g.onerror = () => res(null); };
}));

/** Whose each of them is. */
const owners = (page) => page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open("ethos-outbox", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("reps", { keyPath: "id" });
  r.onerror = () => res([]);
  r.onsuccess = () => { const g = r.result.transaction("reps", "readonly").objectStore("reps").getAll(); g.onsuccess = () => { res(g.result.map((t) => t.owner)); r.result.close(); }; g.onerror = () => res([]); };
}));

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);

/** the phones this leg has opened, so that they are put away with it however it ends */
const phones = new AsyncLocalStorage();
/** A phone on the recorder. `answer(route, n)` is the nth send's; left out, it is a good one. */
async function start(theme, { url = URL_, answer, set = {}, noStore = false, init, ua } = {}) {
  const at = await phone(browser, { theme, set, ua });
  phones.getStore().push(at.context);
  /* a dev server's hot reload runs every effect again, which nothing in the app ever does: a mic would be let go because somebody saved a file */
  await at.context.routeWebSocket?.(/webpack-hmr/, () => {});
  const wire = { sends: 0, off: false };
  await at.context.route("**/api/analyze", async (route) => {
    /* a request that is routed is answered even offline, so offline it is dropped here */
    if (wire.off) return route.abort("internetdisconnected");
    wire.sends++;
    if (answer) return answer(route, wire.sends);
    await sleep(500);
    return route.fulfill(F.json(F.analyzeBody));
  });
  if (init) await init(at.context);
  await at.context.addInitScript((noStore) => {
    const md = navigator.mediaDevices; const gum = md.getUserMedia.bind(md); const streams = []; const recorders = [];
    window.__mic = { slow: 0, no: false, asked: 0 };
    md.getUserMedia = async (c) => { window.__mic.asked++; if (window.__mic.no) throw new DOMException("no", "NotAllowedError"); if (window.__mic.slow) await new Promise((r) => setTimeout(r, window.__mic.slow)); const s = await gum(c); streams.push(s); return s; };
    const MR = window.MediaRecorder; window.MediaRecorder = class extends MR { constructor(...a) { super(...a); recorders.push(this); } };
    window.__hears = () => ({ opened: streams.length, live: streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === "live").length, recording: recorders.filter((r) => r.state !== "inactive").length });
    window.__loseMic = () => { for (const s of streams) for (const t of s.getTracks()) { t.stop(); t.dispatchEvent(new Event("ended")); } };
    if (noStore) Object.defineProperty(IDBFactory.prototype, "open", { value: () => { throw new DOMException("refused", "UnknownError"); }, configurable: true });
  }, noStore);
  /* a dev server can hand over half a page while it compiles: ask again */
  for (let i = 0; ; i++) { try { await visit(at.page, url, at.said); await at.page.waitForSelector(RECORD, { timeout: 25000 }); break; } catch (e) { if (i === 4) throw e; await answering("/rep"); } }
  at.said.length = 0;
  await sleep(1200);
  return { ...at, wire };
}
/** Talk for so long, then Stop. */
async function take(page, ms, before) {
  await page.click(RECORD);
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(ms);
  if (before) await before();
  await page.click(STOP);
}
const drop = (it) => async () => { it.wire.off = true; await it.context.setOffline(true); };
const settled = (page, q = "main [data-take-outcome]", timeout = 20000) => page.waitForSelector(q, { timeout }).then(() => sleep(700));
const scored = (page, timeout = 25000) => page.waitForSelector("main[data-results]", { timeout }).then(() => true, () => false);
const json = (status, body) => (route) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** What every state keeps. `can` is whether there is something here that works now. */
function every(at, r, { can = true } = {}) {
  ok(`${at}: ${can ? "one orange key" : "no orange key"}`, r.orange === (can ? 1 : 0), `${r.orange}`);
  ok(`${at}: none of the retired words`, !RETIRED.test(r.main), r.main.match(RETIRED)?.[0]);
  ok(`${at}: no alarm`, !r.alert);
}
const SAFE = /^Your 0:0\d is safe$/;
/** A kept one: the screen, the live region and the focus all say the same thing. */
function kept(at, r, { title = SAFE, body, can = true }) {
  every(at, r, { can });
  ok(`${at}: ${title}`, title instanceof RegExp ? title.test(r.about) : r.about === title, r.about);
  ok(`${at}: what happened and what is safe`, body instanceof RegExp ? body.test(r.body) : r.body.startsWith(body), r.body);
  ok(`${at}: said once, in the live region`, r.said.startsWith(`${r.about}. `) && r.body.startsWith(r.said.slice(r.about.length + 2)), r.said);
  ok(`${at}: its heading has the focus`, r.focus?.tag === "H1" && r.focus.text === r.about, JSON.stringify(r.focus));
  ok(`${at}: it can be heard`, r.play === "Play your recording", r.play);
  ok(`${at}: no recorder under it`, r.record === null && !r.wait);
}
/** One nobody will score: it is the recorder again, and what happened is where the advice was. */
async function gone(at, it, r, { title, line }) {
  every(at, r);
  ok(`${at}: the recorder is ready again`, r.record?.kind === "start" && r.outcome === null && r.record.bottom <= r.h, JSON.stringify(r.record));
  ok(`${at}: ${title}`, title instanceof RegExp ? title.test(r.title) : r.title === title, r.title);
  ok(`${at}: ${line}`, r.line.startsWith(line), r.line);
  ok(`${at}: said once, in the live region`, r.said === `${r.title}. ${line}`, r.said);
  ok(`${at}: nothing is kept`, JSON.stringify(await outbox(it.page)) === "[]", JSON.stringify(await outbox(it.page)));
}

const LEG = {
  async short(at, theme) {
    const it = await start(theme); const { page, wire } = it;
    const was = await read(page);
    await take(page, 500);
    await sleep(900);
    const r = await read(page);
    await gone(at, it, r, { title: "Stopped at 0:01", line: "Nothing was sent. A score needs 20 words." });
    ok(`${at}: nothing was sent`, wire.sends === 0);
    ok(`${at}: the topic has not moved`, was.topicTop === r.topicTop, `${was.topicTop} then ${r.topicTop}`);
    ok(`${at}: Record has the focus`, r.focus?.record === "start", JSON.stringify(r.focus));
    return it;
  },
  async offline(at, theme) {
    const it = await start(theme); const { page, wire, context } = it;
    await take(page, 2500, drop(it));
    await settled(page);
    const r = await read(page);
    kept(at, r, { body: "You’re offline. It sends itself when you’re online.", can: false });
    ok(`${at}: what it waits for is news, and not a key`, r.tap.text === "Waiting for a signal" && r.tap.news, JSON.stringify(r.tap));
    ok(`${at}: Record a new one`, r.quiet === "Record a new one", r.quiet);
    wire.off = false; await context.setOffline(false);
    ok(`${at}: back online it sends by itself and lands`, (await scored(page)) && wire.sends === 1, `${wire.sends} sends`);
    return it;
  },
  async lapsed(at, theme) {
    const it = await start(theme, { set: { "sb-supabase-auth-token": JSON.stringify({ ...F.session, expires_at: Math.floor(Date.now() / 1000) - 3600 }) }, init: (c) => c.route("http://supabase.local/**", (r) => r.abort("internetdisconnected")) }); const { page } = it;
    await take(page, 2500, drop(it));
    const by = Date.now(); let has = [];
    while (Date.now() - by < 30000 && !(has = await owners(page)).length) await sleep(100);
    ok(`${at}: the phone has it at once, and it is theirs`, Date.now() - by < 3000 && JSON.stringify(has) === JSON.stringify([F.session.user.id]), `${Date.now() - by} ms, ${JSON.stringify(has)}`);
    await settled(page, "main [data-take-outcome]", 40000);
    const said = Date.now() - by; const r = await read(page);
    ok(`${at}: and says so as soon as anybody else's would`, said < 6000 && SAFE.test(r.about) && /when you’re online/.test(r.body), `${said} ms, ${r.about}, ${r.body}`);
    return it;
  },
  async "500"(at, theme) { return ladder(at, theme, (r) => r.fulfill({ status: 500, contentType: "text/html", body: "<html>bad gateway</html>" }), "My end is having trouble. I’ll keep trying."); },
  async "503"(at, theme) { return ladder(at, theme, json(503, { error: "Scoring is offline" }), "My end is having trouble. I’ll keep trying."); },
  async "429-day"(at, theme) { return limit(at, theme, "That’s the practice limit for today. It resets in about 40 minutes.", "That’s today’s limit."); },
  async "429-hour"(at, theme) { return limit(at, theme, "That’s a lot of practice in one hour. It opens again in about 40 minutes.", "That’s a lot of talking in one hour."); },
  async "401"(at, theme) {
    const it = await start(theme, { answer: json(401, { error: "Unauthorized" }), init: (c) => c.route("http://supabase.local/auth/v1/token**", json(400, { error: "invalid_grant", error_description: "Refresh Token Not Found" })) });
    await take(it.page, 2500); await settled(it.page);
    const r = await read(it.page);
    kept(at, r, { body: "You’re signed out. This recording sends once you sign in again." });
    ok(`${at}: Sign in, with the address`, r.tap.text === "Sign in" && /^\/signin(\?email=.+)?$/.test(r.tap.href), JSON.stringify(r.tap));
    return it;
  },
  async consent(at, theme) {
    const it = await start(theme, { answer: json(428, { error: "x", aiConsent: true }), set: F.UNASKED }); const { page } = it;
    await take(page, 2500);
    await page.waitForSelector("[data-ai-consent-not-now]", { timeout: 15000 }); await sleep(700);
    await page.click("[data-ai-consent-not-now]"); await settled(page); await sleep(400);
    const r = await read(page);
    kept(at, r, { body: "It needs your yes before it can go." });
    ok(`${at}: still in the outbox, and still here`, (await outbox(page))?.length === 1 && new URL(page.url()).pathname === "/rep", page.url());
    await page.click("main [data-take-tap]"); await sleep(1500);
    ok(`${at}: Read and agree asks again`, r.tap.text === "Read and agree" && (await page.locator("[data-ai-consent]").count()) === 1, JSON.stringify(r.tap));
    return it;
  },
  async "guest-full"(at, theme) { return account(at, theme, 429, { error: "Ethos is full of guests right now. Create an account to keep going.", guestFull: true, retryAfterS: 3600 }); },
  async "413-guest"(at, theme) { return account(at, theme, 413, { error: "Without an account, a recording can be up to 4 MB. Create an account to send a longer one.", tooBig: true }, "Too long to send without an account"); },
  async unheard(at, theme) { const [it, r] = await refused(at, theme, 422, { error: "unheard", unheard: true }, { title: /^[2-4] seconds of nothing$/, line: "Is something covering the mic?" }); ok(`${at}: what the mic caught can be heard`, /^Play /.test(r.play ?? ""), r.play); return it; },
  async "413"(at, theme) { const [it, r] = await refused(at, theme, 413, { error: "too large" }, { title: "Too long to score", line: "It’s over 25 MB." }); ok(`${at}: no person to email: the file's size is no fault`, r.mail === null, r.mail); return it; },
  async "400"(at, theme) { const [it, r] = await refused(at, theme, 400, { error: "unreadable" }, { title: "This one can’t be scored", line: "It came through empty, or broken." }); ok(`${at}: Write to me`, r.mail === "Write to me", r.mail); return it; },
  async "idb-blocked"(at, theme) {
    const it = await start(theme, { noStore: true });
    await take(it.page, 2500, drop(it)); await settled(it.page);
    const r = await read(it.page);
    kept(at, r, { title: /^Your 0:0\d isn’t sent yet$/, body: "It’s only on this screen, so keep it open. It sends when you’re online.", can: false });
    ok(`${at}: nothing said of a later open`, !/next time Ethos opens|lands in your Log|is safe/i.test(r.main), r.main);
    /* a new one takes its place, so that is asked about, and so is the cross */
    const { page } = it;
    for (const [how, press] of [["Record a new one", "main [data-take-links]"], ["the cross", "main button.ico"]]) {
      await page.click(press);
      const asks = await letGo(page);
      ok(`${at}: ${how} asks first`, asks?.title === "Leave without this one?" && asks.keys.join() === "Let it go,Keep it", JSON.stringify(asks));
      await page.locator("[data-look=let-it-go] .key", { hasText: "Keep it" }).click(); await sleep(700);
      ok(`${at}: and Keep it keeps it`, (await read(page)).about === r.about, (await read(page)).about);
    }
    await page.click("main [data-take-links]"); await letGo(page);
    await page.locator("[data-look=let-it-go] .key", { hasText: "Let it go" }).click(); await sleep(1500);
    const back = await read(page);
    ok(`${at}: and Let it go is the recorder, with nothing said of it`, back.record?.kind === "start" && back.title === null, `${JSON.stringify(back.record)} ${back.title}`);
    return it;
  },
  async "idb-stall"(at, theme) {
    const it = await start(theme, { noStore: true, answer: () => {} }); const { page } = it;
    await take(page, 2500);
    await page.waitForSelector("main [data-scoring-wait]", { timeout: 25000 });
    /* past the time somebody whose recording is kept is told that they can go */
    const heard = new Set();
    for (const until = Date.now() + 24_000; Date.now() < until; await sleep(700)) heard.add((await page.locator("main .wait-says").innerText()).trim());
    const r = await read(page);
    every(at, r, { can: false });
    ok(`${at}: the wait stays, and nobody is told that they can go`, r.wait && ![...heard].some((s) => /Go if you like|Log/.test(s)), [...heard].join(" | "));
    await page.click("main button.ico");
    const asks = await letGo(page);
    ok(`${at}: the cross asks first`, asks?.title === "Leave without this one?" && /only on this screen, so it goes/.test(asks.line), JSON.stringify(asks));
    return it;
  },
  async held(at, theme) {
    const it = await start(theme, { answer: () => {} });
    await take(it.page, 2500); await sleep(5000);
    const r = await read(it.page);
    every(at, r, { can: false });
    ok(`${at}: the wait stays, and nothing fails`, r.wait && r.outcome === null && r.transit === null && /Scoring your recording.*Sending it/.test(r.main), r.main.slice(0, 200));
    return it;
  },
  async lost(at, theme) {
    const it = await start(theme, { answer: async (r) => { await sleep(2500); await r.fulfill(F.json(F.analyzeBody)); } }); const { page } = it;
    await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 15000 }); await sleep(5300);
    await page.evaluate(() => window.__loseMic()); await sleep(900);
    const r = await read(page);
    ok(`${at}: the wait says when the mic went`, r.wait && /The mic cut out at 0:0[45]/.test(r.main), r.main.slice(0, 200));
    ok(`${at}: and it is scored all the same`, await scored(page));
    return it;
  },
  async "count-2"(at, theme) { return count(at, theme, 1, null); },
  async "count-0"(at, theme) { return count(at, theme, 3, "This one gets stars, not a score. Scores are back at midnight."); },
  async "count-premium"(at, theme) {
    const it = await start(theme, { set: used(3), init: (c) => c.route("http://supabase.local/rest/v1/profiles**", (r) => r.request().method() === "GET" ? r.fulfill(F.json(/object/.test(r.request().headers().accept ?? "") ? { ...F.profile, premium: true } : [{ ...F.profile, premium: true }])) : r.fallback()) });
    const r = await read(it.page);
    ok(`${at}: Premium is never told of a limit`, r.spent === null && !/midnight/.test(r.main), r.spent);
    return it;
  },
  async "count-first"(at, theme) {
    const it = await start(theme, { url: `${URL_}&first=1`, set: used(3) });
    const r = await read(it.page);
    ok(`${at}: and nor is somebody's first`, r.spent === null && !/midnight/.test(r.main), r.spent);
    ok(`${at}: and has no camera to choose`, (await it.page.locator("main [data-camera]").count()) === 0);
    return it;
  },
  async stay(at, theme) {
    const [it] = await half(at, theme, 11_000, /^Your 0:1[12] stays on this (phone|device) until midnight, or until you record another\.$/); const { page, wire } = it;
    const clock = () => page.evaluate(() => { const [m, s] = document.querySelector("main [data-clock]").textContent.split(":").map(Number); return m * 60 + s; });
    const was = await clock();
    await sleep(4000);
    ok(`${at}: the clock waits with it`, (await clock()) === was, `${was} then ${await clock()}`);
    await page.locator("[data-look=leave] .key", { hasText: "Keep talking" }).click();
    await sleep(2600);
    const on = await clock();
    ok(`${at}: and goes on from the same second`, on >= was + 1 && on <= was + 3 && (await page.locator(STOP).count()) === 1, `${was}, then ${on} after 2.6 s`);
    await page.click(STOP);
    ok(`${at}: and is scored as one recording`, (await scored(page)) && wire.sends === 1);
    return it;
  },
  async leave(at, theme) {
    const [it] = await half(at, theme, 11_000, /^Your 0:1[12] stays on this (phone|device) until midnight, or until you record another\.$/); const { page, wire } = it;
    await page.click("[data-look=leave] [data-leave]");
    await page.waitForURL((u) => u.pathname === "/", { timeout: 20000 });
    const row = page.locator('main [data-row="kept"]');
    await row.waitFor({ timeout: 20000 });
    const says = (await row.innerText()).replace(/\s+/g, " ").trim();
    ok(`${at}: Today has it`, /^Your 0:1[12] recording is still here/.test(says), says);
    ok(`${at}: and nothing was sent without being asked`, wire.sends === 0);
    await row.click();
    const wait = await page.waitForSelector("main [data-scoring-wait]", { timeout: 20000 }).then(() => page.evaluate(() => document.querySelector("main .wait .line")?.getAttribute("aria-label") ?? null), () => null);
    ok(`${at}: pressing it is the wait, with its own line and its length`, /, 0:1[12]$/.test(wait ?? ""), String(wait));
    ok(`${at}: and then its score`, (await scored(page)) && wire.sends === 1, `${wire.sends} sends`);
    await sleep(900);
    /* what it leaves for tomorrow is dated the day it was said, and not 1970: the same day's recorder said "Last time" */
    const cue = await page.evaluate(() => JSON.parse(localStorage.getItem("ethos.cue") ?? "null")?.state?.cue ?? null);
    ok(`${at}: and the one thing to do next time is from today`, cue?.givenOn === today(), JSON.stringify(cue));
    await page.goto(`${BASE}/`); await page.waitForSelector('main [data-look="today-row"]', { timeout: 30000 }); await sleep(1500);
    ok(`${at}: Today's row has gone`, (await row.count()) === 0);
    return it;
  },
  async "leave-early"(at, theme) {
    const [it] = await half(at, theme, 5000, "Under 10 seconds isn’t kept, so this one goes."); const { page } = it;
    await page.click("[data-look=leave] [data-leave]");
    await page.waitForURL((u) => u.pathname === "/", { timeout: 20000 });
    await page.waitForSelector('main [data-look="today-row"]', { timeout: 30000 }); await sleep(2000);
    ok(`${at}: and it is not`, (await page.locator('main [data-row="kept"]').count()) === 0);
    return it;
  },
  async "mic-late"(at, theme) {
    let it;
    for (const [how, press] of [["the cross", "main button.ico"]]) {
      it = await start(theme, { url: `${URL_}&back=%2F` }); const { page, wire } = it;
      await page.evaluate(() => { window.__mic.slow = 1500; });
      await page.click(RECORD); await sleep(350);
      ok(`${at}: ${how}: Record is down while the mic opens`, (await page.getAttribute("main [data-record]", "aria-busy")) === "true");
      await page.click(press);
      await page.waitForURL((u) => u.pathname === "/", { timeout: 20000 });
      await sleep(3000);
      const hears = await page.evaluate(() => window.__hears());
      ok(`${at}: ${how}: the mic opened for nobody, and is shut`, hears.opened === 1 && hears.live === 0 && hears.recording === 0, JSON.stringify(hears));
      ok(`${at}: ${how}: nothing was sent`, wire.sends === 0);
    }
    /* and an iPhone that is put away while it asks for its mic: they come back to Record */
    it = await start(theme, { ua: IPHONE, init: hides }); const { page } = it;
    await page.evaluate(() => { window.__mic.slow = 1500; });
    await page.click(RECORD); await sleep(350); await page.evaluate(() => window.__put("hidden")); await sleep(2200);
    const hears = await page.evaluate(() => window.__hears());
    await page.evaluate(() => window.__put("visible")); await sleep(600);
    ok(`${at}: put away: the mic is shut as it opens, and Record is up again`, hears.opened === 1 && hears.live === 0 && (await read(page)).record?.kind === "start" && (await page.getAttribute("main [data-record]", "aria-busy")) === null, JSON.stringify(hears));
    return it;
  },
  async away(at, theme) {
    const it = await putAway(at, theme, 11_000, /^Your 0:1[12] stays on this (phone|device)/); const { page } = it;
    const r = await read(page);
    ok(`${at}: it says where the recording is`, /^Your 0:1[12] is still here$/.test(r.title) && /^It waits on Today until midnight/.test(r.line), `${r.title} ${r.line}`);
    await page.click("main button.ico");
    await page.waitForURL((u) => u.pathname === "/", { timeout: 20000 });
    ok(`${at}: and Today has it`, await page.locator('main [data-row="kept"]').waitFor({ timeout: 20000 }).then(() => true, () => false));
    return it;
  },
  async "away-early"(at, theme) {
    const it = await putAway(at, theme, 5000, "Under 10 seconds isn’t kept, so this one goes.");
    const r = await read(it.page);
    ok(`${at}: it says that it went, and why`, r.title === "Stopped at 0:05" && r.line === "Nothing was sent. Under 10 seconds isn’t kept.", `${r.title} ${r.line}`);
    return it;
  },
  async over(at, theme) {
    const it = await start(theme); const { page, wire } = it;
    await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 15000 }); await sleep(11_000);
    const ask = async () => { await page.click('main [data-under="over"]'); await page.waitForSelector("[data-look=leave]", { timeout: 5000 }); await sleep(1150); };
    await ask();
    const r = await sheet(page);
    ok(`${at}: it asks, and says what goes`, r.title === "Start over?" && /^Your 0:1[12] goes\.$/.test(r.line) && r.keys.join() === "Keep talking,Start over", JSON.stringify(r));
    ok(`${at}: the orange key keeps them talking, and what lets it go is red words under it`, r.go === "Keep talking" && r.red === "Start over", JSON.stringify(r));
    await sleep(2500);
    ok(`${at}: the clock waits while it asks`, (await sheet(page)).behind === r.behind);
    await page.locator("[data-look=leave] .key", { hasText: "Keep talking" }).click(); await sleep(1600);
    const on = await clockOf(page);
    ok(`${at}: Keep talking goes on from there`, (await page.locator(STOP).count()) === 1 && on > 11 && on < 16, `${on}`);
    await ask();
    await page.click("[data-look=leave] [data-leave]"); await sleep(1200);
    const back = await read(page);
    ok(`${at}: Start over is the recorder again, with nothing on it`, back.record?.kind === "start" && (await page.locator("[data-look=leave]").count()) === 0 && (await clockOf(page)) === 0 && (await page.locator("main .line > i[data-up]").count()) === 0, JSON.stringify(back.record));
    const hears = await page.evaluate(() => window.__hears());
    ok(`${at}: the mic is shut, nothing was sent and nothing is kept`, hears.live === 0 && hears.recording === 0 && wire.sends === 0 && (await keptOnPhone(page)).length === 0, JSON.stringify(hears));
    return it;
  },
  /* the red words that let it go come up near enough where Start over was pressed: a thumb that comes down twice has asked once */
  async "over-twice"(at, theme) {
    const it = await start(theme); const { page, wire } = it;
    await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 15000 }); await sleep(11_000);
    /* a slow one as well: what throws a recording away has to have been there a second before it is meant */
    for (const gap of [260, 600]) {
      const b = await page.locator('main [data-under="over"]').boundingBox(), [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
      await page.touchscreen.tap(x, y); await sleep(gap); await page.touchscreen.tap(x, y); await sleep(1200);
      const hears = await page.evaluate(() => window.__hears()), up = await page.locator("[data-look=leave]").count();
      ok(`${at}: ${gap} ms apart, the recording is still there, whether the sheet is up or has been put away`, (await page.locator(STOP).count()) === 1 && hears.live === 1 && (await clockOf(page)) >= 11, `${up} sheet, ${JSON.stringify(hears)}, ${await clockOf(page)}`);
      if (up) { await page.locator("[data-look=leave] .key", { hasText: "Keep talking" }).click(); await sleep(1600); }
    }
    ok(`${at}: and nothing was sent`, wire.sends === 0, `${wire.sends} sends`);
    return it;
  },
  async "over-early"(at, theme) {
    const it = await start(theme); const { page } = it;
    await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 15000 }); await sleep(3000);
    const wide = await page.evaluate(() => { const key = document.querySelector('main [data-under="over"]'); const words = document.createRange(); words.selectNodeContents(key); return { key: key.getBoundingClientRect().width, words: words.getBoundingClientRect().width, h: key.getBoundingClientRect().height }; });
    ok(`${at}: Start over is no wider than its words and a thumb's edge, and still 44 tall`, wide.key <= wide.words + 26 && wide.h >= 44, JSON.stringify(wide));
    await page.click('main [data-under="over"]'); await sleep(700);
    ok(`${at}: three seconds go without a question`, (await read(page)).record?.kind === "start" && (await page.locator("[data-look=leave]").count()) === 0);
    return it;
  },
  async round(at, theme) {
    const it = await start(theme, { url: "/rep?game=qa&q=qa2&back=%2Fgames" }); const { page } = it;
    await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 15000 }); await sleep(2500);
    await page.click('main button[aria-label="Leave"]'); await page.waitForSelector("[data-look=leave]", { timeout: 5000 }); await sleep(500);
    const was = await sheet(page);
    await sleep(4000);
    const is = await sheet(page); const s = (t) => t.split(":").reduce((m, x) => m * 60 + Number(x), 0);
    ok(`${at}: its clock runs on under the sheet`, s(is.behind) >= s(was.behind) + 3, `${was.behind} then ${is.behind}`);
    ok(`${at}: a round that is left goes, and it is red words that say so`, is.line === "A round only counts when you finish it, so this one goes." && is.go === "Keep talking" && is.red === "Leave", JSON.stringify(is));
    await page.locator("[data-look=leave] .key", { hasText: "Keep talking" }).click(); await sleep(900);
    ok(`${at}: Keep talking has not wound it back`, (await clockOf(page)) >= s(is.behind), `${await clockOf(page)}`);
    return it;
  },
  async double(at, theme) {
    const it = await start(theme); const { page, wire } = it;
    const b = await page.locator(RECORD).boundingBox(); const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    await page.touchscreen.tap(x, y); await sleep(180); await page.touchscreen.tap(x, y);
    await sleep(1500);
    ok(`${at}: two quick taps are one press on Record`, (await page.locator(STOP).count()) === 1 && (await read(page)).title === null, (await read(page)).title);
    await page.touchscreen.tap(x, y);
    ok(`${at}: and the next one is Stop`, (await scored(page)) && wire.sends === 1);
    return it;
  },
  async think(at, theme) {
    const it = await start(theme, { init: (c) => c.addInitScript(() => { const p = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}"); localStorage.setItem("ethos.prefs", JSON.stringify({ ...p, frameStep: true })); }) }); const { page } = it;
    const FIRST = 'main [data-under="think"]', thinks = () => page.locator("main [data-thinking]").count(), asked = () => page.evaluate(() => window.__mic.asked);
    ok(`${at}: there is a small key under the microphone for it`, (await page.locator(FIRST).innerText()) === "Think first");
    await page.click(FIRST); await sleep(1400);
    ok(`${at}: it starts the half minute and nothing else, and the microphone is where it was`, (await thinks()) === 1 && (await asked()) === 0 && (await page.locator(RECORD).count()) === 1, `${await asked()} asked`);
    await page.click(".flow-bar button"); await sleep(500);
    ok(`${at}: the cross puts it away, and it is the topic again`, (await thinks()) === 0 && (await page.locator(FIRST).count()) === 1 && new URL(page.url()).pathname === "/rep");
    await page.click(RECORD);
    ok(`${at}: and the microphone records, whatever they have asked for`, await page.waitForSelector(STOP, { timeout: 15000 }).then(() => true, () => false));
    await sleep(2500); await page.click('main [data-under="over"]'); await page.waitForSelector(FIRST, { timeout: 5000 }); await sleep(400);
    await page.evaluate(() => { window.__mic.no = true; window.__mic.asked = 0; });
    await page.click(FIRST); await sleep(700);
    await page.click(RECORD); await page.waitForSelector("main [data-mic-blocked]", { timeout: 10000 }); await sleep(500);
    const again = page.locator("main [data-mic-again]");
    ok(`${at}: refused, it is what to do about the mic, and a key that asks again`, (await again.innerText()) === "Try again", await again.innerText().catch(() => ""));
    await page.evaluate(() => { window.__mic.no = false; });
    await again.click();
    ok(`${at}: and pressing it does`, (await page.waitForSelector(STOP, { timeout: 8000 }).then(() => true, () => false)) && (await page.evaluate(() => window.__mic.asked)) === 2);
    return it;
  },
  async reload(at, theme) {
    const keys = []; let hold = true;
    const it = await start(theme, { answer: async (route) => { keys.push(/name="clientId"\r\n\r\n([^\r]*)/.exec(route.request().postDataBuffer()?.toString("latin1") ?? "")?.[1]); if (hold) return; await sleep(3500); await route.fulfill(F.json(F.analyzeBody)).catch(() => {}); } }); const { page } = it;
    await take(page, 6200); await page.waitForSelector("main [data-scoring-wait]", { timeout: 10000 });
    while (keys.length === 0) await sleep(100);
    hold = false;
    /* a dev server can hand over half a page: that is one more reload, and it stands up to those as well */
    for (let i = 0; i < 5; i++) { await page.reload({ waitUntil: "domcontentloaded" }); if (await page.waitForSelector("main [data-scoring-wait], main[data-results], main [data-record='start']:not([aria-disabled])", { timeout: 15000 }).then(() => true, () => false)) break; }
    await sleep(600);
    const r = await read(page);
    ok(`${at}: it opens on its own wait, and not on a recorder at 0:00`, r.wait && r.record === null && /, 0:06$/.test(await page.locator("main .wait .line").getAttribute("aria-label")), r.main.slice(0, 160));
    ok(`${at}: and lands`, await scored(page));
    ok(`${at}: one recording, under one key`, keys.length >= 2 && new Set(keys).size === 1, JSON.stringify(keys));
    ok(`${at}: and the next recorder has forgotten it`, (await page.evaluate(() => sessionStorage.getItem("ethos.on-wait"))) === null);
    return it;
  },
  async behind(at, theme) {
    const it = await start(theme, { set: used(2), answer: json(200, { ...F.analyzeBody, repId: "rep-live", judged: { ran: true, unlimited: false, remaining: 0, capped: false, counted: true } }) }); const { page, wire } = it;
    ok(`${at}: there is a score left for this one, and nothing is said`, (await read(page)).spent === null, (await read(page)).spent);
    await page.evaluate(async () => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open("ethos-outbox", 1); r.onupgradeneeded = () => r.result.createObjectStore("reps", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const t = Date.now() - 60_000;
      await new Promise((res) => { const tx = db.transaction("reps", "readwrite"); tx.objectStore("reps").put({ id: `${t}-h4-seeded`, createdAt: t, audio: new Blob([new Uint8Array(2000)], { type: "audio/webm" }), filename: "rep.webm", fields: { lessonId: "h4", recordedAt: String(t) }, owner: "u1" }); tx.oncomplete = res; });
      db.close(); window.dispatchEvent(new Event("online"));
    });
    for (let i = 0; i < 40 && !(await read(page)).spent; i++) await sleep(250);
    const r = await read(page);
    ok(`${at}: and once it has landed there is none, and it says so`, wire.sends === 1 && /^This one gets stars, not a score\./.test(r.spent ?? ""), `${wire.sends} sends, ${r.spent}`);
    return it;
  },
  async back(at, theme) {
    const it = await start(theme, { url: "/rep?lesson=the-cold-open&q=1&back=%2F" }); const { page, wire } = it;
    /* on to the next practice on the same screen, as the end of a lesson's first does */
    await page.evaluate(() => { history.pushState(null, "", "/rep?lesson=the-landing&q=2&back=%2F"); });
    await page.waitForFunction(() => /./.test(document.querySelector("main h1")?.innerText ?? ""), null, { timeout: 5000 }); await sleep(900);
    await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 15000 }); await sleep(11_000);
    await page.goBack(); await sleep(1500);
    const hears = await page.evaluate(() => window.__hears());
    ok(`${at}: the mic is shut, and it is the other practice's recorder`, hears.live === 0 && hears.recording === 0 && (await read(page)).record?.kind === "start" && /lesson=the-cold-open/.test(page.url()), JSON.stringify(hears));
    const kept = await keptOnPhone(page);
    ok(`${at}: it is kept as what it was, and nothing was sent`, kept.length === 1 && kept[0].lesson === "lesson:the-landing:2" && /lesson=the-landing&q=2/.test(kept[0].href) && wire.sends === 0, JSON.stringify(kept));
    return it;
  },
};
/** What the sheet over a recording says, and what is behind it. */
const sheet = (page) => page.evaluate(() => { const el = document.querySelector("[data-look=leave]"); return { title: el.querySelector("h2").textContent, line: el.querySelector("p:not(.sr-only)").textContent, keys: [...el.querySelectorAll(".key")].map((k) => k.textContent), go: el.querySelector('.key[data-tone="go"]')?.textContent ?? null, red: el.querySelector(".key[data-danger]")?.textContent ?? null, behind: document.querySelector("main [data-clock]").textContent }; });
const clockOf = (page) => page.evaluate(() => (document.querySelector("main [data-clock]")?.textContent ?? "").split(":").reduce((m, x) => m * 60 + Number(x), 0));
/** What was left part way and put by (lib/kept-take.ts). */
const keptOnPhone = (page) => page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open("ethos-kept", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("takes", { keyPath: "id" });
  r.onerror = () => res([]);
  r.onsuccess = () => { const g = r.result.transaction("takes", "readonly").objectStore("takes").getAll(); g.onsuccess = () => { res(g.result.map((t) => ({ seconds: t.seconds, lesson: t.rep.fields.lessonId, href: t.href }))); r.result.close(); }; g.onerror = () => res([]); };
}));
/** A phone whose app can be put away by the page (`__put("hidden")`), as an iPhone's is. */
const hides = (c) => c.addInitScript(() => { let v = "visible"; Object.defineProperty(document, "visibilityState", { get: () => v, configurable: true }); Object.defineProperty(document, "hidden", { get: () => v === "hidden", configurable: true }); window.__put = (x) => { v = x; document.dispatchEvent(new Event("visibilitychange")); }; });
/** An iPhone, talking, the cross, and the app put away while the sheet asks. */
async function putAway(at, theme, ms, line) {
  const [it] = await half(at, theme, ms, line, { url: `${URL_}&back=%2F`, ua: IPHONE, init: hides }); const { page, wire } = it;
  await sleep(2500);
  await page.evaluate(() => window.__put("hidden")); await sleep(1200);
  await page.evaluate(() => window.__put("visible")); await sleep(900);
  const hears = await page.evaluate(() => window.__hears());
  ok(`${at}: the sheet has gone, and it is the recorder again`, (await page.locator("[data-look=leave]").count()) === 0 && (await read(page)).record?.kind === "start");
  ok(`${at}: the mic is shut and nothing was sent`, hears.live === 0 && hears.recording === 0 && wire.sends === 0, `${JSON.stringify(hears)}, ${wire.sends} sends`);
  return it;
}
/** Talking, then the cross: the sheet is up over a recording that is waiting. */
async function half(at, theme, ms, line, how) {
  const it = await start(theme, how); const { page } = it;
  await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 15000 }); await sleep(ms);
  await page.click('main button[aria-label="Leave"]');
  await page.waitForSelector("[data-look=leave]", { timeout: 5000 }); await sleep(500);
  const r = await sheet(page);
  /* they are in the middle of a sentence and press by reflex, so here the key goes on and the red words under it leave (components/rep/LeaveSheet.tsx) */
  ok(`${at}: Leave without this one?`, /^Leave (?:without )?this one\?$/.test(r.title) && r.keys.join() === "Keep talking,Leave" && r.go === "Keep talking" && r.red === "Leave", JSON.stringify(r));
  ok(`${at}: what will happen to it`, line instanceof RegExp ? line.test(r.line) : r.line === line, r.line);
  return [it, r];
}
/** What is asked before one that only this screen holds is let go. */
const letGo = (page) => page.waitForSelector("[data-look=let-it-go]", { timeout: 6000 }).then(async () => { await sleep(600); return page.evaluate(() => { const el = document.querySelector("[data-look=let-it-go]"); return { title: el.querySelector("h2").textContent, line: el.querySelector("p:not(.sr-only)").textContent, keys: [...el.querySelectorAll(".key")].map((k) => k.textContent) }; }); }, () => null);
const used = (n) => ({ "ethos.scored.left": JSON.stringify({ uid: "u1", day: today(), left: 3 - n }) });
async function count(at, theme, n, says) {
  const it = await start(theme, { set: used(n) });
  const r = await read(it.page);
  ok(`${at}: ${says ?? "nothing is said of how many are left"}`, r.spent === says && (says || !/midnight|\bleft\b/.test(r.main)), r.spent ?? r.main);
  ok(`${at}: Record still records`, r.record?.kind === "start");
  return it;
}
async function ladder(at, theme, answer, body) {
  const it = await start(theme, { answer }); const { page, wire } = it;
  await take(page, 2500);
  /* it waits 2, 8 and 30 seconds between them: Send it now is for that */
  for (let i = 0; i < 80 && !(await page.locator("main [data-take-outcome]").count()); i++) { await page.evaluate(() => document.querySelector("main [data-send-now]")?.click()); await sleep(400); }
  await settled(page);
  const r = await read(page);
  kept(at, r, { body });
  ok(`${at}: four sends`, wire.sends === 4, `${wire.sends}`);
  ok(`${at}: a live Send it now`, r.tap.text === "Send it now" && !r.tap.news, JSON.stringify(r.tap));
  ok(`${at}: Record a new one, and nobody to write to: that is on its sheet in the Log`, r.mail === null && r.quiet === "Record a new one", JSON.stringify([r.mail, r.quiet]));
  return it;
}
async function limit(at, theme, error, lead) {
  const it = await start(theme, { answer: json(429, { error, rateLimited: true, retryAfterS: 2400 }) }); const { page } = it;
  await take(page, 2500); await settled(page);
  const r = await read(page);
  /* when it opens again, on the phone's own clock, up to the next minute */
  const times = await page.evaluate(() => [0, 60, 120].map((s) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(Math.ceil((Date.now() + 2_400_000 - s * 1000) / 60000) * 60000)).replace(/\s/g, " ")));
  kept(at, r, { body: lead, can: false });
  ok(`${at}: when it goes, once, as news`, r.body === lead && r.tap.news && times.some((t) => r.tap.text.replace(/\s/g, " ").replace("itself tomorrow at", "itself at") === `It sends itself at ${t}`), `${r.body} ${JSON.stringify(r.tap)} ${times}`);
  ok(`${at}: no Record, and no second way out beside the cross`, r.quiet === null && !/Record/.test(r.main), r.quiet);
  return it;
}
async function account(at, theme, status, body, title) {
  const it = await start(theme, { answer: json(status, body) });
  await take(it.page, 2500); await settled(it.page);
  const r = await read(it.page);
  kept(at, r, { title, body: body.tooBig ? "It’s safe here, and it goes once you have one." : body.error });
  ok(`${at}: Create an account`, r.tap.text === "Create an account" && r.tap.href === "/signup", JSON.stringify(r.tap));
  ok(`${at}: kept, to send once there is one`, (await outbox(it.page))?.length === 1);
  return it;
}
async function refused(at, theme, status, body, says) {
  const it = await start(theme, { answer: json(status, body) });
  await take(it.page, 2500);
  await settled(it.page, "main [data-news=last]");
  const r = await read(it.page);
  await gone(at, it, r, says);
  return [it, r];
}

const jobs = THEMES.flatMap((t) => LEGS.map((n) => [n, t]));
let next = 0;
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 2) }, async () => {
  while (next < jobs.length) {
    const [name, theme] = jobs[next++]; const at = `${name} ${theme}`;
    for (let left = 2; ; left--) {
      let again = false; const opened = []; found.delete(at);
      await phones.run(opened, async () => {
        try {
          if (!LEG[name]) throw new Error(`no leg ${name}`);
          const it = await LEG[name](at, theme);
          if (OUT) await it.page.screenshot({ path: `${OUT}${name}-${theme}.png` });
          const threw = it.said.filter((s) => s.startsWith("THREW") && !/unexpected token|ChunkLoadError|Loading chunk/i.test(s));
          if (threw.length) ok(`${at}: no page errors`, false, threw.join(" | "));
        } catch (e) { again = left > 0; ok(`${at}: ran`, false, String(e.message ?? e).split("\n")[0]); }
      });
      for (const c of opened) await c.close().catch(() => {});
      if (!again) break;
      await answering("/rep");
    }
    tell(at);
  }
}));
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
