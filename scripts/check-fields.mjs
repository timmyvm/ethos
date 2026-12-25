/**
 * Typing, and the settings a phone can keep, in a real browser (#441, #446).
 *
 *   1. The keyboard never covers the one tap. On an iPhone the keyboard
 *      lies over the page: the layout keeps its height and only the
 *      visual viewport shrinks, so a form's key at the foot of the page
 *      would stand under the keys. It follows the field. (The one field of
 *      the first run, the blank on the record's label, is looked at in
 *      scripts/check-onboarding.mjs, leg "name".)
 *   2. A field is set up for what goes in it: a name is capitalised and
 *      never corrected, a search's Return puts the keyboard away.
 *   3. A setting shows the value it holds. The reminder's hours are a line
 *      with a place for every hour the results glance offers, and the bar is
 *      on the one it holds, so an hour chosen there is the hour shown here.
 *   4. No row for what this phone cannot do: no Buzz when I press where
 *      the phone can give no haptic (a vibration, or an iPhone's tick,
 *      #449).
 *   5. Privacy and Terms are a tap from both account asks, and their
 *      back is the ask that was left, with what was typed in it.
 *   6. A form a browser fills by itself can be sent, and the phone's back is
 *      one screen back.
 *
 * The keyboard is stood in for: the visual viewport's height is replaced
 * and its resize event sent, which is all the page ever hears of one.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-fields.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import { byEmail } from "./auth-form.mjs";
import { json, resetPlan, seed, session, supabaseRoute } from "./look-fixtures.mjs";
import { patient } from "./phone.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.3 Mobile/15E148 Safari/604.1";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*", "Content-Type": "application/json" };
const noOverlay = () => {
  const css = document.createElement("style");
  css.textContent = "nextjs-portal{display:none!important}";
  document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
};

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

/** A browser nobody has used: the introduction's walk. */
async function fresh({ width = 390, height = 844 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", (r) =>
    r.fulfill({ status: r.request().method() === "OPTIONS" ? 204 : 200, headers: cors, body: "[]" })
  );
  await context.addInitScript(noOverlay);
  const page = patient(await context.newPage());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, errors };
}

/** The fixture's account, with what this phone is and what it kept. */
async function account({ prefs = {}, iphone = false, vibrate = true, notify = false, width = 390, height = 844 } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", serviceWorkers: "block",
    ...(iphone ? { userAgent: IPHONE } : {}),
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.addInitScript(seed, { theme: "light", session });
  await context.addInitScript(noOverlay);
  await context.addInitScript(({ prefs, vibrate, notify }) => {
    /* a browser that has said yes: this one says no to every page, whatever it is told */
    if (notify) Object.defineProperty(Notification, "permission", { configurable: true, get: () => "granted" });
    const kept = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}");
    localStorage.setItem("ethos.prefs", JSON.stringify({ ...kept, ...prefs }));
    if (!vibrate) {
      try {
        delete Navigator.prototype.vibrate;
      } catch {}
    }
  }, { prefs, vibrate, notify });
  const page = patient(await context.newPage());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  return { context, page, errors };
}

const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(600);
};

/** The keyboard comes up `px` tall, or goes away (0): only the visual viewport hears. */
const keyboard = (page, px) =>
  page.evaluate((px) => {
    const vv = window.visualViewport;
    const h = window.innerHeight - px;
    Object.defineProperty(vv, "height", { configurable: true, get: () => h });
    vv.dispatchEvent(new Event("resize"));
  }, px);

// ---- 1. Settings' account forms, with the keyboard up (#479) ------------------
for (const [path, label] of [["/settings/account/email", "New email"], ["/settings/account/password", "New password"]]) {
  for (const [name, width, height, kbd] of [["390x844", 390, 844, 336], ["375x667", 375, 667, 260], ["320x568", 320, 568, 253]]) {
    const { context, page, errors } = await account({ width, height });
    await page.goto(`${BASE}${path}`);
    await settle(page);
    const field = page.getByLabel(label, { exact: true });
    await field.focus();
    await field.fill("tim+new@example.com");
    await keyboard(page, kbd);
    await sleep(600);
    const tap = await page.evaluate(() => {
      const b = document.querySelector('form button[type="submit"]');
      return b ? Math.round(b.getBoundingClientRect().bottom) : null;
    });
    const visible = height - kbd;
    ok(`${path} ${name}: with the keyboard up, the form's tap is above the keys`, tap !== null && tap <= visible, `the tap ends at ${tap}, the keys start at ${visible}`);
    ok(`${path} ${name}: threw nothing`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

// ---- 1b. Signing in, signing up and a forgotten password, the same -----------
for (const [path, last] of [["/signin", "#password"], ["/signup", "#password"], ["/auth/forgot", "#email"]]) {
  for (const [name, width, height, kbd] of [["390x844", 390, 844, 336], ["375x667", 375, 667, 260], ["320x568", 320, 568, 253]]) {
    const { context, page, errors } = await fresh({ width, height });
    await page.goto(`${BASE}${path}`);
    await (await byEmail(page)).fill("tim@example.com");
    const field = page.locator(last);
    await field.focus();
    if (last === "#password") await field.fill("my red bike");
    await keyboard(page, kbd);
    await sleep(600);
    const visible = height - kbd;
    const at = await page.evaluate((last) => {
      const box = (sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r ? [Math.round(r.top), Math.round(r.bottom)] : null; };
      return { field: box(last), tap: box('form button[type="submit"]') };
    }, last);
    ok(`${path} ${name}: with the keyboard up, what is typed and the form's tap are both above the keys`, !!at.field && !!at.tap && at.field[0] >= 0 && at.tap[1] <= visible, `the field ${at.field}, the tap ${at.tap}, the keys start at ${visible}`);
    await keyboard(page, 0);
    await sleep(400);
    ok(`${path} ${name}: and it all comes back when they go`, await page.evaluate(() => Math.round(document.querySelector(".flow").getBoundingClientRect().height) === window.innerHeight));
    ok(`${path} ${name}: threw nothing`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
}

// ---- 1c. A form a browser filled by itself, and one that is left and come back to ---
{
  const { context, page, errors } = await fresh();
  const sent = [];
  await context.route("http://supabase.local/auth/v1/token**", (r) => { if (r.request().method() === "POST") sent.push(r.request().postDataJSON()); return r.fulfill({ status: r.request().method() === "OPTIONS" ? 204 : 400, headers: cors, body: JSON.stringify({ code: "invalid_credentials", message: "Invalid login credentials" }) }); });
  await page.goto(`${BASE}/signin`);
  await byEmail(page);
  const key = page.locator('form button[type="submit"]');
  ok("/signin: empty, its key is down", (await key.getAttribute("aria-disabled")) === "true");
  /* a password manager writes in the fields and says nothing: all the page hears is the style they come with (app/globals.css auth-filled) */
  await page.evaluate(() => { for (const [id, v] of [["email", "tim@example.com"], ["password", "from the keychain"]]) { const el = document.getElementById(id); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new AnimationEvent("animationstart", { animationName: "auth-filled", bubbles: true })); } });
  await sleep(400);
  ok("/signin: filled by the browser, its key comes up", (await key.getAttribute("aria-disabled")) === null);
  await key.click();
  await sleep(900);
  ok("/signin: and what the browser filled is what is sent", sent[0]?.email === "tim@example.com" && sent[0]?.password === "from the keychain", JSON.stringify(sent.map((b) => b.email)));

  /* the phone's own back is one screen back, never out of the door */
  await page.locator("#email").fill("tim+typed@example.com");
  await page.goBack();
  await sleep(700);
  ok("back from the typing is the page before it", new URL(page.url()).pathname === "/signin" && (await page.getByRole("button", { name: "Continue with email" }).count()) === 1, page.url());
  await page.goForward();
  await page.locator("#email").waitFor({ timeout: 8000 }).catch(() => {});
  ok("and forward again it is still typed", (await page.locator("#email").inputValue().catch(() => "?")) === "tim+typed@example.com");

  await page.goto(`${BASE}/signup`);
  await (await byEmail(page)).fill("tim+new@example.com");
  await page.getByRole("link", { name: "Terms" }).click();
  await page.waitForURL(/\/terms/, { timeout: 20000 });
  await sleep(900);
  await page.locator("main .screen-bar-back").first().click();
  await page.waitForURL(/\/signup/, { timeout: 8000 }).catch(() => {});
  await page.locator("#email").waitFor({ timeout: 8000 }).catch(() => {});
  ok("the Terms, read halfway through, come back to the form as it was left", (await page.locator("#email").inputValue().catch(() => "?")) === "tim+new@example.com", page.url());
  ok("leaving and coming back threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 3. the reminder's hour is the hour shown --------------------------------
/** The hour, between its two keys: what it says, how far it goes, how tall the keys are, and which of them are flat. It says nothing until the page has woken and read the phone's clock. */
const hourOn = async (page) => {
  const hour = page.getByRole("spinbutton", { name: "The hour" });
  await hour.waitFor({ timeout: 20000 }).catch(() => {});
  return hour.evaluate((e) => { const keys = [...e.parentElement.querySelectorAll("button")]; return { says: e.getAttribute("aria-valuetext"), from: e.getAttribute("aria-valuemin"), to: e.getAttribute("aria-valuemax"), keys: keys.map((k) => Math.round(k.getBoundingClientRect().width)), flat: keys.map((k) => k.getAttribute("aria-disabled") === "true") }; });
};
{
  const { context, page, errors } = await account({ prefs: { reminderHour: 9 }, notify: true });
  await page.goto(`${BASE}/settings/notifications`);
  await settle(page);
  const at = await hourOn(page);
  ok("an hour chosen on the glance (9 am) is the hour Settings shows, and either key can be pressed", at.says === "9 am" && !at.flat.includes(true), JSON.stringify(at));
  ok("it goes through every hour outside quiet hours, the glance's own list", at.from === "7" && at.to === "21", JSON.stringify(at));
  ok("and each key is a thumb wide", Math.min(...at.keys) >= 56, String(at.keys));
  /* a press is an hour, at once; held down they go by; and one is kept once they have stopped on it */
  const line = page.getByRole("spinbutton"), later = page.getByRole("button", { name: "An hour later" }), kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}").reminderHour);
  await later.click();
  ok("a press is one hour, and nothing is kept yet", (await hourOn(page)).says === "10 am" && (await kept()) === 9, `${(await hourOn(page)).says}, ${await kept()}`);
  await sleep(900);
  ok("and once they have stopped on it, it is kept", (await kept()) === 10, String(await kept()));
  const box = await later.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await sleep(3000);
  const far = await hourOn(page);
  await page.mouse.up();
  ok("held down they go by, as far as the last one, and there its key is flat", far.says === "9 pm" && far.flat[1] && !far.flat[0], JSON.stringify(far));
  await sleep(900);
  ok("let go, it is kept", (await kept()) === 21, String(await kept()));
  await page.getByRole("switch", { name: "Daily reminder" }).click();
  await line.waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
  ok("switched off, the hour goes with it", (await line.count()) === 0 && (await page.getByRole("switch", { name: "Daily reminder" }).getAttribute("aria-checked")) === "false");
  ok("Settings threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  // An hour kept from before quiet hours covered it is still the hour shown, and there is no later one to go to.
  const { context, page } = await account({ prefs: { reminderHour: 23 }, notify: true });
  await page.goto(`${BASE}/settings/notifications`);
  await settle(page);
  const at = await hourOn(page);
  ok("an hour inside quiet hours, kept from before, is shown, and the page says nothing comes then", at.says === "11 pm" && at.flat[1] && !at.flat[0] && /inside your quiet hours, so nothing comes/.test(await page.locator("main").innerText()), JSON.stringify(at));
  await context.close();
}

// ---- 4. no row for what this phone cannot do ---------------------------------
for (const [name, opts, want] of [
  ["a phone that vibrates", { vibrate: true }, true],
  // An iPhone has no vibration to ask for, and ticks under a tap all the same (#449).
  ["an iPhone", { vibrate: false, iphone: true }, true],
  ["a browser with no haptic at all", { vibrate: false }, false],
]) {
  const { context, page } = await account(opts);
  await page.goto(`${BASE}/settings`);
  await settle(page);
  const haptics = (await page.getByRole("switch", { name: "Buzz when I press", exact: true }).count()) === 1;
  const sound = (await page.getByRole("switch", { name: "Sounds", exact: true }).count()) === 1;
  ok(`${name}: Sounds is there, and Buzz when I press is ${want ? "shown" : "not offered"}`, sound && haptics === want, JSON.stringify({ sound, haptics }));
  await context.close();
}

// ---- 2. the other fields ------------------------------------------------------
{
  const { context, page } = await account();
  await page.goto(`${BASE}/you`);
  await settle(page);
  const edit = page.getByRole("button", { name: /edit.*name|change.*name|name/i }).first();
  if (await edit.count()) {
    await edit.click().catch(() => {});
    await sleep(400);
  }
  /* on a sheet, which is drawn over the page and not in it */
  const name = page.locator('input[name="displayName"]');
  if (await name.count()) {
    const attrs = await name.evaluate((el) => ({ autocorrect: el.getAttribute("autocorrect"), autocapitalize: el.getAttribute("autocapitalize") }));
    ok("You: the display name is capitalised and never corrected", attrs.autocorrect === "off" && attrs.autocapitalize === "words", JSON.stringify(attrs));
  } else ok("You: the display name's field opens", false, "no field found");

  await context.close();
}
{
  /* the list of the boss's topics is a sheet, and Premium's to open */
  resetPlan("code");
  const { context, page } = await account();
  await page.goto(`${BASE}/boss`);
  await settle(page);
  await page.getByRole("button", { name: "Pick your own" }).click({ timeout: 20000 }).catch(() => {});
  const search = page.locator("#boss-search");
  await search.waitFor({ timeout: 8000 }).catch(() => {});
  await sleep(700);
  await search.fill("clim", { timeout: 3000 }).catch(() => {});
  await search.press("Enter", { timeout: 3000 }).catch(() => {});
  await sleep(200);
  const held = await page.evaluate(() => ({ typed: document.getElementById("boss-search")?.value ?? null, on: document.activeElement?.id === "boss-search", up: !!document.querySelector("[role=dialog]") }));
  ok("Boss: the keyboard's Search key puts the keyboard away, and the search stands", held.typed === "clim" && !held.on && held.up, JSON.stringify(held));
  await context.close();
  resetPlan();
}

// ---- 5. Privacy and Terms, from both account asks -----------------------------
{
  const { context, page, errors } = await fresh();
  await page.goto(`${BASE}/signup?next=%2Fshop`);
  await page.getByRole("link", { name: "Privacy Policy" }).waitFor({ timeout: 20000 });
  await sleep(600);
  const links = await page.evaluate(() =>
    [...document.querySelectorAll("main a")]
      .filter((a) => /^(Terms|Privacy Policy)$/.test(a.textContent.trim()))
      .map((a) => {
        const after = getComputedStyle(a, "::after");
        const r = a.getBoundingClientRect();
        return { text: a.textContent.trim(), href: a.getAttribute("href"), h: Math.round(Math.max(r.height, parseFloat(after.height) || 0)) };
      })
  );
  ok(
    "/signup links Terms and Privacy, each a 44pt reach, carrying the form's way back",
    links.length === 2 && links.every((l) => l.h >= 44) && links[0].href === "/terms?from=signup&next=%2Fshop" && links[1].href === "/privacy?from=signup&next=%2Fshop",
    JSON.stringify(links)
  );
  await page.getByRole("link", { name: "Privacy Policy" }).click();
  await page.waitForURL(/\/privacy/);
  await sleep(700);
  const back = page.locator("main .screen-bar-back").first();
  const said = await back.evaluate((a) => ({ href: a.getAttribute("href"), word: a.textContent.trim(), hidden: a.querySelector("span")?.className ?? "" }));
  ok("Privacy's back is the form, a chevron with no word", said.href === "/signup?next=%2Fshop" && said.word === "Back" && /sr-only/.test(said.hidden), JSON.stringify(said));
  await back.click();
  await page.waitForURL(/\/signup/, { timeout: 8000 }).catch(() => {});
  ok("and it lands on the form, its way on intact", page.url().endsWith("/signup?next=%2Fshop"), page.url());

  await page.goto(`${BASE}/terms?from=welcome`);
  await sleep(900);
  const walk = await page.locator("main .screen-bar-back").first().evaluate((a) => a.getAttribute("href"));
  ok("from \"Put your name on it\", back is that screen", walk === "/welcome/name", String(walk));
  await page.goto(`${BASE}/privacy`);
  await sleep(900);
  const stranger = await page.locator("main .screen-bar-back").first().evaluate((a) => ({ href: a.getAttribute("href"), word: a.textContent.trim() }));
  ok("a stranger's back is still the landing page", stranger.href === "/about" && stranger.word === "Ethos", JSON.stringify(stranger));
  ok("the account screens threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass);
console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
process.exit(failed.length ? 1 : 0);
