/**
 * People talk first and make an account after, so for a while the one recording they have is
 * on a guest's session that only this phone can open. This is who is asked to make an account,
 * when nobody is, and that nothing on the way loses it (lib/account-gate.ts, lib/age-gate.ts,
 * lib/rep-outbox.ts). What signing in to another account does with it is walked in
 * check-signup-existing, check-apple-signin and check-google-return.
 *
 *   deleted   the phone's mark says somebody has spoken and there is no recording: from Today,
 *             from the recorder and from "Put your name on it" they end on a page that stays,
 *             never sent from one to the other for ever
 *   short     a first one too short to score: nothing is asked, "Later" is not spent, and the
 *             first one with a score is asked about
 *   heavy     the support line came up: the way home asks for nothing, and nothing says why
 *             on the phone; the next time Ethos opens it asks as it does everybody
 *   praise    the same, on an account with nine days behind it, where the recording is their best
 *             by far, and which beat this week's boss this morning: on the Log and on You nothing is
 *             gold for it, nothing went up, no medal lands or sounds, and on the Log its score is
 *             there, plainly; Games and the boss's own page cheer nothing either, and no key there is
 *             lit; and an ordinary one has all of those
 *   refused   the sign-in server will not give a guest a session: nothing is sent that could
 *             not be kept, the recording waits here and says so, and goes once there is one
 *   late      the answer to "have they spoken?" comes while they are talking: nobody is moved
 *   young     Under 16 from an account made a minute ago: it is deleted, and the phone holds
 *             nothing. On a phone that has heard it: a grown-up's account goes on, one with
 *             recordings goes on, and any other meets the stop
 *   slow      a guest on a slow line opens the sign-up page: never a stranger's form, with a
 *             password that would be thrown away
 *   forgets   a browser that keeps nothing: Google is another page and would lose what they
 *             have made, so an account is made with an email, signing in says so first, and
 *             by email it comes with them and they stay in
 *
 * It needs a server with the Supabase host mocked, as every gate does:
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   LOOK_BASE=http://localhost:3123 node scripts/check-gate.mjs
 *   ONLY=deleted,late node scripts/check-gate.mjs
 */
import { analyzeBody, cors, dayIso, json, reps, supabaseRoute } from "./look-fixtures.mjs";
import { BASE, IPHONE, LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const want = (leg) => !ONLY || ONLY.has(leg);
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let failed = 0, passed = 0;
const ok = (name, pass, detail = "") => { if (pass) passed++; else failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail === "" ? "" : `  (${String(detail).slice(0, 260)})`}`); };

/* ------------------------------------------------------------------ the phone */
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 86400;
const now = new Date().toISOString();
const person = (id, over) => ({ id, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, identities: [], created_at: now, ...over });
const token = (u) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, aud: "authenticated", role: "authenticated", exp, is_anonymous: !!u.is_anonymous, session_id: `s-${u.id}` })}.sig`;
const sessionOf = (u) => ({ access_token: token(u), token_type: "bearer", expires_in: 86400, expires_at: exp, refresh_token: "r", user: u });
const GUEST = person("guest", { email: "", is_anonymous: true });
const MADE = person("made", { email: "sam@example.com", is_anonymous: false, identities: [{ id: "g", provider: "google", created_at: now }] });
const OLD = person("old", { email: "tim@example.com", is_anonymous: false, created_at: "2026-01-01T00:00:00Z", identities: [{ id: "a", provider: "apple", created_at: "2026-01-01T00:00:00Z" }] });
const FIRST = { ...reps.at(-1), id: "first", created_at: dayIso(0, 9), ethos_index: 612, scorable: true, lesson_id: "lesson:the-cold-open:1" };
const W = ["landing", "hello", "quick", "goal", "building", "level", "pains", "age"];
const walked = (syncedTo) => ({ "ethos.onboarding": JSON.stringify({ answers: { name: "Sam", ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some" }, step: 14, done: true, start: "easy", synced: syncedTo.length > 0, syncedTo, walk: 4 }), "ethos.welcomed": now });
/** The first run done: with a guest's session on the phone, and before there has ever been one. */
const [WALKED, NEW] = [walked(["guest"]), walked([])];
const AGED = (age_band) => ({ age_band, goal: null, pains: [], level: null, context: null, reminder_hour: null, portfolio: {}, rules_version: 1 });
const HEAVY = "I have been thinking about it all week and honestly I want to kill myself and I do not know who to tell about any of it because nobody at home would understand me";

/** `who` is on the phone, and `rows` are their recordings. `row`: the answers on their account. `slow`: how long a read of their recordings takes. `says`: what comes back for each recording sent. */
async function stage({ who = null, rows = [], row = null, set = {}, slow = 0, slowSession = 0, refuse = () => false, says = () => ({}), full = false } = {}) {
  const { context, page, said } = await phone(browser, { scale: 1, guest: true, fresh: true, ua: IPHONE });
  const sent = [], asked = [], reads = [], brought = [], as = [];
  await context.route("http://supabase.local/**", async (route) => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const one = /vnd\.pgrst\.object/.test(req.headers().accept ?? "");
    const none = () => route.fulfill(one ? json({ code: "PGRST116", message: "0 rows" }, 406) : json([]));
    if (p === "/auth/v1/signup") return route.fulfill(refuse() ? json({ code: 429, error_code: "over_request_rate_limit", msg: "Request rate limit reached" }, 429) : json(sessionOf(GUEST)));
    if (p === "/auth/v1/user") { await sleep(slowSession); return who || !refuse() ? route.fulfill(json(who ?? GUEST)) : route.fulfill(json({ code: 401, message: "no session" }, 401)); }
    if (p === "/auth/v1/token") return route.fulfill(json(sessionOf(OLD)));
    if (p.startsWith("/auth/v1/")) return route.fulfill(json({}));
    as.push(req.headers().authorization?.slice(7));
    if (p.startsWith("/rest/v1/reps")) { reads.push(Date.now()); await sleep(slow); const id = /[?&]id=eq\.([\w-]+)/.exec(url.search)?.[1]; const mine = id ? rows.filter((r) => r.id === id) : rows; return mine.length || !one ? route.fulfill(json(one ? mine[0] : mine)) : none(); }
    if (p.startsWith("/rest/v1/onboarding") && req.method() === "GET") return row ? route.fulfill(json(one ? row : [row])) : none();
    if (/^\/rest\/v1\/(xp_events|coin_ledger|lexicon|streak_freezes)/.test(p) && req.method() === "GET") return none();
    return supabaseRoute(route);
  });
  await context.route("**/api/account", (r) => { asked.push(`${r.request().method()} ${r.request().headers()["x-ethos-only-if-new"] ?? ""}`.trim()); return r.fulfill(json({ ok: true })); });
  await context.route("**/api/bring", (r) => { brought.push(`${JSON.parse(r.request().postData() ?? "{}").guest === token(GUEST)} ${r.request().headers().authorization === `Bearer ${token(OLD)}`}`); return r.fulfill(json({ recordings: 1, score: 612, emptied: true })); });
  await context.route("**/api/analyze", async (r) => {
    await sleep(300);
    const over = says(sent.length);
    sent.push(r.request().headers().authorization ? "theirs" : "nobody's");
    rows.push({ ...FIRST, id: `r${sent.length}`, created_at: new Date().toISOString(), scorable: over.scorable !== false, ethos_index: over.scorable === false ? null : over.ethosIndex ?? 612, ...(over.metrics ? { fillers: over.metrics.fillers, filler_count: over.metrics.fillerCount, stars: over.metrics.stars, duration_s: over.metrics.durationS } : {}), ...(over.transcript ? { transcript: over.transcript } : {}) });
    return r.fulfill(json({ ...analyzeBody, repId: `r${sent.length}`, ethosIndex: 612, ...over }));
  });
  await context.addInitScript((keep) => { if (localStorage.getItem("gate.seeded")) return; localStorage.setItem("gate.seeded", "1"); for (const [k, v] of Object.entries(keep)) localStorage.setItem(k, v); }, { ...(who ? { "sb-supabase-auth-token": JSON.stringify(sessionOf(who)) } : {}), ...set });
  if (full) await context.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; }));
  return { context, page, said, sent, asked, reads, rows, brought, as, close: () => context.close() };
}
const path = (page) => page.evaluate(() => location.pathname).catch(() => "?");
const text = (page) => page.evaluate(() => (document.querySelector("main")?.innerText ?? "").replace(/\s*\n\s*/g, " | ")).catch(() => "");
const kept = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);
const waits = (page) => page.evaluate(() => new Promise((done) => { const open = indexedDB.open("ethos-outbox"); open.onsuccess = () => { try { const all = open.result.transaction("reps").objectStore("reps").getAll(); all.onsuccess = () => done(all.result.length); } catch { done(0); } }; open.onerror = () => done(-1); }));
/** Every page it is on from now until it has stayed on one for `still`. A dev server still building one hands out half a script, and the page says it did not load: it is asked for again. */
async function trail(page, still = 4000, most = 40000) {
  const seen = [];
  const t0 = Date.now();
  for (let last = Date.now(); Date.now() - t0 < most && Date.now() - last < still; await sleep(50)) {
    const p = await path(page);
    if (p !== "?" && p !== seen.at(-1)) { seen.push(p); last = Date.now(); }
    if (Date.now() - last > 1500 && /That one’s on me/.test(await text(page))) { await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {}); last = Date.now(); }
  }
  return seen;
}
/** The recorder's own keys, on a page that has woken. */
async function record(page, seconds = 3) {
  await page.getByRole("button", { name: /^(Talk|Try again)$/ }).first().click({ timeout: 15000 });
  await page.locator("[data-live]").first().waitFor({ timeout: 8000 });
  await sleep(seconds * 1000);
  await page.getByRole("button", { name: /^(Stop|Finish)/ }).first().click({ timeout: 6000 });
}
/** On through the results by the key at the foot, until it is not on them, or `stop` is there. */
async function onward(page, stop = null) {
  for (let i = 0; i < 12; i++) {
    if ((await path(page)) !== "/rep" || (stop && (await page.locator(stop).count()))) return;
    await page.waitForFunction(() => { const k = document.querySelector(".flow .shelf .key"); return !k || k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 9000 }).catch(() => {});
    await sleep(350);
    await page.locator(".flow .shelf .key").first().click({ timeout: 3000 }).catch(() => {});
    await sleep(900);
  }
}
const NAME = "[data-look='put-your-name']";
const COLD_OPEN = "/rep?lesson=the-cold-open&q=1&topic=t95&goal=30&first=1";

/* ------------------------------------------------------------------ deleted */
if (want("deleted")) {
  for (const [from, set] of [["/", {}], ["/rep?topic=t95", {}], ["/rep?topic=t95", { "ethos.first.later": now }], ["/welcome/name?next=%2Frep%3Ftopic%3Dt95", {}]]) {
    const s = await stage({ who: GUEST, set: { ...WALKED, "ethos.first.scored": now, ...set } });
    await wake(s.page, from, s.said, "main");
    const pages = await trail(s.page);
    const ends = from === "/" ? "/" : "/rep";
    ok(`nothing recorded, from ${from}${set["ethos.first.later"] ? ", after Later" : ""}: it ends where they were going, and stays`, pages.at(-1) === ends && pages.length <= 3, pages.join(" > "));
    /* an answer that took too long moved nobody, and then there was nothing to take down yet */
    if (pages.includes("/welcome/name") || from !== "/") ok("and the phone's mark is down, so it cannot begin again", (await kept(s.page, "ethos.first.scored")) === null);
    await s.close();
  }
}

/* ------------------------------------------------------------------ short */
if (want("short")) {
  const s = await stage({ set: NEW, says: (n) => (n === 0 ? { scorable: false, ethosIndex: null, coach: null, transcript: "Um so yes.", words: [], metrics: { ...analyzeBody.metrics, stars: 0, wordCount: 3 } } : {}) });
  await wake(s.page, COLD_OPEN, s.said, "main button");
  await record(s.page);
  await s.page.getByRole("button", { name: "Leave it", exact: true }).click({ timeout: 25000 });
  await onward(s.page);
  const pages = await trail(s.page);
  ok("too short to score: the way home asks for nothing", pages.at(-1) === "/" && !pages.includes("/welcome/name") && (await s.page.locator(NAME).count()) === 0, pages.join(" > "));
  ok("and Later is still theirs", (await kept(s.page, "ethos.first.later")) === null && (await kept(s.page, "ethos.gate.rep1")) === null);
  await wake(s.page, COLD_OPEN, s.said, "main button");
  await record(s.page);
  await sleep(2500);
  await onward(s.page, NAME);
  ok("the first one with a score is the one that is asked about", (await s.page.locator(NAME).count()) === 1 && /\b612\b/.test(await text(s.page)), `${await path(s.page)} ${(await text(s.page)).slice(0, 120)}`);
  await s.close();
}

/* ------------------------------------------------------------------ heavy */
if (want("heavy")) {
  const s = await stage({ set: NEW, says: () => ({ transcript: HEAVY, words: HEAVY.split(" ").map((w, i) => ({ word: w, start: i * 0.4, end: i * 0.4 + 0.3 })) }) });
  await wake(s.page, COLD_OPEN, s.said, "main button");
  await record(s.page);
  await s.page.getByRole("dialog").getByText("If things feel heavy right now").waitFor({ timeout: 25000 }).catch(() => {});
  ok("the support line is up", (await s.page.getByText("If things feel heavy right now").count()) > 0);
  await s.page.keyboard.press("Escape");
  await sleep(900);
  await onward(s.page);
  const pages = await trail(s.page, 6000);
  ok("after it the way home asks for nothing", pages.at(-1) === "/" && !pages.includes("/welcome/name"), pages.join(" > "));
  ok("and Today does not either", !/needs an account|Sign up/i.test(await text(s.page)), (await text(s.page)).slice(0, 200));
  await s.page.locator("nav.tabs a", { hasText: "Games" }).tap();
  await s.page.waitForURL(/\/games/, { timeout: 20000 });
  await sleep(1500);
  ok("nor does Games", !/needs? an account/i.test(await text(s.page)), (await text(s.page)).slice(0, 200));
  const left = await s.page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  ok("nothing on the phone says why", !/heavy|support|rest"/i.test(left.replace(/"ethos\.(?:held|on-wait)[^"]*":"(?:[^"\\]|\\.)*"/g, "")), Object.keys(JSON.parse(await s.page.evaluate(() => JSON.stringify({ ...localStorage })))).join(" "));
  await wake(s.page, "/", s.said, "main");
  const next = await trail(s.page);
  ok("the next time Ethos opens it asks, as it asks everybody", next.at(-1) === "/welcome/name", next.join(" > "));
  await s.close();
}

/* ------------------------------------------------------------------ praise */
/* What is said on the Log or on You that holds a recording up as a good one. The gold of a coin, of the days in a row and of a day the free plan holds back is about none of them. */
const PRAISE = "[data-ink], .log-page [data-hue='gold'], .log-news, .log-up, .log-line [data-best], .land, [data-look=log-day] b";
const FINE = "One thing I would change about my school is the bell because it cuts everybody off in the middle of a sentence and nobody ever goes back to what they were saying before it rang";
if (want("praise")) for (const heavy of [true, false]) {
  const is = heavy ? "after the support line" : "after an ordinary one";
  const week = [600, 637, 674, 621, 658, 605, 642, 679, 626].map((n, i) => ({ ...reps.at(-1), id: `week-${i}`, client_id: `week-${i}`, created_at: dayIso(9 - i, 9), ethos_index: n, lesson_id: "lesson:the-cold-open:1", fillers: [{ word: "um", t: 4 }, { word: "like", t: 9 }, { word: "um", t: 20 }, { word: "um", t: 31 }], filler_count: 4, stars: 2, scorable: true }));
  /* the boss, with every one of his points, this morning; and a game from the day before */
  week.splice(8, 0, { ...week[8], id: "game-0", client_id: "game-0", created_at: dayIso(1, 8), lesson_id: "game:qa:q1", mode: "game", ethos_index: 588 });
  week.push({ ...week.at(-1), id: "boss-0", client_id: "boss-0", created_at: dayIso(0, 0), lesson_id: "boss:gps", mode: "boss", ethos_index: 640, coverage: 1, accuracy: { score: 90, coverage: 1 } });
  const words = heavy ? HEAVY : FINE;
  const s = await stage({ who: OLD, rows: week, row: AGED("18_24"), set: { ...walked(["old"]), "ethos.badges.seen": JSON.stringify({ uid: "old", value: [] }) }, says: () => ({ transcript: words, words: words.split(" ").map((w, i) => ({ word: w, start: i * 0.4, end: i * 0.4 + 0.3 })), ethosIndex: 905, metrics: { ...analyzeBody.metrics, stars: 3, fillerCount: 0, fillers: [], fillerCounts: {}, durationS: 62, wordCount: 120 } }) });
  /* every sound that starts, from here on */
  await s.context.addInitScript(() => { window.__heard = 0; for (const P of [AudioBufferSourceNode.prototype, OscillatorNode.prototype]) { const own = P.start; P.start = function (...a) { window.__heard++; return own.apply(this, a); }; } });
  await wake(s.page, "/rep?lesson=the-cold-open&q=1&topic=t95&goal=30", s.said, "main button");
  await record(s.page);
  if (heavy) {
    await s.page.getByRole("dialog").getByText("If things feel heavy right now").waitFor({ timeout: 25000 }).catch(() => {});
    ok(`${is}: it is up`, (await s.page.getByText("If things feel heavy right now").count()) > 0, (await text(s.page)).slice(0, 160));
    await s.page.keyboard.press("Escape");
  } else await sleep(3000);
  await sleep(900);
  /* an ordinary one has more to say on the way home */
  for (let i = 0; i < 3 && (await path(s.page)) === "/rep"; i++) await onward(s.page);
  await trail(s.page, 3000);
  const tab = async (href) => { await s.page.locator(`nav.tabs a[href="${href}"]`).click({ timeout: 9000 }); await s.page.waitForURL((u) => u.pathname === href, { timeout: 40000 }); await sleep(1800); };
  await tab("/history");
  await s.page.locator(".log-line[role=slider]").waitFor({ timeout: 15000 }).catch(() => {});
  await sleep(700);
  const praised = () => s.page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => `${e.className?.baseVal ?? e.className} ${e.textContent}`.trim().slice(0, 40)), PRAISE);
  const log = { number: await s.page.evaluate(() => document.querySelector(".log-wheels")?.textContent), says: await text(s.page), praise: await praised() };
  await s.page.locator(".log-cell[data-today] button.log-day[data-spoken]").click({ timeout: 9000 }).catch(() => {});
  await s.page.locator("[data-look=log-day] a.log-row").first().waitFor({ timeout: 9000 }).catch(() => {});
  await sleep(600);
  const day = { says: await s.page.evaluate(() => document.querySelector("[data-look=log-day]")?.innerText.replace(/\s+/g, " ") ?? ""), praise: await praised() };
  await s.page.keyboard.press("Escape");
  await sleep(600);
  ok(`${is}: the score is on the Log, and on its day`, log.number === "905" && /your last score/.test(log.says) && /905/.test(day.says), `${log.number} ${day.says}`);
  const good = [...log.praise, ...day.praise].join(" | "), said = /your best|old best|best score|since day.1/i.test(`${log.says} ${day.says}`);
  if (heavy) ok(`${is}: and nothing on the Log is gold, went up, or says it was their best`, good === "" && !said, good || log.says.slice(0, 200));
  else ok(`${is}: it is gold, how far up they are is green, and it says so`, /log-up/.test(good) && /Your best/.test(good) && said, good);
  await tab("/you");
  await s.page.evaluate(() => { window.__heard = 0; window.__lands = []; new MutationObserver(() => { for (const e of document.querySelectorAll("[data-look=you-earned] .land")) window.__lands.push(e.closest("li")?.innerText.replace(/\s+/g, " ")); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] }); document.querySelector("[data-look=you-earned]")?.scrollIntoView({ block: "center" }); });
  await sleep(2500);
  const you = await s.page.evaluate(() => ({ lands: window.__lands, heard: window.__heard, shelf: [...document.querySelectorAll("[data-look=you-earned] .you-thing:not([data-not])")].map((e) => e.innerText.replace(/\s+/g, " ")), owed: localStorage.getItem("ethos.badges.seen") }));
  const today = new Date().toLocaleDateString("en-AU", { timeZone: "Australia/Melbourne", day: "numeric", month: "short" });
  if (heavy) ok(`${is}: on You nothing it won is on the shelf, nothing lands and nothing sounds, and it stays owed`, !you.shelf.some((x) => x.endsWith(today)) && you.lands.length === 0 && you.heard === 0 && JSON.parse(you.owed).value.length === 0, JSON.stringify(you));
  else ok(`${is}: on You what it won is first on the shelf, and lands`, you.shelf[0]?.endsWith(today) && you.lands.length > 0, JSON.stringify(you));
  /* and the number held there, which is this recording's as long as it is their best (app/you/page.tsx) */
  const held = await s.page.evaluate(() => [...document.querySelectorAll("[data-look=you-held] .pane")].map((e) => `${e.dataset.hue ?? "plain"} ${e.innerText.replace(/\s+/g, " ").trim()}`));
  ok(heavy ? `${is}: nor is its score held up on You as their best` : `${is}: and its score is held on You as their best, in gold`, held.some((x) => /^gold 905 best score$/.test(x)) === !heavy, held.join(" | "));
  await tab("/games");
  const games = await s.page.evaluate(() => ({ boss: document.querySelector(".boss-key")?.dataset.week, key: document.querySelector(".boss-face")?.dataset.tone, says: document.querySelector(".boss-ask")?.textContent, best: [...document.querySelectorAll(".games-rest .pk-best")].map((e) => e.innerText.replace(/\s+/g, " ").trim()) }));
  if (heavy) ok(`${is}: Games holds nothing up as won: he is done, no tile has a best, and no key is lit`, games.boss === "done" && games.key === "plain" && games.best.length === 0, JSON.stringify(games));
  else ok(`${is}: Games has him in gold, and the best of a game on its tile`, games.boss === "beaten" && games.key === "gold" && games.best.some((x) => /588/.test(x)), JSON.stringify(games));
  await s.page.locator(".boss-face").click({ timeout: 9000 }); await s.page.waitForURL((u) => u.pathname === "/boss", { timeout: 40000 }); await sleep(1800);
  const boss = await s.page.evaluate(() => ({ is: document.querySelector("[data-boss]")?.dataset.boss, gold: !!document.querySelector(".boss-den[data-won]"), he: document.querySelector(".boss-stands .demos")?.dataset.pose, says: document.querySelector(".boss-title")?.textContent, figs: [...document.querySelectorAll(".boss-fig")].map((e) => e.innerText.replace(/\s+/g, " ").trim()) }));
  if (heavy) ok(`${is}: and his page says that it is done, with its figures in ink and him asleep`, !boss.gold && boss.he === "asleep" && !/covered|won/i.test(boss.says) && boss.figs.length > 0, JSON.stringify(boss));
  else ok(`${is}: and his page is a room of gold with him beaten`, boss.gold && boss.he === "beaten", JSON.stringify(boss));
  await s.close();
}

/* ------------------------------------------------------------------ refused */
if (want("refused")) {
  let down = true;
  const s = await stage({ set: NEW, refuse: () => down });
  await wake(s.page, COLD_OPEN, s.said, "main button");
  await record(s.page);
  const said = await s.page.getByText("That didn’t go through.").first().waitFor({ timeout: 25000 }).then(() => true, () => false);
  const page = await text(s.page);
  ok("no session to keep it under: nothing is sent", s.sent.length === 0, s.sent.join(", "));
  ok("and the page says that it is safe, that it did not go, and that it is tried again", said && /is safe/.test(page) && /Trying again/.test(page), page.slice(0, 200));
  ok("which it is", (await waits(s.page)) === 1, await waits(s.page));
  down = false;
  await s.page.getByRole("button", { name: "Try now" }).click({ timeout: 5000 });
  await s.page.getByText("612").first().waitFor({ timeout: 25000 }).catch(() => {});
  ok("once there is one it goes, once, as theirs, and is off the phone", s.sent.join() === "theirs" && (await waits(s.page)) === 0, `${s.sent.join(", ")} ${await waits(s.page)}`);
  await s.close();
}

/* ------------------------------------------------------------------ late */
if (want("late")) {
  const s = await stage({ who: GUEST, rows: [FIRST], slow: 7000, set: WALKED });
  await wake(s.page, "/rep?topic=t95", s.said, "main button");
  await s.page.getByRole("button", { name: /^Talk$/ }).first().click({ timeout: 15000 });
  await s.page.locator("[data-live]").first().waitFor({ timeout: 8000 });
  const read = s.reads.length;
  const pages = await trail(s.page, 9500, 9500);
  ok("a late answer never moves somebody who is talking", read > 0 && pages.join() === "/rep" && (await s.page.locator("[data-live]").count()) > 0, `${pages.join(" > ")}, ${s.reads.length} reads`);
  await s.close();
}

/* ------------------------------------------------------------------ young */
if (want("young")) {
  const s = await stage({ who: MADE, set: { "ethos.welcomed": now, "ethos.onboarding": JSON.stringify({ answers: { name: null, ageBand: null, goal: "sharper", pains: ["fillers"], level: "some" }, step: W.indexOf("age"), done: false, walk: 4 }) } });
  await wake(s.page, "/welcome", s.said, ".flow .choice");
  await s.page.locator(".choice", { hasText: "Under 16" }).first().click({ timeout: 15000 });
  await sleep(500);
  await s.page.locator(".flow .shelf .key").first().click();
  await s.page.getByText("Ethos is for 16 and up.").first().waitFor({ timeout: 15000 }).catch(() => {});
  await s.page.waitForFunction(() => localStorage.getItem("sb-supabase-auth-token") === null, null, { timeout: 9000 }).catch(() => {});
  ok("an account made a minute ago that says Under 16 is deleted, if it is that new", s.asked.join() === "DELETE 1", s.asked.join());
  ok("and nothing of them is on the phone but the stop", (await kept(s.page, "sb-supabase-auth-token")) === null && (await kept(s.page, "ethos.onboarding")) === null && (await kept(s.page, "ethos.under16")) === "1");
  await wake(s.page, "/rep", s.said, "main");
  const pages = await trail(s.page);
  ok("and the recorder stays shut", pages.at(-1) !== "/rep" && /16 and up/.test(await text(s.page)), pages.join(" > "));
  await s.close();
  for (const [name, over, goes] of [["a grown-up's account", { row: AGED("35_plus") }, true], ["one with recordings", { rows: [FIRST] }, true], ["one that has said nothing and has nothing", {}, false]]) {
    const t = await stage({ who: OLD, set: { "ethos.welcomed": now, "ethos.under16": "1" }, ...over });
    await wake(t.page, "/rep?topic=t95", t.said, "main");
    /* a server that is still building the page it is sent to has it stand on this one for longer than a trail waits */
    if (!goes) await t.page.waitForURL(/\/welcome/, { timeout: 40_000 }).catch(() => {});
    const on = await trail(t.page);
    ok(`on a phone that has heard Under 16, ${name} ${goes ? "goes on" : "meets the stop"}`, goes ? on.at(-1) === "/rep" && t.asked.length === 0 : on.at(-1) === "/welcome" && /16 and up/.test(await text(t.page)), `${on.join(" > ")} ${t.asked.join()}`);
    await t.close();
  }
}

/* ------------------------------------------------------------------ slow */
if (want("slow")) {
  const s = await stage({ who: GUEST, rows: [FIRST], slow: 2500, slowSession: 2500, set: { ...WALKED, "ethos.first.scored": now, "ethos.first.later": now } });
  await wake(s.page, "/signup#email", s.said, "main");
  const seen = new Set();
  for (const t0 = Date.now(); Date.now() - t0 < 7000; await sleep(120)) { seen.add(((await s.page.locator("main h1").first().textContent({ timeout: 300 }).catch(() => "")) ?? "").trim()); if (await s.page.locator("#password").count()) seen.add("A PASSWORD"); }
  ok("a guest on a slow line is asked for an email, and never for a password that would be dropped", seen.has("What’s your email?") && !seen.has("A PASSWORD") && !seen.has("Create your account"), [...seen].join(" | "));
  await s.close();
}

/* ------------------------------------------------------------------ forgets */
if (want("forgets")) {
  const s = await stage({ set: NEW, full: true });
  await wake(s.page, COLD_OPEN, s.said, "main button");
  await record(s.page);
  await sleep(2500);
  await onward(s.page, NAME);
  ok("a browser that keeps nothing: the ask says why", /This browser forgets\. An account doesn’t\./.test(await text(s.page)), (await text(s.page)).slice(0, 160));
  /* from here on every page is come to by a press: loading one is what would lose it. A dev server does that when somebody saves a file, and that is not the app's doing. */
  let loads = 0;
  s.page.on("request", (r) => { if (r.isNavigationRequest() && r.frame() === s.page.mainFrame()) loads++; });
  const again = () => (loads ? `, and the page was loaded again ${loads} times` : "");
  await s.page.locator(".flow .shelf .key").first().click();
  await s.page.waitForURL(/\/signup/, { timeout: 15000 }).catch(() => {});
  await s.page.locator("#email").waitFor({ timeout: 15000 }).catch(() => {});
  ok("an account is made with an email, and Google is not on the way", (await path(s.page)) === "/signup" && (await s.page.locator("#email").count()) === 1 && (await s.page.getByRole("button", { name: /Google/ }).count()) === 0, await path(s.page));
  await s.page.getByRole("link", { name: "I already have an account" }).click({ timeout: 8000 }).catch(() => {});
  await s.page.getByRole("button", { name: "Continue with email" }).waitFor({ timeout: 15000 }).catch(() => {});
  ok("signing in says what Google would cost, before it is pressed", /Sign in with your email and your recording comes with you\. This browser forgets it on the way to Google\./.test(await text(s.page)), (await text(s.page)).slice(0, 200));
  await s.page.getByRole("button", { name: "Continue with email" }).click({ timeout: 8000 }).catch(() => {});
  await s.page.locator("#email").fill(OLD.email);
  await s.page.locator("#password").fill("my red bike");
  /* a key hears nothing for its first third of a second (components/press/still.ts) */
  await sleep(700);
  await s.page.locator("button[type='submit']").click();
  const strip = await s.page.locator('[data-strip="signed-in"] .toast-text, .toast[data-note] .toast-text').first().textContent({ timeout: 25000 }).catch(() => "");
  ok("by email it comes, and that is said", /Your recording came with you$/.test(strip) && s.brought.join() === "true true", `${strip} ${s.brought.join()}${again()}`);
  await s.page.waitForURL((u) => !u.pathname.startsWith("/signin"), { timeout: 15000 }).catch(() => {});
  await sleep(2500);
  ok("and they are still in on the page they land on", (await path(s.page)) !== "/signin" && s.as.at(-1) === token(OLD), `${await path(s.page)}${again()}`);
  await s.close();
}

await browser.close();
console.log(`\n${passed} of ${passed + failed} held`);
process.exit(failed ? 1 : 0);
