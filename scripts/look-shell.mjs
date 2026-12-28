/**
 * What is round every screen, and what is seen of Ethos where Ethos is not: the tab bar
 * under a finger and half way across, a page with nothing at it, one that broke and all of
 * them broken at once, a page still on its way, no network at all, the ring a keyboard moves,
 * the public pages, the three emails, the iPhone's launch screen, the icons and the card a
 * link makes (docs/duo/audit/CHECKLIST.md, sections O, P and Q).
 *
 *   LOOK_BASE=http://localhost:3124 node scripts/look-shell.mjs          every one, light and dark
 *   node scripts/look-shell.mjs crash focus --theme dark --dir /tmp/x     these, or what starts with a name
 *   node scripts/look-shell.mjs --list
 *
 * A production build (`next build && next start`) for crash, crash-all and no-network: a dev
 * server's files are not made the way these two break them, and it keeps nothing for a phone
 * with no signal. The rest is the same on either. The way in is scripts/look-today.mjs, the
 * iPhone app's own page for no network is scripts/look-native.mjs, and a whole swipe is
 * scripts/look-swipe.mjs.
 *
 * Nothing is asked of the internet: an email's one picture is the file in public/.
 * It leaves with 1 when one of them never came.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { UNASKED } from "./look-fixtures.mjs";
import { BASE, LAUNCH, open, phone, playwright, sheet, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(`--${name}`); return i < 0 ? d : argv.splice(i, 2)[1]; };
const LIST = argv.includes("--list");
const DIR = String(flag("dir", "/tmp/look-shell")).replace(/\/?$/, "/");
const [W, H] = String(flag("size", "393x852")).split("x").map(Number);
const THEMES = String(flag("theme", "light,dark")).split(",");
const root = fileURLToPath(new URL("..", import.meta.url));
const data = (file) => `data:image/png;base64,${readFileSync(`${root}${file}`).toString("base64")}`;

/** A finger that stays down (`page.touchscreen` only taps). */
async function finger(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  return { down: (x, y) => send("touchStart", x, y), drag: async (a, b, y, steps = 9) => { for (let i = 1; i <= steps; i++) { await send("touchMove", a + ((b - a) * i) / steps, y); await sleep(16); } } };
}
/** The code of one screen, come broken: every module of it throws as it is run, or the one that says `only`. */
const breaks = (glob, only) => async (context) => context.route(glob, async (r) => {
  const res = await r.fetch(), text = await res.text(), all = [...text.matchAll(/\(e,t,[a-z]\)=>\{/g)].map((m) => m.index + m[0].length);
  const at = only ? all.filter((i) => i < text.indexOf(only)).slice(-1) : all;
  await r.fulfill({ response: res, body: at.reduceRight((out, i) => `${out.slice(0, i)}throw new Error("look: this one is broken");${out.slice(i)}`, text) });
});
/** Something of ours that is not a page of the app, on a ground of its own. */
const drawn = (body, css = "") => (theme) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>@font-face{font-family:Lexend;src:local("Lexend")}*{box-sizing:border-box}html,body{margin:0;height:100%}body{font-family:Lexend,system-ui,sans-serif;background:${theme === "dark" ? "#121212" : "#fff"};color:${theme === "dark" ? "#f3f1ef" : "#3a3633"}}${css}</style>${body(theme)}`;
/** A letter as the auth server fills it in; `had`, for the one that is two letters (docs/email.md): the account had an address before this one. */
const letter = (file, had = false) => ({ full: true, html: () => `<meta name="viewport" content="width=device-width">${readFileSync(`${root}supabase/auth-email-templates/${file}.html`, "utf8")
  .replace(/\{\{ if \.Email \}\}([\s\S]*?)(?:\{\{ else \}\}([\s\S]*?))?\{\{ end \}\}/g, (_, yes, no = "") => (had ? yes : no))
  .replace(/\{\{ \.NewEmail \}\}/g, "timothy@somewhere.example").replace(/\{\{ \.Email \}\}/g, "tim@example.com").replace(/\{\{[^}]*\}\}/g, "#").replace(/https:\/\/speakethos\.com\/email\/demos-letter\.png/g, data("public/email/demos-letter.png"))}` });
/** Tab, until what has the keyboard is this. */
const reach = (selector) => async (page) => { for (let i = 0; i < 60; i++) { await page.keyboard.press("Tab"); if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return sleep(400); } throw new Error(`the keyboard never came to ${selector}`); };
const top = (page) => page.evaluate(() => window.scrollTo(0, 0));
/** Read down to its foot, a screen at a time, so what waits to be come to has happened, and back up. */
const readDown = async (page) => { for (let y = 0, end = 1; y < end; y += 420) { end = await page.evaluate((y) => { window.scrollTo(0, y); return document.body.scrollHeight; }, y); await sleep(1100); } await sleep(1200); await top(page); await sleep(300); };

const DESK = { w: 1180, h: 800, desk: true };
/** at, then what makes it so (`before` the page is open, `go` once it is), and what has to be there. Or `html`: a drawing. */
const SCENES = {
  /* the four tabs, each the one you are on */
  "tab-today": { at: "/" }, "tab-games": { at: "/games" }, "tab-log": { at: "/history" }, "tab-you": { at: "/you" },
  /* a finger on another of them */
  "tab-pressed": { at: "/games", go: async (page) => { const b = await page.locator("nav a[href='/history']").first().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await sleep(140); } },
  /* the one thing each of the four does as it is chosen, all four at once and held at the top of it */
  "tab-does": { at: "/you", go: (page) => page.evaluate(() => { const bar = document.querySelector(".tabs"); for (const t of bar.querySelectorAll(".tab")) t.setAttribute("data-does", ""); for (const a of bar.getAnimations({ subtree: true })) { a.pause(); a.currentTime = 190; } }) },
  /* half way to the next one, and pulled past the last */
  "tab-swipe": { at: "/games", go: async (page) => { const f = await finger(page); await f.down(320, 150); await f.drag(320, 128, 150); await sleep(120); } },
  "tab-swipe-end": { at: "/you", go: async (page) => { const f = await finger(page); await f.down(320, 150); await f.drag(320, 90, 150); await sleep(120); } },
  /* a page's bar, once something has gone under it */
  "bar": { at: "/settings", go: async (page) => { await page.evaluate(() => window.scrollTo(0, 60)); await sleep(500); } },
  /* and one with a name too long for it, cut between two of its words */
  "bar-long": { at: "/rep/rep-3", go: async (page) => { await page.evaluate(() => window.scrollTo(0, 420)); await sleep(500); } },

  /* every key and card there is that is not orange, up, down, chosen, shut and working, big and small, and as they are on a coloured ground */
  "paper": { at: "/workbench/feel?part=paper", full: true }, "paper-small": { at: "/workbench/feel?part=paper&of=small", full: true }, "paper-room": { at: "/workbench/feel?part=paper&ground=room", full: true }, "paper-royal": { at: "/workbench/feel?part=paper&ground=royal", full: true },
  /* the small no: pressed, and it cannot be opened, so the words that say when are there to be read */
  "shut": { at: "/games", there: "main .pk[data-no]", go: async (page) => { const card = page.locator("main .pk[data-no]").first(); await card.evaluate((el) => el.scrollIntoView({ block: "center" })); await sleep(300); const b = await card.boundingBox(); await page.mouse.move(b.x + b.width * 0.7, b.y + b.height / 2); await page.mouse.down(); await page.waitForSelector("main [data-says-no]", { timeout: 2000 }); await sleep(260); } },
  "shut-key": { at: "/welcome#goal", fresh: true, go: async (page) => { await page.locator(".flow .key").first().click(); for (let i = 0; i < 8 && !(await page.$(".key[data-no]")); i++) { await page.locator(".flow .key:not([data-no])").first().click({ timeout: 4000 }).catch(() => {}); await sleep(1700); } const b = await page.locator(".key[data-no]").first().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForSelector(".key[data-says-no]", { timeout: 2000 }); await sleep(260); } },

  "nothing": { at: "/nope", there: "text=Nothing here" },
  "nothing-lesson": { at: "/lessons/nope", there: "text=Nothing here" },
  "crash": { at: "/games", before: breaks("**/_next/static/chunks/app/games/page*.js"), raw: true, there: "text=That one’s on me" },
  /* the tabs, which are round every screen and inside none */
  "crash-all": { at: "/games", before: breaks("**/_next/static/chunks/app/layout*.js", '"Sections"'), raw: true, there: "text=That one’s on me" },
  /* nothing broke: the signal went as the screen was opened, and its code is not here */
  "crash-offline": { at: "/", raw: true, before: async (context) => { await context.addInitScript(() => { window.__off = false; Object.defineProperty(navigator, "onLine", { get: () => !window.__off }); }); await context.route((u) => /app\/rep\/(page|layout)|app_rep_/.test(u.pathname), (r) => r.abort()); }, go: async (page) => { const deck = page.locator("main button.rc-disc"); await deck.waitFor({ timeout: 30_000 }); await sleep(1500); await page.evaluate(() => { window.__off = true; window.dispatchEvent(new Event("offline")); }); await deck.click({ noWaitAfter: true }); await page.locator("h1:has-text('needs a signal')").waitFor({ timeout: 20_000 }); await sleep(700); } },
  /* pressed, and the page has not come */
  "slow": { at: "/you", before: (context) => context.route((u) => u.searchParams.has("_rsc"), () => {}), go: async (page) => { const row = page.locator("main a.go-row[href='/shop']").first(); await row.scrollIntoViewIfNeeded(); await sleep(500); await row.click({ noWaitAfter: true }); await sleep(1400); } },
  /* a phone that has opened it before, with no network: a place it has kept, and one it has not */
  "no-network": { at: "/", worker: true, go: (page, context) => away(page, context, "/games") },
  "no-network-shop": { at: "/", worker: true, go: (page, context) => away(page, context, "/shop"), there: "text=The Shop needs a signal" },
  "no-network-today": { at: "/", worker: true, go: (page, context) => away(page, context, "/") },
  /* the same two without a worker, so on any server: the page that says which one it was, and the strip over the tabs where nothing on the page says it (components/OfflineNote.tsx) */
  "needs-a-signal": { at: "/offline?for=%2Fshop", before: (context) => context.addInitScript(() => Object.defineProperty(navigator, "onLine", { get: () => false })), there: "text=The Shop needs a signal" },
  "strip-offline-unasked": { at: "/games", set: UNASKED, go: async (page, context) => { await context.setOffline(true); await page.waitForSelector("[data-strip=offline] .toast", { timeout: 9000 }); await sleep(700); } },
  "strip-offline": { at: "/games", go: async (page, context) => { await context.setOffline(true); await page.waitForSelector("[data-strip=offline] .toast", { timeout: 9000 }); await sleep(700); } },

  /* the ring, on each kind of thing there is to press */
  "focus-count": { ...DESK, at: "/", go: reach("main .today-days") },
  "focus-record": { ...DESK, at: "/", go: reach("main .rc-deck a, main .rc-deck button") },
  "focus-tab": { ...DESK, at: "/", go: reach("nav a[href='/history']") },
  "focus-picture": { ...DESK, at: "/games", go: reach("main .key, main a[class*=key]") },
  "focus-row": { ...DESK, at: "/settings", go: reach("main .go-row") },
  "focus-switch": { ...DESK, at: "/settings", go: reach("main [role=switch]") },
  "focus-choice": { ...DESK, at: "/settings/practice/daily", go: reach("main [role=radio]") },
  "focus-field": { ...DESK, at: "/settings/account/email", go: reach("main input") },
  "focus-key": { ...DESK, at: "/settings/account", go: reach("main .key:not([data-size=s])") },

  "about": { at: "/about", fresh: true, full: true, go: readDown },
  "about-inside": { at: "/about?from=settings" },
  "terms": { at: "/terms", go: top },
  /* its prices, in the moment before the page knows whether it is in the app: as the server sent it */
  "terms-asleep": { at: "/terms", raw: true, before: (context) => context.route("**/_next/static/chunks/**", (r) => (r.request().resourceType() === "script" ? r.abort() : r.fallback())), go: async (page) => { await page.evaluate(() => { document.querySelector("[data-terms-billing]")?.scrollIntoView(); window.scrollBy(0, -100); }); } },
  "privacy": { at: "/privacy", go: top },

  "email-confirm": letter("confirm-signup"),
  "email-reset": letter("reset-password"),
  "email-change": letter("change-email", true), "email-first": letter("change-email"),
  /* native/ios/App/App/Base.lproj/LaunchScreen.storyboard: the name, 240 by 84, 34 over the middle of the orange */
  "launch": { html: drawn(() => `<div class="l"><img src="${data("native/ios/App/App/Assets.xcassets/SplashName.imageset/splash-name@3x.png")}"></div>`, ".l{position:fixed;inset:0;background:#f5600a}.l img{position:absolute;left:50%;top:50%;width:240px;height:84px;object-fit:contain;transform:translate(-50%,calc(-50% - 34px))}") },
  /* on a Home Screen: the App Store's, the web's own, the one a phone may cut to any shape, and the tab of a browser */
  "icons": { html: drawn((theme) => `<div class="g">${[["native/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", "iPhone", "23%"], ["public/apple-touch-icon.png", "Home Screen", "23%"], ["public/icon-192.png", "Installed", "23%"], ["public/icon-maskable-512.png", "In a circle", "50%"]].map(([f, n, r]) => `<div><img style="border-radius:${r}" src="${data(f)}"><p>Ethos</p><i>${n}</i></div>`).join("")}</div><div class="t"><img src="${data("app/icon.png")}"><span>Ethos</span></div>`, "body{background:linear-gradient(#6d86a8,#c9a59a)!important}.g{display:grid;grid-template-columns:1fr 1fr;gap:44px 20px;padding:110px 60px 0}.g div{text-align:center}.g img{width:96px;height:96px;display:block;margin:0 auto 8px}.g p{margin:0;font:500 15px Lexend,sans-serif;color:#fff}.g i{font:400 13px Lexend,sans-serif;color:#ffffffb0}.t{margin:70px 40px;background:#fff;color:#333;border-radius:12px;padding:12px 16px;display:flex;gap:10px;align-items:center;font:500 15px Lexend,sans-serif}.t img{width:20px;height:20px}") },
  /* in somebody's chat, which is where a link to it is seen */
  "card": { html: drawn((theme) => `<div class="c"><img src="${data("public/og.png")}"><div><b>Ethos: speaking practice that counts your ums</b><i>speakethos.com</i></div></div>`, `.c{margin:330px 24px 0 90px;border-radius:20px;overflow:hidden;background:#e9e9eb;color:#111}.c img{width:100%;display:block}.c div{padding:10px 14px 12px}.c b{display:block;font:600 15px/20px system-ui}.c i{font:400 13px system-ui;color:#666}`) },
};
/** The worker has what it keeps, and then there is no network; opened again there. */
async function away(page, context, path) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 0));
  for (let i = 0; i < 40; i++) { if (await page.evaluate(async () => { for (const k of await caches.keys()) if ((await (await caches.open(k)).keys()).length > 8) return true; return false; })) break; await sleep(500); }
  /* and the pieces of the page it is on, which it keeps as they are asked for */
  await page.reload({ waitUntil: "domcontentloaded" }); await sleep(2500);
  await context.setOffline(true);
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" }).catch(() => {});
  await sleep(3500);
}

if (LIST) { console.log(Object.keys(SCENES).join(" ")); process.exit(0); }
const names = Object.keys(SCENES).filter((n) => !argv.length || argv.some((a) => n === a || n.startsWith(`${a}-`)));
if (!names.length) { console.log(`Nothing called ${argv.join(", ")}. There is ${Object.keys(SCENES).join(" ")}`); process.exit(1); }
mkdirSync(DIR, { recursive: true });
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const shots = [];
let bad = 0;
for (const theme of THEMES) for (const name of names) {
  const s = SCENES[name], w = s.w ?? W, h = s.h ?? H;
  const file = `${DIR}${name}-${w}x${h}-${theme}.png`, wrong = [];
  const { context, page, said } = await phone(browser, { w, h, theme, desk: !!s.desk, fresh: !!s.fresh, worker: !!s.worker, set: s.set });
  try {
    if (s.html) { await page.emulateMedia({ colorScheme: theme }); await page.setContent(s.html(theme)); await sleep(300); }
    else {
      await s.before?.(context);
      if (s.raw) await page.goto(`${BASE}${s.at}`, { waitUntil: "domcontentloaded" });
      else if (s.there) await open(page, s.at, said);
      else if (!(await wake(page, s.at, said))) wrong.push("never woke up");
      if (s.there) await page.locator(`${s.there} >> visible=true`).first().waitFor({ timeout: 20_000 });
      await sleep(900);
      await s.go?.(page, context);
      await sleep(400);
    }
  } catch (e) { wrong.push(e.message.split("\n")[0]); }
  await page.screenshot({ path: file, fullPage: !!s.full }).catch((e) => wrong.push(e.message.split("\n")[0]));
  shots.push({ file, name: `${name} ${theme}` });
  /* a page that is broken on purpose says so in its console */
  if (!s.raw && !s.worker) wrong.push(...said.filter((x) => /^THREW/.test(x)));
  for (const x of new Set(wrong)) { bad++; console.log(`FAIL  ${name} ${theme}: ${x}`); }
  await context.close();
}
if (shots.length > 1) await sheet(browser, shots, `${DIR}shell.png`, Math.min(8, shots.length));
await browser.close();
console.log(`${shots.length} pictures, ${DIR}${shots.length > 1 ? "shell.png" : shots[0].file.split("/").pop()}${bad ? `, ${bad} to look at` : ""}`);
process.exit(bad ? 1 : 0);
