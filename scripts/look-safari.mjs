/**
 * Every main page, every sheet, the first run and one whole recording, in Safari's own engine and beside it the
 * same in Chrome's. No machine this app is built on has a Safari, so GitHub's Mac takes these
 * (.github/workflows/safari.yml) and they are that run's artifact. With Playwright's WebKit it runs anywhere,
 * on a production build:
 *
 *   LOOK_BASE=http://localhost:3124 node scripts/look-safari.mjs      all of it: pages sheets take safe turned first
 *   LOOK_BASE=http://localhost:3124 node scripts/look-safari.mjs take --theme light --engine webkit --dir /tmp/safari
 *   LOOK_BASE=http://localhost:3124 node scripts/look-safari.mjs sheets --share 0/2      every other one, for two at once
 *
 * A picture is <part>-<name>-<light|dark>-<webkit|chromium>.png, and a page longer than the phone is as many
 * as it has screens; the recording is filmed as well (take-<light|dark>-<engine>.webm). It is a camera: it fails when a page never came or something threw, and the eyes are yours.
 *
 * Safari's engine gives a test no microphone, so there a hum that stops and starts is what the recorder hears. A
 * real phone's sound, its camera and its keyboard are not in any of it.
 */
import { copyFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { APPLE_ROWS, STORE_SESSION, UA, withStore } from "./app-store-stub.mjs";
import { DOORS, through } from "./check-every-sheet.mjs";
import * as F from "./look-fixtures.mjs";
import { BASE, LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(`--${name}`); return i < 0 ? d : argv.splice(i, 2)[1]; };
const THEMES = flag("theme", "light,dark").split(","), ENGINES = flag("engine", "webkit,chromium").split(","), DIR = `${flag("dir", "/tmp/safari").replace(/\/$/, "")}/`, MANY = Number(flag("many", 3)), [NTH, OF] = flag("share", "0/1").split("/").map(Number);
const PARTS = argv.length ? argv : ["pages", "sheets", "take", "safe", "turned", "first"];
mkdirSync(DIR, { recursive: true });
let failed = 0;
const ok = (what, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "ok  " : "FAIL"} ${what}${detail ? `  (${detail})` : ""}`); };
/** What a page complained of that is its own: not what the fixtures leave out on purpose. */
const own = (said) => [...new Set(said)].filter((s) => (/^THREW/.test(s) && !/Access is denied for this document|The operation is insecure/.test(s)) || (/^SAID/.test(s) && !/404|403|Permissions|preload|not authori[sz]ed|was blocked/i.test(s)));

/** What the recorder hears where a test has no microphone. */
function hums() {
  /* what went wrong in here is not the app's, which has one page for a microphone it could not have */
  const hum = async (asked) => { try { window.__hums = (window.__hums ?? 0) + 1; return await made(asked); } catch (e) { console.error(`STAND-IN ${e.name}: ${e.message}`); throw e; } };
  const made = async () => {
    const c = new (window.AudioContext ?? window.webkitAudioContext)(), out = c.createMediaStreamDestination(), g = c.createGain(), o = c.createOscillator();
    o.type = "sawtooth"; o.frequency.value = 165;
    for (let i = 0; i < 400; i++) g.gain.setValueAtTime(i % 6 === 5 ? 0 : 0.2 + 0.1 * (i % 4), c.currentTime + i * 0.24);
    o.connect(g).connect(out); o.start(); void c.resume?.();
    return out.stream;
  };
  if (!navigator.mediaDevices) Object.defineProperty(navigator, "mediaDevices", { value: new EventTarget(), configurable: true });
  /* on the prototype too, and the list held on to: Safari's engine makes it anew once nobody holds it, without what was put on it */
  const list = (window.__devices = navigator.mediaDevices);
  for (const on of [list, Object.getPrototypeOf(list)]) Object.defineProperty(on, "getUserMedia", { value: hum, configurable: true, writable: true });
  if (typeof MediaRecorder !== "undefined") return;
  window.__noRecorder = true;
  window.MediaRecorder = class extends EventTarget {
    static isTypeSupported() { return true; }
    constructor(stream, o) { super(); this.stream = stream; this.mimeType = o?.mimeType || "audio/mp4"; this.state = "inactive"; }
    tell(type, more = {}) { const e = Object.assign(new Event(type), more); this.dispatchEvent(e); this[`on${type}`]?.(e); }
    give() { this.tell("dataavailable", { data: new Blob([new Uint8Array(9000)], { type: this.mimeType }) }); }
    start(every) { this.state = "recording"; this.tell("start"); if (every) this.beat = setInterval(() => this.state === "recording" && this.give(), every); }
    pause() { this.state = "paused"; this.tell("pause"); }
    resume() { this.state = "recording"; this.tell("resume"); }
    requestData() { this.give(); }
    stop() { clearInterval(this.beat); this.state = "inactive"; setTimeout(() => { this.give(); this.tell("stop"); }, 20); }
  };
}

const kit = await playwright();
let filming = false;
async function started(engine) {
  const safari = engine === "webkit", browser = await (safari ? kit.webkit.launch() : kit.chromium.launch(LAUNCH)), open = new Set();
  /* Each in a window of its own with a profile of its own, and not the private kind a test is given: in that one Safari's engine will not keep a sound. */
  browser.newContext = async (o) => {
    const c = await kit[engine].launchPersistentContext(mkdtempSync(join(tmpdir(), "look-")), { ...(safari ? null : LAUNCH), ...o, ...(safari ? { permissions: [] } : null), ...(filming ? { recordVideo: { dir: `${DIR}film`, size: o.viewport } } : null) });
    open.add(c); c.on("close", () => open.delete(c));
    if (safari) await c.addInitScript(hums);
    return c;
  };
  browser.contexts = () => [...open];
  return browser;
}

/** Shut, with the film of its last page put beside the pictures. */
async function shut(context, as) {
  const film = await context.pages().at(-1)?.video()?.path().catch(() => null);
  await context.close().catch(() => {});
  if (film) copyFileSync(film, `${DIR}${as}.webm`);
}

/* ------------------------------------------------------------------- pages */
const KEPT = F.reps.at(-1).id, NEW = { fresh: true }, DESK = { desk: true, w: 1280, h: 800 }, SMALL = { w: 320, h: 568 }, ASIDE = { w: 852, h: 393 };
const TALK = "/rep?topic=t2&back=%2F";
const PAGES = {
  today: ["/"], games: ["/games"], log: ["/history"], "log-daily": ["/history?view=daily"], you: ["/you"], recorder: [TALK], "a-recording": [`/rep/${KEPT}`],
  boss: ["/boss"], game: ["/rep?game=qa&level=2"], hostile: ["/hostile"], interview: ["/interview"], upload: ["/upload"], say: ["/say"], shop: ["/shop"], skill: ["/practice/pause"],
  settings: ["/settings"], appearance: ["/settings/appearance"], practice: ["/settings/practice"], notifications: ["/settings/notifications"], data: ["/settings/data"], account: ["/settings/account"], plan: ["/settings/plan"], help: ["/settings/help"], accessibility: ["/settings/accessibility"], profile: ["/settings/profile"],
  welcome: ["/welcome", NEW], signin: ["/signin", NEW], signup: ["/signup", NEW], forgot: ["/auth/forgot", NEW], about: ["/about", NEW], privacy: ["/privacy", NEW], offline: ["/offline"], missing: ["/no-such-page"],
  "desk-today": ["/", DESK], "desk-games": ["/games", DESK], "desk-log": ["/history", DESK], "desk-you": ["/you", DESK], "desk-recorder": [TALK, DESK], "desk-settings": ["/settings", DESK], "desk-welcome": ["/welcome", { ...DESK, ...NEW }], "desk-about": ["/about", { ...DESK, ...NEW }],
  "small-today": ["/", SMALL], "small-games": ["/games", SMALL], "small-you": ["/you", SMALL], "small-recorder": [TALK, SMALL], "small-welcome": ["/welcome", { ...SMALL, ...NEW }],
  "aside-today": ["/", ASIDE], "aside-recorder": [TALK, ASIDE],
};
async function pages(browser, engine, theme) {
  const todo = Object.entries(PAGES);
  await Promise.all(Array.from({ length: MANY }, async () => {
    for (let next = todo.shift(); next; next = todo.shift()) {
      const [name, [path, look = {}]] = next, { context, page, said } = await phone(browser, { ...look, theme });
      const file = (n) => `${DIR}pages-${name}${n ? `-${n + 1}` : ""}-${theme}-${engine}.png`;
      try {
        const up = await wake(page, path, said); await sleep(1700);
        await page.screenshot({ path: file(0) });
        const far = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), step = (look.h ?? 852) - 190;
        for (let n = 1; n <= Math.min(5, Math.ceil(far / step)); n++) { await page.evaluate((y) => window.scrollTo(0, y), n * step); await sleep(450); await page.screenshot({ path: file(n) }); }
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        ok(`${engine} ${theme} ${name}`, up && wide <= 0 && !own(said).length, [up ? "" : "never woke", wide > 0 ? `${wide}px too wide` : "", ...own(said)].filter(Boolean).slice(0, 2).join(" | "));
      } catch (e) { ok(`${engine} ${theme} ${name}`, false, e.message.split("\n")[0]); }
      await context.close();
    }
  }));
}

/* ------------------------------------------------------------------ sheets */
/** Each of check-every-sheet.mjs's, and Premium's own, which only the app has. The fixtures are one for all of them, so they go one at a time. */
async function sheets(browser, engine, theme) {
  for (const name of Object.keys(DOORS).filter((_, i) => i % OF === NTH)) {
    const since = Date.now(), took = () => `${((Date.now() - since) / 1000).toFixed(0)} s`; let got = null;
    try { got = await Promise.race([through(browser, name, { theme }), sleep(30_000).then(() => { throw new Error("not in thirty seconds"); })]); await sleep(500); await got.page.screenshot({ path: `${DIR}sheets-${name}-${theme}-${engine}.png` }); ok(`${engine} ${theme} sheet ${name}`, !own(got.said).length, [took(), ...own(got.said)].slice(0, 3).join(" | ")); }
    catch (e) { ok(`${engine} ${theme} sheet ${name}`, false, `${took()} | ${e.message.split("\n")[0]}`); for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${DIR}sheets-${name}-never-${theme}-${engine}.png` }).catch(() => {}); }
    for (const c of browser.contexts()) await c.close().catch(() => {});
  }
  F.repsMode.rows = null; F.extraReps.length = 0; F.testerMode.tester = false; F.gamesMode.on = false; F.sayMode.on = false; F.savedWordsMode.rows = []; F.resetPlan("free");
  if (NTH) return;
  for (const [name, path, store, plan] of [["premium", "/settings/plan?paywall=1", { intro: "trial" }, "free"], ["premium-theirs", "/settings/plan", { apple: APPLE_ROWS.renews }, "free"]]) {
    const { context, page, said } = await phone(browser, { theme, ua: UA });
    F.resetPlan(plan);
    await context.addInitScript((s) => { for (const k of ["sb-supabase-auth-token", "sb-supabase.local-auth-token"]) localStorage.setItem(k, JSON.stringify(s)); }, STORE_SESSION);
    await withStore(context, { storefront: "AU", notify: "granted", ...store });
    await wake(page, path, said); await sleep(2600); await page.screenshot({ path: `${DIR}sheets-${name}-${theme}-${engine}.png` });
    const part = page.locator('[role="dialog"] [data-sheet-scroll]').last();
    if (await part.count()) for (let n = 1; n <= 3; n++) { const more = await part.evaluate((el, n) => { const was = el.scrollTop; el.scrollTop = n * (el.clientHeight - 90); return el.scrollTop > was; }, n); if (!more) break; await sleep(400); await page.screenshot({ path: `${DIR}sheets-${name}-${n + 1}-${theme}-${engine}.png` }); }
    ok(`${engine} ${theme} sheet ${name}`, !own(said).length, own(said).slice(0, 2).join(" | ")); await context.close();
  }
}

/* -------------------------------------------------------------- a recording */
const DISC = "button.rc-disc:not([aria-disabled])", START = '[data-record="start"]:not([aria-disabled])', STOP = '[data-record="stop"]';
/** What the recorder had to record with: the browser's own, or what stands in for it. */
const heardBy = (page) => page.evaluate(() => `${window.__hums ? `a stand-in voice, ${window.__hums}` : "the test's microphone"}, ${window.__noRecorder ? "a stand-in recorder" : `its own recorder, ${["audio/webm;codecs=opus", "audio/mp4"].filter((m) => MediaRecorder.isTypeSupported(m)).join(" and ")}`}`).catch(() => "");
async function take(browser, engine, theme) {
  filming = true;
  const { context, page, said } = await phone(browser, { theme, scale: 2 });
  filming = false;
  let n = 0; const snap = (what) => page.screenshot({ path: `${DIR}take-${String(n++).padStart(2, "0")}-${what}-${theme}-${engine}.png` });
  try {
    await wake(page, "/", said, DISC); await sleep(1500); await snap("today");
    await page.locator(DISC).click(); await sleep(60); await snap("going"); await snap("going");
    await page.waitForSelector(START, { timeout: 20000 }); await sleep(900); await snap("recorder");
    await page.locator(START).first().click(); await page.waitForSelector(STOP, { timeout: 20000 }); await sleep(1300); await snap("talking"); await sleep(2600); await snap("talking");
    await page.locator(STOP).first().click(); await sleep(150); await snap("stopped");
    await page.waitForSelector("[data-results]", { timeout: 30000 }); for (const ms of [0, 250, 450, 700, 1200]) { await sleep(ms); await snap("score"); }
    await page.mouse.click(200, 14); await sleep(1800); await snap("score-whole");
    for (let k = 0; k < 9 && !(await page.locator(DISC).count()); k++) { await page.locator('.flow .shelf .key:not([aria-disabled="true"])').first().click({ timeout: 9000 }); await sleep(1900); await snap("after"); }
    ok(`${engine} ${theme} a whole recording, and home`, (await page.locator(DISC).count()) === 1 && !own(said).length, [new URL(page.url()).pathname, await heardBy(page), ...own(said)].filter(Boolean).slice(0, 3).join(" | "));
  } catch (e) { await snap("lost").catch(() => {}); ok(`${engine} ${theme} a whole recording, and home`, false, [e.message.split("\n")[0], await heardBy(page), ...said.slice(0, 4)].join(" | ")); }
  await shut(context, `take-${theme}-${engine}`);
}

/* ------------------------------------------- one that could not be sent */
/** Said while nothing can be reached, and the app closed: it is on the phone, it is there when the app is opened again, and it is sent once, by itself. */
async function safe(browser, engine, theme) {
  const { context, page, said } = await phone(browser, { theme }), sent = []; let reach = false, n = 0;
  await context.route("**/api/analyze", async (r) => { if (!reach) return r.abort("internetdisconnected"); sent.push(r.request().url()); await sleep(400); await r.fulfill(F.json(F.analyzeBody)); });
  const snap = (p, what) => p.screenshot({ path: `${DIR}safe-${n++}-${what}-${theme}-${engine}.png` });
  const held = (p) => p.evaluate(() => new Promise((res) => { const r = indexedDB.open("ethos-outbox"); r.onerror = () => res([]); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains("reps")) return res([]); const all = db.transaction("reps").objectStore("reps").getAll(); all.onsuccess = () => res(all.result.map((x) => x.audio?.size ?? 0)); all.onerror = () => res([]); }; }));
  try {
    await wake(page, TALK, said, START); await sleep(900);
    await page.locator(START).first().click(); await page.waitForSelector(STOP, { timeout: 20000 }); await sleep(4200); await page.locator(STOP).first().click();
    await page.waitForFunction(() => /is safe/.test(document.querySelector("main")?.innerText ?? ""), null, { timeout: 30000 }); await sleep(1200); await snap(page, "kept");
    const had = await held(page); await page.close();
    const again = await context.newPage(); await again.goto(`${BASE}/`, { waitUntil: "domcontentloaded" }); await again.waitForSelector("button.rc-disc", { timeout: 30000 }); await sleep(2600); await snap(again, "opened-again");
    const still = await held(again); reach = true; for (let i = 0; i < 180 && !sent.length; i++) await sleep(500);
    await sleep(3000); await snap(again, "sent"); const left = await held(again);
    ok(`${engine} ${theme} one that could not be sent is kept, is there when it is opened again, and is sent once by itself`, had.length === 1 && had[0] > 500 && still.length === 1 && sent.length === 1 && !left.length, `${had.length} kept, of ${had.join()} bytes; ${still.length} there again; ${sent.length} sent; ${left.length} left`);
  } catch (e) { for (const p of context.pages()) await snap(p, "lost").catch(() => {}); ok(`${engine} ${theme} one that could not be sent is kept, and sent`, false, [e.message.split("\n")[0], ...own(said)].slice(0, 3).join(" | ")); }
  await context.close();
}

/* ------------------------------------------------- what turns over, filmed */
/** A picture of Safari's engine is painted again without its layers, so what has two sides is filmed: that is what is on the screen. */
async function turned(browser, engine, theme) {
  filming = true; let got = null;
  try {
    got = await through(browser, "gold", { theme }); await sleep(1500);
    for (let k = 0; k < 2; k++) { await got.page.locator(".gold-turns").first().click(); await sleep(1700); }
    ok(`${engine} ${theme} a gold one turned over and back`, !own(got.said).length, own(got.said).join(" | "));
  } catch (e) { ok(`${engine} ${theme} a gold one turned over and back`, false, e.message.split("\n")[0]); }
  filming = false;
  for (const c of browser.contexts()) await shut(c, `turned-gold-${theme}-${engine}`);
}

/* ------------------------------------------------------------ the first run */
async function first(browser, engine, theme) {
  const { context, page, said } = await phone(browser, { theme, fresh: true });
  let n = 0, was = null; const snap = (what) => page.screenshot({ path: `${DIR}first-${String(n++).padStart(2, "0")}-${what}-${theme}-${engine}.png` });
  const step = () => page.evaluate(() => document.querySelector("main")?.dataset.step ?? (document.querySelector(".landing") ? "landing" : location.pathname.slice(1)));
  try {
    await wake(page, "/welcome", said); await sleep(1500);
    for (let k = 0; k < 22; k++) {
      const at = await step(); if (at !== was) await snap(at.replace(/\W/g, "-")); was = at;
      if (!/^\/welcome/.test(new URL(page.url()).pathname)) break;
      const key = page.locator(".flow .shelf .key, .landing .key").first();
      if ((await key.getAttribute("aria-disabled")) === "true") { const some = page.locator(".choice"); if (await some.count()) await some.nth(Math.min(2, (await some.count()) - 1)).tap(); else if (await page.locator("main input").count()) await page.locator("main input").first().fill("Sam"); await sleep(700); await snap(`${at}-answered`); }
      await page.locator('.flow .shelf .key:not([aria-disabled="true"]), .landing .key').first().click({ timeout: 9000 }).catch(() => {}); await sleep(2100);
    }
    ok(`${engine} ${theme} the first run, to its recording`, /^\/rep/.test(new URL(page.url()).pathname) && !own(said).length, [await step(), ...own(said)].slice(0, 3).join(" | "));
  } catch (e) { await snap("lost").catch(() => {}); ok(`${engine} ${theme} the first run, to its recording`, false, [e.message.split("\n")[0], ...own(said)].slice(0, 3).join(" | ")); }
  await context.close();
}

const ALL = { pages, sheets, take, safe, turned, first };
for (const engine of ENGINES) {
  const browser = await started(engine);
  console.log(`${engine} ${browser.version()}`);
  for (const part of PARTS) for (const theme of THEMES) await ALL[part](browser, engine, theme);
  await browser.close();
}
console.log(failed ? `\n${failed} to look at` : "\nevery page came, and nothing threw");
process.exit(failed ? 1 : 0);
