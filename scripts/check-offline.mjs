/**
 * A phone that has opened Ethos once, and then has no network. Four screens tell
 * somebody there that they can record and that it sends itself later (Today's row, the
 * boss, a lesson, the strip over the tabs), and this is whether it is so, with the real
 * worker (public/sw.js), from the press on each of them to the recording arriving.
 *
 * A production build, and only that: `next dev` names its files anew each time it hands
 * out a page, so nothing of its can be kept whole. The worker's rules, one by one and
 * without a browser, are lib/sw-shell.test.ts.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon \
 *     NEXT_DIST_DIR=.next-build npx next build && NEXT_DIST_DIR=.next-build npx next start -p 3124
 *   LOOK_BASE=http://localhost:3124 node scripts/check-offline.mjs            about three minutes
 *   ONLY=boss,tabs node scripts/check-offline.mjs                             some of it
 *
 *   lesson, today, game, boss   pressed with no network, in an app that was closed and
 *             opened again: the recorder is there, it records, and it says that what was
 *             said is kept on the phone. Then the network is back, and each one is sent once
 *   pen       "Sell me this pen", which needs nobody
 *   tabs      the Log and You open, and are themselves
 *   nobody    a page nobody kept says so itself: pressed from You, the Shop needs a signal,
 *             with the tabs under it; pressed again it still does, and nothing goes white;
 *             and when there is a network it is the Shop, by itself
 *   back      Today opened with no network, which then comes back: Talk is the recorder
 *   gate      a guest who has spoken once, whom Today asks for a name when there is a network
 *             to sign up on: here it lets them talk. And somebody signed out, who can do
 *             nothing without one: it fails once, and never goes round between two pages
 *   release   another phone, with the worker of the version before (this one, by another
 *             name), opens Ethos once on the new one, and then has no network
 *
 * DIR takes a picture of where each press ended (default: none). The server is the
 * fixtures' (scripts/look-fixtures.mjs). Never production.
 */
import http from "node:http";

const TO = new URL(process.env.LOOK_BASE ?? "http://localhost:3124");
if (/speakethos\.com/.test(TO.host)) throw new Error("never production");
const ONLY = process.env.ONLY?.split(",");
const want = (leg) => !ONLY || ONLY.includes(leg);

/* Everything the browser asks for comes through here, so that no network is none for the worker as well as for the page. `before` is that the worker is still the last version's. */
let down = false, before = false;
const link = http.createServer(async (req, res) => {
  if (down) return req.socket.destroy();
  if (before && req.url === "/sw.js") { const sw = await (await fetch(new URL("/sw.js", TO))).text(); res.writeHead(200, { "content-type": "application/javascript", "cache-control": "no-store" }); return res.end(sw.replace(/const CACHE = "[^"]+"/, 'const CACHE = "ethos-v0"')); }
  const up = http.request({ host: TO.hostname, port: TO.port, path: req.url, method: req.method, headers: { ...req.headers, host: TO.host } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on("error", () => { res.writeHead(502); res.end(); });
  req.pipe(up);
});
await new Promise((done) => link.listen(0, done));
process.env.LOOK_BASE = `http://localhost:${link.address().port}`;
const F = await import("./look-fixtures.mjs");
const { LAUNCH, phone, playwright, sleep, wake } = await import("./phone.mjs");

let failed = 0;
const ok = (what, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${what}${detail ? `  (${detail})` : ""}`); };
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let { context, page: first, said } = await phone(browser, { worker: true });
/* What reaches the server, by the key each recording has for good. */
const sent = [];
await context.route("**/api/analyze", async (route) => { sent.push(/name="clientId"\r\n\r\n([\w-]+)/.exec(route.request().postData() ?? "")?.[1] ?? "?"); await sleep(400); await route.fulfill(F.json(F.analyzeBody)); });

/* ------------------------------------------------------------------ opened once */
const RECORD = 'main button[data-record="start"]:not([aria-disabled])', STOP = 'main button[data-record="stop"]';
/** Everything on the phone, once the worker says that it has it all, or after twenty seconds. */
async function kept(page, not = "") {
  let have = [];
  for (let i = 0; i < 40 && !have.includes("/shell-kept"); i++) { await sleep(500); have = await page.evaluate(async (not) => { const names = await caches.keys(); return names.includes(not) ? [] : (await Promise.all(names.map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)))).flat(); }, not).catch(() => []); }
  return have;
}
await wake(first, "/", said, ".rc-disc:not([aria-disabled])");
const have = await kept(first);
ok("opened once, the phone keeps the recorder and the rest of the shell, by itself", have.includes("/shell-kept") && have.includes("/rep"), `${have.length} files`);
const size = await first.evaluate(async () => { let n = 0; for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) n += (await (await c.match(r)).arrayBuffer()).byteLength; } return n; });
ok("and it is not much of a phone: under 6 MB", size < 6 * 1024 * 1024, `${(size / 1024 / 1024).toFixed(1)} MB`);
await first.close();

/* ------------------------------------------------------------------ no network */
const cut = (route) => route.abort("internetdisconnected");
const lose = async () => { down = true; link.closeAllConnections(); await context.route("http://supabase.local/**", cut); await context.route("**/api/**", cut); await context.setOffline(true); };
const find = async () => { down = false; await context.unroute("http://supabase.local/**", cut); await context.unroute("**/api/**", cut); await context.setOffline(false); };
/** Ethos, opened again from nothing; `as` makes the phone somebody else's first. */
async function reopen(path = "/", as = null) {
  const page = await context.newPage();
  if (as) await page.addInitScript(as);
  page.on("pageerror", (e) => said.push(`THREW ${e.message.slice(0, 200)}`));
  await page.goto(`${process.env.LOOK_BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Object.keys(document.querySelector("main") ?? {}).some((k) => k.startsWith("__react")), null, { timeout: 15000 });
  await sleep(1200);
  return page;
}
const at = (page) => page.evaluate(() => `${location.pathname}${location.search} "${(document.querySelector("main h1")?.textContent ?? "").slice(0, 60)}"`).catch(() => "nowhere");
const words = (page) => page.locator("main").innerText().then((t) => t.replace(/[‘’]/g, "'").replace(/\s+/g, " "), () => "");
const games = async (page) => { await page.locator('nav.tabs a[href="/games"]').click(); await page.getByRole("button", { name: /^Q&A/ }).waitFor({ timeout: 15000 }); await sleep(900); };
const shoot = async (page, name) => { if (process.env.DIR) await page.screenshot({ path: `${process.env.DIR}/offline-${name}.png` }); };

/** Each of them: what it says first, and the presses from an app that has just been opened to the recorder. */
const DOORS = {
  /* first, while nothing is waiting: a recording that is takes the row the lessons are behind */
  lesson: { says: /Talk anyway\. It sends itself later/, go: async (page) => { await page.locator('[data-row="offline"]').click({ timeout: 8000 }); await page.locator("[data-lesson]:visible").nth(1).click({ timeout: 8000 }); }, to: /^\/rep\?.*lesson=/ },
  today: { go: async (page) => { await page.locator(".rc-disc").click(); }, to: /^\/rep\?/ },
  game: { go: async (page) => { await games(page); await page.getByRole("button", { name: /^Q&A/ }).click(); }, to: /^\/rep\?.*game=qa/ },
  boss: { go: async (page) => {
    await games(page);
    await page.locator('main a[href="/boss"]').click();
    await page.getByRole("button", { name: "Start reading" }).waitFor({ timeout: 15000 });
    await sleep(2200);
    ok("boss: it says that it is scored later", /You're offline\. It's scored when you're back\./.test(await words(page)));
    await page.getByRole("button", { name: "Start reading" }).click();
    await sleep(900);
    await page.getByRole("button", { name: "I’m ready" }).click();
  }, to: /^\/rep\?.*boss=/ },
};
let made = 0;
if (Object.keys(DOORS).some(want) || want("pen") || want("tabs") || want("nobody")) await lose();
for (const [name, door] of Object.entries(DOORS)) {
  if (!want(name)) continue;
  const page = await reopen();
  try {
    if (door.says) ok(`${name}: it says so`, door.says.test(await words(page)), door.says.source);
    await door.go(page);
    const there = await page.waitForSelector(RECORD, { timeout: 15000 }).then(() => true, () => false);
    const where = await at(page);
    ok(`${name}: with no network the press opens the recorder, with what it is to be about`, there && door.to.test(where) && !/""$/.test(where), where);
    if (!there) { await shoot(page, name); continue; }
    await sleep(700);
    await page.click(RECORD);
    await page.waitForSelector(STOP, { timeout: 10000 });
    await sleep(2400);
    await page.click(STOP);
    const safe = await page.waitForSelector('main [data-take-outcome="offline"]', { timeout: 20000 }).then(async () => /Saved on this device.*You're offline\. It sends itself when you're back/.test(await words(page)), () => false);
    ok(`${name}: it records, and says that it is kept here and sends itself`, safe, (await words(page)).slice(0, 110));
    if (safe) made++;
    await shoot(page, name);
  } catch (e) { ok(`${name}: ${e.message.split("\n")[0]}`, false, await at(page)); }
  await page.close();
}
if (want("pen")) {
  const page = await reopen();
  await games(page);
  await page.locator('main a[href="/interview"]').click();
  ok("pen: the interview opens, and can be stepped into", await page.locator("[data-room-enter]:not([aria-disabled])").waitFor({ timeout: 15000 }).then(() => true, () => false), await at(page));
  await shoot(page, "pen");
  await page.close();
}
if (want("tabs")) {
  const page = await reopen();
  for (const [tab, name] of [["/history", "Log"], ["/you", "You"], ["/games", "Games"]]) {
    await page.locator(`nav.tabs a[href="${tab}"]`).click();
    const there = await page.waitForFunction((t) => location.pathname === t && !!document.querySelector("main h1"), tab, { timeout: 15000 }).then(() => true, () => false);
    await sleep(900);
    ok(`tabs: ${name} is ${name}`, there && (await page.locator('nav.tabs [aria-current="page"]').getAttribute("href").catch(() => null)) === tab, await at(page));
  }
  await page.close();
}
if (want("nobody")) {
  const page = await reopen("/you");
  await page.locator('main a[href^="/shop"]').first().click();
  await page.waitForSelector("[data-stuck=page]", { timeout: 15000 }).catch(() => {});
  await sleep(600);
  ok("nobody: a page nobody kept says so itself", /^\/offline\?for=%2Fshop "The Shop needs a signal"/.test(await at(page)), await at(page));
  ok("nobody: with the tabs under it", (await page.locator("nav.tabs a").count()) === 4);
  await shoot(page, "nobody");
  let pages = 0;
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) pages++; });
  await page.locator("[data-stuck=page] .key[data-tone=go]").click();
  await sleep(2500);
  ok("nobody: tried again, it is still there and the page never went", pages === 0 && /The Shop needs a signal/.test(await at(page)), `${pages} pages, ${await at(page)}`);
  await page.locator('nav.tabs a[href="/"]').click();
  await page.waitForSelector(".rc-disc", { timeout: 15000 }).catch(() => {});
  ok("nobody: and Today is a press away", /^\/ /.test(await at(page)), await at(page));
  await page.goBack();
  await page.waitForSelector("[data-stuck=page]", { timeout: 15000 }).catch(() => {});
  await sleep(600);
  await find();
  await page.waitForFunction(() => location.pathname === "/shop" && !!document.querySelector("main h1"), null, { timeout: 20000 }).catch(() => {});
  await sleep(1500);
  ok("nobody: with a network again it is the Shop, by itself", !/needs a signal/.test(await at(page)) && /^\/shop\b/.test(await at(page)), await at(page));
  await page.close();
  await lose();
}

/* ---------------------------------------------------------- and there is one again */
if (made) {
  const page = await reopen();
  await find();
  for (let i = 0; i < 90 && new Set(sent).size < made; i++) await sleep(500);
  await sleep(1500);
  ok(`back on a network, each of the ${made} is sent, once`, sent.length === made && new Set(sent).size === made, `${sent.length} sent, ${new Set(sent).size} of them different`);
  await page.close();
}
if (want("back")) {
  await lose();
  const page = await reopen();
  await find();
  await sleep(1500);
  await page.locator(".rc-disc").click();
  ok("back: Today opened with no network, and Talk pressed once there is one, is the recorder", await page.waitForSelector(RECORD, { timeout: 15000 }).then(() => true, () => false), await at(page));
  await page.close();
}

if (want("gate")) {
  await lose();
  const guest = await reopen("/", () => {
    localStorage.removeItem("ethos.account");
    localStorage.setItem("ethos.first.scored", new Date().toISOString());
    localStorage.setItem("ethos.onboarding", JSON.stringify({ done: true, step: 9, answers: { ageBand: "18_24", pains: [] } }));
    for (const k of Object.keys(localStorage)) if (/^sb-.+-auth-token$/.test(k)) { const s = JSON.parse(localStorage.getItem(k)); s.user.is_anonymous = true; localStorage.setItem(k, JSON.stringify(s)); }
  }).catch(() => null);
  ok("gate: a guest who has spoken once is left on Today", !!guest && (await guest.locator(".rc-disc").count()) === 1, guest ? await at(guest) : "it never opened");
  if (guest) {
    await guest.locator(".rc-disc").click({ timeout: 8000 }).catch(() => {});
    ok("gate: and Talk is the recorder", await guest.waitForSelector(RECORD, { timeout: 15000 }).then(() => true, () => false), await at(guest));
    await shoot(guest, "gate");
    await guest.close();
  }
  const out = await context.newPage();
  let pages = 0;
  out.on("framenavigated", (f) => { if (f === out.mainFrame()) pages++; });
  await out.addInitScript(() => { try { localStorage.setItem("ethos.account", "1"); for (const k of Object.keys(localStorage)) if (/^sb-.+-auth-token$/.test(k)) localStorage.removeItem(k); } catch {} });
  await out.goto(process.env.LOOK_BASE, { waitUntil: "domcontentloaded" }).catch(() => {});
  await sleep(5000);
  ok("gate: signed out, it fails once and does not go round", pages < 5, `${pages} pages in 5 s`);
  await out.close();
}
if (want("release")) {
  await context.close();
  down = false;
  before = true;
  let page;
  ({ context, page, said } = await phone(browser, { worker: true }));
  await wake(page, "/", said, ".rc-disc:not([aria-disabled])");
  const had = (await kept(page)).length;
  before = false;
  await page.reload({ waitUntil: "load" });
  const has = (await kept(page, "ethos-v0")).length;
  await page.close();
  await lose();
  page = await reopen().catch(() => null);
  ok("release: the open on which a new worker takes over leaves nothing behind: Today opens", !!page && (await page.locator(".rc-disc").count()) === 1, `${had} files before, ${has} after`);
  if (page) {
    await page.locator(".rc-disc").click();
    ok("release: and Talk is the recorder", await page.waitForSelector(RECORD, { timeout: 15000 }).then(() => true, () => false), await at(page));
    await shoot(page, "release");
  }
}

const wrong = [...new Set(said)].filter((s) => s.startsWith("THREW"));
ok("nothing threw", wrong.length === 0, wrong.slice(0, 3).join(" | "));
await browser.close();
link.close();
link.closeAllConnections();
console.log(failed ? `\n${failed} failure(s)` : "\nevery check passed");
process.exit(failed ? 1 : 0);
