/**
 * Sheets and confirms, in a real browser (#445).
 *
 * Four things a phone's own sheets and alerts do, that ours did not:
 *
 *   1. A confirm opens where it can be read and used. "Delete my
 *      account" is the last row of its page, and its confirm once
 *      opened under the tab bar with both buttons below the screen. It
 *      is a sheet now (components/ui/Confirm.tsx): whole, what goes
 *      said first, nothing pressed or typed in for them. Return deletes
 *      nothing, one press asks once, and backing out puts the focus
 *      back on the row.
 *   2. Every way out of a sheet is the same way out. The paywall's "Not
 *      yet" cut to nothing where Escape, the scrim and a pull all send
 *      the sheet back down.
 *   3. A sheet that goes down keeps what was typed into it. A code typed
 *      and not sent is still in its field when the sheet comes back.
 *   4. In dark, a sheet stands one step up from the page under it.
 *
 * (The streak moment leaving on a tap is checked where the take that
 * raises it already is: scripts/check-motion.mjs.)
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-sheets.mjs
 *   SHOTS=docs/look/hig node scripts/check-sheets.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import { mkdirSync } from "node:fs";
import { analyzeBody, json, seed, session, supabaseRoute } from "./look-fixtures.mjs";
import { through } from "./check-every-sheet.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/?$/, "/") : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});

async function open({ theme = "light", width = 390, height = 844 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne",
    colorScheme: theme, serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.route("**/api/analyze", async (route) => {
    await sleep(500);
    return route.fulfill(json(analyzeBody));
  });
  const deletes = { n: 0, held: 0 };
  // Counted, never run: this gate must not be able to delete anything.
  await context.route("**/api/account", async (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    deletes.n += 1;
    await sleep(deletes.held);
    return route.fulfill(json({ error: "The gate does not delete." }, 500));
  });
  await context.addInitScript(seed, { theme, session });
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, errors, deletes };
}

const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(500);
};

// ---- 1. the delete confirm --------------------------------------------------
for (const [name, width, height] of [["390", 390, 844], ["320", 320, 568]]) {
  const { context, page, errors, deletes } = await open({ width, height });
  await page.goto(`${BASE}/settings/data`);
  await settle(page);
  const door = page.getByRole("button", { name: "Delete my account" });
  const read = () => page.evaluate(() => {
    const sheet = document.querySelector('[role="dialog"] .sheet-panel') ?? document.querySelector('[role="dialog"]');
    if (!sheet) return null;
    const on = document.activeElement, part = sheet.querySelector("[data-sheet-scroll]"), seen = (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 0.5; };
    const keys = [...sheet.querySelectorAll(".key")].map((k) => ({ text: k.textContent.trim(), tone: k.dataset.tone, down: k.getAttribute("aria-disabled") === "true", seen: seen(k), top: k.getBoundingClientRect().top }));
    return {
      keys, field: document.getElementById("delete-confirm")?.value ?? null,
      whole: keys.every((k) => k.seen) && [...sheet.querySelectorAll("h2, dd, input")].every(seen) && part.scrollHeight - part.clientHeight <= 1,
      /* where a keyboard and a stray Return would go */
      on: on && sheet.contains(on) ? on.tagName.toLowerCase() : `outside: ${on?.textContent?.trim().slice(0, 40)}`,
      says: part.innerText.replace(/\s+/g, " "), wrong: sheet.querySelector('[role="alert"]')?.textContent ?? null,
    };
  });
  const ask = async () => { await door.tap(); await page.waitForSelector("#delete-confirm"); await sleep(900); return read(); };
  const gone = () => page.waitForSelector('[role="dialog"]', { state: "detached", timeout: 3000 }).then(() => true, () => false);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await sleep(250);

  const at = await ask();
  ok(`${name}: the confirm opens whole: what goes, the field and both keys`, at.whole, JSON.stringify(at.keys.map((k) => [k.text, Math.round(k.top), k.seen])));
  ok(`${name}: it says what goes before the key that does it`, /^Goes Your account, and every recording, transcript and score on it\./.test(at.says), at.says.slice(0, 120));
  /* the field does not ask for the keyboard: it would come up over what they are about to lose */
  ok(`${name}: nothing is pressed or typed in for them`, at.on === "div", at.on);
  const [red, back] = at.keys;
  ok(`${name}: the deletion is red, and the way back is in words under it`, at.keys.length === 2 && red.text === "Delete everything" && red.tone === "bad" && back.text === "Keep it" && back.tone === "quiet" && back.top > red.top, at.keys.map((k) => `${k.text}, ${k.tone}`).join(" | "));
  if (SHOTS && name === "390") await page.screenshot({ path: `${SHOTS}delete-confirm-after-light.png` });

  const typed = async (words) => { await page.locator("#delete-confirm").fill(words); await sleep(120); return (await read()).keys[0].down; };
  const yes = page.locator('[role="dialog"] .key').first();
  await yes.tap({ force: true });
  await sleep(300);
  const pressed = await read();
  ok(`${name}: nothing deletes until DELETE is typed`, red.down && !!pressed && deletes.n === 0 && (await typed("DELET")) === true && (await typed("delete it")) === true && (await typed("DELETE")) === false, `${deletes.n} asked for`);

  // Return puts the keyboard away. It is never the deletion.
  await page.locator("#delete-confirm").focus();
  await page.keyboard.press("Enter");
  await sleep(300);
  const afterReturn = await read();
  ok(`${name}: Return leaves the field and deletes nothing`, !!afterReturn && afterReturn.on !== "input" && deletes.n === 0, JSON.stringify({ on: afterReturn?.on, deletes: deletes.n }));

  await page.getByRole("button", { name: "Keep it" }).tap();
  const out = await gone(), focused = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? null);
  ok(`${name}: backing out returns the focus to the row that opened it, and deletes nothing`, out && focused === "Delete my account" && deletes.n === 0, `${focused}, ${deletes.n} asked for`);

  // What was typed is not kept for the next time: an armed DELETE is a trap.
  const again = await ask();
  ok(`${name}: opened again, the field is empty and the key is down`, again.field === "" && again.keys[0].down, JSON.stringify(again.field));
  await page.keyboard.press("Escape");
  ok(`${name}: Escape backs out too`, await gone());

  // Typed and pressed, and pressed again while it is on its way: it is asked for once, and one that failed says so and can be tried again.
  await ask();
  await typed("DELETE");
  deletes.held = 1500;
  await yes.tap();
  await sleep(150);
  await yes.tap({ force: true });
  await page.keyboard.press("Enter");
  await sleep(300);
  ok(`${name}: pressed again while it is on its way, it is asked for once`, deletes.n === 1, `${deletes.n} asked for`);
  await page.waitForSelector('[role="dialog"] [role="alert"]', { timeout: 6000 }).catch(() => {});
  const failed = await read();
  ok(`${name}: a deletion that failed says so, and the key is up again`, !!failed?.wrong && !failed.keys[0].down && deletes.n === 1, `"${failed?.wrong}"`);
  ok(`${name}: threw nothing`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 2 and 3. the paywall's own way out, and what was typed ------------------
{
  const { context, page, errors } = await open();
  /* Games' door to it: the Premium game that is not today's free one. */
  const DOOR = 'main section[aria-label="Premium"] [aria-haspopup="dialog"]';
  const openPaywall = async () => {
    /* A forced tap lands where the button is: scrolled only until its foot shows, Unlock sat under the floating tab bar once Practice's boss card lost its two clock lines (#486), so it is centred first. */
    await page.$eval(DOOR, (el) => el.scrollIntoView({ block: "center" }));
    await page.click(DOOR, { force: true });
    await page.waitForSelector('[role="dialog"] [role="slider"]', { timeout: 8000 });
    await sleep(900);
  };
  await page.goto(`${BASE}/games`);
  await settle(page);
  await openPaywall();
  /* The page keeps its own clock, from the tap to the dialog leaving the
     DOM: a sheet that plays its exit is there for the spring's length. */
  await page.evaluate(() => {
    const t = (window.__exit = {});
    document.addEventListener("click", () => { t.tap = performance.now(); }, { capture: true, once: true });
    const mo = new MutationObserver(() => {
      if (t.tap !== undefined && !document.querySelector("[role=dialog]")) { t.gone = performance.now(); mo.disconnect(); }
    });
    mo.observe(document.body, { subtree: true, childList: true });
  });
  await page.locator('[role="dialog"] button', { hasText: /^Not now$/ }).click();
  const closing = await page
    .waitForSelector('[role="dialog"] .sheet-panel[data-closing="true"]', { timeout: 400 })
    .then(() => true)
    .catch(() => false);
  ok('"Not now" sends the sheet back down, still mounted while it goes', closing);
  await page.waitForSelector('[role="dialog"]', { state: "detached", timeout: 2000 }).catch(() => {});
  const ms = await page.evaluate(() => Math.round((window.__exit.gone ?? NaN) - (window.__exit.tap ?? NaN)));
  ok("and it is gone once the exit has played", ms > 150 && ms < 900, `${ms}ms`);
  const focus = await page.evaluate((door) => document.activeElement?.matches(door) === true, DOOR);
  ok("focus returns to what opened it", focus === true);

  // A code typed, the sheet sent down, the sheet back up: the code is there.
  await openPaywall();
  const toCode = () => page.locator('[role="dialog"] button', { hasText: /^I have an? (invite )?code/ }).click();
  await toCode();
  await page.waitForSelector("#premium-code", { timeout: 4000 });
  await page.fill("#premium-code", "ETHOS-FRIEND");
  const attrs = await page.$eval("#premium-code", (el) => ({
    autocorrect: el.getAttribute("autocorrect"), autocapitalize: el.getAttribute("autocapitalize"), spellcheck: el.getAttribute("spellcheck"),
  }));
  ok("the code's field corrects, capitalises and spell-checks nothing", attrs.autocorrect === "off" && attrs.autocapitalize === "off" && attrs.spellcheck === "false", JSON.stringify(attrs));
  await page.keyboard.press("Escape");
  await page.waitForSelector('[role="dialog"]', { state: "detached", timeout: 2000 });
  await sleep(300);
  await openPaywall();
  await toCode();
  await page.waitForSelector("#premium-code", { timeout: 4000 });
  const kept = await page.$eval("#premium-code", (el) => el.value);
  ok("a code typed and not sent is still there when the sheet comes back", kept === "ETHOS-FRIEND", JSON.stringify(kept));
  if (SHOTS) {
    await sleep(500);
    await page.screenshot({ path: `${SHOTS}paywall-code-kept-after-light.png` });
  }
  ok("the paywall threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 4. the results sheet is told from the page behind it ----------------------
// It is the ground itself, so what tells them apart is that the page goes dim, and in the dark, where dim says little, a line along its top.
for (const theme of ["dark", "light"]) {
  const { context, page } = await through(browser, "every-number", { theme });
  const tone = await page.evaluate(() => {
    const panel = document.querySelector("[data-look=every-number]").closest(".sheet-panel");
    const scrim = getComputedStyle(document.querySelector(".sheet-scrim"), "::before");
    const s = getComputedStyle(panel);
    return { same: s.backgroundColor === getComputedStyle(document.body).backgroundColor, line: parseFloat(s.borderTopWidth), dim: Number(scrim.backgroundColor.match(/[\d.]+/g)?.[3] ?? 1), shown: Number(scrim.opacity) };
  });
  ok(`${theme}: the sheet is the ground, over a page gone dim${theme === "dark" ? ", with a line along its top" : ""}`, tone.same && tone.dim * tone.shown >= 0.35 && (theme === "dark" ? tone.line >= 1 : tone.line === 0), JSON.stringify(tone));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}every-number-after-${theme}.png` });
  await context.close();
}

// ---- 5. the results sheet's head stays at every height (#493) ---------------
// Under 640pt it once scrolled away with the body, and the way out with it:
// on an SE it was gone past the first row.
for (const [width, height] of [[320, 568], [390, 844]]) {
  const { context, page } = await through(browser, "every-number", { w: width, h: height });
  const at = await page.evaluate(async () => {
    const sheet = document.querySelector("[data-look=every-number]");
    const done = sheet.querySelector('[data-look="sheet-done"]');
    const scroll = sheet.querySelector("[data-sheet-scroll]");
    const before = done.getBoundingClientRect();
    scroll.scrollTop = scroll.scrollHeight;
    await new Promise((r) => setTimeout(r, 300));
    const after = done.getBoundingClientRect();
    return {
      inHead: !!done.closest("[data-sheet-head]"),
      moved: Math.round(Math.abs(after.top - before.top)),
      top: Math.round(after.top - sheet.getBoundingClientRect().top),
      h: Math.round(after.height),
      scrolled: scroll.scrollTop > 0,
    };
  });
  ok(
    `${width}x${height}: the sheet's head and its cross stay put while its body scrolls`,
    at.inHead && at.scrolled && at.moved === 0 && at.top < 64 && at.h >= 44,
    JSON.stringify(at)
  );
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass);
console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
process.exit(failed.length ? 1 : 0);
