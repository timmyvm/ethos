/**
 * The first run, end to end, in a real browser: what is asked, what each answer
 * leaves behind, every way back, and who the app lets in after it.
 *
 *   walk      from an empty phone opened at / to the recorder: every screen in
 *             order, in fourteen presses, what he says back, and what is stored
 *   early     "Get started" pressed before the page's code has run
 *   back      the arrow and the phone's own back: one screen each, and never out of
 *             the door
 *   reload    closing it half way and opening it again
 *   old       walks stored by every version before this one
 *   young     Under 16: it ends there, nothing said is kept or sent, and it stays
 *             ended on that phone
 *   knock     the reminder: asked for in the iPhone app and nowhere else, with
 *             nothing of ours in front of the phone's own question, and nobody held
 *             there by a phone that does not answer
 *   yes       the yes to the two services: asked on the way to the microphone, before
 *             anything is sent, kept on the guest their recording will be, and either
 *             answer goes on
 *   gate      who gets in: nothing recorded yet, one recording, Later, an email
 *             on its way, a phone an account has been on
 *   name      "Put your name on it": what is written on the label is kept, Later
 *             is offered once, and each way in is offered where it works
 *   offline   no signal at the last key: he says so, and it works once there is one
 *   mail      out of Instagram's browser and into their own: their answers come
 *             with them, and their age does not
 *   forgets   a browser that blocks storage, and one whose storage is full: every
 *             page opens, and the run ends at the recorder and not back at its start
 *   way-in    the splash: its line seen whole, or none of it on a page that is late
 *   opening   the landing and About: he counts what is caught, before the page has
 *             woken, and stands clear of the words on every phone
 *   desk      a computer's window: every line on it goes from edge to edge, he stands
 *             beside the questions on the floor the key is on, and dragged narrow it is a
 *             phone's again
 *
 * It needs a server with the Supabase host mocked, as every gate does:
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   LOOK_BASE=http://localhost:3123 node scripts/check-onboarding.mjs
 *   ONLY=young,gate node scripts/check-onboarding.mjs
 */
import { BASE, LAUNCH, phone, playwright, sleep } from "./phone.mjs";
import { json, reps } from "./look-fixtures.mjs";

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const want = (leg) => !ONLY || ONLY.has(leg);
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let failed = 0, passed = 0;
const ok = (name, pass, detail = "") => { if (pass) passed++; else failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail === "" || detail === undefined ? "" : `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})`}`); };

/* ------------------------------------------------------------------ the phone */
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 86400;
const USER = { id: "guest1", aud: "authenticated", role: "authenticated", email: "", is_anonymous: true, app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString() };
const session = (u = USER) => ({ access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, aud: "authenticated", role: "authenticated", exp, is_anonymous: !!u.is_anonymous })}.x`, token_type: "bearer", expires_in: 86400, expires_at: exp, refresh_token: "r", user: u });
const W = ["landing", "hello", "goal", "level", "pains", "age", "daily", "remind", "start"];
const WALKED = { answers: { ageBand: "18_24", goal: "sharper", pains: ["freezing"], level: "some" }, step: W.indexOf("start"), done: true, start: "easy", walk: 5 };
const UA = { app: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0", inside: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 357.0.0.29.95 (iPhone16,1; iOS 18_1; en_AU; en; scale=3.00; 1179x2556; 657867353)" };
const asApp = () => {
  const native = ["checkPermissions", "requestPermissions", "schedule", "cancel", "getPending", "addListener", "removeListener"].map((name) => ({ name, rtype: "promise" }));
  window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {}, PluginHeaders: [{ name: "EthosNative", methods: [{ name: "signInWithApple", rtype: "promise" }] }, { name: "LocalNotifications", methods: native }], nativeCallback: () => "1",
    nativePromise: async (plugin, name) => { (window.__native ??= []).push(`${plugin}.${name}`); if (window.__hangs && name === "requestPermissions") return new Promise(() => {}); return { checkPermissions: { display: window.__asked ? "granted" : "prompt" }, requestPermissions: ((window.__asked ||= name === "requestPermissions"), { display: "granted" }), getPending: { notifications: [] }, schedule: { notifications: [] } }[name] ?? {}; } };
};

/** A phone, at a place, once the page can hear a press. `takes`: a guest's session holding so many recordings. */
async function at(path, { set = {}, walk, takes, user = USER, ua, init, as = "", seen = true, wake = true, ...rest } = {}, body) {
  const guest = takes !== undefined;
  const p = await phone(browser, { fresh: true, mic: false, ua: ua ?? UA[as], ...rest });
  /* put there once: after that the phone has what the app left on it, a reload included */
  await p.context.addInitScript((set) => { if (sessionStorage.getItem("gate.once")) return; sessionStorage.setItem("gate.once", "1"); for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v); }, { ...(seen ? { "ethos.welcomed": "x" } : {}), ...(walk ? { "ethos.onboarding": JSON.stringify(walk) } : {}), ...(guest ? { "sb-supabase-auth-token": JSON.stringify(session(user)), "sb-supabase.local-auth-token": JSON.stringify(session(user)) } : {}), ...set });
  const sent = [];
  await p.context.route("http://supabase.local/auth/v1/**", (r) => { const q = r.request(); if (!/GET|OPTIONS/.test(q.method())) sent.push([q.method(), new URL(q.url()).pathname, q.postData()]); return /\/user/.test(q.url()) ? r.fulfill(json(user)) : r.fulfill(json(session(user))); });
  await p.context.route("http://supabase.local/rest/v1/**", (r) => {
    const q = r.request(); const table = new URL(q.url()).pathname.replace("/rest/v1/", "").split("/")[0];
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (q.method() !== "GET") { sent.push([q.method(), table, q.postData()]); return r.fulfill(json([])); }
    const one = /vnd\.pgrst\.object/.test(q.headers()["accept"] ?? "");
    const rows = table === "reps" ? reps.slice(-(takes ?? 0) || reps.length).slice(0, takes ?? 0).map((x, i) => ({ ...x, id: `mine-${i}`, lesson_id: "lesson:the-landing:1" })) : [];
    return one ? (rows[0] ? r.fulfill(json(rows[0])) : r.fulfill(json({ code: "PGRST116", message: "0 rows" }, 406))) : r.fulfill(json(rows));
  });
  if (as === "app") await p.context.addInitScript(asApp);
  if (init) await p.context.addInitScript(init);
  try { if (wake) await open(p.page, path, p.said); return await body({ ...p, sent }); }
  catch (e) { ok(`${path}: got to the end`, false, e.message.split("\n")[0]); }
  finally { await p.context.close(); }
}
/** A dev server that is still building the page is asked again. */
async function open(page, path, said = [], tries = 5) {
  for (let i = 1; ; i++) {
    said.length = 0;
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {});
    const up = await page.waitForFunction(() => { const m = document.querySelector("main"); return !!m && !document.documentElement.hasAttribute("data-walk") && Object.keys(m).some((k) => k.startsWith("__react")); }, null, { timeout: 25_000 }).then(() => true, () => false);
    if (up) return sleep(700);
    if (i === tries) throw new Error("the page never woke");
  }
}
const here = (page) => page.evaluate(() => document.querySelector("main")?.dataset.step ?? (document.querySelector(".landing") ? "landing" : null));
const until = (page, id, timeout = 9000) => page.waitForFunction((id) => (document.querySelector("main")?.dataset.step ?? (document.querySelector(".landing") ? "landing" : null)) === id, id, { timeout }).then(() => true, () => false);
const key = (page) => page.locator(".flow .shelf .key").first();
const up = (page) => page.waitForFunction(() => { const k = document.querySelector(".flow .shelf .key"); return !!k && k.getAttribute("aria-disabled") !== "true" && k.getAttribute("aria-busy") !== "true"; }, null, { timeout: 9000 });
/** what it says, and not what it is still turning from */
const says = (page) => page.evaluate(() => { const k = document.querySelector(".flow .shelf .key"); return (k.querySelector(".key-now") ?? k).textContent; });
const press = async (page) => { await up(page); await key(page).tap(); };
/** The answers whose ring, which is two outside them (.choice, app/globals.css), the box they are scrolled in would cut: the first of every question was, and on a computer all of them were at the sides. */
const ringsCut = (page) => page.evaluate(() => [...document.querySelectorAll(".walk-scene:not([data-out]) .walk-body .choice")].flatMap((e) => {
  const body = e.closest(".walk-body"), r = e.getBoundingClientRect(), b = body.getBoundingClientRect();
  const room = { over: r.top + body.scrollTop - b.top - body.clientTop, left: r.left - b.left - body.clientLeft, right: b.left + body.clientLeft + body.clientWidth - r.right };
  return Object.entries(room).filter(([, n]) => n < 1.9).map(([side, n]) => `${e.textContent.trim().slice(0, 18)} has ${n.toFixed(1)} ${side}`);
}));
const pick = async (page, text) => { await page.locator(".choice", { hasText: text }).tap(); };
/** the last thing he said: his answer, or the question while there is none */
const said = (page) => page.evaluate(() => document.querySelector("p.sr-only[aria-live]")?.textContent || (document.querySelector("h1[aria-live]")?.textContent ?? document.querySelector("h1")?.getAttribute("aria-label") ?? ""));
/** and the grey line over it */
const over = (page) => page.evaluate(() => document.querySelector(".walk-now > .walk-asked")?.textContent ?? "");
const bars = (page) => page.evaluate(() => document.querySelectorAll(".walk-bar .line > i[data-up]").length);
const stored = (page, k = "ethos.onboarding") => page.evaluate((k) => { const v = localStorage.getItem(k); try { return JSON.parse(v); } catch { return v; } }, k);
const lands = async (page, re, timeout = 60_000) => { await page.waitForURL(re, { timeout }).catch(() => {}); return new URL(page.url()).pathname + new URL(page.url()).search; };
const on = (step, over = {}) => ({ ...WALKED, done: false, start: null, step: W.indexOf(step), ...over });

const SAYS = { goal: ["Think on my feet when asked"], level: ["Often, I present most weeks"], pains: ["I rush", "I ramble"], age: ["25 to 34"], daily: ["3"], start: ["When you don’t know"] };

/* ------------------------------------------------------------------- the legs */
/* a dev server builds a page the first time it is asked for: asked for now, so no leg waits on it */
for (const p of ["/welcome", "/welcome/name", "/", "/rep", "/history", "/you", "/signup"]) await fetch(BASE + p).then((r) => r.text()).catch(() => {});
if (want("walk")) await at("/", { seen: false }, async ({ page, sent }) => {
  ok("walk: an empty phone opened at / is on the first run", /\/welcome/.test(page.url()) && (await here(page)) === "landing");
  ok("walk: the landing starts with one key, and signs in with another", (await key(page).textContent()) === "Get started" && (await page.locator('a[href="/signin"]').textContent()) === "Sign in");
  await press(page);
  const seen = [], stood = [], keys = {}, cut = [];
  let was = "landing", presses = 1;
  for (let i = 0; i < 20; i++) {
    await page.waitForFunction((was) => !location.pathname.startsWith("/welcome") || (document.querySelector("main")?.dataset.step ?? was) !== was, was, { timeout: was === "start" ? 90_000 : 12_000 });
    if (!/\/welcome/.test(page.url())) break;
    was = await here(page);
    seen.push(was);
    if (SAYS[was]) {
      await page.locator(".choice").first().waitFor();
      await sleep(500);
      const shut = (await key(page).getAttribute("aria-disabled")) === "true", wants = await says(page);
      cut.push(...(await ringsCut(page)).map((x) => `${was}: ${x}`));
      if (was === "daily") ok("walk: the minutes open on one, with what it comes to there from the start, and the key up and saying it", !shut && wants === "1 minute a day" && (await page.locator('.choice[aria-checked="true"]').innerText()).startsWith("1") && /90 minutes by \d+ \w+/.test(((await page.locator(".records").getAttribute("aria-label")) ?? "").replace(/\u00a0/g, " ")), wants);
      const asked = await said(page), up0 = await bars(page), first = await page.locator(".choice").first().boundingBox();
      if (was === "start") ok("walk: what there is to know before anybody talks is there before there is an answer: what this one costs, and the next", /^This one needs no account\. The\s+next one does, and it’s\s+free\.\s+Your phone will ask to use the mic\.$/.test((await page.locator(".posters-note").innerText()).trim()) && (await page.locator("[data-terms-line]").count()) === 0 && !(await stored(page)).done);
      /* some of many: one of them is a press more, and it is not counted here */
      for (const a of SAYS[was]) await pick(page, a);
      presses++;
      await sleep(700);
      const now = await said(page);
      if (was !== "daily" && (!shut || !/^Pick (one|up to three)$/.test(wants))) ok(`walk: ${was} waits for an answer, and its key says so`, false, wants);
      if (now === asked || (await over(page)).replace(/\s+/g, " ") !== asked.replace(/\s+/g, " ")) ok(`walk: ${was}, he says something back, and the question is still there over it`, false, [now, await over(page)]);
      const moved = (await page.locator(".choice").first().boundingBox()).y - first.y;
      if (Math.abs(moved) > 0.5) ok(`walk: ${was}, nothing moves under the finger when he says it`, false, moved);
      if (was === "daily") ok("walk: the minutes are answered in hours, and with the records they make, on the same page", /^That’s four and a half hours of you talking\.$/.test(now) && (await page.locator(".record-gold[data-out]").count()) === 5 && /270/.test(await page.locator(".record-label").innerText()), now);
      stood.push((await bars(page)) - up0);
      keys[was] = await says(page);
    }
    if (was === "start") ok("walk: everything asked, it is finished", (await stored(page)).done === true);
    presses++;
    await press(page);
  }
  ok("walk: the ring round any answer, once it is chosen, has the room it is drawn in", !cut.length, cut.join(" | "));
  ok("walk: every screen, in order, with no reminder where none can ring", JSON.stringify(seen) === JSON.stringify(W.slice(1).filter((s) => s !== "remind")), seen.join(" > "));
  ok("walk: fourteen presses, and not one of them only wanted Continue", presses === 14, presses);
  ok("walk: the line at the top stands up seven or eight more with every answer, as it is given", stood.length === 6 && stood.every((n) => n === 7 || n === 8), stood);
  ok("walk: and the key reads their age back", keys.age === "I’m 25 to 34" && keys.daily === "3 minutes a day" && keys.start === "Start recording", keys);
  const to = new URL(page.url());
  ok("walk: straight to the recorder, on the first skill they named and the topic they picked", to.pathname === "/rep" && to.search === "?lesson=room-to-land&q=1&topic=t374&goal=60&first=1", to.pathname + to.search);
  const kept = await stored(page);
  ok("walk: every answer is on the phone", kept.answers.goal === "feet" && kept.answers.level === "often" && kept.answers.pains.join() === "rushing,rambling" && kept.answers.ageBand === "25_34" && kept.start === "real" && kept.walk === 5, kept.answers);
  ok("walk: the minutes too", (await stored(page, "ethos.daily")) === 3);
  const prefs = await stored(page, "ethos.prefs");
  ok("walk: the level sets its two settings", prefs.frameStep === false && prefs.skipIntros === true, { frameStep: prefs.frameStep, skipIntros: prefs.skipIntros });
  ok("walk: and nothing has been sent to anybody", sent.filter(([, t]) => t !== "/auth/v1/signup").length === 0, sent.map(([m, t]) => `${m} ${t}`).join(", "));
});

if (want("early")) await at("/welcome", { wake: false }, async ({ page, context }) => {
  let held = true;
  /* its scripts, and not its styles, which a dev server keeps in the same place */
  await context.route("**/_next/static/chunks/**", async (route) => { if (route.request().resourceType() !== "script") return route.fallback(); const res = await route.fetch().catch(() => null); while (held) await sleep(40); return res ? route.fulfill({ response: res }) : route.abort(); });
  await page.goto(`${BASE}/welcome`, { waitUntil: "commit", timeout: 60_000 });
  await key(page).waitFor({ state: "visible", timeout: 30_000 });
  await sleep(700);
  await key(page).tap();
  await sleep(500);
  const now = await page.evaluate(() => ({ hash: location.hash, words: getComputedStyle(document.querySelector(".landing > :first-child")).opacity, key: getComputedStyle(document.querySelector(".landing .key")).transform !== "none" }));
  ok("early: pressed before its code has run, the words go and the key stays down", now.hash === "#hello" && Number(now.words) < 0.05 && now.key, now);
  held = false;
  ok("early: and when it wakes he is there", await until(page, "hello", 40_000));
});

if (want("back")) await at("/welcome", { seen: false }, async ({ page }) => {
  await press(page); await until(page, "hello");
  await press(page); await until(page, "goal");
  await pick(page, "Be sharper"); await press(page);
  ok("back: on to the next question", await until(page, "level", 9000));
  await sleep(900);
  await page.getByRole("button", { name: "Back" }).tap();
  ok("back: the arrow goes to the question before", await until(page, "goal"));
  await sleep(700);
  ok("back: with its answer still picked and the key up", (await page.locator('.choice[aria-checked="true"]').textContent())?.includes("Be sharper") && (await key(page).getAttribute("aria-disabled")) !== "true");
  await page.goBack();
  ok("back: the phone's own back goes one more", await until(page, "hello"));
  await sleep(150);
  ok("back: and the screen it goes to is simply there", await page.evaluate(() => { const w = [...document.querySelectorAll(".walk-now .word")]; return w.length > 0 && w.every((x) => getComputedStyle(x).opacity === "1") && document.querySelector(".flow .shelf .key").getAttribute("aria-disabled") !== "true"; }));
  await page.goBack();
  ok("back: all the way is the landing, never out of the door", (await until(page, "landing")) && /\/welcome/.test(page.url()));
  ok("back: and the landing is simply there too, with nothing said twice", await page.evaluate(() => { const all = [...document.querySelectorAll(".pitch .row > span, .pitch b, .opening-what")]; return all.length > 10 && all.every((x) => getComputedStyle(x).opacity === "1" && ["none", "matrix(1, 0, 0, 1, 0, 0)"].includes(getComputedStyle(x).transform)); }));
  await press(page);
  ok("back: and it goes on again from there", await until(page, "hello"));
});
/* two taps in a tenth of a second were two screens of the phone's history, and the first back did nothing anybody could see */
if (want("back")) await at("/welcome", { seen: false }, async ({ page }) => {
  const b = await key(page).boundingBox();
  for (const wait of [80, 0]) { await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(wait); }
  await until(page, "hello"); await sleep(900);
  await page.goBack();
  ok("back: Get started tapped twice is one screen to go back from", (await until(page, "landing", 3000)) && /\/welcome$/.test(page.url()), page.url());
});

if (want("reload")) await at("/welcome", { walk: on("pains", { answers: { ...WALKED.answers, ageBand: null } }) }, async ({ page, said: errors }) => {
  ok("reload: it opens where it was left", (await here(page)) === "pains");
  await pick(page, "I freeze"); await page.getByRole("button", { name: "I’m not sure yet" }).tap();
  const next = await until(page, "age"); await sleep(1200);
  ok("reload: I’m not sure yet goes straight on, and what he says to it is over the next question", next && /listen for all of it/.test(await over(page)) && (await stored(page)).answers.pains.length === 0 && (await stored(page)).unsure === true, await over(page));
  await page.reload({ waitUntil: "domcontentloaded" });
  await open(page, "/welcome", errors);
  await sleep(600);
  ok("reload: still there, and he still says it", (await here(page)) === "age" && /listen for all of it/.test(await over(page)));
  await page.getByRole("button", { name: "Back" }).tap(); await until(page, "pains"); await sleep(900);
  await pick(page, "Um, like"); await pick(page, "I rush"); await pick(page, "I trail off"); await sleep(250);
  ok("reload: three is as many as it takes, and the rest say so", (await page.locator('.choice[aria-checked="true"]').count()) === 3 && (await page.locator('.choice[aria-disabled="true"]').count()) === 3);
  const kept = await stored(page);
  ok("reload: what was kept before is kept still", kept.answers.goal === "sharper" && kept.answers.pains.join() === "fillers,rushing,trailing" && kept.unsure === false, kept.answers.pains);
});

if (want("old")) for (const [name, walk, to, daily = null] of [
  ["the pitch's second screen", { answers: { name: null, pains: [] }, step: 1, done: false }, "landing"],
  ["a question of the first walk", { answers: { name: "Tim", pains: [] }, step: 5, done: false }, "goal"],
  ["the beat of the second", { answers: { name: "Tim", pains: [] }, step: 7, done: false, walk: 2 }, "goal"],
  ["the plan of the third, with no age on it", { answers: { name: "Tim", pains: ["flat"] }, step: 6, done: false, walk: 3 }, "age"],
  ["the plan of the third, with one", { answers: { name: "Tim", ageBand: "18_24", pains: ["flat"] }, step: 6, done: false, walk: 3 }, "daily"],
  ["the account ask, finished, no account", { answers: { name: "Tim", ageBand: "18_24", pains: ["flat"] }, step: 7, done: true, walk: 3 }, "daily"],
  /* and the last one, with its fourteen: whoever was half way through it, and what they had said */
  ...Object.entries({ quick: [2, "hello"], building: [4, "level"], routine: [8, "daily"], months: [11, "daily"], ready: [13, "start"], "the reminder, in a browser": [10, "start"] }).map(([name, [step, to]]) => [`${name} of the last walk`, { answers: WALKED.answers, step, done: step === 13, start: step === 13 ? "easy" : null, walk: 4 }, to, step > 9 ? "2" : null]),
  ["finished, and the age skipped", { answers: { name: "Tim", pains: ["flat"] }, step: 7, done: true, walk: 3 }, "age"],
  ["something no version wrote", { answers: { ageBand: "19-22", pains: ["blank"] }, step: 900, done: "yes", walk: 9 }, "age"],
]) await at("/welcome", { walk, set: daily ? { "ethos.daily": daily } : {} }, async ({ page }) => {
  await sleep(300);
  ok(`old: ${name} opens on ${to}, with what they had said`, (await here(page)) === to && (walk.answers.goal ?? null) === ((await stored(page)).answers.goal ?? null), await here(page));
});

if (want("young")) await at("/welcome", { walk: on("age", { answers: { ...WALKED.answers, ageBand: null } }), set: { "ethos.daily": "2", "ethos.prefs": JSON.stringify({ reminderHour: 19 }) } }, async ({ page, sent, said: errors }) => {
  const asked = await said(page);
  ok("young: the row is there with the rest, and nothing says which answer gets in", JSON.stringify(await page.locator(".choice").allTextContents()) === JSON.stringify(["16 or 17", "18 to 24", "25 to 34", "35 or over", "Under 16"]) && !/16|old enough/.test(asked), asked);
  ok("young: there is no way past it without an answer", (await key(page).getAttribute("aria-disabled")) === "true" && (await page.locator(".shelf .key").count()) === 1);
  const before = await page.locator(".choice").evaluateAll((all) => all.map((c) => Math.round(c.getBoundingClientRect().top)));
  ok("young: the last of them stands apart from the four over it", before[4] - before[3] > before[3] - before[2] + 15, before);
  const reads = {};
  for (const a of ["18 to 24", "Under 16"]) { await pick(page, a); await sleep(1300); reads[a] = [await said(page), await says(page)]; }
  ok("young: he answers it as he answers the others, and the key reads it back", /Thanks\.$/.test(reads["18 to 24"][0]) && /Under 16, then\.$/.test(reads["Under 16"][0]) && reads["Under 16"][1] === "I’m under 16" && reads["18 to 24"][1] === "I’m 18 to 24", reads);
  await press(page);
  await page.waitForFunction(() => /Ethos is for 16/.test(document.querySelector("h1[aria-live]")?.textContent ?? ""), null, { timeout: 6000 }).catch(() => {});
  await sleep(1200);
  const only = await page.evaluate(() => [...document.querySelectorAll("main a[href], main button")].filter((el) => el.checkVisibility({ visibilityProperty: true })).map((el) => `${el.textContent} ${el.getAttribute("href") ?? ""} ${el.dataset.tone ?? ""}`.trim()));
  ok("young: it ends there, kindly, with no way back, and the one thing to do is to write to me", /Ethos is for 16/.test(await said(page)) && JSON.stringify(only) === JSON.stringify(["hello@speakethos.com mailto:hello@speakethos.com", "Write to me mailto:hello@speakethos.com plain"]), only);
  const left = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /^ethos\./.test(k) && !/prefs|welcomed|alive|tab|theme/.test(k)).map((k) => [k, localStorage.getItem(k)])));
  ok("young: the phone keeps only that it was said", left["ethos.under16"] === "1" && !left["ethos.onboarding"] && !left["ethos.daily"], left);
  ok("young: and a reminder they had said yes to is off", (await stored(page, "ethos.prefs")).reminderHour === null, await stored(page, "ethos.prefs"));
  ok("young: and nothing was sent", sent.length === 0, sent.map((s) => s.slice(0, 2).join(" ")).join(", "));
  await page.goBack().catch(() => {}); await sleep(600);
  ok("young: the phone's back does not open it again", !/\/welcome/.test(page.url()) || /Ethos is for 16/.test(await said(page)));
  for (const where of ["/welcome", "/welcome#hello"]) { await page.goto("about:blank"); await open(page, where, errors); ok(`young: ${where} is still the end of it`, /Ethos is for 16/.test(await said(page))); }
  for (const where of ["/", "/rep?lesson=the-landing"]) { await page.goto(`${BASE}${where}`, { waitUntil: "domcontentloaded" }); const to = await lands(page, /\/signup/); ok(`young: ${where} goes to the page that says so`, /^\/signup/.test(to), to); }
  await page.getByText("Ethos is for 16").first().waitFor({ timeout: 20_000 }).catch(() => {});
  ok("young: and there is no form on it", (await page.locator("input").count()) === 0);
});

if (want("knock")) {
  for (const as of ["", "inside"]) await at("/welcome", { as, walk: on("daily"), set: { "ethos.daily": "2" } }, async ({ page }) => { await press(page); ok(`knock: not asked for in a browser${as ? " inside another app" : ""}: the two topics are next`, await until(page, "start")); });
  const app = (more = {}) => ({ as: "app", walk: on("remind"), set: { "ethos.daily": "2" }, ...more });
  const hour = async (page) => (await stored(page, "ethos.prefs")).reminderHour ?? null;
  await at("/welcome", app({ walk: on("daily") }), async ({ page }) => {
    await press(page);
    ok("knock: asked for in the app", await until(page, "remind"));
    /* somebody has read it: a press in the same place in the key's first third of a second is the last page's, said twice (components/press/second-tap.ts) */
    await sleep(1500);
    const words = (await page.locator(".knock").innerText()).replace(/\s+/g, " ");
    ok("knock: it says that it is a reminder, when, how often, and is shown as it will arrive", (await said(page)) === "Shall I remind you in the evening?" && /^One message a day at the most, between \d+ and \d+, and never on a day you’ve talked\./.test(words) && (await page.locator('.knock [role="img"][aria-label*="minute"]').count()) === 1, words);
    ok("knock: and that the phone's own question comes next, and can be refused", /Your phone asks you next\. You can say no there\.$/.test(words), words);
    ok("knock: with one key, and no way out of ours in front of the phone's own question", (await page.locator(".shelf .key").count()) === 1 && !(await page.getByRole("button", { name: "Back" }).isVisible()) && !(await page.evaluate(() => window.__asked)));
    await press(page);
    ok("knock: and it opens that question", (await until(page, "start", 30_000)) && (await page.evaluate(() => (window.__native ?? []).includes("LocalNotifications.requestPermissions"))));
    await sleep(600);
    ok("knock: the hour is kept", (await hour(page)) === 18 && (await stored(page)).answers.time === "evening", await hour(page));
    await page.getByRole("button", { name: "Back" }).tap();
    ok("knock: and it is asked once: back goes past it", await until(page, "daily"), await here(page));
  });
  /* the phone's question has no end of its own: nobody waits here for one that never comes */
  await at("/welcome", app({ init: () => { window.__hangs = true; } }), async ({ page }) => {
    await sleep(700); await press(page);
    const from = Date.now();
    ok("knock: with nothing answered they go on by themselves", (await until(page, "start", 14_000)) && Date.now() - from > 6000 && (await hour(page)) === null, `${Date.now() - from} ms`);
  });
}

if (want("yes")) for (const answer of ["Agree", "Not now"]) await at("/welcome", { walk: on("start", { start: "easy" }), set: { "ethos.daily": "2" } }, async ({ page, context, sent }) => {
  const asked = [], voice = [];
  await context.route("**/api/ai-consent", (r) => { asked.push(r.request().method()); return r.fulfill(json({ required: true, consent: false, version: 1 })); });
  await context.route("**/api/analyze", (r) => { voice.push(1); return r.fulfill(json({}, 428)); });
  await page.reload({ waitUntil: "domcontentloaded" }); await open(page, "/welcome"); await sleep(900);
  await press(page);
  const sheet = page.locator("[data-ai-consent='first']");
  const came = await sheet.waitFor({ timeout: 8000 }).then(() => true, () => false);
  const words = (await page.locator("[role=dialog]").innerText().catch(() => "")).replace(/\s+/g, " ");
  ok(`yes: ${answer}: it is asked on the way to the microphone, in the words it has everywhere, and nothing has gone to anybody`, came && /\/welcome/.test(page.url()) && /^Before you talk OpenAI gets your voice and turns it into words\. Anthropic gets those words and your numbers and writes my feedback\. Nothing goes until you agree\. Neither may use it to build their AI\. A machine scores it, not a person\. You can delete it\. By recording, you agree to the Terms and Privacy Policy\. Agree Not now$/.test(words) && voice.length === 0 && sent.length === 0, words);
  await sleep(500);
  await page.getByRole("button", { name: answer, exact: true }).tap();
  ok(`yes: ${answer}: and it goes on to the microphone`, /^\/rep\?/.test(await lands(page, /\/rep/, 90_000)), page.url());
  await sleep(1200);
  const kept = sent.some(([m, t, body]) => m === "PUT" && t === "/auth/v1/user" && /ai_consent/.test(body ?? ""));
  ok(answer === "Agree" ? "yes: Agree: kept on the guest their recording will be, so it is not asked a second time" : "yes: Not now: nobody is made for it and nothing is kept", answer === "Agree" ? kept && sent.some(([, t]) => t === "/auth/v1/signup") : sent.length === 0, sent.map(([m, t]) => `${m} ${t}`).join(", "));
});

if (want("gate")) {
  const table = [
    /* what the phone has, where they go, where they end up */
    ["a fresh phone, a shared link to the recorder", { seen: false }, "/rep?lesson=the-landing&q=1", /^\/welcome/],
    ["half way through the questions", { walk: on("level") }, "/", /^\/welcome/],
    ["half way through, straight at the recorder", { walk: on("level") }, "/rep?lesson=the-landing&q=1", /^\/welcome/],
    ["finished, nothing recorded", { walk: WALKED }, "/rep?lesson=the-landing&q=1&topic=t95&goal=30&first=1", /^\/rep\?/],
    ["finished, nothing recorded, a guest's session", { walk: WALKED, takes: 0 }, "/rep?lesson=the-landing&q=1", /^\/rep\?/],
    ["finished, and the age skipped by an older walk", { walk: { ...WALKED, answers: { ...WALKED.answers, ageBand: null } } }, "/rep?lesson=the-landing&q=1", /^\/welcome/],
    ["one recording, the app opened again", { walk: WALKED, takes: 1 }, "/", /^\/welcome\/name\?next=%2F$/],
    ["one recording, going for a second", { walk: WALKED, takes: 1 }, "/rep?lesson=the-landing&q=2", /^\/welcome\/name\?next=%2Frep/],
    ["one recording and Later, looking", { walk: WALKED, takes: 1, set: { "ethos.first.later": "x" } }, "/history", /^\/history/],
    ["one recording and Later, going for a second", { walk: WALKED, takes: 1, set: { "ethos.first.later": "x" } }, "/rep?lesson=the-landing&q=2", /^\/welcome\/name\?next=%2Frep/],
    ["one recording, an email on its way", { walk: WALKED, takes: 1, user: { ...USER, new_email: "a@example.com" } }, "/rep?lesson=the-landing&q=2", /^\/rep\?/],
    ["signed out of an account", { walk: { ...WALKED, synced: true, syncedTo: ["u1"] } }, "/", /^\/signin\?next=%2F$/],
    ["an account", { walk: WALKED, takes: 1, user: { ...USER, id: "u1", is_anonymous: false, email: "a@example.com" } }, "/rep?lesson=the-landing&q=2", /^\/rep\?/],
  ];
  for (const [name, state, path, re] of table) await at(path, { ...state, wake: false }, async ({ page }) => {
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {});
    const stays = re.test(path);
    if (stays) { await page.waitForSelector("main", { timeout: 40_000 }).catch(() => {}); await sleep(5000); } else await page.waitForFunction((s) => new RegExp(s).test(location.pathname + location.search), re.source, { timeout: 60_000 }).catch(() => {});
    const to = new URL(page.url());
    ok(`gate: ${name}: ${path.split("?")[0]} > ${to.pathname}`, re.test(to.pathname + to.search), to.pathname + to.search);
  });
}

if (want("name")) {
  await at("/welcome/name?next=%2Frep%2Fmine-0", { walk: WALKED, takes: 1 }, async ({ page, sent }) => {
    await page.locator('[data-look="put-your-name"]').waitFor({ timeout: 30_000 });
    await page.waitForFunction(() => /\d/.test(document.querySelector(".signed-words")?.textContent ?? ""), null, { timeout: 15_000 }).catch(() => {});
    ok("name: their recording, with its score on the label, by nobody yet", /\d+/.test(await page.locator(".signed-words").innerText()) && (await page.locator(".signed-box").inputValue()) === "");
    ok("name: it says what is true today", await page.getByText("Right now only this browser can open it. An account opens it anywhere.").isVisible());
    /* the whole record is the field: its rim, far from the label, brings the keyboard up as the middle does */
    const disc = await page.locator("[data-carries]").boundingBox();
    await page.touchscreen.tap(disc.x + disc.width * 0.12, disc.y + disc.height / 2); await sleep(200);
    ok("name: pressed anywhere on the record, the label is being written on", await page.evaluate(() => document.activeElement === document.querySelector(".signed-box")));
    await page.keyboard.type("Zoë", { delay: 20 }); await sleep(500);
    ok("name: and the letters stand on the label as they are typed", (await page.locator(".signed-by").innerText()).trim() === "by Zoë", await page.locator(".signed-by").innerText());
    const seen = await page.evaluate(() => { const over = window.innerHeight * 0.6, r = (s) => document.querySelector(s).getBoundingClientRect(); return { label: Math.round(r(".signed-label").bottom), top: Math.round(r(".signed-label").top), key: [Math.round(r(".flow .shelf .key").top), Math.round(r(".flow .shelf .key").bottom)], over: Math.round(over) }; });
    ok("name: with a keyboard up, all of the label and the key are over it", seen.top > 0 && seen.label < seen.key[0] && seen.key[1] <= seen.over, seen);
    /* the key is pressed from there: it was going home from under the finger, and nothing had been pressed */
    ok("name: written on, the key keeps it", (await key(page).textContent()) === "Save it");
    await key(page).tap();
    await page.locator('[data-look="keep-it"]').waitFor({ timeout: 20_000 });
    await sleep(600);
    ok("name: the ways in: Google, their email, and what they agree to", (await page.getByRole("button", { name: "Continue with Google" }).count()) === 1 && (await page.getByRole("link", { name: "Continue with email" }).getAttribute("href")) === "/signup?next=%2Frep%2Fmine-0#email" && (await page.locator("[data-terms-line]").count()) === 1);
    ok("name: no Apple in a browser", (await page.locator('.way[data-way="apple"]').count()) === 0);
    ok("name: the name is theirs before they sign in with anything", (await stored(page)).answers.name === "Zoë" && sent.some(([, t, body]) => t === "profiles" && /Zoë/.test(body)));
    ok("name: and so are their answers", sent.some(([, t, body]) => t === "onboarding" && /18_24/.test(body)));
    await page.keyboard.press("Escape"); await sleep(700);
    await page.getByRole("button", { name: "Later" }).tap();
    ok("name: Later goes on to what they were going to look at", /^\/rep\/mine-0/.test(await lands(page, /\/rep\/mine-0/)), page.url());
    ok("name: and is remembered", (await page.evaluate(() => localStorage.getItem("ethos.first.later"))) !== null);
  });
  await at("/welcome/name?next=%2Frep%3Flesson%3Dthe-landing", { walk: WALKED, takes: 1, set: { "ethos.first.later": "x" } }, async ({ page }) => {
    await page.locator('[data-look="put-your-name"]').waitFor({ timeout: 30_000 });
    ok("name: the second time there is no Later, and it says why", (await page.getByRole("button", { name: "Later" }).count()) === 0 && (await page.getByText("The next one needs an account. It keeps your first one too.").isVisible()));
    await page.getByRole("button", { name: "Leave" }).tap();
    ok("name: and the cross goes home, not on to the recorder", (await lands(page, (u) => u.pathname === "/")) === "/", page.url());
  });
  /* somebody who goes for a second one before Later was ever said: it is the wall for them too, and its cross says it */
  await at("/welcome/name?next=%2Frep%3Flesson%3Dthe-landing", { walk: WALKED, takes: 1 }, async ({ page }) => {
    await page.locator('[data-look="put-your-name"]').waitFor({ timeout: 30_000 });
    ok("name: going for a second, it is the wall the first time too", (await page.getByRole("button", { name: "Later" }).count()) === 0 && (await page.getByText("The next one needs an account. It keeps your first one too.").isVisible()));
    await page.getByRole("button", { name: "Leave" }).tap();
    ok("name: its cross goes home, and home does not ask again", (await lands(page, (u) => u.pathname === "/")) === "/" && (await page.evaluate(() => localStorage.getItem("ethos.first.later"))) !== null, page.url());
  });
  await at("/welcome/name?next=%2F", { walk: WALKED, takes: 1, as: "app" }, async ({ page }) => {
    await key(page).tap();
    await page.locator('[data-look="keep-it"]').waitFor({ timeout: 20_000 }); await sleep(600);
    const order = await page.evaluate(() => { const top = (s) => document.querySelector(s)?.getBoundingClientRect(); const a = top('.way[data-way="apple"]'); const g = top('.way[data-way="google"]'); return a && g ? { first: a.top < g.top, same: Math.abs(a.width - g.width) < 1 && a.height >= g.height - 0.5 } : null; });
    ok("name: in the app Apple's is first, and no smaller than Google's (4.8)", !!order && order.first && order.same, order);
  });
  await at("/welcome/name?next=%2F", { walk: WALKED, takes: 1, as: "inside" }, async ({ page }) => {
    ok("name: inside Instagram there is only an email, so the key goes straight to it", (await key(page).getAttribute("href")) === "/signup?next=%2F#email" && (await page.getByText("Right now only Instagram’s browser can open it. An account opens it anywhere.").isVisible()));
  });
}

if (want("mail")) {
  let address = "";
  await at("/welcome", { as: "inside", walk: on("start", { start: "real", answers: { ...WALKED.answers, name: "Zoë" } }), set: { "ethos.daily": "3" } }, async ({ page }) => {
    await sleep(900);
    address = await page.evaluate(() => location.pathname + location.search + location.hash);
    ok("mail: on the last page, inside Instagram, it says how to leave it first", /^Better in your own browser\. Open it from the •••\smenu, and your answers come too\./.test((await page.locator(".posters-note").innerText()).trim()), await page.locator(".posters-note").innerText());
    const held = JSON.parse(Buffer.from(new URLSearchParams(address.split("?")[1].split("#")[0]).get("walk"), "base64url").toString());
    ok("mail: and the address holds what they picked, without their name or their age", held.o === "sharper" && held.d === 3 && held.s === "real" && !("n" in held) && !("g" in held), held);
  });
  if (address) await at(address, { seen: false }, async ({ page }) => {
    ok("mail: opened in their own, it asks how old they are", (await here(page)) === "age", await here(page));
    ok("mail: and the address no longer holds it", !/walk=/.test(page.url()), page.url());
    await pick(page, "18 to 24"); await press(page);
    const last = await until(page, "start"); await page.locator(".poster").first().waitFor(); await sleep(600);
    ok("mail: then it is where they left it, with the topic they picked", last && /What your team needs/.test(await page.locator('.choice[aria-checked="true"]').innerText()));
    await press(page);
    const to = await lands(page, /\/rep/, 90_000);
    ok("mail: on the same first recording", to === "/rep?lesson=the-landing&q=1&topic=t370&goal=60&first=1", to);
  });
  /* and from the recorder itself, whose address holds it too */
  if (address) await at(`/rep?lesson=the-landing&q=1&topic=t25&goal=60&first=1&walk=${new URLSearchParams(address.split("?")[1].split("#")[0]).get("walk")}`, { seen: false, wake: false }, async ({ page }) => {
    await page.goto(`${BASE}/rep?lesson=the-landing&q=1&topic=t25&goal=60&first=1&walk=${new URLSearchParams(address.split("?")[1].split("#")[0]).get("walk")}`, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {});
    ok("mail: opened from the recorder, the same", (await until(page, "age", 60_000)) && (await stored(page)).start === "real", page.url());
  });
}

if (want("offline")) await at("/welcome", { walk: on("start", { start: "easy" }) }, async ({ page, context }) => {
  await sleep(900);
  await context.setOffline(true);
  await press(page);
  await page.waitForFunction(() => /offline/.test(document.querySelector("p.sr-only[aria-live]")?.textContent ?? ""), null, { timeout: 6000 }).catch(() => {});
  ok("offline: he says so, and nobody is sent to a page the phone cannot get", /You’re offline/.test(await said(page)) && /\/welcome/.test(page.url()), await said(page));
  await sleep(900); await press(page); await sleep(900);
  ok("offline: trying again says so again, and the key comes up", /You’re offline/.test(await said(page)) && (await up(page).then(() => true, () => false)));
  await context.setOffline(false); await sleep(200); await press(page);
  ok("offline: and with a signal it goes", /^\/rep/.test(await lands(page, /\/rep/, 90_000)));
});

/** From the screen that is up to the recorder, answering what is asked. */
async function through(page) {
  for (let i = 0, was = await here(page); i < 20 && /\/welcome/.test(page.url()); i++, was = await here(page)) {
    for (const a of SAYS[was] ?? []) { await page.locator(".choice").first().waitFor(); await sleep(400); await pick(page, a); }
    await sleep(300); await press(page);
    await page.waitForFunction((was) => !location.pathname.startsWith("/welcome") || (document.querySelector("main")?.dataset.step ?? "landing") !== was, was, { timeout: was === "start" ? 90_000 : 12_000 });
  }
}
/** What Safari does with Block All Cookies on, and Chrome with a site's data blocked; and a phone with nothing left to write on. */
const SHUT = {
  blocked: () => { const no = () => { throw new DOMException("The operation is insecure.", "SecurityError"); }; for (const name of ["localStorage", "sessionStorage", "indexedDB"]) Object.defineProperty(window, name, { get: no, configurable: true }); },
  full: () => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; },
};
if (want("forgets")) for (const [how, init] of Object.entries(SHUT)) {
  await at("/", { seen: false, init }, async ({ page, said: errors }) => {
    const threw = () => errors.find((e) => /THREW/.test(e)) ?? "";
    /* what it holds, it holds while the page stands: a dev server that reloads it half way (somebody saved a file) empties it, and that is not the app's doing */
    let loads = 0;
    page.on("request", (r) => { if (r.isNavigationRequest() && r.frame() === page.mainFrame()) loads++; });
    ok(`forgets: ${how}: opened at / it is the first run, and nothing broke`, (await here(page)) === "landing" && !threw(), threw());
    await through(page); await sleep(3000);
    ok(`forgets: ${how}: six answers later it is at the recorder, and is let stay there`, new URL(page.url()).pathname === "/rep" && !threw(), `${page.url()} ${threw()}${loads ? `, and the page was loaded again ${loads} times` : ""}`);
  });
  await at("/welcome/name?next=%2F", { walk: WALKED, takes: how === "full" ? 1 : undefined, init }, async ({ page }) => {
    /* blocked, there is no session to have made anything with: it is the ask itself that is held, on the one that can open it */
    if (how === "full") { await page.locator('[data-look="put-your-name"]').waitFor({ timeout: 30_000 }); ok("forgets: full: the ask says why", (await page.locator('[data-look="put-your-name"] .tip').innerText()) === "This browser forgets. An account doesn\u2019t."); }
  });
  await at("/about", { init, wake: false }, async ({ page, said: errors }) => {
    for (const where of ["/about", "/signin", "/signup", "/privacy"]) {
      errors.length = 0;
      await page.goto(BASE + where, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {});
      const up = await page.waitForFunction(() => { const m = document.querySelector("main"); return !!m && Object.keys(m).some((k) => k.startsWith("__react")); }, null, { timeout: 25_000 }).then(() => true, () => false);
      await sleep(600);
      const text = await page.evaluate(() => document.body.innerText);
      ok(`forgets: ${how}: ${where} opens`, up && !/Application error|didn.t load/.test(text) && !errors.some((e) => /THREW/.test(e)), errors.find((e) => /THREW/.test(e)) ?? "");
    }
  });
}

/* its page is handed over at once or late, and its styles too: which is what a signal does */
if (want("way-in")) {
  const page_ = await fetch(`${BASE}/welcome`).then((r) => r.text());
  for (const [name, late, styles, whole] of [["at once", 0, 0, true], ["with its styles a quarter of a second behind", 0, 250, true], ["after 800 ms", 800, 0, false], ["with its styles 900 ms behind", 0, 900, false]]) await at("/welcome", { wake: false, init: () => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false, configurable: true });
    const log = (window.__way = { painted: false, left: null });
    const look = () => {
      const on = document.documentElement?.getAttribute("data-splash"); const bars = [...document.querySelectorAll(".splash .line > i")];
      if (on === "on" && bars.length) { const up = bars.filter((b) => b.getBoundingClientRect().height >= Math.max(2.6, 44 * Number(b.style.getPropertyValue("--h"))) - 0.6).length; if (log.last !== undefined) log.painted = true; log.last = `${up} of ${bars.length}`; }
      if (on === "out" && !log.left) log.left = log.last;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  } }, async ({ page }) => {
    const css = new Map();
    await page.route(/\/welcome$/, async (r) => { await sleep(late); await r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: page_ }); });
    /* the delay is the quarter second itself, not that plus the fetch: otherwise a near server still paints after the splash has already decided the page was late */
    await page.route(/\.css(\?|$)/, async (r) => { const u = r.request().url(); const held = sleep(styles); css.get(u) ?? css.set(u, await r.fetch().then(async (x) => ({ status: 200, headers: x.headers(), body: await x.body() }))); await held; await r.fulfill(css.get(u)).catch(() => {}); });
    /* once to have its styles in hand, as a server near by has */
    await page.goto(`${BASE}/welcome`, { waitUntil: "load", timeout: 60_000 }).catch(() => {}); await page.evaluate(() => sessionStorage.clear());
    await page.goto(`${BASE}/welcome`, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {}); await sleep(3600);
    const way = await page.evaluate(() => window.__way);
    ok(`way-in: a page that comes ${name} has ${whole ? "the whole of its line" : "none of it"}`, whole ? way.left === "48 of 48" : !way.painted && !way.left, way);
  });
}

if (want("opening")) for (const where of ["/welcome", "/about"]) await at(where, { seen: false, wake: false }, async ({ page, context }) => {
  /* every animation held at one moment, and none of the page's code let in */
  await context.addInitScript(() => { const hold = () => { if (!document.documentElement || document.getElementById("hold")) return; const s = document.createElement("style"); s.id = "hold"; s.textContent = "*,*::before,*::after{animation-play-state:paused!important}"; document.documentElement.append(s); }; new MutationObserver(hold).observe(document, { childList: true, subtree: true }); });
  await page.route(/_next\/static\/chunks\/.*\.js/, (r) => r.abort());
  await page.goto(BASE + where, { waitUntil: "load", timeout: 60_000 }).catch(() => {}); await page.evaluate(() => document.fonts.ready);
  const counted = [];
  for (const t of [500, 700, 1050, 1530, 2400]) counted.push(await page.evaluate((t) => {
    for (const a of document.getAnimations()) { a.pause(); a.currentTime = t; }
    const seen = (sel) => [...document.querySelectorAll(sel)].filter((el) => getComputedStyle(el).opacity !== "0").length;
    return [seen(".opening mark > b"), seen(".demos .d-tally"), getComputedStyle(document.querySelector(".d-gaze")).transform === "matrix(1, 0, 0, 1, -7, -2)" ? "you" : "the words"].join(" ");
  }, t));
  ok(`opening: ${where}: his counter is the number on the words, and then he looks at you`, JSON.stringify(counted) === JSON.stringify(["0 0 the words", "1 1 the words", "2 2 the words", "3 3 the words", "3 3 you"]), counted);
  /* real ones, with what each keeps for itself over and under */
  for (const [w, h, head, foot] of [[320, 568, 0, 0], [320, 693, 44, 29], [360, 740, 0, 0], [375, 667, 20, 0], [375, 812, 50, 34], [393, 852, 59, 34], [430, 932, 59, 34]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(([head, foot]) => { document.documentElement.style.setProperty("--head", `${head}px`); document.documentElement.style.setProperty("--foot", `${foot}px`); }, [head, foot]); await sleep(120);
    /* the nearest of him to any end of the line that says what this is: asked of the drawing itself, a point at a time */
    const near = await page.evaluate(() => {
      document.head.insertAdjacentHTML("beforeend", "<style>.opening-him,.opening-him *{pointer-events:auto!important}.opening-what,.pitch{pointer-events:none!important}</style>");
      const text = document.querySelector(".opening-what").firstChild; const range = document.createRange(); const lines = new Map();
      [...text.data].forEach((c, i) => { if (c === " ") return; range.setStart(text, i); range.setEnd(text, i + 1); const r = range.getBoundingClientRect(); lines.set(Math.round(r.top), r); });
      const him = (x, y) => document.elementFromPoint(x, y)?.closest?.(".demos svg *") != null;
      let best = 99;
      for (const r of lines.values()) for (let y = r.top + 5; y <= r.bottom - 5; y += 3) for (let a = 0; a < 24; a++) for (let d = 1; d < best; d += 1) if (him(r.right + d * Math.cos((a * Math.PI) / 12), y + d * Math.sin((a * Math.PI) / 12))) { best = d; break; }
      return best;
    });
    ok(`opening: ${where} at ${w}x${h}: he is clear of the line beside him`, near >= 14, `${near} px`);
  }
});

if (want("desk")) {
  const box = (page, sel) => page.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; }, sel);
  const wideBy = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  /* where his feet are (components/demos/rig.ts): on the key, or beside it on the foot of his booth, which is the key's */
  const stands = (page, beside = false) => page.evaluate((beside) => { const d = document.querySelector(".walk-him .demos").getBoundingClientRect(); const k = document.querySelector(".flow .shelf .key").getBoundingClientRect(); return { across: beside ? Math.round(k.left - d.right) : Math.abs((d.left + d.right) / 2 - (k.left + k.right) / 2), over: Math.round(Math.abs(d.top + (d.height * 430) / 450 - (beside ? k.bottom : k.top))) }; }, beside);
  const on_ = (s) => s.across < 3 && s.over < 4;
  /* the landing and About open with one part: on a computer it is in one place too, and the smallest window there is has room for the keys under it */
  for (const [w, h] of [[1920, 1080], [1280, 640], [1024, 600]]) {
    const placed = [];
    for (const where of ["/welcome", "/about"]) await at(where, { seen: false, desk: true, w, h, reduce: true }, async ({ page }) => {
      placed.push(await page.evaluate(() => [".opening", ".opening .pitch", ".opening-what", ".opening-him"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round).join(" "); }).join(", ")));
      const k = await box(page, ".landing > .shelf > .key:last-child, .about > .opening ~ * .key, .about > .opening ~ .key");
      ok(`desk: ${where} at ${w}x${h}: what there is to press is in the window`, k !== null && k.b <= h, k);
    });
    ok(`desk: at ${w}x${h} the landing and About open in the same place, to the pixel`, placed.length === 2 && placed[0] === placed[1], placed);
  }
  for (const [w, h] of [[1440, 900], [1024, 700], [820, 900]]) {
    const wide = w >= 900;
    await at("/welcome", { seen: false, desk: true, w, h }, async ({ page }) => {
      const line = await box(page, wide ? ".opening" : ".landing > .shelf");
      ok(`desk: ${w}: the line he stands behind is the window's width`, line.l === 0 && line.r === w && (await wideBy(page)) <= 0, line);
      const [start, sign] = [await box(page, ".landing .key"), await box(page, ".landing [data-login]")];
      ok(`desk: ${w}: ${wide ? "the two keys are side by side, on the words' own edge" : "the two keys are a phone's, one over the other and as wide as its column"}`, wide ? start.t === sign.t && start.l === (await box(page, ".landing-top > span")).l && start.b <= h : start.t < sign.t && start.r - start.l === (await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--app")))) - 32, { start, sign });
      await key(page).click(); await until(page, "hello"); await sleep(1500);
      const where = await stands(page, wide);
      ok(`desk: ${w}: he stands ${wide ? "in the booth at the left, clear of the column, on the line the key is on" : "on the key"}`, wide ? where.across > 20 && where.over <= 5 : on_(where), where);
      const halves = () => page.evaluate((w) => { const b = document.querySelector(".his-booth").getBoundingClientRect(), k = document.querySelector(".flow .shelf .key").getBoundingClientRect(), him = document.querySelector(".walk-him"); return { left: Math.round(b.left), right: Math.round(w - k.right), key: Math.round(k.width), apart: Math.round(k.left - b.right), foot: Math.round(k.bottom - b.bottom), tall: Math.round((b.height / innerHeight) * 100), him: getComputedStyle(him).opacity === "1", floor: getComputedStyle(document.querySelector(".flow"), "::before").content }; }, w);
      const framed = (at) => Math.abs(at.left - at.right) <= 1 && at.key === 440 && at.apart >= 40 && Math.abs(at.foot) <= 5 && at.tall >= 70 && at.floor === "none";
      if (wide) { const at = await halves(); ok(`desk: ${w}: the booth and the column are in the middle of the window, and end on one line, with nothing under them`, framed(at) && at.him, at); }
      await up(page); await key(page).click(); await until(page, "goal"); await sleep(1300);
      const all = await page.evaluate(() => { const r = (el) => el.getBoundingClientRect(), k = r(document.querySelector(".flow .shelf .key")); return { across: new Set([...document.querySelectorAll(".choice")].map((c) => Math.round(r(c).left))).size, tall: [...new Set([...document.querySelectorAll(".choice")].map((c) => Math.round(r(c).height)))], wide: [...document.querySelectorAll(".choice")].every((c) => Math.abs(r(c).width - k.width) <= 1), words: getComputedStyle(document.querySelector(".walk-now .bub")).fontSize }; });
      if (wide) { const at = await halves(); ok(`desk: ${w}: on a question the booth is where it was, with the record in it and not him`, framed(at) && !at.him, at); }
      ok(`desk: ${w}: the answers go one under another, as wide as the key`, all.across === 1 && all.wide && (w !== 1440 || (all.tall.join() === "68" && all.words === "34px")) && (await wideBy(page)) <= 0, all);
      if (w !== 1440) return;
      await page.goBack(); await until(page, "hello"); await page.setViewportSize({ width: 820, height: 900 }); await sleep(1200);
      ok("desk: dragged narrow he goes with the key, and nothing is wider than the window", on_(await stands(page)) && (await wideBy(page)) <= 0, await stands(page));
    });
    await at("/signin", { desk: true, w, h }, async ({ page }) => {
      const ways = await page.evaluate(() => [...document.querySelectorAll(".way")].map((k) => { const r = k.getBoundingClientRect(); return [r.left, r.width, r.height].map(Math.round).join(" "); }));
      ok(`desk: ${w}: signing in, the ways in are one set, one under another`, ways.length === 2 && new Set(ways).size === 1 && (await wideBy(page)) <= 0, ways);
    });
  }
}

await browser.close();
console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed ? 1 : 0);
