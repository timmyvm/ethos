/**
 * Settings' camera: every state of every page under /settings, by name.
 *
 *   npx next dev -p 3123      (as scripts/peek.mjs says)
 *   node scripts/look-settings.mjs                       every state, both themes: long
 *   node scripts/look-settings.mjs index reminder        everything whose name starts so
 *   node scripts/look-settings.mjs =account =data        those two exactly
 *   node scripts/look-settings.mjs reminder --theme light --size 320x568 --full --out r --dir /tmp/s
 *   node scripts/look-settings.mjs plan --theme light --also 393x852-dark,320x568-light,430x932-dark
 *                                        the same page turned dark, small and large without opening it
 *                                        again: a quarter of the wait
 *   node scripts/look-settings.mjs =index =reminder-on --desk --size 1280x800,1440x900
 *                                        on a computer: a mouse, and the tabs down the left
 *   node scripts/look-settings.mjs --list
 *
 * One sheet of pictures in --dir (LOOK_OUT, else /tmp/look-settings), and each on
 * its own beside it. It says aloud what a page threw, what was wider than the
 * phone, a word that lies on its key's picture, a line of words the tabs go through
 * on the first screen of the front page, and a step it could not take. (Look at 360
 * and 375 wide as well: what is right at 320, 393 and 430 has been wrong between
 * them.) Nothing real is touched: the person, the
 * database, the phone's notifications and Apple's store are all stood in for
 * (look-fixtures.mjs, app-store-stub.mjs).
 *
 * What a scene can say:
 *   at      its address
 *   name    what they are called (null: nothing yet); email: the address, where it is another
 *   who     "email" (the default), "google", "apple", "both", "pending" (a new
 *           email on its way), "guest" (the guest login's account), "nobody" (no
 *           account: an anonymous session)
 *   app     in the iPhone app; an object is what its store and phone hold (app-store-stub.mjs), and:
 *           refuses, hangs: a method of the phone's that fails, or never answers; link: Apple's sign-in is on
 *           this build, and "ok", "fail" or "hang" is what it does
 *   iphone  in Safari on an iPhone
 *   rings   what a browser's notifications are: { perm, answer, home, hour, held, tab, inside }
 *   plan    look-fixtures.mjs's plans: free, code, active3, ending, pastdue, lapsed
 *   net     [glob, status | "off" | "hang"] for a read that fails or never comes; "late 500": that status, once the
 *           sheet that asked has had time to be put away
 *   set     localStorage
 *   asleep  the page as the server sent it, before a script has run: the first thing anybody sees
 *   go      what to do once it is up
 */
import { mkdirSync, readFileSync } from "node:fs";
import { BASE, INSTAGRAM, IPHONE, LAUNCH, browserRings, dress, open, phone, playwright, sleep } from "./phone.mjs";
import { UA, appleRoutes, withStore } from "./app-store-stub.mjs";
import * as F from "./look-fixtures.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const DIR = String(flag("dir", process.env.LOOK_OUT ?? "/tmp/look-settings")).replace(/\/?$/, "/");
const OUT = flag("out", "settings"), FULL = !!flag("full", false), LIST = !!flag("list", false), DESK = !!flag("desk", false), COLS = Number(flag("cols", 0));
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light,dark")).split(",");
const ALSO = String(flag("also", "")).split(",").filter(Boolean).map((v) => { const [size, theme] = v.split("-"); return { size: size.split("x").map(Number), theme }; });

const press = (name, role = "button") => (page) => page.getByRole(role, { name }).first().click({ timeout: 8000 });
const row = (text) => (page) => page.locator("main .go-row", { hasText: text }).first().click({ timeout: 8000 });
const then = (...steps) => async (page) => { for (const s of steps) { if (typeof s === "number") await sleep(s); else await s(page); } };
const type = (sel, words) => (page) => page.locator(sel).fill(words);
/** The phone's keyboard comes up, as tall as it is on a phone that size: the page is not resized, only what can be seen of it (scripts/check-fields.mjs). */
const keyboard = (page) => page.evaluate(() => {
  const tall = () => (document.documentElement.clientHeight < 700 ? 253 : 336), v = window.visualViewport, k = document.createElement("div");
  Object.defineProperty(v, "height", { configurable: true, get: () => document.documentElement.clientHeight - tall() });
  const draw = () => { k.style.cssText = `position:fixed;inset:auto 0 0 0;height:${tall()}px;background:#8e8b92;z-index:99999`; };
  v.addEventListener("resize", draw); document.body.append(k); v.dispatchEvent(new Event("resize"));
});
/** From now on the phone answers no to this. */
const refuse = (method) => (page) => page.evaluate((method) => { const real = window.Capacitor.nativePromise; window.Capacitor.nativePromise = (p, m, o) => (m === method ? Promise.reject(new Error("no")) : real(p, m, o)); }, method);
const end = (page) => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
/** What is wrong with where things are on the front page, at whatever size it is: a word on a picture, which is always a fault, and a line the tabs cut on the first screen, which with the longest of names is only said. */
const misplaced = (page) => page.evaluate(() => {
  const lines = (el) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].filter((b) => b.width > 1); };
  const wrong = [], hits = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  for (const key of document.querySelectorAll(".choice.setting")) {
    const marks = [...key.querySelectorAll(".setting-pic :is(path, circle, rect)")].map((m) => m.getBoundingClientRect()).filter((b) => b.width < 200);
    /* the words themselves, without the room over and under a line of them */
    for (const w of [...lines(key.querySelector(".setting-name")), ...lines(key.querySelector(".setting-is"))]) { const ink = { left: w.left, right: w.right, top: w.top + w.height * 0.22, bottom: w.bottom - w.height * 0.2 }; if (marks.some((m) => hits(ink, m))) wrong.push(`A WORD OF "${key.querySelector(".setting-name").textContent}" IS ON ITS PICTURE`); }
  }
  const tabs = [...document.querySelectorAll("nav")].map((n) => n.getBoundingClientRect()).find((b) => b.top > innerHeight / 2);
  if (tabs && !scrollY) for (const el of document.querySelectorAll("main :is(.setting-name, .setting-is, .held-name, .go-words > span, .go-words > small)")) for (const w of lines(el)) if (w.top + w.height * 0.25 < tabs.top && w.bottom - w.height * 0.25 > tabs.top) wrong.push(`THE TABS CUT "${el.textContent.slice(0, 30)}"`);
  return [...new Set(wrong)];
});
/** What they are called, written again where it stands. */
const name = (words) => async (page) => { const f = page.locator("textarea[name=displayName]"); await f.click(); await f.fill(words); };
/** An hour later, or earlier, so many times; `held`: a thumb that stays on the key, and is still there. */
const hours = (way, n = 1, held = 0) => async (page) => { const k = page.locator(`[data-look=hour-${way}]`), b = await k.boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2]; for (let i = 1; i < n; i++) { await page.mouse.click(...at); await sleep(130); } await page.mouse.move(...at); await page.mouse.down(); await sleep(held || 60); if (!held) await page.mouse.up(); };
/** The first key of whatever sheet is up. */
const sheet = (page) => page.getByRole("dialog").getByRole("button").first().click();
/** The longest name there can be, and an address to go with it. */
const LONG = { name: "Wilhelmina Montgomery-Wu", email: "wilhelmina.montgomery-wu@students.somewhere-university.edu.au" };
/** The sheet put away while it is still asking. */
const away = (page) => page.keyboard.press("Escape");

const DB = "http://supabase.local/rest/v1/", AUTH = "http://supabase.local/auth/v1/";
const renews = { apple: "renews" };

export const SCENES = {
  /* the front page */
  "index": { at: "/settings" },
  "index-foot": { at: "/settings", go: end },
  "index-long": { at: "/settings", ...LONG },
  "index-nameless": { at: "/settings", name: null, set: { nameless: true } },
  "index-reminder": { at: "/settings", rings: { perm: "granted", hour: 18, held: true, home: true } },
  /* nobody has said anything, and their recordings are not here to say it for them */
  "index-unsaid": { at: "/settings", set: { unsaid: true, goalless: true }, net: [[`${DB}reps**`, "hang"]], early: true },
  /* two of the longest things there are to say on a key: two minutes, and a skill of eight letters */
  "index-two": { at: "/settings", set: { "ethos.daily": "2", trailing: true }, net: [[`${DB}reps**`, "none"]] },
  /* an iPhone's Safari, where nothing can ring: there is no row for it */
  "index-tab": { at: "/settings", rings: { tab: true } },
  "index-guest": { at: "/settings", who: "guest" },
  "index-nobody": { at: "/settings", who: "nobody" },
  "index-app": { at: "/settings", app: { notify: "granted" }, set: { hour: 18 } },
  "index-app-old": { at: "/settings", app: {} },
  "index-loading": { at: "/settings", net: [[`${DB}**`, "hang"], [`${AUTH}**`, "hang"]], set: { nameless: true }, early: true },
  "index-failed": { at: "/settings", net: [[`${DB}profiles**`, 500], [`${DB}billing**`, 500]], set: { nameless: true } },
  "index-declined": { at: "/settings", plan: "pastdue", go: end },
  "index-paid": { at: "/settings", plan: "active3", go: end },
  "index-tester": { at: "/settings", tester: true, go: end },

  /* the page about them */
  "account": { at: "/settings/account" },
  "account-foot": { at: "/settings/account", go: end },
  "account-long": { at: "/settings/account", ...LONG },
  "account-nameless": { at: "/settings/account", name: null, set: { nameless: true } },
  "account-writing": { at: "/settings/account", go: then(name("Timothy Vance"), 200) },
  "account-saving": { at: "/settings/account", net: [[`${DB}profiles**`, "writehang"]], go: then(name("Tim"), 200, (p) => p.keyboard.press("Enter"), 700) },
  "account-saved": { at: "/settings/account", go: then(name("Tim"), 200, (p) => p.keyboard.press("Enter"), 700) },
  "account-unsaved": { at: "/settings/account", net: [[`${DB}profiles**`, "write500"]], go: then(name("Tim"), 200, (p) => p.keyboard.press("Enter"), 900) },
  "account-unread": { at: "/settings/account", net: [[`${DB}profiles**`, 500]], set: { nameless: true } },
  "account-google": { at: "/settings/account", who: "google" },
  "account-both": { at: "/settings/account", who: "both" },
  "account-pending": { at: "/settings/account", who: "pending" },
  "account-pending-sent": { at: "/settings/account", who: "pending", go: then(press("Send it again"), 900) },
  "account-pending-soon": { at: "/settings/account", who: "pending", net: [[`${AUTH}user**`, "soon"]], go: then(press("Send it again"), 900) },
  "account-pending-kept": { at: "/settings/account", who: "pending", go: then(press("Keep the old one"), 500) },
  "account-app": { at: "/settings/account", app: { notify: "granted" } },
  "account-apple": { at: "/settings/account", app: { notify: "granted", link: "ok" } },
  "account-apple-linking": { at: "/settings/account", app: { link: "hang" }, go: then(press("Link Apple"), 900) },
  "account-apple-no": { at: "/settings/account", app: { link: "fail" }, go: then(press("Link Apple"), 1500) },
  "account-linking": { at: "/settings/account", net: [[`${AUTH}user/identities/authorize**`, "hang"]], go: then(press("Link Google"), 700) },
  "account-google-no": { at: "/settings/account", net: [[`${AUTH}user/identities/authorize**`, 500]], go: then(press("Link Google"), 1200) },
  "account-inside": { at: "/settings/account", rings: { inside: true } },
  "account-loading": { at: "/settings/account", asleep: true },
  "account-picture": { at: "/settings/account", go: then((p) => p.locator("[data-look=avatar]").click(), 1000) },
  "account-out": { at: "/settings/account", go: then(press("Sign out everywhere"), 900) },
  "account-out-no": { at: "/settings/account", net: [[`${AUTH}logout**`, 500]], go: then(press("Sign out everywhere"), 700, sheet, 1200) },
  "account-out-late": { at: "/settings/account", net: [[`${AUTH}logout**`, "late 500"]], go: then(press("Sign out everywhere"), 700, sheet, 300, away, 3200, end) },
  "account-out-over": { at: "/settings/account", net: [[`${AUTH}logout**`, 403]], go: then(press("Sign out everywhere"), 700, sheet, 1800) },
  "account-guest": { at: "/settings/account", who: "guest" },
  "account-guest-plan": { at: "/settings/account", who: "guest", app: renews },
  "account-guest-ask": { at: "/settings/account", who: "guest", app: renews, go: then(600, press(/^Sign out/), 900) },
  "account-plan": { at: "/settings/account", app: renews, go: then(900, end) },
  "account-nobody": { at: "/settings/account", who: "nobody", go: 1500 },
  "account-delete": { at: "/settings/account", go: then(press("Delete your account"), 1000) },
  "account-delete-typed": { at: "/settings/account", go: then(press("Delete your account"), 900, type("#delete-confirm", "DELETE"), 500) },
  "account-delete-keys": { at: "/settings/account", app: renews, go: then(1200, press("Delete your account"), 900, type("#delete-confirm", "DELE"), (p) => p.locator("#delete-confirm").focus(), keyboard, 900) },
  "account-deleting": { at: "/settings/account", net: [["**/api/account", "hang"]], go: then(press("Delete your account"), 900, type("#delete-confirm", "DELETE"), 300, press("Delete everything"), 900) },
  "account-delete-no": { at: "/settings/account", net: [["**/api/account", 500]], go: then(press("Delete your account"), 900, type("#delete-confirm", "DELETE"), 300, press("Delete everything"), 1200) },
  "account-delete-web": { at: "/settings/account", plan: "active3", go: then(1200, press("Delete your account"), 1000) },
  "account-delete-apple": { at: "/settings/account", app: renews, go: then(1200, press("Delete your account"), 1000) },
  "account-gone": { at: "/settings/account", net: [["**/api/account", 200]], go: then(press("Delete your account"), 900, type("#delete-confirm", "DELETE"), 300, press("Delete everything"), 1500) },
  "account-gone-apple": { at: "/settings/account", app: renews, net: [["**/api/account", 200]], go: then(1200, press("Delete your account"), 900, type("#delete-confirm", "DELETE"), 300, press("Delete everything"), 1500) },
  "email": { at: "/settings/account/email" },
  "email-wrong": { at: "/settings/account/email", go: then(type("#email", "tim@example.com"), 200, press("Send the link"), 700) },
  "email-sent": { at: "/settings/account/email", go: then(type("#email", "timothy.a.much.longer.name@example.com"), 200, press("Send the link"), 1200) },
  "email-keys": { at: "/settings/account/email", go: then(type("#email", "tim@some"), (p) => p.locator("#email").focus(), keyboard, 900) },
  "password": { at: "/settings/account/password" },
  "password-wrong": { at: "/settings/account/password", net: [[`${AUTH}token**`, "badpass"]], go: then(type("#current-password", "not it at all"), type("#password", "a new long phrase"), 200, press("Change password"), 1200) },
  "password-done": { at: "/settings/account/password", go: then(type("#current-password", "old horse battery"), type("#password", "a new long phrase"), 200, press("Change password"), 2500) },
  "password-first": { at: "/settings/account/password", who: "google" },

  /* how you practise */
  "goal": { at: "/settings/practice/goal", go: 1800 },
  "goal-picked": { at: "/settings/practice/goal", go: then(1500, press("Think on my feet when asked", "radio"), 900) },
  "daily": { at: "/settings/practice/daily", go: 1800 },
  "daily-three": { at: "/settings/practice/daily", go: then(1500, press(/^3/, "radio"), 900) },
  "daily-unsent": { at: "/settings/practice/daily", net: [[`${DB}onboarding**`, 500]], go: then(1500, press(/^2/, "radio"), 1500) },
  "focus": { at: "/settings/practice/focus", go: 1800 },
  "focus-next": { at: "/settings/practice/focus", go: then(1500, press(/I rush/, "radio"), 900) },
  "focus-none": { at: "/settings/practice/focus", set: { unsaid: true }, go: 1800 },

  /* the reminder, in a browser */
  "reminder-off": { at: "/settings/notifications", rings: { perm: "default", home: true } },
  "reminder-kept": { at: "/settings/notifications", rings: { perm: "default", home: true, hour: 21 } },
  "reminder-asking": { at: "/settings/notifications", rings: { perm: "default", answer: "hang", home: true }, go: then(press(/Daily reminder/, "switch"), 700) },
  /* turned on here: the hours are seen to open */
  "reminder-turned": { at: "/settings/notifications", rings: { perm: "default", answer: "granted", home: true }, go: then(press(/Daily reminder/, "switch"), 1500) },
  "reminder-on": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 18, held: true } },
  "reminder-moved": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 18, held: true }, go: then(hours("later", 2), 1500) },
  /* the last hour of the day: there is no later one, and its key is flat */
  "reminder-last": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 21, held: true } },
  "reminder-first": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 7, held: true } },
  "reminder-ten": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 10, held: true } },
  "reminder-held": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 18, held: true }, go: hours("earlier", 1, 900) },
  "reminder-tested": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 18, held: true }, go: then(press("Send me one now"), 1200) },
  "reminder-waits": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 18, held: true }, net: [["**/api/push/test", 429]], go: then(press("Send me one now"), 1200) },
  "reminder-untested": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 18, held: true }, net: [["**/api/push/test", 500]], go: then(press("Send me one now"), 1200) },
  "reminder-gone": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 18, held: true }, net: [["**/api/push/test", 410]], go: then(press("Send me one now"), 1200) },
  "reminder-lost": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 18 } },
  "reminder-blocked": { at: "/settings/notifications", rings: { perm: "denied", home: true, hour: 21 } },
  "reminder-desk": { at: "/settings/notifications", rings: { perm: "granted", hour: 18 } },
  "reminder-blocked-desk": { at: "/settings/notifications", rings: { perm: "denied", hour: 18 }, go: then(press("Look again"), 900) },
  /* an iPhone's Safari and another app's browser, where nothing can ring: an old link goes back to Settings */
  "reminder-tab": { at: "/settings/notifications", rings: { tab: true, hour: 21 }, go: 3000 },
  "reminder-quiet": { at: "/settings/notifications", rings: { perm: "granted", home: true, hour: 23, held: true } },
  /* and in the app */
  "reminder-app-off": { at: "/settings/notifications", app: { notify: "prompt" } },
  "reminder-app-on": { at: "/settings/notifications", app: { notify: "granted" }, set: { hour: 18 } },
  "reminder-app-no": { at: "/settings/notifications", app: { notify: "prompt", answer: "denied" }, go: then(press(/Daily reminder/, "switch"), 1200) },
  "reminder-app-kept": { at: "/settings/notifications", app: { notify: "prompt" }, set: { hour: 18 } },
  "reminder-app-failed": { at: "/settings/notifications", app: { notify: "granted", refuses: "schedule" }, set: { hour: 18 } },
  "reminder-app-tested": { at: "/settings/notifications", app: { notify: "granted" }, set: { hour: 18 }, go: then(press("Send me one now"), 900) },

  "reminder-app-untested": { at: "/settings/notifications", app: { notify: "granted" }, set: { hour: 18 }, go: then(700, refuse("schedule"), press("Send me one now"), 900) },

  /* how it looks */
  "appearance": { at: "/settings/appearance" },
  "appearance-crash": { at: "/settings/appearance", set: { "ethos.lite": "crash" } },
  "appearance-gpu": { at: "/settings/appearance", set: { "ethos.lite": "gpu" } },
  "appearance-device": { at: "/settings/appearance", set: { "ethos.lite": "device" }, iphone: true },
  "appearance-large": { at: "/settings/appearance", large: 21 },

  /* the plan */
  "plan": { at: "/settings/plan" },
  "plan-code": { at: "/settings/plan", plan: "code" },
  "plan-settling": { at: "/settings/plan", plan: "lapsed" },
  "plan-paid": { at: "/settings/plan", plan: "active3" },
  "plan-declined": { at: "/settings/plan", plan: "pastdue" },
  "plan-ending": { at: "/settings/plan", plan: "ending" },
  "plan-loading": { at: "/settings/plan", net: [[`${DB}billing**`, "hang"], [`${DB}profiles**`, "hang"]], early: true },
  "plan-failed": { at: "/settings/plan", net: [[`${DB}billing**`, 500], [`${DB}profiles**`, 500]] },
  "plan-app": { at: "/settings/plan", app: { notify: "granted" } },
  "plan-app-restoring": { at: "/settings/plan", app: { restore: "hang" }, go: then(press("Restore purchases"), 900) },
  "plan-app-restored": { at: "/settings/plan", app: {}, go: then(press("Restore purchases"), 1800) },
  /* it worked: from then on the account's own records say so too */
  "plan-app-restored-on": { at: "/settings/plan", app: { owned: true }, go: then((p) => appleRoutes(p.context(), { apple: "renews" }), press("Restore purchases"), 2200) },
  "plan-app-restored-other": { at: "/settings/plan", app: { owned: true, verify: "other" }, go: then(press("Restore purchases"), 1800) },
  "plan-app-restored-kept": { at: "/settings/plan", app: { owned: true, verify: "down" }, go: then(press("Restore purchases"), 1800) },
  "plan-app-restored-no": { at: "/settings/plan", app: { refuses: "restorePurchases" }, go: then(press("Restore purchases"), 1800) },
  "plan-app-paid": { at: "/settings/plan", app: { apple: "renews" } },
  "plan-app-trial": { at: "/settings/plan", app: { apple: "trialRenews", notify: "granted" } },
  "plan-app-trial-reading": { at: "/settings/plan", app: { apple: "trialRenews", notify: "granted", hangs: "getPending" } },
  "plan-app-trial-booking": { at: "/settings/plan", app: { apple: "trialRenews", notify: "granted", hangs: "schedule" }, go: then(900, (p) => p.locator('[data-look="plan-trial-remind"]').getByRole("button").first().click({ timeout: 6000 }), 900) },
  "plan-app-trial-set": { at: "/settings/plan", app: { apple: "trialRenews", notify: "granted" }, go: then(900, (p) => p.locator('[data-look="plan-trial-remind"]').getByRole("button").first().click({ timeout: 6000 }), 1200) },
  "plan-app-trial-no": { at: "/settings/plan", app: { apple: "trialRenews", notify: "denied" } },
  "plan-app-trial-ending": { at: "/settings/plan", app: { apple: "trialEnding", notify: "granted" } },

  /* what is kept, and taking it away */
  "data": { at: "/settings/data", yes: true },
  "data-foot": { at: "/settings/data", yes: true, go: end },
  "data-no": { at: "/settings/data" },
  "data-never": { at: "/settings/data", net: [[`${DB}reps**`, "none"]] },
  "data-withdraw": { at: "/settings/data", yes: true, go: then(press(/Stop sending/), 900) },
  "data-withdrawing": { at: "/settings/data", yes: true, net: [[`${AUTH}user**`, "writehang"]], go: then(press(/Stop sending/), 700, sheet, 900) },
  "data-withdraw-no": { at: "/settings/data", yes: true, net: [[`${AUTH}user**`, "write500"]], go: then(press(/Stop sending/), 700, sheet, 1500) },
  "data-change": { at: "/settings/data", go: then(press(/Change your answer/), 1000) },
  "data-building": { at: "/settings/data", yes: true, net: [[`${DB}lexicon**`, "hang"]], go: then(press("Download your data"), 900) },
  "data-unbuilt": { at: "/settings/data", yes: true, net: [[`${DB}lexicon**`, 500]], go: then(press("Download your data"), 1800) },
  "data-saved": { at: "/settings/data", yes: true, go: then(press("Download your data"), 1300) },
  "data-delete": { at: "/settings/data", yes: true, go: then(press("Delete your account"), 1000) },
  "data-came": { at: "/settings/data?delete=1", yes: true, go: 1200 },
  "data-guest": { at: "/settings/data", who: "guest", go: end },
  "data-ready": { at: "/settings/data", yes: true, app: { shares: "files" }, go: then(press("Download your data"), 2000) },
  "data-unshared": { at: "/settings/data", yes: true, app: { shares: "refuses" }, go: then(press("Download your data"), 2000, press(/Save your file/), 900) },
  "data-wipe": { at: "/settings/data", yes: true, go: then(press(/^Delete all/), 1000) },
  "data-wiping": { at: "/settings/data", yes: true, net: [["**/api/recordings", "hang"]], go: then(press(/^Delete all/), 900, sheet, 700) },
  "data-wipe-no": { at: "/settings/data", yes: true, net: [["**/api/recordings", 500]], go: then(press(/^Delete all/), 900, sheet, 1200) },
  "data-wiped": { at: "/settings/data", yes: true, net: [["**/api/recordings", "wiped"]], go: then(press(/^Delete all/), 900, sheet, 1500) },
  "data-nobody": { at: "/settings/data", who: "nobody" },
  "data-nobody-ask": { at: "/settings/data", who: "nobody", go: then(press("Delete everything here"), 1000) },
  "stored": { at: "/settings/data/stored" },
  "stored-open": { at: "/settings/data/stored", go: then((p) => p.getByText("Your words and numbers").click(), 600) },
  "stored-camera": { at: "/settings/data/stored", go: then((p) => p.getByText("Your camera").first().click(), 600, end) },
  "stored-phone": { at: "/settings/data/stored", go: then((p) => p.getByText("This phone").click(), 600, end) },

  /* the fifth thing asked twice, on its own page (app/tester) */
  "stop-testing": { at: "/tester?from=settings", tester: true, go: then(1500, press("Stop testing"), 900) },

  /* help */
  "help": { at: "/settings/help" },
  "help-open": { at: "/settings/help", go: then((p) => p.getByText("How is my score worked out?").click(), 600) },
  "help-foot": { at: "/settings/help", go: end },
  "help-cancel": { at: "/settings/help", net: [[`${DB}billing**`, 500]], go: then((p) => p.getByText("How do I cancel Premium?").click(), 600) },
};
if (LIST) { console.log(Object.keys(SCENES).join("\n")); process.exit(0); }
const wanted = argv.length ? Object.keys(SCENES).filter((n) => argv.some((a) => (a.startsWith("=") ? n === a.slice(1) : n.startsWith(a)))) : Object.keys(SCENES);
if (!wanted.length) { console.log(`no scene called ${argv.join(" ")}`); process.exit(1); }

const YES = { ai_consent: { v: 1, at: new Date(Date.now() - 3 * 86_400_000).toISOString() } };
function userFor(who = "email", yes = false, address = null) {
  const ways = { google: ["google"], apple: ["apple"], both: ["email", "apple", "google"] }[who] ?? ["email"];
  const email = who === "guest" ? "guest-u1@guest.speakethos.com" : who === "apple" ? "x7q2k9@privaterelay.appleid.com" : address ?? "tim@example.com";
  if (who === "nobody") return { ...F.session.user, email: "", is_anonymous: true, new_email: "guest@example.com", identities: [], user_metadata: {} };
  return { ...F.session.user, email, ...(who === "pending" ? { new_email: "timothy@somewhere.example", email_change_sent_at: new Date(Date.now() - 12 * 60_000).toISOString() } : null), app_metadata: { provider: ways[0], providers: ways, ...(who === "guest" ? { guest_login: true } : null) }, user_metadata: yes ? YES : {}, identities: ways.map((p) => ({ id: p, provider: p, identity_id: p, user_id: "u1", identity_data: { email } })) };
}

const { chromium } = await playwright();
mkdirSync(DIR, { recursive: true });
const browser = await chromium.launch(LAUNCH);
const shots = [];
let bad = 0;

async function shoot(name, [w, h], theme, at) {
  const s = SCENES[name];
  const { hour, unsaid, nameless, goalless, trailing, ...keys } = s.set ?? {};
  const rings = s.rings;
  const { context, page, said } = await phone(browser, { w, h, theme, desk: DESK, set: keys, ua: s.app ? UA : s.iphone ? IPHONE : rings?.inside ? INSTAGRAM : rings && !(rings.perm === "granted" && !rings.home) ? IPHONE : undefined });
  F.resetPlan(s.plan ?? "free");
  F.testerMode.tester = !!s.tester;
  const user = userFor(s.who, s.yes, s.email);
  const session = { ...F.session, user };
  await context.route("**/api/avatar", (r) => r.fulfill(F.json({ none: true }, 404)));
  await context.route("**/api/push/test", (r) => r.fulfill(F.json({ ok: true })));
  await context.route("**/api/ai-consent", (r) => r.fulfill(F.json({ required: true, consent: !!s.yes, version: 1 })));
  await context.route("http://supabase.local/auth/v1/user**", (r) => (s.who === "unread" ? undefined : r.request().method() === "OPTIONS" ? F.supabaseRoute(r) : r.fulfill(F.json(user))));
  await context.addInitScript(({ session, hour, unsaid, nameless, goalless, trailing, unread }) => {
    if (sessionStorage.getItem("look.seeded")) return;
    sessionStorage.setItem("look.seeded", "1");
    for (const k of ["sb-supabase-auth-token", "sb-supabase.local-auth-token"]) localStorage.setItem(k, JSON.stringify(unread ? { ...session, expires_at: 1 } : session));
    if (hour != null) { const p = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}"); localStorage.setItem("ethos.prefs", JSON.stringify({ ...p, reminderHour: hour })); }
    if (unsaid || nameless || goalless || trailing) { const o = JSON.parse(localStorage.getItem("ethos.onboarding")); if (unsaid) o.answers.pains = []; if (trailing) { o.answers.pains = ["trailing"]; o.answers.goal = "feet"; } if (goalless) o.answers.goal = null; if (nameless) o.answers.name = null; localStorage.setItem("ethos.onboarding", JSON.stringify(o)); }
  }, { session, hour, unsaid, nameless, goalless, trailing, unread: s.who === "unread" });
  if (s.name !== undefined) await context.route(`${DB}profiles**`, (r) => (r.request().method() === "GET" ? r.fulfill(F.json(/object/.test(r.request().headers().accept ?? "") ? { ...F.profile, display_name: s.name } : [{ ...F.profile, display_name: s.name }])) : r.fallback()));
  if (rings) await context.addInitScript(browserRings, rings);
  /* a phone whose text is larger: what an iPhone answers the probe with (scripts/check-text-size.mjs) */
  if (s.large) await context.addInitScript((body) => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...a) => (a[0] === "font" && a[1] === "-apple-system-body") || supports(...a);
    const real = window.getComputedStyle.bind(window);
    window.getComputedStyle = (el, ...rest) => { const cs = real(el, ...rest); return el?.tagName === "SPAN" && el.parentElement === document.documentElement && el.style.visibility === "hidden" ? new Proxy(cs, { get: (t, k) => (k === "fontSize" ? `${body}px` : typeof t[k] === "function" ? t[k].bind(t) : t[k]) }) : cs; };
  }, s.large);
  if (s.app) {
    const { shares, refuses, hangs, link, ...store } = s.app;
    await withStore(context, { storefront: "AU", ...store });
    await context.addInitScript(({ shares, refuses, hangs, link }) => {
      Object.defineProperty(Navigator.prototype, "canShare", { value: () => !!shares, configurable: true });
      Object.defineProperty(Navigator.prototype, "share", { configurable: true, value: async () => { if (shares === "refuses") throw new Error("no"); } });
      const real = window.Capacitor.nativePromise;
      /* Apple's own sheet, as the shell hands it over (scripts/check-apple-signin.mjs) */
      const apple = { ping: { pong: true, version: 2 }, capabilities: { appleSignIn: true, version: 2 }, signInWithApple: { identityToken: "eyJhbGciOiJSUzI1NiJ9.eyJpc3MiOiJodHRwczovL2FwcGxlaWQuYXBwbGUuY29tIn0.sig", authorizationCode: "c0de", user: "001.apple", email: "x7@privaterelay.appleid.com" } };
      if (link) window.Capacitor.PluginHeaders.push({ name: "EthosNative", methods: Object.keys(apple).map((name) => ({ name, rtype: "promise" })) });
      window.Capacitor.nativePromise = (p, m, o) => {
        if (m === refuses) return Promise.reject(new Error("no"));
        if (m === hangs) return new Promise(() => {});
        if (p !== "EthosNative" || !link) return real(p, m, o);
        return m === "signInWithApple" && link === "hang" ? new Promise(() => {}) : m === "signInWithApple" && link === "fail" ? Promise.reject({ code: "apple_unknown", message: "The operation couldn't be completed." }) : Promise.resolve(apple[m]);
      };
    }, { shares, refuses, hangs, link });
  }
  for (const [glob, how] of s.net ?? []) await context.route(glob, async (r) => {
    const write = r.request().method() !== "GET" && r.request().method() !== "OPTIONS";
    if (r.request().method() === "OPTIONS") return F.supabaseRoute(r);
    if (how === "hang") return undefined;
    if (how === "off") return r.abort();
    if (how === "writehang") return write ? undefined : r.fallback();
    if (how === "write500") return write ? r.fulfill(F.json({ message: "look: refused" }, 500)) : r.fallback();
    if (how === "none") return r.fulfill(F.json([]));
    if (how === "soon") return write ? r.fulfill(F.json({ code: 429, error_code: "over_email_send_rate_limit", msg: "For security purposes, you can only request this after 32 seconds." }, 429)) : r.fallback();
    if (how === "badpass") return r.fulfill(F.json({ error: "invalid_grant", error_description: "Invalid login credentials", msg: "Invalid login credentials", code: 400 }, 400));
    if (how === "wiped") return r.fulfill(F.json({ ok: true, deleted: 22 }));
    const late = /^late /.test(how), status = Number(String(how).replace("late ", ""));
    if (late) await sleep(2500);
    return r.fulfill(F.json(status >= 400 ? { message: "look: refused", code: "XX000" } : { ok: true }, status));
  });
  if (s.asleep) await page.route("**/_next/static/chunks/**", (r) => (r.request().resourceType() === "script" ? r.abort() : r.fallback()));
  const file = `${DIR}${OUT}-${name}-${w}x${h}-${theme}.png`;
  try {
    /* A page has woken up once React holds its first element. Under load the dev server now and then hands over a script cut short, and that page never does; and an address it is making again after an edit is a page that is not there, for as long as that takes. Either is opened again. */
    const awake = () => page.waitForFunction(() => { const m = document.querySelector("main"); return !!m && Object.keys(m).some((k) => k.startsWith("__react")); }, null, { timeout: 9000 }).then(() => true, () => false);
    const there = async () => {
      if (s.early || s.asleep) { await page.goto(`${BASE}${s.at}`, { waitUntil: "domcontentloaded" }); await page.waitForSelector("main", { timeout: 20000 }); }
      else await open(page, s.at, said);
      return (s.asleep || (await awake())) && !(await page.getByText("This page never said a word").count()) && !(await page.getByRole("heading", { name: "Nothing here", exact: true }).count());
    };
    for (let go = 1; ; go++) {
      if (await there().catch(() => false)) break;
      if (go === 4) { said.push("never woke up"); break; }
      said.length = 0;
      await sleep(4000);
    }
    await sleep(s.early || s.asleep ? 2200 : 700);
    if (typeof s.go === "number") await sleep(s.go); else if (s.go) await s.go(page);
    await sleep(500);
    const wide = await page.evaluate(() => (document.scrollingElement.scrollWidth > innerWidth ? "WIDER THAN THE PHONE" : null));
    if (wide) said.push(wide);
    if (s.at === "/settings" && !DESK) said.push(...(await misplaced(page)));
  } catch (e) { said.push(`FAILED ${e.message.split("\n")[0]}`); }
  if (await page.screenshot({ path: file, fullPage: FULL }).then(() => true, () => false)) shots.push({ at, name: `${name} ${w}x${h} ${theme}`, file });
  for (const [i, v] of ALSO.entries()) {
    try {
      const [vw, vh] = v.size, as = `${DIR}${OUT}-${name}-${vw}x${vh}-${v.theme}.png`;
      await dress(page, v.size, v.theme);
      await sleep(500);
      if (await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth)) said.push(`WIDER THAN THE PHONE at ${vw}`);
      if (s.at === "/settings") said.push(...(await misplaced(page)).map((w) => `${w} at ${vw}x${vh}`));
      await page.screenshot({ path: as, fullPage: FULL });
      shots.push({ at: at + 1000 * (i + 1), name: `${name} ${vw}x${vh} ${v.theme}`, file: as });
    } catch (e) { said.push(`FAILED ${e.message.split("\n")[0]}`); }
  }
  /* a page that fails on purpose says so in the console */
  for (const line of new Set(said)) { if (/^HTTP|^SAID/.test(line) && s.net) continue; if (/^(THREW|FAILED|WIDER|never|A WORD)/.test(line)) bad++; console.log(`${name} ${w}x${h} ${theme}: ${line}`); }
  await context.close();
}

const jobs = SIZES.flatMap((size) => THEMES.flatMap((theme) => wanted.map((name) => [name, size, theme]))).map((j, i) => [...j, i]);
/* Two at a time, and never two plans or two testers at once: those live in the fixtures. */
let next = 0;
await Promise.all(Array.from({ length: jobs.some(([n]) => SCENES[n].plan || SCENES[n].tester) ? 1 : 2 }, async () => { while (next < jobs.length) await shoot(...jobs[next++]); }));

shots.sort((a, b) => a.at - b.at);
if (shots.length > 1) {
  const cols = COLS || Math.min(6, wanted.length > 1 ? wanted.length : shots.length);
  const sheet = await browser.newPage({ viewport: { width: cols * 330 + 16, height: 900 }, deviceScaleFactor: 1 });
  await sheet.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${shots.map((s) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(s.file).toString("base64")}"><figcaption style="padding:4px 0">${s.name}</figcaption></figure>`).join("")}`);
  await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: `${DIR}${OUT}.png`, fullPage: true });
}
console.log(`${DIR}${shots.length > 1 ? `${OUT}.png` : shots[0]?.file.slice(DIR.length)}  (${shots.length} pictures${bad ? `, ${bad} to look into` : ""})`);
await browser.close();
process.exitCode = bad ? 1 : 0;
