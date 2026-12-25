/**
 * Who is asked about a reminder, and who is not (components/rep/ReminderAsk.tsx,
 * lib/reminder-ask.ts, #430). Somebody makes the day's first scored recording, reads
 * their results and presses on, on every kind of phone there is.
 *
 *   npx next dev -p 3123      (as scripts/peek.mjs says)
 *   node scripts/check-reminder-ask.mjs                 all of it, about five minutes
 *   node scripts/check-reminder-ask.mjs saved app       some of it
 *   node scripts/check-reminder-ask.mjs --list
 *
 * They are asked only where it could ring: never where it is on already, where they
 * turned it off, where the phone refuses it, inside another app's browser, twice in a
 * day, or in the iPhone app, whose reminder is the phone's own. It is the last thing
 * and the only thing asked. It offers the hour they chose, or the one they have just
 * spoken at, and the hour on the key is the one that is saved, once.
 *
 * The phone's notifications, its prompt and the server are stood in for (phone.mjs
 * `browserRings`): nothing is subscribed and nothing is sent. What it looks like is
 * scripts/look-results.mjs, and Settings' own page is scripts/look-settings.mjs; a
 * scene that gets stuck leaves a picture in --dir (/tmp/check-reminder-ask).
 */
import { mkdirSync } from "node:fs";
import { UA as APP, withStore } from "./app-store-stub.mjs";
import * as F from "./look-fixtures.mjs";
import { INSTAGRAM, IPHONE, LAUNCH, browserRings, phone, playwright, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const DIR = String(flag("dir", "/tmp/check-reminder-ask")).replace(/\/?$/, "/"), LIST = !!flag("list", false);
const HOME = { perm: "default", answer: "granted", home: true };

/**
 * rings  the phone's notifications (phone.mjs `browserRings`); app, in the iPhone app; inside, in Instagram's browser
 * set    what this phone keeps; post, how /api/push answers; tester, a friend testing the scores
 * press  the key is pressed once they are asked; saved, that hour reaches the server; says, what has to be on the screen
 * leave  Not now is pressed, once or twice in one double tap, and how many refusals this phone keeps: they are gone, whatever was going on
 * after  the screens that come first; none, that they are never asked
 */
const SCENES = {
  "ask": { rings: HOME, says: /Only on a day you haven.t talked yet/ },
  "chosen": { rings: { ...HOME, hour: 21 }, hour: 21, says: /remind you once a day.*9 pm Change/ } /* and not "9 to 11 pm": from 10 it is quiet */,
  "saved": { rings: { ...HOME, hour: 18 }, hour: 18, press: true, saved: true, says: /That.s set.*Tomorrow, 6 to 8 pm/ },
  "saving": { rings: HOME, post: "hang", press: true, busy: true, says: /Only on a day/, leave: { taps: 1, refusals: 0 } },
  /* the bell in Chrome's address bar, never answered */
  "bell": { rings: { ...HOME, answer: "hang" }, press: true, says: /Only on a day/, leave: { taps: 1, refusals: 0 } },
  "not-now": { rings: HOME, says: /Only on a day/, leave: { taps: 1, refusals: 1 } },
  "twice": { rings: HOME, says: /Only on a day/, leave: { taps: 2, refusals: 1 } },
  "unsaved": { rings: HOME, post: 502, press: true, says: /didn.t save.*Try again/ },
  "denied": { rings: { ...HOME, answer: "denied" }, press: true, says: /Notifications are off/ },
  /* they closed the phone's prompt without an answer: it stays, and can be pressed again */
  "dismissed": { rings: { ...HOME, answer: "default" }, press: true, says: /Only on a day/ },
  /* a friend testing the scores answers their two questions first, one to a screen */
  "tester": { rings: HOME, tester: true, says: /Only on a day/, after: ["felt", "score", "match"] },

  /* an iPhone's Safari has no notifications until Ethos is on the Home Screen, so nothing there could ring */
  "tab": { rings: { tab: true }, none: true },
  "on-already": { rings: { perm: "granted", home: true, hour: 18, held: true }, none: true },
  "refused": { rings: { perm: "denied", home: true }, none: true },
  "turned-off": { rings: HOME, set: { "ethos.reminder.off": "1" }, none: true },
  "asked-today": { rings: HOME, asked: true, none: true },
  "instagram": { rings: { tab: true }, inside: true, none: true },
  "app": { app: true, none: true },
};
if (LIST) { console.log(Object.keys(SCENES).join("\n")); process.exit(0); }
const wanted = argv.length ? Object.keys(SCENES).filter((n) => argv.includes(n)) : Object.keys(SCENES);
if (!wanted.length) { console.log(`no scene called ${argv.join(" ")}`); process.exit(1); }

mkdirSync(DIR, { recursive: true });
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0, held = 0;
const ok = (what, good, detail = "") => { if (good) held++; else bad++; console.log(`${good ? "PASS" : "FAIL"}  ${what}${detail ? `  (${detail})` : ""}`); };
const RECORD = 'main button[data-record="start"]:not([aria-disabled])', STOP = 'main button[data-record="stop"]';

/** What is asked on the way out, of which there is never more than one (lib/result-steps.ts ASKS). */
const ASKS = ["reminder", "name", "save", "since"];

/** Every screen on the way out, pressing on through each, to the one thing asked or to home. */
async function onward(page) {
  const seen = [];
  await page.waitForSelector("main[data-results]", { timeout: 40000 });
  for (const until = Date.now() + 60000; Date.now() < until; await sleep(450)) {
    /* read and pressed in one go: the way on from a screen can change while it is up, as the record comes in */
    const step = await page.evaluate((asks) => {
      if (!location.pathname.startsWith("/rep")) return "home";
      const f = document.querySelector("main[data-results]");
      if (!f) return document.querySelector("main button[data-record]") ? "recorder" : null;
      if (f.hasAttribute("data-going")) return null;
      const step = f.dataset.step;
      if (asks.includes(step)) return step;
      const answers = f.querySelectorAll("[role=radio]");
      if (answers.length && !f.querySelector('[role=radio][aria-checked="true"]')) { answers[1].click(); return step; }
      /* where the last key is another recording, the quiet one under it is the way out */
      ([...f.querySelectorAll(".shelf [data-quiet-action]")].find((k) => /^(Done for|Not now)/.test(k.innerText.trim())) ?? f.querySelector('.shelf .key:is([data-tone="go"], [data-tone="royal"]):not([aria-disabled])'))?.click();
      return step;
    }, ASKS).catch(() => null);
    if (step === "recorder") throw new Error("reloaded");
    if (step && step !== seen.at(-1)) seen.push(step);
    if (step === "home" || ASKS.includes(step)) return seen;
  }
  throw new Error(`still at ${seen.join(", ")}`);
}

/** One phone, from Record to the last thing it is asked. True when the dev server reloaded the page under it (somebody saved a file), which says nothing about the app. */
async function run(name, again) {
  const s = SCENES[name], posted = [];
  const { context, page, said } = await phone(browser, { ua: s.app ? APP : s.inside ? INSTAGRAM : IPHONE, set: { ...s.set, ...(s.tester ? { "ethos.tester": "1" } : null) } });
  F.resetPlan("free");
  F.testerMode.tester = !!s.tester;
  await context.route("**/api/push", (r) => {
    if (r.request().method() === "POST") { posted.push(r.request().postDataJSON()); if (s.post === "hang") return undefined; if (s.post) return r.fulfill(F.json({ error: "The subscription didn’t save. Try again." }, s.post)); }
    return r.fulfill(F.json({ ok: true }));
  });
  await context.route("**/api/tester/collect", F.collectRoute);
  if (s.app) await withStore(context, { storefront: "AU", notify: "default" });
  if (s.rings) await context.addInitScript(browserRings, s.rings);
  /* one that was asked after an earlier recording today: that day is spent, whatever they said */
  if (s.asked) await context.addInitScript(() => { const d = new Date(); localStorage.setItem("ethos.reminder.asked", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`); });
  try {
    if (!(await wake(page, "/rep?lesson=the-cold-open&q=1", said, RECORD))) throw new Error("the recorder never woke up");
    await sleep(700);
    const spoke = await page.evaluate(() => new Date().getHours());
    await page.click(RECORD);
    await page.waitForSelector(STOP, { timeout: 30000 });
    await sleep(2600);
    await page.click(STOP);
    const seen = await onward(page), asked = seen.at(-1) === "reminder";
    if (s.none) ok(`${name}: they are never asked`, !asked, seen.join(", "));
    else {
      ok(`${name}: they are asked, last and alone`, asked && (s.after ?? []).every((x, i) => seen[i] === x), seen.join(", "));
      const wheel = page.locator("[data-reminder-hour]");
      if (asked && (await wheel.count())) {
        const hour = Number(await wheel.inputValue()), hours = await wheel.locator("option").evaluateAll((o) => o.map((x) => Number(x.value)));
        /* spoken at an hour that is quiet, it is the nearest that is not */
        ok(`${name}: it offers ${s.hour ? "the hour they chose" : "the hour they have just spoken at"}`, s.hour ? hour === s.hour : hours.includes(spoke) ? hour === spoke : hours.includes(hour), `${hour}, spoke at ${spoke}`);
      }
      if (asked) {
        await sleep(900);
        if (s.press) { await page.locator("[data-reminder-remind]").click(); await sleep(1200); }
        if (s.saved) ok(`${name}: that hour is what is saved, once`, posted.length === 1 && posted[0]?.reminderHour === s.hour, JSON.stringify(posted.map((p) => p?.reminderHour)));
        if (s.busy) ok(`${name}: the key waits, and is not pressed twice`, (await page.locator("[data-reminder-remind][aria-busy=true]").count()) === 1 && posted.length === 1);
        const words = (await page.locator("main").innerText()).replace(/\s+/g, " ");
        ok(`${name}: it says what it should`, s.says.test(words), s.says.test(words) ? "" : words.slice(0, 220));
        const orange = await page.locator('main .key:is([data-tone="go"], :not([data-tone]))').count();
        ok(`${name}: one orange key`, orange === 1, String(orange));
        if (s.leave) {
          const later = page.locator("main .key", { hasText: "Not now" });
          await (s.leave.taps === 2 ? later.dblclick({ delay: 40, timeout: 4000 }) : later.click({ timeout: 4000 })).catch(() => {});
          const home = await page.waitForFunction(() => !location.pathname.startsWith("/rep"), null, { timeout: 25000 }).then(() => true, () => false);
          const kept = JSON.parse((await page.evaluate(() => localStorage.getItem("ethos.reminder.notnow"))) ?? "null");
          ok(`${name}: Not now goes on, ${s.leave.refusals ? "and is one refusal" : "and refuses nothing"}`, home && (kept?.count ?? 0) + (kept?.rests ?? 0) === s.leave.refusals && !kept?.until, `${home ? "home" : "still there"}, ${JSON.stringify(kept)}`);
        }
      }
    }
  } catch (e) {
    const why = String(e.message ?? e).split("\n")[0];
    if (why === "reloaded" && again) return true;
    const file = `${DIR}${name}-stuck.png`;
    await page.screenshot({ path: file }).catch(() => {});
    ok(`${name}: it got there`, false, `${why}. ${file}`);
  } finally { await context.close(); }
  for (const line of new Set(said)) if (/^THREW/.test(line) && !/Invalid or unexpected token|Access is denied for this document/.test(line)) ok(`${name}: the page threw nothing`, false, line);
  return false;
}

for (const name of wanted) for (let go = 3; go > 0 && (await run(name, go > 1)); go--);
await browser.close();
console.log(`\n${held}/${held + bad} passed`);
process.exitCode = bad ? 1 : 0;
