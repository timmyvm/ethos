/**
 * The first run, walked by hand: every press a person makes from the landing to
 * the recorder, a picture of each screen as it is met and as it is answered, and
 * how long it took.
 *
 *   npx next dev -p 3123      (with NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon)
 *   node scripts/look-welcome.mjs                          both themes at 393x852, a sheet of each
 *   node scripts/look-welcome.mjs --size 320x568 --theme light --only pains,age
 *   node scripts/look-welcome.mjs --size 1440x900,1024x700 a computer's window, from 900 wide
 *   node scripts/look-welcome.mjs --as app|inside          the iPhone app, where the reminder is asked for, and Instagram's browser
 *   node scripts/look-welcome.mjs --unsure                 "I'm not sure yet", and what he says to it over the next question
 *   node scripts/look-welcome.mjs --young                  Under 16, and what is left after it
 *   node scripts/look-welcome.mjs --sent                   the front page as the server sends it, before a script has run: the first thing a stranger sees
 *   node scripts/look-welcome.mjs --real --reduce --dir /somewhere
 *   node scripts/look-welcome.mjs --time                   no pictures: a second on every screen, from the landing's key to the last one
 *   node scripts/look-welcome.mjs --replies                every answer in turn on the three narrow phones, and what he says back to each: no word of
 *                                                          it may lie under an answer or run off the side. He is not on a question's page, and on the
 *                                                          last, where he is on the key, he is clear of every word on it and of both the answers
 */
import { mkdirSync, readFileSync } from "node:fs";
import { BASE, LAUNCH, phone, playwright, sleep } from "./phone.mjs";

const argv = process.argv.slice(2);
const has = (name) => argv.includes(`--${name}`);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv[i + 1]; };
const DIR = String(opt("dir", process.env.LOOK_OUT ?? "/tmp/look-welcome/")).replace(/\/?$/, "/");
const OUT = opt("out", "walk"), AS = opt("as", ""), ONLY = opt("only", "").split(",").filter(Boolean);
const SIZES = opt("size", "393x852").split(",").map((s) => s.split("x").map(Number));
const THEMES = opt("theme", "light,dark").split(",");
const YOUNG = has("young"), REAL = has("real"), TIME = has("time"), REPLIES = has("replies"), UNSURE = has("unsure");
mkdirSync(DIR, { recursive: true });

/** The answers this walk gives. Two of the things they notice, because his reply is to the last one pressed. */
export const SAYS = {
  goal: ["Be sharper at work or class"], level: ["A bit: a class, a few talks"], pains: ["I freeze on the spot", "Um, like, you know"],
  age: [YOUNG ? "Under 16" : "18 to 24"], daily: ["2"], start: [REAL ? "Talent or effort?" : "Your morning routine"],
};

/** Phones Chromium is not: each is what the page itself looks at. */
const PHONES = {
  /* the iPhone app, by its bridge */
  app: () => {
    window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", PluginHeaders: [{ name: "EthosNative", methods: [{ name: "signInWithApple" }] }, { name: "LocalNotifications", methods: [{ name: "checkPermissions", rtype: "promise" }, { name: "requestPermissions", rtype: "promise" }, { name: "schedule", rtype: "promise" }, { name: "cancel", rtype: "promise" }, { name: "getPending", rtype: "promise" }, { name: "addListener", rtype: "callback" }] }],
      Plugins: {}, nativeCallback: () => "1", nativePromise: async (_plugin, name) => ({ checkPermissions: { display: "prompt" }, requestPermissions: { display: "granted" }, getPending: { notifications: [] }, schedule: { notifications: [] }, cancel: undefined })[name] };
  },
};
const UA = { inside: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 357.0.0.29.95 (iPhone16,1; iOS 18_1; en_AU; en; scale=3.00; 1179x2556; 657867353)", app: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EthosApp/1.0" };

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0;

async function walk(at) {
  const kept = { shots: [], seen: [] };
  try { return await steps(at, kept); } catch (e) {
    bad++;
    console.log(`STUCK after ${kept.seen.map(([s]) => s).join(" > ") || "the landing"}: ${e.message.split("\n")[0]}`);
    await kept.page?.screenshot({ path: `${DIR}${OUT}-stuck.png` }).catch(() => {});
    for (const s of new Set(kept.said)) console.log(`  ${s}`);
    await kept.context?.close();
    return kept.shots;
  }
}
async function steps({ w, h, theme }, kept) {
  const { context, page, said } = await phone(browser, { w, h, theme, fresh: true, reduce: has("reduce"), ua: UA[AS], mic: false, desk: w >= 900, scale: w >= 900 ? 1 : 1.5 });
  if (PHONES[AS]) await context.addInitScript(PHONES[AS]);
  Object.assign(kept, { context, page, said });
  const { shots, seen } = kept;
  const shot = async (name) => {
    if (TIME || (ONLY.length && !ONLY.some((o) => name.startsWith(o)))) return;
    const file = `${DIR}${OUT}-${name}-${w}x${h}-${theme}.png`;
    await page.screenshot({ path: file });
    shots.push([name, file]);
  };
  const key = () => page.locator(".flow .shelf .key").first();
  const up = () => page.waitForFunction(() => { const k = document.querySelector(".flow .shelf .key"); return !!k && !k.matches(":disabled, [aria-disabled='true']"); }, null, { timeout: 15000 });
  const here = () => page.evaluate(() => document.querySelector("main")?.dataset.step ?? (document.querySelector(".landing") ? "landing" : "young"));
  /* what moves once has moved. He breathes for ever, so only what ends is waited for */
  const settle = async () => {
    await sleep(has("reduce") ? 700 : 1500);
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || !Number.isFinite(Number(a.effect?.getComputedTiming().endTime))), null, { timeout: 4000 }).catch(() => {});
  };

  if (has("sent")) {
    await context.route("**/_next/static/chunks/**", (r) => (r.request().resourceType() === "script" ? r.abort() : r.fallback()));
    await page.goto(`${BASE}/welcome`, { waitUntil: "domcontentloaded" });
    await page.locator(".landing .shelf .key").first().waitFor({ timeout: 15000 });
    await sleep(3800);
    await shot("landing-sent");
    await context.close();
    return shots;
  }
  /* a dev server that is still building the page answers with half of it */
  for (let go = 1; ; go++) {
    await page.goto(`${BASE}/welcome`, { waitUntil: "domcontentloaded" });
    if (await page.waitForFunction(() => !document.documentElement.hasAttribute("data-walk") && !!document.querySelector(".landing"), null, { timeout: 15000 }).then(() => true, () => false)) break;
    if (go === 4) throw new Error("the landing never woke up");
    said.length = 0;
  }
  await page.evaluate(() => document.fonts.ready);
  await sleep(TIME ? 1000 : 3800);
  await shot("landing");
  const t0 = Date.now();
  let was = "landing";
  let last = 0;
  await key().click();
  for (let i = 0; i < 20; i++) {
    /* the recorder is another page, and a dev server builds it when it is asked for */
    await page.waitForFunction((was) => location.pathname !== "/welcome" || (document.querySelector("main")?.dataset.step ?? (document.querySelector(".landing") ? "landing" : "young")) !== was, was, { timeout: was === "start" ? 60000 : 15000 });
    if (!page.url().includes("/welcome")) break;
    const id = await here();
    seen.push([id, Date.now() - t0]);
    was = id;
    if (id === "young") { await settle(); await shot(id); break; }
    if (id === "pains" && UNSURE) { await settle(); await page.locator(".flow .shelf .key").nth(1).click(); continue; }
    const answers = SAYS[id];
    if (answers) {
      if (!TIME) { await settle(); await shot(id); }
      await page.locator(".choice").first().waitFor();
      for (const a of answers) await page.locator(".choice", { hasText: a }).click();
      if (!TIME) { await sleep(700); await shot(`${id}-said`); }
      /* three is the most there can be, and what is left is out of reach: looked at, and put down again */
      if (id === "pains" && !TIME) { const third = page.locator(".choice", { hasText: "I ramble" }); await third.click(); await sleep(700); await shot("pains-three"); await third.click(); await sleep(300); }
    } else if (!TIME) { await settle(); await shot(id); }
    if (TIME) await sleep(Math.max(0, 1000 - (Date.now() - t0 - seen.at(-1)[1])));
    await up();
    await key().click();
    last = Date.now() - t0;
  }
  /* to the last key: how long the recorder takes to open is the network's */
  const total = last;
  console.log(`${w}x${h} ${theme}: ${seen.map(([s]) => s).join(" > ")} > ${new URL(page.url()).pathname}${new URL(page.url()).search}`);
  if (TIME) { console.log(`a second on every screen: ${(total / 1000).toFixed(1)} s`); if (total > 41000) { bad++; console.log("SLOWER THAN 41 s"); } }
  for (const s of new Set(said)) { bad++; console.log(`  ${s}`); }
  await context.close();
  return shots;
}

/** Where his words end, where the first answer begins, and what is left at the side. And him, where he is to be seen: how far he is from the nearest word, and whether he is on an answer. */
const measure = (page) => page.evaluate(() => {
  const words = [...document.querySelectorAll(".walk-now > .bub .word")].map((x) => x.getBoundingClientRect()), body = document.querySelector(".walk-body"), edge = body.getBoundingClientRect().top + body.clientTop;
  const at = document.querySelector(".walk-him"), box = at.querySelector(".demos").getBoundingClientRect(), him = Number(getComputedStyle(at).opacity) > 0.02 && box.width > 0;
  /* his headphones start a ninth of the way across the box he is drawn in */
  const he = { left: box.left + box.width / 9, right: box.right - box.width / 9, top: box.top, bottom: box.bottom };
  const apart = (r) => Math.hypot(Math.max(0, r.left - he.right, he.left - r.right), Math.max(0, r.top - he.bottom, he.top - r.bottom));
  const note = [...document.querySelectorAll(".posters-note :is(p, b)")].flatMap((e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; });
  return { says: document.querySelector(".walk-now > .bub").textContent, over: Math.round(edge - Math.max(...words.map((r) => r.bottom))), side: Math.round(innerWidth - Math.max(...words.map((r) => r.right))), him, near: him ? Math.round(Math.min(...[...words, ...note].map(apart))) : null, on: him && [...document.querySelectorAll(".choice")].some((c) => apart(c.getBoundingClientRect()) < 1) };
});
async function replies([w, h]) {
  const { context, page } = await phone(browser, { w, h, theme: "light", fresh: true, reduce: true, mic: false });
  const at = () => page.evaluate(() => document.querySelector("main")?.dataset.step ?? "landing");
  const next = async (was) => { await page.locator(".flow .shelf .key:not([aria-disabled])").first().click({ timeout: 15000 }); await page.waitForFunction((was) => (document.querySelector("main")?.dataset.step ?? "landing") !== was, was, { timeout: 15000 }); };
  let n = 0;
  const look = async (id, what) => {
    await sleep(200);
    const m = await measure(page);
    n++;
    /* he is on the last of them and on none of the questions before it (app/look/front.css) */
    if (m.over < 6 || m.side < 15 || m.him !== (id === "start") || (m.him && (m.near < 8 || m.on))) { bad++; console.log(`${w}x${h} ${id}, ${what}: ${JSON.stringify(m)}`); await page.screenshot({ path: `${DIR}${OUT}-reply-${w}-${id}-${n}.png` }); }
  };
  for (let go = 1; ; go++) {
    await page.goto(`${BASE}/welcome`, { waitUntil: "domcontentloaded" }).catch(() => {});
    if (await page.waitForFunction(() => !document.documentElement.hasAttribute("data-walk") && !!document.querySelector(".landing"), null, { timeout: 15000 }).then(() => true, () => false)) break;
    if (go === 4) throw new Error("the landing never woke up");
  }
  await page.evaluate(() => document.fonts.ready);
  await sleep(700);
  for (let id = await at(); ; id = await at()) {
    await sleep(500);
    const all = await page.locator(".choice").allTextContents();
    if (all.length) await look(id, "asked");
    const pick = (i) => page.locator(".choice").nth(i).click();
    for (let i = 0; i < all.length; i++) {
      await pick(i);
      await look(id, all[i]);
      /* some of many: put down again, but for the last three, which he answers as three */
      if (id === "pains" && i < all.length - 1) { await pick(i); await sleep(60); }
    }
    if (id === "pains") { for (const i of [3, 4, 5]) await pick(i); await look(id, "three of them"); }
    if (id === "age") { await pick(2); await sleep(150); }
    if (id === "start") break;
    await next(id);
  }
  console.log(`${w}x${h}: ${n} lines of his read`);
  await context.close();
}
if (REPLIES) for (const size of [[320, 568], [360, 740], [375, 667]]) await replies(size);
else for (const [w, h] of SIZES) for (const theme of TIME ? THEMES.slice(0, 1) : THEMES) {
  const shots = await walk({ w, h, theme });
  if (shots.length < 2) { for (const [, f] of shots) console.log(f); continue; }
  const cols = Math.min(8, shots.length);
  const page = await browser.newPage({ viewport: { width: cols * 250 + 16, height: 900 }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${shots.map(([n, f]) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(f).toString("base64")}"><figcaption style="padding:4px 0">${n}</figcaption></figure>`).join("")}`);
  await page.waitForTimeout(150);
  const sheet = `${DIR}${OUT}-${w}x${h}-${theme}.png`;
  await page.screenshot({ path: sheet, fullPage: true });
  await page.close();
  console.log(sheet);
}
await browser.close();
process.exit(bad ? 1 : 0);
