/**
 * Every page of the app, who is at the door of each, every screen after a recording and every
 * sheet, for a check that walks through all of it (scripts/check-targets.mjs, check-type.mjs).
 *
 *   await everyPage(browser, { widths: [390, 320], only }, async (page, at) => { ... });
 *   await everyStep(browser, { widths: [390, 320] }, async (page, at) => { ... });
 *   await everySheet(browser, { widths: [320] }, async (page, at, why) => { ... });
 *
 * `page` is null where it never came up. A page is opened once and looked at in each width.
 * `forgotten()` names a page in app/ that is not here, so a new one is not left out by nobody
 * noticing; lib/every-sheet.test.ts does that for the sheets.
 */
import { readdirSync } from "node:fs";
import { DOORS, through } from "./check-every-sheet.mjs";
import * as F from "./look-fixtures.mjs";
import { open, phone, sleep, wake } from "./phone.mjs";

const WALKED = JSON.stringify({ answers: { name: "Sam", ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some" }, step: 14, done: true, start: "easy", synced: false, walk: 4 });
const out = { guest: true };
/** Where it is, and what the phone that opens it is like: `one` is somebody with one recording and no account. */
export const PAGES = [
  ["/"], ["/lessons"], ["/lessons/the-cold-open"], ["/practice/pause"], ["/games"], ["/boss"], ["/hostile"], ["/interview"], ["/upload"], ["/calibrate"], ["/history"], ["/history?view=games", { games: true }], ["/rep/rep-22"], ["/rep?lesson=the-cold-open&q=1"], ["/rep?game=qa&level=2", { games: true }],
  ["/you"], ["/you?paywall=1"], ["/shop"], ["/say", { say: true }], ["/say/test", { say: true }],
  ["/settings"], ["/settings/practice/goal"], ["/settings/practice/daily"], ["/settings/practice/focus"], ["/settings/notifications"], ["/settings/appearance"], ["/settings/account"], ["/settings/account/email"], ["/settings/account/password"], ["/settings/plan"], ["/settings/data"], ["/settings/data/stored"], ["/settings/help"],
  ["/tester"], ["/about", out], ["/privacy", out], ["/terms", out], ["/signin", out], ["/signup", out], ["/auth/forgot", out], ["/auth/reset", out], ["/auth/callback", out], ["/welcome", { fresh: true }],
  ["/welcome/name?next=%2F", { one: true, set: { "ethos.first.scored": "2026-12-01T00:00:00Z", "ethos.onboarding": WALKED } }], ["/no-such-page"],
];
/** What only sends them on to one of those, the owner's own page, and the one the phone keeps for when there is no network. The benches are nobody's: a 404 in the app. */
const ELSEWHERE = ["/path", "/words", "/lesson/x", "/settings/practice", "/settings/profile", "/settings/profile/goal", "/settings/accessibility", "/active", "/offline"];

export function forgotten() {
  const app = new URL("../app/", import.meta.url), found = readdirSync(app, { recursive: true }).filter((f) => /(^|\/)page\.tsx$/.test(f) && !f.startsWith("workbench/"));
  const shape = (p) => new RegExp(`^/${p.replace(/\([^)]*\)\//g, "").replace(/\/?page\.tsx$/, "").replace(/\[[^\]]+\]/g, "[^/]+")}$`);
  const here = [...PAGES.map(([p]) => p.split("?")[0]), ...ELSEWHERE];
  return found.filter((f) => !here.some((p) => shape(f).test(p)));
}

export const sized = async (page, w) => { await page.setViewportSize({ width: w, height: w < 350 ? 568 : 844 }); await sleep(900); };
const SMALL = { h: 844, scale: 1, insets: false };

export async function everyPage(browser, { widths, only = [] }, look) {
  for (const [path, { one, games, say, ...who } = {}] of PAGES.filter(([p]) => !only.length || only.includes(p))) {
    F.repsMode.rows = one ? F.lifeRows(1) : null; F.gamesMode.on = !!games; F.session.user.is_anonymous = !!one;
    Object.assign(F.sayMode, { on: !!say, dry: false, empty: false }); F.savedWordsMode.rows = (say ? F.SAY_SAVED : F.SAVED_ROWS).map((r) => ({ ...r }));
    const { context, page, said } = await phone(browser, { w: widths[0], ...SMALL, ...who });
    /* the page that is meant not to exist is what `wake` takes for one that never came */
    const up = path === "/no-such-page" ? await open(page, path, said).then(() => sleep(1500)).then(() => true, () => false) : await wake(page, path, said);
    for (const w of up ? widths : []) { await sized(page, w); await look(page, `${path} at ${w}`); }
    if (!up) await look(null, path);
    await context.close();
  }
  F.repsMode.rows = null; F.gamesMode.on = F.sayMode.on = false; F.session.user.is_anonymous = false;
}

const step = (page) => page.evaluate(() => document.querySelector("[data-results]")?.dataset.step ?? null);
/** A recording made, and each screen from Record to the last before Today. */
export async function everyStep(browser, { widths }, look) {
  const { context, page, said } = await phone(browser, { w: widths[0], ...SMALL });
  await wake(page, "/rep?lesson=the-cold-open&q=1", said, "[data-record=start]");
  for (let k = 0; k < 9 && !(await page.$("[data-record=stop]")); k++) { await page.evaluate(() => document.querySelector("[data-record=start]")?.click()); await sleep(900); }
  await sleep(2000);
  for (const w of widths) { await sized(page, w); await look(page, `while recording, at ${w}`); }
  await page.evaluate(() => document.querySelector("[data-record=stop]").click());
  await page.waitForSelector("[data-results]", { timeout: 30_000 });
  const keys = page.locator("[data-results] .shelf .key"), seen = [];
  for (let was = await step(page); was && seen.length < 9; ) {
    seen.push(was);
    /* a tap brings all of it, and the way on is the last to come */
    await sleep(700); await page.mouse.click(160, 14);
    await page.waitForFunction(() => { const k = document.querySelector("[data-results] .shelf .key"); return k && k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 25_000 });
    for (const w of widths) { await sized(page, w); await look(page, `after a recording, ${was} at ${w}`); }
    await keys.nth(await keys.evaluateAll((ks) => Math.max(0, ks.findIndex((k) => /^(Done for|Not now|Later|Skip)/.test(k.innerText.trim()))))).click();
    const now = was;
    for (let j = 0; j < 60 && (was = await step(page)) === now; j++) await sleep(150);
    if (was === now) throw new Error(`could not go on from ${now}`);
  }
  await context.close();
  return seen;
}

/** `within` a sheet is all that can be reached while it is up. */
export const SHEET = ".sheet-scrim";
export async function everySheet(browser, { widths, only = [] }, look) {
  for (const name of Object.keys(DOORS).filter((n) => !only.length || only.includes(n))) for (const w of DOORS[name].desk ? [undefined] : widths) {
    const at = `the sheet “${name}”${w ? ` at ${w}` : ""}`;
    try {
      const { context, page } = await through(browser, name, { ...SMALL, w, h: w < 350 ? 568 : 844 });
      await look(page, at);
      await context.close();
    } catch (e) { await look(null, at, e.message.split("\n")[0]); for (const c of browser.contexts()) await c.close().catch(() => {}); }
  }
}
