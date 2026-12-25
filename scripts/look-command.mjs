/**
 * The command menu (components/CommandSheet.tsx, #438), every way it can be: on a computer,
 * with its small key at the foot of the rail, and as it opens, with a word typed, with
 * one thing found and with nothing found, where the four tabs are; and Today on a phone, where there is no sign of it.
 *
 *   node scripts/look-command.mjs                              all of them, light and dark
 *   node scripts/look-command.mjs typed none --theme dark --size 1440x900 --dir /tmp/x
 *
 * What its keys do is held by scripts/check-command.mjs. This says aloud anything a page
 * threw, a state that never came, and a list that is wider than its sheet.
 */
import { mkdirSync } from "node:fs";
import { LAUNCH, open, phone, playwright, sheet, sleep } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv.splice(i, 2)[1]; };
const DIR = flag("dir", "/tmp/look-command").replace(/\/?$/, "/");
const SIZES = flag("size", "1180x800").split(",").map((s) => s.split("x").map(Number));
const THEMES = flag("theme", "light,dark").split(",");
mkdirSync(DIR, { recursive: true });

const menu = async (page, words) => {
  await page.keyboard.press("Control+k");
  await page.waitForSelector(".command-sheet input:focus", { timeout: 9000 });
  if (words) await page.keyboard.type(words);
  await sleep(900);
};
const found = (page) => page.locator(".command-sheet [role=option]").count();
const must = (yes, what) => { if (!yes) throw new Error(what); };
const STATES = {
  "hint": async (page) => { await page.locator(".command-hint .key").waitFor({ timeout: 9000 }); },
  "open": async (page) => { await menu(page); must((await found(page)) > 30, "not every row is there"); },
  "typed": async (page) => { await menu(page, "pa"); must((await found(page)) > 1, "nothing for \"pa\""); },
  "one": async (page) => { await menu(page, "closed"); must((await found(page)) === 1, "not the one lesson"); },
  "none": async (page) => { await menu(page, "zzz"); await page.getByText("Nothing called “zzz”").waitFor({ timeout: 3000 }); },
  "phone": async (page) => { must(!(await page.locator(".command-hint").isVisible().catch(() => false)), "a phone is shown the key for it"); },
};
const names = Object.keys(STATES).filter((n) => !argv.length || argv.some((a) => n.startsWith(a)));
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0;
for (const [w, h] of SIZES) for (const theme of THEMES) {
  const shots = [];
  for (const name of names) {
    const { context, page, said } = await phone(browser, name === "phone" ? { theme } : { w, h, theme, desk: true });
    const file = `${DIR}${name}-${w}x${h}-${theme}.png`; const wrong = [];
    try { await open(page, "/", said); await sleep(900); await STATES[name](page); } catch (e) { wrong.push(e.message.split("\n")[0]); }
    const wide = await page.evaluate(() => { const list = document.querySelector(".command-list"); return list ? list.scrollWidth - list.clientWidth : document.documentElement.scrollWidth - innerWidth; });
    if (wide > 1) wrong.push(`${wide}px too wide`);
    wrong.push(...said.filter((x) => /^(THREW|SAID)/.test(x)));
    await page.screenshot({ path: file });
    shots.push({ file, name });
    for (const x of new Set(wrong)) { bad++; console.log(`FAIL  ${name} ${w}x${h} ${theme}: ${x}`); }
    await context.close();
  }
  if (shots.length > 1) { const out = `${DIR}command-${w}x${h}-${theme}.png`; await sheet(browser, shots, out, 3); console.log(`${out}  (${shots.length} pictures)`); } else console.log(shots[0]?.file ?? "nothing by that name");
}
await browser.close();
console.log(bad ? `\n${bad} to look at` : "\nall clear");
process.exit(bad ? 1 : 0);
