/**
 * One lesson and one skill, in every state they have, as pictures side by side:
 * app/lessons/[id] (the lesson, its three practices on a record of their own) and
 * app/practice/[trait] (a skill, told: what it is, the same thing said two ways, how,
 * and the number it comes back with).
 *
 *   npx next dev -p 3123      (as for scripts/peek.mjs)
 *   node scripts/look-lessons.mjs                          all of it, light, 393x852
 *   node scripts/look-lessons.mjs lesson                   what starts with a name
 *   node scripts/look-lessons.mjs skill-pace after-first --theme light,dark --size 320x568,430x932
 *
 * Pictures and one sheet of them all: --dir (default /tmp/look-lessons/).
 * What a lesson does, and what is filed: scripts/check-lessons.mjs.
 */
import { mkdirSync } from "node:fs";
import * as F from "./look-fixtures.mjs";
import { BASE, LAUNCH, phone, playwright, sheet, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(`--${name}`); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const DIR = String(flag("dir", "/tmp/look-lessons/")).replace(/\/?$/, "/");
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light")).split(",");
mkdirSync(DIR, { recursive: true });

const KEY = ".shelf .key[data-tone='go']";
const go = (page, path, ready) => wake(page, path, [], ready);
/** To a page that is meant to be caught reading. `go` waits for every bone to have gone, and by then the page has given up on the read and says so (lib/load.ts READ_TIMEOUT_MS). */
const reading = async (page, path) => { await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => Object.keys(document.querySelector("main") ?? {}).some((k) => k.startsWith("__react")), null, { timeout: 30000 }); };
/** The key at the foot, once it is up. */
const next = async (page) => { await page.waitForFunction((k) => { const b = document.querySelector(k); return b && !b.getAttribute("aria-disabled"); }, KEY, { timeout: 15000 }); await page.locator(KEY).click(); };
const reps = (context, how) => context.route("**/rest/v1/reps**", how);
const never = () => new Promise(() => {});
const broken = (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" });
/** Somebody with `n` recordings, the last a moment ago; no `n` is the person in the fixtures. */
const life = (n) => { F.repsMode.rows = n === undefined ? null : F.lifeRows(n, "now"); };
/** A recording at each of these words a minute, the last a moment ago. */
const paces = (...wpm) => () => { F.repsMode.rows = F.lifeRows(wpm.length, "now").map((r, i) => ({ ...r, wpm: wpm[i] })); };
/** The newest of three, with three words in it. */
const short = () => { const rows = F.lifeRows(3, "now"); const last = rows.reduce((a, b) => (a.created_at > b.created_at ? a : b)); F.repsMode.rows = rows.map((r) => (r === last ? { ...r, transcript: "one two three", word_count: 3 } : r)); };

/** The lesson their newest recording was a practice of. */
const newest = () => F.repsMode.rows.reduce((a, b) => (a.created_at > b.created_at ? a : b)).lesson_id.split(":")[1];
const lesson = (which, o = {}) => async ({ page, context, shot }) => { life(o.life); const id = typeof which === "function" ? which() : which; if (o.reps) await reps(context, o.reps); if (o.reps === never) await reading(page, `/lessons/${id}`); else await go(page, `/lessons/${id}`, o.reps ? "[data-practice]" : "a[data-practice], a[data-lesson-again], [data-all-lessons]"); await sleep(o.wait ?? 1400); if (o.then) await o.then(page); await shot(); };
/** `pick`: which of the two they say it was. The second is the better one. `asked` is a lesson they pressed in a skill that is new to them: the two ways first, and then the recorder. */
const skill = (id, pick = 1, n, asked) => async ({ page, shot }) => {
  life(n);
  if (asked) await go(page, `/practice/${id}?from=today&lesson=${asked}`, "[data-skill-step=ways]");
  else { await go(page, `/practice/${id}`, "[data-skill-step=what]"); await sleep(3600); await shot("what"); await next(page); }
  await page.waitForSelector("[data-pair=a]"); await sleep(3300); await shot("said");
  await page.waitForFunction(() => { window.__quiet = document.querySelector(".player[data-on]") ? 0 : (window.__quiet ?? 0) + 1; return window.__quiet > 12; }, null, { timeout: 25000, polling: 100 }); await shot("asks");
  await page.locator(`[data-pair="${pick ? "b" : "a"}"]`).click(); await sleep(1300); await shot(pick ? "right" : "other");
  if (asked) return;
  await next(page); await page.waitForSelector("[data-skill-step=how]"); await sleep(2200); await shot("how");
};
const after = (id, o = {}) => async ({ page, context, shot }) => { if (o.set) o.set(); else life(o.life); if (o.reps) await reps(context, o.reps); if (o.reps === never) await reading(page, `/practice/${id}?done=1`); else await go(page, `/practice/${id}?done=1`, o.reps ? "[data-skill-step=after]" : ".skill-of"); await sleep(o.wait ?? 2400); await shot(); };

const SCENES = {
  "lesson-new": lesson("the-cold-open", { life: 0 }),
  "lesson-part": lesson("closed-mouth"),
  "lesson-done": lesson("the-landing"),
  /* a skill they have said nothing in: it is heard before it is tried */
  "lesson-unheard": lesson("change-gear"),
  "lesson-long": lesson("inside-or-after"),
  /* the last of the forty five was this lesson's, and nothing has been said since */
  "lesson-fifteen": lesson(newest, { life: 45 }),
  /* and another of them on that day: it can be done again, and the next one starts them all again */
  "lesson-whole": lesson("the-landing", { life: 45 }),
  "lesson-loading": lesson("closed-mouth", { reps: never }),
  "lesson-failed": lesson("closed-mouth", { reps: broken, wait: 3800 }),
  "lesson-offline": lesson("closed-mouth", { reps: (r) => r.abort(), wait: 600, then: async (page) => { await page.evaluate(() => { Object.defineProperty(navigator, "onLine", { get: () => false }); window.dispatchEvent(new Event("offline")); }); await sleep(3600); } }),
  ...Object.fromEntries(["pause", "fillers", "repairs", "pace", "range"].map((id) => [`skill-${id}`, skill(id)])),
  "other-pause": skill("pause", 0),
  /* somebody who pressed a lesson in a skill they have never recorded in (lib/lesson-view.ts `lessonHref`) */
  "asked-pause": skill("pause", 1, 0, "inside-or-after"),
  /* and to somebody who has never recorded: there is no number of theirs in it */
  "never-pause": skill("pause", 1, 0),
  "after-up": after("pause"),
  "after-not": after("fillers"),
  "after-same": after("range"),
  "after-first": after("pause", { life: 1 }),
  /* the pace of somebody who talks far too fast: a first number, and one worse than the time before */
  "after-fast": after("pace", { set: paces(212) }),
  "after-faster": after("pace", { set: paces(150, 205) }),
  "after-many": after("fillers", { life: 60 }),
  "after-short": after("repairs", { set: short }),
  "after-loading": after("fillers", { reps: never, wait: 1600 }),
  "after-failed": after("fillers", { reps: broken, wait: 3800 }),
};
const names = Object.keys(SCENES).filter((n) => !argv.length || argv.some((a) => n.startsWith(a)));
if (!names.length) { console.log(`Nothing called ${argv.join(", ")}. There is ${Object.keys(SCENES).join(" ")}`); process.exit(1); }

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const shots = [];
const wrong = [];
for (const [w, h] of SIZES) for (const theme of THEMES) for (const name of names) {
  const { context, page, said } = await phone(browser, { w, h, theme });
  const at = `${name} ${w} ${theme}`;
  const shot = async (tag = "") => { const file = `${DIR}${name}${tag ? `-${tag}` : ""}-${w}x${h}-${theme}.png`; await page.screenshot({ path: file }); shots.push({ file, name: `${name}${tag ? ` ${tag}` : ""} ${w} ${theme}` }); };
  try { await SCENES[name]({ page, context, shot }); } catch (e) { wrong.push(`${at}: ${e.message.split("\n")[0]}`); await shot("stuck").catch(() => {}); }
  for (const x of new Set(said)) wrong.push(`${at}: ${x}`);
  await context.close();
}
life();
await sheet(browser, shots, `${DIR}sheet.png`, Math.min(8, shots.length));
await browser.close();
for (const x of new Set(wrong)) console.log(`WRONG  ${x}`);
console.log(`${shots.length} pictures, ${DIR}sheet.png`);
process.exit(wrong.length ? 1 : 0);
