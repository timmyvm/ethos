/**
 * Every switch and picker in Settings does what it says: pressed, it is kept on
 * this phone at once, the page wears it at once where it can be seen, and it is
 * still so when the page is opened again. No page of Settings has a Save key but
 * the name's, so nothing else is allowed to need one.
 *
 *   npx next dev -p 3123      (as scripts/peek.mjs says)
 *   node scripts/check-settings.mjs
 *
 * What each page looks like is scripts/look-settings.mjs. What deletes, downloads
 * and takes consent back is scripts/check-privacy-data.mjs and check-sheets.mjs,
 * the reminder check-native-reminders.mjs and check-reminder-ask.mjs.
 */
import { LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0, n = 0;
const ok = (what, good, detail = "") => { n++; if (!good) bad++; console.log(`${good ? "PASS" : "FAIL"}  ${what}${detail ? `  (${detail})` : ""}`); };
const { context, page, said } = await phone(browser);
const kept = (key) => page.evaluate((key) => { const v = localStorage.getItem(key); try { return JSON.parse(v); } catch { return v; } }, key);
const worn = (a) => page.evaluate((a) => document.documentElement.getAttribute(a), a);
/* a switch that has not been read yet is busy */
const READ = "main [role=switch]:not([aria-busy])", CHOSEN = 'main [role=radio][aria-checked="true"]';
const line = (text) => text.replace(/\s+/g, " ").trim();

/* ------------------------------------------------------------- the switches */
for (const [at, label, key, wears] of [
  ["/settings", "Think time", "frameStep"],
  ["/settings", "Sound", "sound"],
  ["/settings", "Haptics", "haptics"],
  ["/settings/appearance", "Reduced motion", "reducedMotion", ["data-motion", "reduce"]],
  ["/settings/appearance", "Lite graphics", "liteGraphics", ["data-graphics", "lite"]],
]) {
  await wake(page, at, said, READ);
  await sleep(500);
  const it = page.getByRole("switch", { name: new RegExp(`^${label}`) });
  const on = async () => (await it.getAttribute("aria-checked")) === "true";
  const was = await on();
  await it.click();
  await sleep(200);
  const now = await on(), saved = (await kept("ethos.prefs"))?.[key];
  if (wears) ok(`${label}: the page wears it at once`, (await worn(wears[0])) === wears[1], await worn(wears[0]));
  await wake(page, at, said, READ);
  await sleep(400);
  ok(`${label}: kept as it is pressed, and still so when the page is opened again`, now === !was && saved === !was && (await on()) === !was, `${was} to ${now}, ${key} ${saved}`);
}
for (const [label, theme] of [["Dark", "dark"], ["System", "system"], ["Light", "light"]]) {
  await page.getByRole("radio", { name: label }).click();
  await sleep(200);
  const saved = (await kept("ethos.prefs")).theme;
  /* the phone's own is light here */
  ok(`${label}: kept, and worn at once`, saved === theme && (await worn("data-theme")) === (theme === "system" ? "light" : theme), `${saved}, ${await worn("data-theme")}`);
}

/* -------------------------------------------------------------- the pickers */
for (const [at, label, is] of [
  ["/settings/practice/daily", /3 minutes/, async () => String(await kept("ethos.daily")) === "3"],
  /* the one picked goes first, and what they had said before stays behind it (lib/next-practice.ts withFocus) */
  ["/settings/practice/focus", /I rush/, async () => JSON.stringify((await kept("ethos.onboarding")).answers.pains) === '["rushing","fillers"]'],
  ["/settings/profile/goal", /Hold a room/, async () => (await kept("ethos.onboarding")).answers.goal === "present"],
]) {
  await wake(page, at, said, "main [role=radio]");
  await sleep(900);
  const it = page.getByRole("radio", { name: label }), words = line(await it.innerText());
  await it.click();
  await sleep(400);
  const saved = await is();
  await wake(page, at, said, CHOSEN);
  ok(`${at}: "${words}" is kept as it is pressed, and still chosen when the page is opened again`, saved && line(await page.locator(CHOSEN).first().innerText()) === words, saved ? "" : "not kept");
}
await wake(page, "/settings", said, READ);
await sleep(700);
const day = line(await page.locator("main .go-row", { hasText: "Each day" }).innerText());
ok("and the front page says what was picked", /3 minutes$/.test(day), day);

for (const s of new Set(said)) if (/^THREW/.test(s) && !/Invalid or unexpected token|Access is denied for this document/.test(s)) ok("nothing threw", false, s);
await context.close();
await browser.close();
console.log(`\n${n - bad}/${n} passed`);
process.exitCode = bad ? 1 : 0;
