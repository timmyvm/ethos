/**
 * Every sheet there is, opened where a person opens it (components/ui/Overlay.tsx).
 * A word pressed in what he heard once opened inside the card it was in: nothing went
 * dim, and its name was up under the notch. So each of them is opened, and held to
 * what is true of any sheet:
 *
 *   over      the dim is the size of the window, and so is what a finger can press on
 *             to put it away; the sheet stands on the bottom edge and is inside the phone,
 *             or on a computer in the middle of the window with some of it showing all round,
 *             and none of it is cut off at its foot
 *   apart     it is in the body and not in the page, so nothing it was opened from can
 *             hold it, and all that is behind it is out of reach
 *   in, out   the keyboard is in it; Escape puts it away, and the page is as it was:
 *             in reach, free to scroll, and the keyboard back on what opened it
 *
 *   node scripts/check-every-sheet.mjs                    all of them at 393x852
 *   node scripts/check-every-sheet.mjs word leave         these (the start of a name)
 *   node scripts/check-every-sheet.mjs --size 320x568 --theme dark --dir /tmp/x     and photographed
 *   node scripts/check-every-sheet.mjs --size 1280x720    on a computer
 *   node scripts/check-every-sheet.mjs --list
 *
 * lib/every-sheet.test.ts holds that no sheet in the app is missing from DOORS. All of
 * them take two minutes: name some while anybody else is on the machine.
 */
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import * as F from "./look-fixtures.mjs";
import { LAUNCH, open, phone, playwright, sleep } from "./phone.mjs";
import { awake, quietly, seeded, waiting } from "./today-kit.mjs";

const guest = { ...F.session.user, email: "guest-u1@guest.speakethos.com", app_metadata: { provider: "email", providers: ["email"], guest_login: true } };
const nobody = { ...F.session.user, email: "", is_anonymous: true };
const signedInAs = (user) => { const token = JSON.stringify({ ...F.session, user }); return { "sb-supabase-auth-token": token, "sb-supabase.local-auth-token": token }; };
const YES = { user_metadata: { ai_consent: { v: 1, at: "2026-12-01T00:00:00Z" } } };
const walked = JSON.stringify({ answers: { name: "Sam", ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some" }, step: 14, done: true, start: "easy", synced: false, walk: 4 });
const KEPT = { ...F.reps.at(-1), ...{ id: "s-kept", client_id: "s-kept", lesson_id: "lesson:the-landing:2", transcript: F.analyzeBody.transcript, words: F.analyzeBody.words, fillers: F.analyzeBody.metrics.fillers, pauses: F.analyzeBody.metrics.pauses, audio_path: null } };

/** a key hears nothing for its first third of a second (components/press/still.ts) */
const touch = async (el, ms = 0) => { await el.waitFor({ timeout: 25_000 }); await sleep(500 + ms); await el.click({ timeout: 8000 }); };
const press = (selector, ms = 0) => (page) => touch(page.locator(selector).first(), ms);
/** by what it is called, which is not always what it says */
const named = (name) => (page) => touch(page.getByRole("button", { name }).first());
/** A day of theirs in the Log that opens. On the first of a month there may be none in it yet, and then it is in the one before, where a person would go for it. */
const aDay = async (page) => {
  const day = page.locator("button.log-day[data-spoken]:not([data-shut])").first(), before = page.getByRole("button", { name: "Previous month" });
  await day.or(before).first().waitFor({ timeout: 25_000 });
  if (!(await day.count())) await touch(before);
  await touch(day);
};
const START = "[data-record=start]", STOP = "[data-record=stop]";
const talk = async (page, ms) => { for (let k = 0; k < 9 && !(await page.$(STOP)); k++) { await page.evaluate((s) => document.querySelector(s)?.click(), START); await sleep(900); } await sleep(ms); };
/** a recording made, stopped and scored, with its key up */
const scored = async (page) => { await page.waitForSelector(START, { timeout: 25_000 }); await talk(page, 2600); await page.evaluate((s) => document.querySelector(s).click(), STOP); await page.waitForSelector("[data-results]", { timeout: 30_000 }); };
const whole = async (page) => { await page.mouse.click(200, 14); await page.waitForFunction(() => { const k = document.querySelector(".flow .shelf .key"); return k && k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 15_000 }); await sleep(700); };
/* one of the few he has something better for (components/result/Words.tsx) */
const WORD = ".words [data-better]";
/* in place of whichever word it is asked about */
const words = (context) => context.route("**/api/words", (r) => r.fulfill(F.json({ v: 2, verdict: "swap", replaces: r.request().postDataJSON().word, alternatives: ["slip", "trap", "wrong turn"], note: "", source: "model" })));
const analysed = (body = F.analyzeBody) => (context) => context.route("**/api/analyze", async (r) => { await sleep(400); await r.fulfill(F.json({ ...body, repId: "rep-live" })); });
const asksForAYes = (context) => context.route("**/api/ai-consent*", (r) => r.fulfill(F.json({ required: true, consent: false, version: 1 })));


/** One row a sheet: the file that draws it, where it is opened from, what makes it so, and what a finger does. `by` opens itself, so there is nothing to give the keyboard back to. */
export const DOORS = {
  /* by its address, which every link back to it is: what is in the row under the record is not always the lessons */
  "lessons": { file: "components/lessons/LessonsSheet.tsx", at: "/?lessons", rows: () => F.lifeRows(12), by: true, go: () => {} },
  "log-day": { file: "components/log/LogCalendar.tsx", at: "/history?view=daily", go: aDay },
  "gold": { file: "components/home/ShelfSheet.tsx", at: "/", rows: () => F.lifeRows(82), go: async (page) => { await page.locator("button.rc-gold").waitFor({ timeout: 25_000 }); await sleep(500); await page.evaluate(() => { const b = document.querySelector("button.rc-gold"); b.focus(); b.click(); }); } },
  "consent": { file: "components/AiConsentGate.tsx", at: "/", seed: waiting, context: asksForAYes, set: F.UNASKED, rows: () => F.lifeRows(12), go: press("[data-row=waiting]", 1500) },
  "every-number": { file: "components/result/Every.tsx", at: "/rep?lesson=the-cold-open&q=1", context: analysed(), go: async (page) => { await scored(page); await whole(page); await press("[data-glance-door]")(page); } },
  "word-in-every-number": { file: "components/WordSheet.tsx", at: "/rep?lesson=the-cold-open&q=1", context: async (c) => { await analysed()(c); await words(c); }, over: 2, go: async (page) => { await DOORS["every-number"].go(page); await sleep(900); await page.locator(`[data-look=every-number] ${WORD}`).first().scrollIntoViewIfNeeded(); await press(`[data-look=every-number] ${WORD}`)(page); } },
  "word-in-a-stored-one": { file: "components/WordSheet.tsx", at: "/rep/s-kept", extra: () => [KEPT], context: words, go: async (page) => { await page.locator(WORD).first().scrollIntoViewIfNeeded({ timeout: 25_000 }); await press(WORD)(page); } },
  "support": { file: "components/SupportSheet.tsx", at: "/rep?lesson=the-cold-open&q=1", context: analysed({ ...F.analyzeBody, transcript: "Some days I want to kill myself and I do not know who to tell about it, so I talk to my phone in the car instead and then I go in." }), by: true, go: scored },
  "leave": { file: "components/rep/LeaveSheet.tsx", at: "/rep?lesson=the-cold-open&q=1", go: async (page) => { await page.waitForSelector(START, { timeout: 25_000 }); await talk(page, 5200); await press('main button[aria-label="Leave"]')(page); } },
  /* a recording only this screen has, and nowhere to send it: every way off it asks first */
  "let-it-go": { file: "components/rep/Kept.tsx", at: "/rep?lesson=the-cold-open&q=1", context: async (c) => { await c.route("**/api/analyze", (r) => r.abort("internetdisconnected")); await c.addInitScript(() => Object.defineProperty(IDBFactory.prototype, "open", { value: () => { throw new DOMException("refused", "UnknownError"); }, configurable: true })); }, go: async (page) => { await page.waitForSelector(START, { timeout: 25_000 }); await talk(page, 5200); await page.context().setOffline(true); await page.evaluate((s) => document.querySelector(s).click(), STOP); await press("[data-take-links]")(page); } },
  "let-it-go-in-the-wait": { file: "components/rep/Reading.tsx", at: "/rep?lesson=the-cold-open&q=1", context: async (c) => { await c.route("**/api/analyze", () => {}); await c.addInitScript(() => Object.defineProperty(IDBFactory.prototype, "open", { value: () => { throw new DOMException("refused", "UnknownError"); }, configurable: true })); }, go: async (page) => { await page.waitForSelector(START, { timeout: 25_000 }); await talk(page, 5200); await page.evaluate((s) => document.querySelector(s).click(), STOP); await page.waitForSelector("[data-scoring-wait]", { timeout: 25_000 }); await sleep(900); await page.locator("[data-scoring-wait] button[aria-label], main button[aria-label^=Back], main button[aria-label^=Go]").first().click(); } },
  "report": { file: "components/AiReport.tsx", at: "/rep/s-kept", extra: () => [KEPT], go: async (page) => { await page.locator("[data-ai-report]").first().scrollIntoViewIfNeeded({ timeout: 25_000 }); await press("[data-ai-report]")(page); } },
  "delete-one": { file: "app/rep/[id]/page.tsx", at: "/rep/s-kept", extra: () => [KEPT], go: async (page) => { await page.locator("[data-delete]").scrollIntoViewIfNeeded({ timeout: 25_000 }); await press("[data-delete] button")(page); } },
  "level": { file: "components/rep/LevelKey.tsx", at: "/rep?game=qa&level=2", games: true, go: press("main [data-level]") },
  "topic": { file: "components/games/TopicSheet.tsx", at: "/boss", plan: "code", go: named("Pick a topic") },
  /* Premium's: a browser has nothing for sale while Checkout is shut, so its sheet is opened there on the two things it says all the same, a code and that it is theirs */
  "free-plan": { file: "components/premium/FreeSheet.tsx", at: "/settings", go: press("[data-look=settings-plan]") },
  "cancel-premium": { file: "app/settings/plan/page.tsx", at: "/settings/plan", plan: "active3", go: named("Cancel Premium") },
  "code": { file: "components/premium/Code.tsx", at: "/settings/help", go: press("[data-look=premium-code-door]") },
  /* its own bench: the one sheet that comes late today is Premium's, and in a browser nothing is for sale */
  "never-came": { file: "components/ui/Late.tsx", at: "/workbench/wrong?of=never", go: press("main .key") },
  "youre-in": { file: "components/premium/YoureIn.tsx", at: "/you?checkout=done", plan: "month1", by: true, go: () => {} },
  "price-dropped": { file: "components/premium/Moments.tsx", at: "/you", plan: "drop4", set: { "ethos.ladder.seen": "3" }, by: true, go: () => {} },
  "plan": { file: "components/premium/ManageSheet.tsx", at: "/you", plan: "active3", go: press("[data-look=plan-row]") },
  "have": { file: "components/premium/YoureIn.tsx", at: "/you", plan: "code", go: press("[data-look=premium-explore]") },
  "name": { file: "components/you/Who.tsx", at: "/you", go: press("[data-look=you-name]") },
  "picture": { file: "components/picture/PictureChoices.tsx", at: "/you", go: press("[data-look=avatar]") },
  "skill": { file: "components/you/Five.tsx", at: "/you", go: press("[data-skill=pause]") },
  "earned": { file: "components/you/Earned.tsx", at: "/you", go: async (page) => { await page.locator("[data-badge]").first().scrollIntoViewIfNeeded({ timeout: 25_000 }); await press("[data-badge]")(page); } },
  "all-earned": { file: "components/you/Earned.tsx", at: "/you", go: async (page) => { await page.locator("[data-look=you-all]").scrollIntoViewIfNeeded({ timeout: 25_000 }); await press("[data-look=you-all]")(page); } },
  "your-tail": { file: "components/demos/TailSheet.tsx", at: "/you", go: press("[data-look=you-tail]") },
  "phrase": { file: "components/say/SwapSheet.tsx", at: "/say", say: true, go: press("[data-say-list] button.go-row") },
  "held": { file: "components/log/Held.tsx", at: "/history?view=daily", seed: waiting, rows: () => F.lifeRows(12), go: press("[data-log-waiting] .on-its-way-press") },
  "keep-it": { file: "components/account/KeepIt.tsx", at: "/welcome/name?next=%2F", rows: () => F.lifeRows(1), set: { ...signedInAs(nobody), "ethos.onboarding": walked, "ethos.first.scored": "2026-12-01T00:00:00Z" }, go: press(".flow .shelf .key", 700) },
  "withdraw": { file: "app/settings/data/page.tsx", at: "/settings/data", set: signedInAs({ ...F.session.user, ...YES }), user: YES, go: named("Stop sending your recordings to OpenAI and Anthropic") },
  "wipe": { file: "app/settings/data/page.tsx", at: "/settings/data", go: press("[data-look=settings-wipe]") },
  "delete": { file: "components/settings/Leaving.tsx", at: "/settings/account", go: press("[data-look=settings-delete]") },
  "everywhere": { file: "components/settings/Leaving.tsx", at: "/settings/account", go: named("Sign out everywhere") },
  "guest-out": { file: "components/settings/Leaving.tsx", at: "/settings/account", set: signedInAs(guest), user: guest, go: press("[data-look=settings-guest-out]") },
  "was-this-you": { file: "components/auth/FromBefore.tsx", at: "/", set: { "ethos.bring": JSON.stringify([{ id: "guest-before", access: "a", refresh: "r", to: F.session.user.id, sure: false }]) }, by: true, go: () => {} },
  "stop-testing": { file: "app/tester/page.tsx", at: "/tester?from=settings", tester: true, set: { "ethos.tester": "1" }, go: named("Stop testing") },
  "search": { file: "components/CommandSheet.tsx", at: "/", desk: true, go: async (page) => { await page.locator("nav.tabs").waitFor(); await sleep(900); await page.keyboard.press("ControlOrMeta+k"); } },
};

/** Somebody at one of these doors, with it open. `look` is what a phone is like. */
export async function through(browser, name, look = {}) {
  const d = DOORS[name];
  F.repsMode.rows = d.rows?.() ?? null; F.extraReps.length = 0; F.extraReps.push(...(d.extra?.() ?? []));
  F.testerMode.tester = !!d.tester; F.gamesMode.on = !!d.games; Object.assign(F.sayMode, { on: !!d.say, dry: false, empty: false });
  F.savedWordsMode.rows = d.say ? F.SAY_SAVED.map((r) => ({ ...r })) : [];
  const got = await phone(browser, { ...look, desk: !!d.desk || look.w >= 900, ...(d.desk && !(look.w >= 900) ? { w: 1180, h: 800 } : null), set: d.set ?? {} });
  const { context, page } = got;
  if (d.plan) F.resetPlan(d.plan);
  if (d.user) await context.route("http://supabase.local/auth/v1/user*", (r) => (r.request().method() === "GET" ? r.fulfill(F.json({ ...F.session.user, ...d.user })) : r.fallback()));
  await d.context?.(context);
  if (d.clock) await page.clock.install({ time: d.clock() });
  if (d.seed) await seeded(page, d.seed);
  await open(page, d.at, []);
  await awake(page);
  await d.go(page, context);
  await page.waitForFunction((n) => document.querySelectorAll("[role=dialog] .sheet-panel").length >= n, d.over ?? 1, { timeout: 25_000 });
  await sleep(1100);
  return got;
}

/** The top one, and all that is behind it. */
const read = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll(".sheet-scrim")]; const scrim = all.at(-1); const panel = scrim.querySelector(".sheet-panel");
  const box = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
  const dim = getComputedStyle(scrim, "::before");
  const lies = (x, y) => scrim.contains(document.elementFromPoint(x, y));
  const p = panel.getBoundingClientRect();
  return {
    name: scrim.getAttribute("aria-label"), many: all.length, window: [0, 0, innerWidth, innerHeight], scrim: box(scrim), panel: box(panel),
    dim: Number(dim.backgroundColor.match(/[\d.]+/g)?.[3] ?? 0) * Number(dim.opacity),
    corners: lies(2, 2) && lies(innerWidth - 2, 2) && lies(2, innerHeight - 2) && lies(innerWidth - 2, innerHeight - 2) && lies(innerWidth / 2, Math.max(1, p.top - 3)),
    stands: innerWidth < 900 ? p.top >= -0.5 && Math.abs(p.bottom - innerHeight) < 1.5 && p.left >= -0.5 && p.right <= innerWidth + 0.5 : p.top >= 23.5 && innerHeight - p.bottom >= 23.5 && Math.abs(p.left - (innerWidth - p.right)) < 1.5 && (Math.abs(p.top - (innerHeight - p.bottom)) < 1.5 /* or it is the search, which hangs from one place, so its field stays put as the list under it gets shorter */ || (!!document.querySelector("[role='dialog'] [role='combobox']") && Math.abs(p.top - innerHeight * 0.14) < 3)),
    cut: getComputedStyle(panel).overflowY === "visible" ? 0 : panel.scrollHeight - panel.clientHeight,
    parent: scrim.parentElement.tagName, reach: [...document.body.children].filter((el) => el !== scrim && !el.hasAttribute("inert") && !/^(SCRIPT|STYLE|NEXTJS-PORTAL|LINK|TEMPLATE)$/.test(el.tagName) && el.querySelector("a[href],button,input")).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)}`),
    on: panel.contains(document.activeElement),
  };
});

async function check(browser, name, look, dir, ok) {
  const d = DOORS[name];
  const { context, page, said } = await through(browser, name, look);
  const s = await read(page);
  const at = `${name}${look.w && !d.desk ? ` ${look.w}x${look.h}` : ""}`;
  if (dir) await page.screenshot({ path: `${dir}sheet-${name}-${look.w}x${look.h}-${look.theme}.png` });
  ok(`${at}: the dim is the window`, String(s.scrim) === String(s.window) && s.dim >= 0.35 && s.corners, `"${s.name}" ${s.scrim} in ${s.window}, dim ${s.dim}, corners ${s.corners}`);
  ok(`${at}: it stands ${s.window[2] < 900 ? "on the bottom edge, inside the phone" : "in the middle of the window, with room round it"}`, s.stands, `${s.panel} in ${s.window}`);
  ok(`${at}: all of it can be got to`, s.cut <= 1, `the last ${s.cut}px of it are cut off`);
  ok(`${at}: it is in the body, and what is behind it is out of reach`, s.parent === "BODY" && !s.reach.length, `in ${s.parent}; still in reach: ${s.reach.join(", ") || "nothing"}`);
  ok(`${at}: the keyboard is in it`, s.on);
  /* one Escape is one sheet, and the one under it can be used again */
  for (let left = s.many - 1; left >= 0; left--) {
    await page.keyboard.press("Escape");
    const gone = await page.waitForFunction((n) => document.querySelectorAll(".sheet-scrim").length <= n, left, { timeout: 3000 }).then(() => true, () => false);
    await sleep(250);
    const now = await page.evaluate(() => {
      const top = [...document.querySelectorAll(".sheet-scrim")].at(-1) ?? null; const e = document.activeElement; const on = e && e !== document.body ? (e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 40) || e.tagName : null;
      return { sheets: document.querySelectorAll(".sheet-scrim").length, inert: document.querySelectorAll("body > [inert]").length, top: !top?.hasAttribute("inert"), locked: document.body.style.overflow === "hidden", on, inTop: !top || top.contains(e) };
    });
    ok(`${at}: Escape puts ${left ? "only the top one" : "it"} away`, gone && now.sheets === left, JSON.stringify(now));
    ok(`${at}: and what is under it is as it was`, left ? now.top && now.inTop && now.locked : !now.inert && !now.locked, JSON.stringify(now));
    if (!d.by && !d.desk) ok(`${at}: with the keyboard back on what opened it`, !!now.on, JSON.stringify(now));
  }
  const threw = quietly(said).filter((x) => /THREW|SAID/.test(x));
  if (threw.length) ok(`${at}: nothing thrown`, false, threw[0]);
  await context.close();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv.splice(i, 2)[1]; };
  const SIZES = flag("size", "393x852").split(",").map((s) => s.split("x").map(Number)); const THEMES = flag("theme", "light").split(",");
  const dir = flag("dir", "").replace(/\/?$/, (m, at, all) => (all ? "/" : ""));
  if (argv.includes("--list")) { console.log(Object.keys(DOORS).join(" ")); process.exit(0); }
  if (dir) mkdirSync(dir, { recursive: true });
  const { chromium } = await playwright();
  let browser = await chromium.launch(LAUNCH);
  let passed = 0, failed = 0;
  for (const [w, h] of SIZES) for (const theme of THEMES) for (const name of Object.keys(DOORS).filter((n) => !argv.length || argv.some((a) => n.startsWith(a)))) {
    /* a dev server that is building something else is not the app's doing: it is opened again */
    for (let go = 0; ; go++) {
      const heard = [];
      let stuck = null;
      if (!browser.isConnected()) browser = await chromium.launch(LAUNCH);
      try { await check(browser, name, { w, h, theme }, dir, (what, pass, detail = "") => heard.push([what, pass, detail])); } catch (e) { stuck = e.message.split("\n")[0]; for (const c of browser.contexts()) await c.close().catch(() => {}); }
      if (stuck && go < 2) { console.log(`...   ${name}, again: ${stuck.slice(0, 120)}`); await sleep(3000); continue; }
      if (stuck) heard.push([`${name} ${w}x${h}: got there`, false, stuck]);
      for (const [what, pass, detail] of heard) { if (pass) passed++; else { failed++; console.log(`FAIL  ${what}  (${String(detail).slice(0, 260)})`); } }
      if (heard.every(([, pass]) => pass)) console.log(`PASS  ${name} ${w}x${h} ${theme}`);
      break;
    }
  }
  await browser.close();
  console.log(`\n${passed}/${passed + failed} passed`);
  process.exit(failed ? 1 : 0);
}
