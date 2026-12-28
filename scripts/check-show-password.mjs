/**
 * Show / Hide on every password field (#463), in a real browser: sign-up
 * and sign-in, light and dark. The button sits inside the field at 44px,
 * is named "Show password", shows the password without taking the focus
 * or moving the caret, says Hide, hides again, and sending the form puts
 * the dots back so a password manager sees a password field.
 *
 * And signing in with nothing but a keyboard: from the email, Tab goes to the
 * password, to Show, to the key and only then to the way to a new one, though
 * that is drawn right under the password; and Enter in either field signs in.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-show-password.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const { supabaseRoute } = await import("./look-fixtures.mjs");
const { byEmail } = await import("./auth-form.mjs");
const { patient } = await import("./phone.mjs");
const OUT = process.env.SHOTS ?? null;
const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
const check = [];
const ok = (n, p, d = "") => { check.push(p); console.log(`${p ? "PASS" : "FAIL"}  ${n}${d ? `  (${d})` : ""}`); };
for (const theme of ["light", "dark"]) for (const path of ["/signup", "/signin"]) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block", colorScheme: theme });
  /* the answer is held once the form is sent, so the field is looked at while the password is on its way: an answer takes the page on to the next one */
  let held = 0;
  await context.route("http://supabase.local/**", async (route) => { if (held) await new Promise((r) => setTimeout(r, held)); return supabaseRoute(route).catch(() => {}); });
  await context.addInitScript((theme) => { localStorage.setItem("ethos.prefs", JSON.stringify({ theme })); const c = document.createElement("style"); c.textContent = "nextjs-portal{display:none!important}"; document.addEventListener("DOMContentLoaded", () => document.head.appendChild(c)); }, theme);
  const page = patient(await context.newPage());
  await page.goto(BASE + path);
  await (await byEmail(page)).fill("tim@example.com");
  const field = page.locator("#password");
  await field.fill("my red bike");
  await field.focus();
  await page.evaluate(() => document.querySelector("#password").setSelectionRange(3, 3));
  const btn = page.locator("[data-show-password]");
  const b = await btn.boundingBox(); const f = await field.boundingBox();
  ok(`${theme} ${path}: Show sits inside the field, 44px tall`, b.height >= 44 && b.x + b.width <= f.x + f.width + 0.5 && b.y >= f.y - 0.5, `${Math.round(b.width)}x${Math.round(b.height)}`);
  ok(`${theme} ${path}: named Show password`, (await btn.getAttribute("aria-label")) === "Show password" && (await btn.textContent()) === "Show");
  await page.waitForTimeout(400);
  if (OUT) await page.screenshot({ path: `${OUT}/show-hidden-${path.slice(1)}-${theme}.png`, clip: { x: 0, y: f.y - 40, width: 390, height: 140 } });
  await btn.tap();
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ type: document.querySelector("#password").type, focused: document.activeElement?.id, caret: document.querySelector("#password").selectionStart }));
  ok(`${theme} ${path}: a tap shows it, keeps the focus and the caret`, after.type === "text" && after.focused === "password" && after.caret === 3, JSON.stringify(after));
  ok(`${theme} ${path}: the button now says Hide`, (await btn.textContent()) === "Hide" && (await btn.getAttribute("aria-pressed")) === "true");
  if (OUT) await page.screenshot({ path: `${OUT}/show-shown-${path.slice(1)}-${theme}.png`, clip: { x: 0, y: f.y - 40, width: 390, height: 140 } });
  const text = await field.evaluate((el) => { const cs = getComputedStyle(el); return { pr: cs.paddingRight }; });
  ok(`${theme} ${path}: typed text stops before the button`, parseFloat(text.pr) >= b.width, text.pr);
  await btn.tap();
  ok(`${theme} ${path}: and hides again`, (await field.getAttribute("type")) === "password");
  await btn.tap();
  const shown = await field.getAttribute("type");
  held = 2500;
  await page.locator("form").evaluate((f) => f.requestSubmit());
  await page.waitForTimeout(300);
  const sent = await field.getAttribute("type", { timeout: 1500 }).catch(() => "no field");
  ok(`${theme} ${path}: sending the form puts the dots back`, shown === "text" && sent === "password", `${shown}, then ${sent}`);
  await context.close();
}
/* A keyboard and nothing else, as on a laptop. The way to a new password was between the two fields, so what was typed after Tab went nowhere, and Enter opened its page. */
for (const [w, h] of [[393, 852], [1280, 800]]) for (const from of ["email", "password"]) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block" });
  const sent = [];
  await context.addInitScript(() => { const c = document.createElement("style"); c.textContent = "nextjs-portal{display:none!important}"; document.addEventListener("DOMContentLoaded", () => document.head.appendChild(c)); });
  await context.route("http://supabase.local/**", async (route) => { const r = route.request(); if (/\/token\?grant_type=password/.test(r.url())) sent.push(r.postDataJSON()); return supabaseRoute(route).catch(() => {}); });
  const page = patient(await context.newPage());
  await page.goto(`${BASE}/signin`);
  await (await byEmail(page)).focus();
  const on = () => page.evaluate(() => { const el = document.activeElement; return el.id || el.getAttribute("aria-label") || (el.querySelector(".key-now") ?? el).textContent.trim(); });
  const at = `${w} wide, Enter in the ${from}`;
  await page.keyboard.type("tim@example.com");
  await page.keyboard.press("Tab");
  ok(`${at}: Tab goes from the email to the password`, (await on()) === "password", await on());
  await page.keyboard.type("my red bike");
  const went = [];
  for (let i = 0; i < 3; i++) { await page.keyboard.press("Tab"); went.push(await on()); }
  ok(`${at}: then to Show, to the key, and last to the way to a new one`, went.join(" > ") === "Show password > Sign in > Forgot your password?", went.join(" > "));
  const under = await page.evaluate(() => { const box = document.querySelector("#password").getBoundingClientRect(), way = [...document.querySelectorAll("a")].find((a) => /^Forgot/.test(a.textContent)).getBoundingClientRect(), key = document.querySelector("[type=submit]").getBoundingClientRect(); return { below: Math.round(way.top - box.bottom), left: Math.round(way.left - box.left), over: Math.round(key.top - way.bottom) }; });
  ok(`${at}: which is drawn under the password's box, at its left, and over the key`, under.below >= 4 && under.below <= 16 && Math.abs(under.left) <= 1 && under.over > 8, JSON.stringify(under));
  await page.locator(`#${from}`).focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1500);
  ok(`${at}: signs in with what was typed`, sent.length === 1 && sent[0].email === "tim@example.com" && sent[0].password === "my red bike", `${sent.length} sent, at ${page.url()}`);
  await context.close();
}
/* Settings' Password page (#479): the password now and the new one, each with Show. */
{
  const { seed, session } = await import("./look-fixtures.mjs");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.addInitScript(seed, { theme: "light", session });
  const page = patient(await context.newPage());
  await page.goto(BASE + "/settings/account/password");
  for (const id of ["current-password", "password"]) {
    const field = page.locator(`#${id}`);
    await field.waitFor({ timeout: 30000 });
    await field.fill("my red bike");
    const btn = field.locator("xpath=following-sibling::button[@data-show-password]");
    const b = await btn.boundingBox();
    const f = await field.boundingBox();
    ok(`/settings/account/password #${id}: Show sits inside the field, 44px tall`, !!b && b.height >= 44 && b.x + b.width <= f.x + f.width + 0.5, b ? `${Math.round(b.width)}x${Math.round(b.height)}` : "none");
    await btn.tap();
    await page.waitForTimeout(250);
    ok(`/settings/account/password #${id}: a tap shows it`, (await field.getAttribute("type")) === "text" && (await btn.getAttribute("aria-label")) === "Hide password");
    await btn.tap();
  }
  await context.close();
}
await browser.close();
console.log(`${check.filter(Boolean).length}/${check.length} passed`);
process.exit(check.every(Boolean) ? 0 : 1);
