/**
 * Who is active (app/active/page.tsx, #431), the one page that is only the founder's: all it
 * says, light and dark and on a small phone, while it is read, when the read fails, when a
 * part of it does, with the reminder clock stopped, and what anybody else meets at that
 * address, which is the page for nothing there.
 *
 *   node scripts/look-active.mjs                                  every state on one sheet
 *   node scripts/look-active.mjs parts stopped --size 320x568 --theme dark --dir /tmp/x
 *
 * The answer is made up, twenty one invented testers through the page's own sums
 * (scripts/active-fixtures.ts, lib/active.ts), so no tester's data is ever in a picture.
 * It exits 1 when a state is not there, the page threw, or anything is wider than the phone.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { json } from "./look-fixtures.mjs";
import { BASE, LAUNCH, open, phone, playwright, sheet, sleep } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv.splice(i, 2)[1]; };
const DIR = flag("dir", "/tmp/look-active").replace(/\/?$/, "/");
const SIZES = flag("size", "393x852").split(",").map((s) => s.split("x").map(Number));
const THEMES = flag("theme", "light,dark").split(",");
mkdirSync(DIR, { recursive: true });

const root = fileURLToPath(new URL("..", import.meta.url));
const VIEW = JSON.parse(execFileSync("npx", ["vite-node", "--config", "vitest.config.ts", "scripts/active-fixtures.ts"], { cwd: root, encoding: "utf8", maxBuffer: 1e8 }));
/* the database's clock gone: GitHub's backup alone, its last tick hours ago (#430) */
const STOPPED = { ...VIEW, clock: { alive: false, sources: (VIEW.clock?.sources ?? []).filter((s) => s.caller === "github") } };
const PARTS = { ...VIEW, clock: null, takes: null, star: null, guests: "unread" };

/** name: { the answer (none: it never comes), the words it is there by, and whether the whole page is wanted } */
const STATES = {
  "now": { answer: json(VIEW), says: "Recorded today" },
  "whole": { answer: json(VIEW), says: "Recordings, timed", full: true },
  "stopped": { answer: json(STOPPED), says: "No tick in the last hour.", full: true },
  "parts": { answer: json(PARTS), says: "The clock’s record didn’t load.", full: true },
  "reading": { says: "Active" },
  "failed": { answer: json({ error: "Read failed." }, 502), says: "The server didn’t answer." },
  "stranger": { answer: json({ error: "Not found." }, 404), says: "Nothing here" },
};
const names = Object.keys(STATES).filter((n) => !argv.length || argv.some((a) => n.startsWith(a)));
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0;
for (const [w, h] of SIZES) for (const theme of THEMES) {
  const shots = [];
  for (const name of names) {
    const s = STATES[name];
    const { context, page, said } = await phone(browser, { w, h, theme });
    await context.route("**/api/active", (r) => (s.answer ? r.fulfill(s.answer) : undefined));
    const file = `${DIR}${name}-${w}x${h}-${theme}.png`;
    const wrong = [];
    await (s.answer ? open(page, "/active", said) : page.goto(`${BASE}/active`, { waitUntil: "domcontentloaded" })).catch(() => {});
    /* what is drawn, and not the bar's own name for the page, which waits there unseen */
    if (!(await page.waitForFunction((says) => [...document.querySelectorAll("main *")].some((el) => el.textContent.trim().startsWith(says) && el.getBoundingClientRect().width > 1 && !el.closest(".screen-bar-title")), s.says, { timeout: 15000 }).then(() => true, () => false))) wrong.push(`"${s.says}" never came`);
    if (!s.answer && !(await page.waitForSelector("main .skeleton", { timeout: 9000 }).then(() => true, () => false))) wrong.push("nothing stands where the page will be");
    await sleep(700);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 1) wrong.push(`${wide}px wider than the phone`);
    wrong.push(...said.filter((x) => /^(THREW|SAID)/.test(x)));
    await page.screenshot({ path: file, fullPage: !!s.full });
    shots.push({ file, name });
    for (const x of new Set(wrong)) { bad++; console.log(`FAIL  ${name} ${w}x${h} ${theme}: ${x}`); }
    await context.close();
  }
  if (shots.length > 1) { const out = `${DIR}active-${w}x${h}-${theme}.png`; await sheet(browser, shots, out, Math.min(7, shots.length)); console.log(`${out}  (${shots.length} pictures)`); } else console.log(shots[0]?.file ?? "nothing by that name");
}
await browser.close();
console.log(bad ? `\n${bad} to look at` : "\nall clear");
process.exit(bad ? 1 : 0);
