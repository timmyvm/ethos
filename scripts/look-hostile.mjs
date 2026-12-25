/**
 * Hostile Q&A, every way it can be (app/hostile/page.tsx, components/hostile): taking
 * a side, a turn, him thinking, his question, the verdict, his notes, and everything
 * that can go wrong in the middle of one.
 *
 *   npx next dev -p 3123      (with NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon)
 *   node scripts/look-hostile.mjs                             every scene, light and dark, on one sheet
 *   node scripts/look-hostile.mjs question verdict            these (a name, or the start of some)
 *   node scripts/look-hostile.mjs verdict --size 320x568,430x932 --theme light
 *   node scripts/look-hostile.mjs --list
 *
 * It talks into a fake mic and runs the recording's clock on (scripts/voice.mjs), and
 * the page's server is this script. JOBS (2) is how many at once.
 *
 * It is a gate too. It fails when the page throws or says an error, when anything is
 * wider than the phone, when the page itself scrolls, when the key is off the screen,
 * when there are two orange keys, when Stop is not exactly where Record was, and when
 * something has a lip and cannot be pressed (scripts/check-press.mjs only sees the
 * first of these screens). The room itself, in any moment and with nobody to answer, is
 * on a bench of its own: /workbench/hostile?at=asks&side=against (app/workbench/hostile).
 */
import { mkdirSync, readFileSync } from "node:fs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const OUT = String(flag("out", "hostile")); const DIR = String(flag("dir", "/tmp/look-hostile")).replace(/\/?$/, "/");
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light,dark")).split(",");
const COLS = Number(flag("cols", 0)); const REDUCE = !!flag("reduce", false); const LIST = !!flag("list", false);
const { LAUNCH, answering, open, phone, playwright, sleep } = await import("./phone.mjs");
const { IPHONE, QUIET, VOICE, mic, stand } = await import("./voice.mjs");
const F = await import("./look-fixtures.mjs");
const { withStore } = await import("./app-store-stub.mjs");
const { ASKS, SAID, TAKE, VERDICT } = await import("./hostile-fixtures.mjs");
mkdirSync(DIR, { recursive: true });

/* ------------------------------------------------------------- him */
const LONG = { quoted: "a junior who sits next to somebody hears forty conversations a week and picks up how a hard phone call goes without anybody ever sitting down to teach it to them", question: "If the best thing about an office is what people overhear in it, why does nearly every team that can afford to put its senior people in rooms with a door that shuts, and then ask the juniors to book a time?" };
/** as much as each of his lines may be (VERDICT_BOUNDS in lib/hostile.ts) */
const LONGEST = {
  ...VERDICT,
  held: { score: 38, citedMoment: "You came in with “juniors learn by osmosis” and it was the best thing you had all round, and then the moment I asked you to put a number on it you let it go and talked about Fridays instead, which is when anybody listening would have left.", improve: "Before you answer the hard one, say the claim again in the same words you opened with, and only then give the reason. If you have no number, say that you have no number, and what you would take instead." },
  coachLine: "You came in sure of the claim and you left sure of it, which is most of the job. But when I asked who had counted, you told me a story about Fridays instead, and anybody listening would have noticed that the number quietly left the room.",
};
const scored = (held, coachLine = VERDICT.coachLine) => ({ ...VERDICT, held: { ...VERDICT.held, score: held }, coachLine });

const RECORD = 'main button[data-record="start"]:not([aria-disabled])'; const STOP = 'main button[data-record="stop"]';
/** A side, and then the microphone, once he has jumped on the other one and the keys have gone. */
const side = async (p, which = "For") => { await p.locator("main [data-pair]").getByText(which, { exact: true }).click(); await p.waitForSelector(RECORD, { timeout: 20000 }); await sleep(900); };
const rec = async (p, ms = 2600) => { await p.click(RECORD, { timeout: 20000 }); await p.waitForSelector(STOP, { timeout: 30000 }); await sleep(ms); };
/** The key rolled until this is the claim. */
const claim = async (p, want) => { for (let i = 0; i < 80 && !want.test(await p.innerText("main h1")); i++) { await p.click('main [aria-label="Another claim"]'); await sleep(640); } await sleep(300); };
/** To a second of this recording, its own clock run fast. */
const to = async (p, s) => { await p.evaluate((s) => window.__fast(s), s); await p.waitForFunction(() => !window.__going, null, { timeout: 20000 }); await sleep(500); };
const say = async (p, s) => { await rec(p, 1800); await to(p, s); await p.click(STOP); };
/** He has asked it, the lamp has gone over to them, and it hangs still. */
const theirs = async (p) => { await p.waitForSelector('main .hq[data-at="asked"]', { timeout: 30000 }); await sleep(1100); };
/** So many turns of the round, as far as his next question. */
const LENGTHS = [44, 31, 27];
const turns = async (p, n) => { await side(p); for (let i = 0; i < n; i++) { await say(p, LENGTHS[i]); await p.waitForSelector(RECORD, { timeout: 30000 }); await sleep(900); } };
const all = async (p, until = "[data-verdict]", then = 4200) => { await turns(p, 2); await say(p, LENGTHS[2]); await p.waitForSelector(until, { timeout: 40000 }); await sleep(then); };
const toEnd = async (p) => { await p.evaluate(() => document.querySelector("[data-verdict] .flow-stands-words").scrollTo(0, 9999)); await sleep(300); };
const out = (p) => p.locator("main .key").getByText("Done", { exact: true }).click();
const leave = async (p) => { await p.click('main button[aria-label="Leave"]'); await sleep(800); };
const took = (n) => Array.from({ length: n }, (_, i) => ({ ...F.reps.at(-1), id: `h${i}`, client_id: `h${i}`, lesson_id: "hostile-take", created_at: new Date(Date.now() - (i * 2 + 1) * 3_600_000).toISOString() }));
/** rounds from other days, by how much of their side they held in each */
const held = (...scores) => scores.map((n, i) => ({ ...took(1)[0], id: `was${i}`, client_id: `was${i}`, created_at: new Date(Date.now() - (i + 2) * 86_400_000).toISOString(), round: { v: 1, game: "hostile", claimId: "remote-work", verdict: scored(n), questions: [] } }));
const fail = (status, body = { error: "Transcription failed. Nothing was lost; try again." }) => ({ status, body });

/** name: { does, and what the phone or the server is like }. `asks`, `verdict`, `bank` answer; `held` is a phase that never does. */
const SCENES = {
  "side": {},
  "side-long": { does: (p) => claim(p, /destroys/) },
  "side-tall": { does: (p) => claim(p, /University/) },
  "side-rolls": { does: async (p) => { await p.click('main [aria-label="Another claim"]'); await sleep(130); } },
  "side-held": { does: async (p) => { const b = await p.locator('main [data-pair="b"]').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await sleep(260); } },
  "took-for": { does: async (p) => { await p.click('main [data-pair="a"]'); await sleep(720); } },
  "took-against": { does: async (p) => { await p.click('main [data-pair="b"]'); await sleep(720); } },
  "mic-for": { does: (p) => side(p) },
  "mic-against": { does: async (p) => { await claim(p, /destroys/); await side(p, "Against"); } },
  "switched": { does: async (p) => { await side(p); await p.getByRole("button", { name: "Switch" }).click(); await sleep(900); } },
  "worn": { rows: took(3), first: "[data-no-round]" },
  "worn-sold": { rows: took(3), first: "[data-no-round]", ua: "app", sold: true },
  "offline": { does: async (p, c) => { await c.setOffline(true); await p.waitForSelector("[data-no-round]", { timeout: 9000 }); await sleep(700); } },
  "consent": { consent: true, first: "[data-ai-consent]", does: () => sleep(900) },
  "waiting-mic": { mic: "slow", does: async (p) => { await side(p); await p.click(RECORD); await sleep(1100); } },
  "open": { does: async (p) => { await side(p); await rec(p, 3400); } },
  "open-against": { does: async (p) => { await side(p, "Against"); await rec(p); await to(p, 36); } },
  "open-half": { does: async (p) => { await side(p); await rec(p); await to(p, 36); } },
  "open-end": { does: async (p) => { await side(p); await rec(p); await to(p, 57); } },
  "open-late": { does: async (p) => { await side(p); await rec(p); await to(p, 53); } },
  "open-clock": { held: "question", does: async (p) => { await side(p); await rec(p); await p.evaluate(() => window.__fast(61)); await p.waitForSelector('main .hq[data-at="thinks"]', { timeout: 20000 }); await sleep(1100); } },
  "leave-open": { does: async (p) => { await side(p); await rec(p); await to(p, 14); await leave(p); } },
  "short": { does: async (p) => { await side(p); /* past the moment a key that has only just come takes no notice (components/press/still.ts NEW_MS) */ await rec(p, 620); await p.click(STOP); await sleep(700); } },
  "silent": { quiet: true, asks: () => ({ tooShort: true, transcript: "", wordCount: 0 }), does: async (p) => { await side(p); await rec(p, 5600); await p.click(STOP); await sleep(2400); } },
  "few": { asks: () => ({ tooShort: true, transcript: "I think so.", wordCount: 3 }), does: async (p) => { await side(p); await rec(p, 3400); await p.click(STOP); await sleep(2400); } },
  "thinks": { held: "question", does: async (p) => { await side(p); await say(p, 44); await sleep(1300); } },
  "thinks-long": { held: "question", does: async (p) => { await side(p); await say(p, 44); await sleep(500); await p.evaluate(() => window.__fast(17)); await sleep(2400); } },
  "thinks-lost": { held: "question", does: async (p) => { await side(p); await rec(p); await to(p, 23); await p.evaluate(() => window.__loseMic()); await sleep(1300); } },
  "leave-thinks": { held: "question", does: async (p) => { await side(p); await say(p, 44); await sleep(900); await leave(p); } },
  /* the lamp is on him for as long as he asks */
  "asks": { does: async (p) => { await side(p); await say(p, 44); await p.waitForSelector('main .hq[data-at="asks"]', { timeout: 30000 }); await sleep(1250); } },
  "asks-long": { asks: () => ({ question: LONG }), does: async (p) => { await side(p); await say(p, 44); await p.waitForSelector('main .hq[data-at="asks"]', { timeout: 30000 }); await sleep(2600); } },
  "question": { does: async (p) => { await turns(p, 1); await theirs(p); } },
  "question-against": { does: async (p) => { await side(p, "Against"); await say(p, 44); await theirs(p); } },
  "question-two": { does: async (p) => { await turns(p, 2); await theirs(p); } },
  "question-long": { asks: () => ({ question: LONG }), does: async (p) => { await turns(p, 1); await theirs(p); } },
  "question-plain": { asks: () => ({ question: { quoted: "", question: "If you had to defend only one of your points, which one survives?" } }), does: async (p) => { await turns(p, 1); await theirs(p); } },
  "answer": { does: async (p) => { await turns(p, 1); await rec(p, 1500); await to(p, 21); } },
  "answer-against": { does: async (p) => { await side(p, "Against"); await say(p, 44); await theirs(p); await rec(p, 1500); await to(p, 21); } },
  "answer-few": { asks: (n) => (n === 1 ? { question: ASKS[0] } : { tooShort: true, transcript: "Well, everything.", wordCount: 2 }), does: async (p) => { await turns(p, 1); await rec(p, 2400); await p.click(STOP); await sleep(2400); } },
  "leave-question": { does: async (p) => { await turns(p, 1); await leave(p); } },
  "leave-answer": { does: async (p) => { await turns(p, 1); await rec(p, 1500); await to(p, 12); await leave(p); } },
  "weighs": { held: "verdict", does: (p) => all(p, 'main .hq-title:has-text("Weighing it up")', 1300) },
  "verdict-pushed": { does: (p) => all(p, "[data-verdict]", 700) },
  "verdict": { does: (p) => all(p) },
  "verdict-inch": { verdict: scored(97), does: (p) => all(p) },
  "verdict-most": { verdict: scored(58), does: (p) => all(p) },
  "verdict-given": { verdict: { ...scored(34), answered: { ...VERDICT.answered, score: 100 }, composed: { ...VERDICT.composed, score: 8 } }, does: (p) => all(p) },
  "verdict-best": { rows: held(41, 61), does: (p) => all(p) },
  "verdict-told-off": { verdict: LONGEST, does: (p) => all(p) },
  "verdict-open": { does: async (p) => { await all(p); await p.click('[data-note="answered"] button'); await sleep(700); } },
  "verdict-open-long": { verdict: LONGEST, does: async (p) => { await all(p); await p.click('[data-note="held"] button'); await sleep(700); } },
  "verdict-end": { does: async (p) => { await all(p); await toEnd(p); } },
  "verdict-back": { does: async (p) => { await all(p); await p.click('a[href^="/rep/"]'); await sleep(2500); await p.goBack(); await p.waitForSelector("[data-verdict]", { timeout: 15000 }); await sleep(900); } },
  "verdict-going": { bank: "held", does: async (p) => { await all(p); await toEnd(p); } },
  "verdict-lost": { bank: fail(400), does: async (p) => { await all(p); await toEnd(p); } },
  "verdict-worn": { rows: took(2), does: (p) => all(p) },
  /* the first recording of the day, whatever it was: his tail on the way out, and then the badge it won */
  "verdict-stripe": { early: true, does: async (p) => { await all(p); await out(p); await p.waitForSelector("main .huge", { timeout: 10000 }); await sleep(3200); } },
  "verdict-badge": { early: true, take: { ethosIndex: 812 }, does: async (p) => { await all(p); await out(p); await sleep(3600); await p.locator("main .key").getByText("Continue").click(); await p.waitForSelector("[data-groove]", { timeout: 10000 }); await sleep(3400); } },
  "kept-offline": { does: async (p, c) => { await side(p); await rec(p); await to(p, 41); await c.setOffline(true); await p.click(STOP); await p.waitForSelector("[data-take-outcome]", { timeout: 30000 }); await sleep(800); } },
  "kept-server": { asks: () => fail(500), does: async (p) => { await side(p); await say(p, 41); await p.waitForSelector("[data-take-outcome]", { timeout: 30000 }); await sleep(800); } },
  "kept-hour": { asks: () => fail(429, { error: "That’s a lot of practice in one hour. It opens again in about 40 minutes.", retryAfterS: 2400 }), does: async (p) => { await side(p); await say(p, 41); await p.waitForSelector("[data-take-outcome]", { timeout: 30000 }); await sleep(800); } },
  "kept-guest": { asks: () => fail(429, { guestFull: true, error: "Ethos is full of guests right now.", retryAfterS: 600 }), does: async (p) => { await side(p); await say(p, 41); await p.waitForSelector("[data-take-outcome]", { timeout: 30000 }); await sleep(800); } },
  "leave-guest": { asks: () => fail(429, { guestFull: true, error: "Ethos is full of guests right now.", retryAfterS: 600 }), does: async (p) => { await side(p); await say(p, 41); await p.waitForSelector("[data-take-outcome]", { timeout: 30000 }); await sleep(900); await p.click("main [data-take-tap]"); await sleep(900); } },
  "kept-answer": { asks: (n) => (n === 1 ? { question: ASKS[0] } : fail(500)), does: async (p) => { await turns(p, 1); await say(p, 31); await p.waitForSelector("[data-take-outcome]", { timeout: 30000 }); await sleep(800); } },
  "kept-verdict": { verdict: fail(502, { error: "The verdict didn’t come back. The answers were still real practice." }), does: (p) => all(p, "[data-take-outcome]", 900) },
  "kept-verdict-hour": { verdict: fail(429, { error: "That’s a lot of practice in one hour. It opens again in about 40 minutes.", retryAfterS: 2400 }), does: (p) => all(p, "[data-take-outcome]", 900) },
  "leave-kept": { asks: () => fail(500), does: async (p) => { await side(p); await say(p, 41); await p.waitForSelector("[data-take-outcome]", { timeout: 30000 }); await sleep(600); await leave(p); } },
  "turned-away": { asks: () => fail(429, { capped: true, error: "All 3 free rounds are used. The next one opens within 15 hours.", retryAfterS: 54000 }), does: async (p) => { await side(p); await say(p, 41); await p.waitForSelector("[data-no-round='away']", { timeout: 30000 }); await sleep(1200); } },
  "blocked-safari": { mic: "denied", ua: "safari", does: async (p) => { await side(p); await p.click(RECORD); await sleep(900); } },
  "blocked-app": { mic: "denied", ua: "app", does: async (p) => { await side(p); await p.click(RECORD); await sleep(900); } },
  "no-mic": { mic: "none", does: async (p) => { await side(p); await p.click(RECORD); await sleep(900); } },
  "support": { asks: () => ({ support: true, transcript: "x", wordCount: 40 }), does: async (p) => { await side(p); await say(p, 20); await p.waitForSelector('[data-look="support-sheet"]', { timeout: 30000 }); await sleep(900); } },
};
if (LIST) { console.log(Object.keys(SCENES).join(" ")); process.exit(0); }
const names = Object.keys(SCENES).filter((n) => !argv.length || argv.some((a) => n === a || (!SCENES[a] && n.startsWith(a.replace(/\*$/, "")))));

const { chromium } = await playwright();
const browsers = {};
const browserFor = async (file) => (browsers[file] ??= await chromium.launch({ args: [...LAUNCH.args, mic(file)] }));
let bad = 0; const shots = [];

/** Him, and the plan, and what they have done: this script's. */
async function serve(context, s) {
  const reply = (route, x) => (x?.status ? route.fulfill({ status: x.status, contentType: "application/json", body: JSON.stringify(x.body) }) : route.fulfill(F.json(x)));
  const down = (route) => route.request().frame().page().evaluate(() => navigator.onLine === false).catch(() => false);
  let asked = 0;
  await context.route("**/api/hostile", async (route) => {
    const phase = /name="phase"\r\n\r\n(\w+)/.exec(route.request().postData() ?? "")?.[1];
    if (await down(route)) return route.abort("internetdisconnected");
    if (s.held === phase) return;
    await sleep(phase === "verdict" ? 900 : 700);
    if (phase === "verdict") return reply(route, s.verdict?.status ? s.verdict : { verdict: s.verdict ?? VERDICT });
    const n = ++asked; const a = s.asks?.(n) ?? { question: ASKS[n - 1] ?? null };
    return reply(route, a.status ? a : { transcript: SAID[n - 1] ?? SAID[2], fillersPerMin: 3, midSentencePauses: 1, wordCount: 30, finished: !a.question, ...a });
  });
  /* the opening is read back with the rest of them once it is in */
  const take = { ...TAKE, ...s.take }; let sent = null;
  await context.route("**/api/analyze", async (route) => { if (s.bank === "held") return; await sleep(500); if (s.bank) return reply(route, s.bank); sent = { ...F.reps.at(-1), id: take.repId, client_id: take.repId, lesson_id: "hostile-take", created_at: new Date().toISOString(), ethos_index: take.ethosIndex }; return route.fulfill(F.json(take)); });
  await context.route("**/api/ai-consent", (r) => r.fulfill(F.json(s.consent ? { required: true, consent: false, version: 1 } : { required: false, consent: true, version: 1 })));
  await context.route("http://supabase.local/rest/v1/reps**", (r) => (r.request().method() === "GET" ? r.fulfill(F.json([...F.reps.filter((x) => x.lesson_id !== "hostile-take" && !(s.early && new Date(x.created_at).toDateString() === new Date().toDateString())), ...(s.rows ?? []), ...(sent ? [sent] : [])])) : r.fallback()));
  if (s.premium || s.unread) await context.route("http://supabase.local/rest/v1/profiles**", (r) => r.request().method() !== "GET" ? r.fallback() : s.unread ? r.fulfill({ status: 500, body: "{}" }) : r.fulfill(F.json(/object/.test(r.request().headers().accept ?? "") ? { ...F.profile, premium: true } : [{ ...F.profile, premium: true }])));
}

async function shoot(name, size, theme) { for (let left = 1; ; left--) if ((await once(name, size, theme, left === 0)) || left === 0) return; }
async function once(name, [w, h], theme, last) {
  const s = SCENES[name]; const wrong = []; const tag = `${name} ${w}x${h} ${theme}`;
  const browser = await browserFor(s.quiet ? QUIET : VOICE);
  const { context, page, said } = await phone(browser, { w, h, theme, reduce: REDUCE, ...(s.ua ? { ua: IPHONE[s.ua] } : null), /* somebody who has not said yes to the two services: whoever has is never asked, whatever the server says */ ...(s.consent ? { set: F.UNASKED } : null) });
  await context.addInitScript(stand, { mic: s.mic ?? null, app: s.ua === "app" });
  /* the app, with Apple's shop in it */
  if (s.sold) await withStore(context, { storefront: "AU" });
  await serve(context, s);
  const file = `${DIR}${OUT}-${name}-${w}x${h}-${theme}.png`;
  let record = null;
  try {
    for (let i = 0; ; i++) { try { await open(page, "/hostile", said); await page.waitForSelector(s.first ?? 'main [data-pair]', { timeout: 25000 }); break; } catch (e) { if (i === 3) throw e; said.length = 0; await answering("/hostile"); } }
    await sleep(s.settle ?? 1100);
    record = await page.evaluate(() => { const r = document.querySelector("main .rec")?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.width)] : null; });
    await s.does?.(page, context);
  } catch (e) {
    if (!last) { await context.close().catch(() => {}); return false; }
    wrong.push(`never got there: ${e.message.split("\n")[0]}`);
  }
  await page.screenshot({ path: file }).catch(() => {});
  /* what is never right, on any of them */
  const look = await page.evaluate(() => {
    const out = []; const W = document.documentElement.clientWidth, H = window.innerHeight;
    if (document.documentElement.scrollHeight > H + 1) out.push(`the page scrolls (${document.documentElement.scrollHeight} of ${H})`);
    for (const el of document.querySelectorAll("main *")) { const r = el.getBoundingClientRect(); if (r.width && r.right > W + 1.5 && !el.closest(".demos,.hq-him,.tug-him,.rc-deck,svg") && getComputedStyle(el).visibility !== "hidden") { let p = el.parentElement, cut = false; while (p && p.tagName !== "MAIN") { if (/hidden|auto|scroll|clip/.test(getComputedStyle(p).overflowX)) { cut = true; break; } p = p.parentElement; } if (!cut) { out.push(`wider than the phone: ${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} to ${Math.round(r.right)}`); break; } } }
    /* (the side they did not take drops off the ledge, and is meant to) */
    for (const key of document.querySelectorAll('main .rec, main .shelf .key, main .pair .key:not([aria-disabled="true"]), main .flow-stands > .key')) { const k = key.getBoundingClientRect(); if (getComputedStyle(key).visibility !== "hidden" && !key.closest("[inert]") && k.bottom > H) out.push(`the key is off the screen (${Math.round(k.bottom)} of ${H})`); }
    const orange = [...document.querySelectorAll('.key[data-tone="go"]:not([data-size]),.rec:not([data-on])')].filter((e) => !e.closest("[inert]") && e.getAttribute("aria-disabled") !== "true" && getComputedStyle(e).visibility !== "hidden" && !(document.querySelector("[role=dialog]") && !e.closest("[role=dialog]")));
    if (orange.length > 1) out.push(`${orange.length} orange keys`);
    for (const el of document.querySelectorAll("main *, [role=dialog] *")) {
      const shadow = getComputedStyle(el).boxShadow.match(/(?:rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/);
      if (!shadow) continue;
      if (Number(shadow[3]) > 0) out.push(`a soft shadow on .${String(el.className).split(" ")[0]}`);
      else if (Number(shadow[2]) >= 2 && !el.matches("a[href],button,[role=radio],[role=switch]") && !el.closest("[data-press-ok]")) out.push(`a lip that cannot be pressed: .${String(el.className).split(" ")[0]}`);
    }
    const r = document.querySelector("main .rec")?.getBoundingClientRect();
    return { out, record: r ? [Math.round(r.left), Math.round(r.width)] : null };
  }).catch(() => ({ out: [], record: null }));
  wrong.push(...look.out);
  if (record && look.record && record.join() !== look.record.join()) wrong.push(`the key moved from ${record} to ${look.record}`);
  shots.push({ name, file, w, h, theme, at: names.indexOf(name) }); console.log(`shot  ${tag}`);
  for (const t of new Set(said)) if (!/Failed to load resource|HTTP (4|5)\d\d|status of|ERR_/.test(t)) wrong.push(t.slice(0, 300));
  for (const t of wrong) { bad++; console.log(`FAIL  ${tag}: ${t}`); }
  await context.close().catch(() => {});
  return true;
}

const jobs = []; for (const size of SIZES) for (const theme of THEMES) for (const n of names) jobs.push([n, size, theme]);
let next = 0;
await Promise.all(Array.from({ length: Math.min(Number(process.env.JOBS ?? 2), jobs.length) }, async () => { while (next < jobs.length) await shoot(...jobs[next++]); }));

if (shots.length > 1) {
  shots.sort((a, b) => a.w - b.w || a.theme.localeCompare(b.theme) * -1 || a.at - b.at);
  const b = await browserFor(VOICE); const cols = COLS || Math.min(7, Math.ceil(shots.length / (SIZES.length * THEMES.length)));
  const page = await b.newPage({ viewport: { width: cols * 300 + 16, height: 900 }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${shots.map((x) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(x.file).toString("base64")}"><figcaption style="padding:4px 0">${x.name} ${x.w}x${x.h} ${x.theme}</figcaption></figure>`).join("")}`);
  await sleep(250); await page.screenshot({ path: `${DIR}${OUT}.png`, fullPage: true }); console.log(`${DIR}${OUT}.png  (${shots.length} pictures)`);
} else if (shots[0]) console.log(shots[0].file);
for (const b of Object.values(browsers)) await b.close();
console.log(bad ? `\n${bad} to look at` : "\nall clear");
process.exit(bad ? 1 : 0);
