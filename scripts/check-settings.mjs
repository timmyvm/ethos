/**
 * Every switch and picker in Settings does what it says: pressed, it is kept on
 * this phone at once, the page wears it at once where it can be seen, and it is
 * still so when the page is opened again. There is no Save key anywhere in it. He
 * answers what is picked, and the answers do not move when he does. A name is kept
 * by leaving it. And the page about them, Help and What Ethos keeps hold what they say.
 *
 *   npx next dev -p 3123      (as scripts/peek.mjs says)
 *   node scripts/check-settings.mjs
 *
 * What each page looks like is scripts/look-settings.mjs. What deletes, downloads
 * and takes consent back is scripts/check-privacy-data.mjs and check-sheets.mjs,
 * the reminder check-native-reminders.mjs and check-reminder-ask.mjs.
 */
import * as F from "./look-fixtures.mjs";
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
for (const [at, label, key, ...wears] of [
  ["/settings", "Think first", "frameStep"],
  ["/settings", "Sounds", "sound"],
  ["/settings", "Buzz when I press", "haptics"],
  /* one switch for two things: nothing travels, and he holds still */
  ["/settings/appearance", "Fewer moving things", "reducedMotion", ["data-motion", "reduce", "full"], ["data-graphics", "lite", "full"]],
]) {
  await wake(page, at, said, READ);
  await sleep(500);
  const it = page.getByRole("switch", { name: new RegExp(`^${label}`) });
  const on = async () => (await it.getAttribute("aria-checked")) === "true";
  const was = await on();
  await it.click();
  await sleep(200);
  const now = await on(), saved = (await kept("ethos.prefs"))?.[key];
  for (const [a, as] of wears) ok(`${label}: the page wears it at once (${a})`, (await worn(a)) === as, await worn(a));
  await wake(page, at, said, READ);
  await sleep(400);
  ok(`${label}: kept as it is pressed, and still so when the page is opened again`, now === !was && saved === !was && (await on()) === !was, `${was} to ${now}, ${key} ${saved}`);
  if (wears.length) {
    await it.click();
    await sleep(200);
    for (const [a, , off] of wears) ok(`${label}: turned off again, the page moves as it did (${a})`, (await worn(a)) === off, await worn(a));
    ok(`${label}: and it is as if nobody had touched it, so a phone that struggles can still turn it on by itself`, (await kept("ethos.prefs")).liteGraphics === null);
  }
}
for (const [label, theme] of [["Dark", "dark"], ["System", "system"], ["Light", "light"]]) {
  await page.getByRole("radio", { name: label }).click();
  /* it spreads out of the one that was pressed */
  await sleep(900);
  const saved = (await kept("ethos.prefs")).theme;
  /* the phone's own is light here */
  ok(`${label}: kept, and worn at once`, saved === theme && (await worn("data-theme")) === (theme === "system" ? "light" : theme), `${saved}, ${await worn("data-theme")}`);
}

/* ------------------------------------------------------------ the questions */
for (const [at, label, says, is] of [
  ["/settings/practice/daily", /^3/, /^That.s four and a half hours of you talking\.$/, async () => String(await kept("ethos.daily")) === "3"],
  /* the one picked goes first, and what they had said before stays behind it (lib/next-practice.ts withFocus) */
  ["/settings/practice/focus", /I rush/, /^I.ll clock your words a minute\.$/, async () => JSON.stringify((await kept("ethos.onboarding")).answers.pains) === '["rushing","fillers"]'],
  ["/settings/practice/goal", /Hold a room/, /^The slides are the easy half\.$/, async () => (await kept("ethos.onboarding")).answers.goal === "present"],
]) {
  await wake(page, at, said, "main [role=radio]");
  await sleep(900);
  const it = page.getByRole("radio", { name: label }), words = line(await it.innerText()), tops = () => page.evaluate(() => [...document.querySelectorAll("main [role=radio]")].map((e) => Math.round(e.getBoundingClientRect().top + scrollY)).join());
  const before = await tops();
  await it.click();
  await sleep(700);
  const saved = await is(), reply = line(await page.locator("main p[aria-live]").textContent());
  ok(`${at}: he answers it`, says.test(reply), reply);
  ok(`${at}: and no answer moved`, (await tops()) === before, `${before} to ${await tops()}`);
  if (at.endsWith("focus")) {
    const says = line(await page.locator(".asks-line").innerText()), keys = await page.locator("main .key").count();
    ok("Working on: the line says what comes first, why, and what comes then, and nothing on the page starts a recording", /^\S+ first, because you.ve begun (it|them)\. Then pace\.$/.test(says) && !keys && !(await page.locator('main a[href^="/rep"]').count()), `${says}, ${keys} keys`);
  }
  await wake(page, at, said, CHOSEN);
  ok(`${at}: "${words}" is kept as it is pressed, and still chosen when the page is opened again`, saved && line(await page.locator(CHOSEN).first().innerText()) === words, saved ? "" : "not kept");
}
/* On a small phone the six run under the tabs: the way back is still where it was, and the last of them comes clear of the tabs. */
await page.setViewportSize({ width: 320, height: 520 });
await wake(page, "/settings/practice/focus", said, CHOSEN);
await sleep(700);
const six = await page.evaluate(() => { scrollTo(0, 9999); const all = [...document.querySelectorAll("main [role=radio]")].map((e) => { const r = e.getBoundingClientRect(); return { tall: Math.round(r.height + (parseFloat(getComputedStyle(e).getPropertyValue("--depth")) || 0)), foot: r.bottom }; }), nav = document.querySelector("nav.tabs").getBoundingClientRect().top; scrollTo(0, 0); return { least: Math.min(...all.map((x) => x.tall)), clear: Math.round(nav - all.at(-1).foot) }; });
ok("Working on: each of the six is 56 tall on a small phone, and the last one ends clear of the tabs", six.least >= 56 && six.clear >= 8, JSON.stringify(six));
const arrow = page.getByRole("link", { name: /Settings/ }).first(), stood = (await arrow.boundingBox()).y;
await page.evaluate(() => scrollTo(0, 400));
await sleep(400);
const moved = await page.evaluate(() => scrollY), stands = (await arrow.boundingBox()).y;
ok("Working on: the way back stays at the top as the page moves", moved > 20 && Math.abs(stands - stood) < 1, `scrolled ${Math.round(moved)}, the arrow from ${Math.round(stood)} to ${Math.round(stands)}`);
await page.setViewportSize({ width: 393, height: 852 });
await wake(page, "/settings", said, READ);
await sleep(700);
const daily = page.locator('main a[href="/settings/practice/daily"]'), day = line(await daily.innerText());
ok("and the front page says what was picked, and is called it", /3 minutes$/.test(day) && (await daily.getAttribute("aria-label")) === "Each day, 3 minutes", day);

/* ------------------------------------------------------------ who they are */
await wake(page, "/settings/account", said, ".me-name textarea");
await sleep(900);
const name = page.locator(".me-name textarea");
/* the account they are in hears it, and says it from then on */
let heard = null;
await context.route("http://supabase.local/rest/v1/profiles**", async (r) => {
  const m = r.request().method();
  if (m === "PATCH" || m === "POST") heard = [r.request().postDataJSON()].flat()[0]?.display_name ?? heard;
  if (m !== "GET" || !heard) return r.fallback();
  const row = { ...F.profile, display_name: heard };
  return r.fulfill(F.json(/object/.test(r.request().headers().accept ?? "") ? row : [row]));
});
await name.fill("Alexandra");
await name.press("Enter");
await sleep(900);
await wake(page, "/settings", said, READ);
await sleep(900);
const them = line(await page.locator("main a[href='/settings/account']").first().innerText());
ok("a name is kept by leaving it, and is the first thing Settings says", /^Alexandra\b/.test(them), them);

/* ------------------------------------------------------------ what is read */
for (const [at, label, inside] of [["/settings/help", "How do I cancel Premium?", /It stays on until what you’ve paid for runs out/], ["/settings/data/stored", "Your plan", /Ethos never sees your card/]]) {
  await wake(page, at, said, "main button[aria-expanded]");
  await sleep(500);
  const it = page.getByRole("button", { name: new RegExp(`^${label.replace("?", "\\?")}`) }), more = page.locator("main .folds").filter({ hasText: inside });
  const tall = async () => (await more.boundingBox())?.height ?? 0, shut = await tall();
  await it.click();
  await sleep(500);
  const open = await tall();
  await it.click();
  await sleep(500);
  ok(`${label} opens where it is, and shuts again`, shut < 1 && open > 30 && (await tall()) < 1, `${shut} to ${Math.round(open)}`);
}

for (const s of new Set(said)) if (/^THREW/.test(s) && !/Invalid or unexpected token|Access is denied for this document/.test(s)) ok("nothing threw", false, s);
await context.close();
await browser.close();
console.log(`\n${n - bad}/${n} passed`);
process.exitCode = bad ? 1 : 0;
