/**
 * The undo toast on Say it better, in a real browser (#435, #507).
 *
 * A phrase is taken off from its own sheet: the last row there asks once, and yes to that
 * closes both, the row leaves and the strip over the tabs says so as a status, and offers
 * it back until they leave the page. This walks what that promises: Undo
 * puts the same swap (its id, its date) back in its own place; the offer
 * stands, however slow somebody is to reach it, until it is pulled down behind the
 * tabs or they go; a second removal replaces the first's offer; the
 * keyboard lands on the next row and Ctrl+Z undoes, never from inside a
 * field; an undo tapped before its removal has answered never overtakes
 * it; a removal or an undo that fails says so with a retry; and a coach's
 * pair, which has no row of its own to take off, is hidden and shown
 * again through the test's table, and goes for good once the offer has.
 * The strip itself is components/ui/Strip.tsx, and one at a time (lib/strip-line.test.ts).
 *
 *   npx next dev -p 3123      (as for scripts/peek.mjs)
 *   node scripts/check-undo.mjs
 */
import { SAY_SAVED, json, sayMode, savedWordsMode, seed, session, supabaseRoute } from "./look-fixtures.mjs";
import { BASE, playwright, sleep, wake } from "./phone.mjs";

const { chromium } = await playwright();
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
/** What the table does to a write: refuse it, or hold it. */
const mode = { removeFails: false, restoreFails: false, removeDelay: 0 };
const wire = [];
/** What the server was asked to delete for good (app/api/say/off). */
const dropped = [];
/** "very cold → freezing", saved from a transcript: a row of saved_words. */
const FREEZING = SAY_SAVED[0].id;

async function open() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname.startsWith("/rest/v1/saved_words") && req.method() !== "GET" && req.method() !== "OPTIONS") {
      wire.push(`${req.method()} ${(url.searchParams.get("id") ?? (req.postDataJSON?.()?.id ?? "")).replace(/^eq\./, "")}`);
      if (req.method() === "DELETE") {
        if (mode.removeDelay) await sleep(mode.removeDelay);
        if (mode.removeFails) return route.fulfill(json({ code: "XX000", message: "check: refused" }, 500));
      }
      if (req.method() === "POST" && mode.restoreFails) return route.fulfill(json({ code: "XX000", message: "check: refused" }, 500));
    }
    return supabaseRoute(route);
  });
  await context.route("**/api/audio**", (route) => route.fulfill(json({ error: "Not here." }, 404)));
  await context.route("**/api/say/off", (route) => { dropped.push(route.request().postDataJSON().swaps); return route.fulfill(json({ ok: true })); });
  await context.addInitScript(seed, { theme: "light", session });
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 160)));
  Object.assign(sayMode, { on: true, dry: false, empty: false, table: "ok", written: [] });
  savedWordsMode.rows = SAY_SAVED.map((r) => ({ ...r }));
  savedWordsMode.fail = false;
  Object.assign(mode, { removeFails: false, restoreFails: false, removeDelay: 0 });
  wire.length = dropped.length = 0;
  await wake(page, "/say", [], "[data-say-list='learning'] button[data-say-row]");
  await sleep(500);
  return { context, page };
}

/** The better phrases a list shows, top to bottom. */
const list = (page, which) => page.evaluate((w) => [...document.querySelectorAll(`[data-say-list='${w}'] .say-pair > b`)].map((el) => el.textContent.trim()), which);
const row = (page, better) => page.locator("button[data-say-row]").filter({ has: page.locator(".say-pair > b", { hasText: new RegExp(`^${better}$`) }) });
/** Open a phrase's sheet from its row, and take it off the list from there. What it was asked is handed back. */
async function removeFromSheet(page, better) {
  await row(page, better).click();
  await page.waitForSelector("[data-look='say-off']");
  await sleep(500);
  await page.locator("[data-look='say-off']").click();
  const yes = page.getByRole("button", { name: "Take it off", exact: true });
  await yes.waitFor();
  await sleep(500);
  const asked = await page.locator("[role='dialog'] h2").last().textContent();
  await yes.click();
  return asked;
}
const toast = (page) =>
  page.evaluate(() => {
    const t = document.querySelector(".toast");
    return t ? { role: t.closest("[role]").getAttribute("role"), text: t.querySelector(".toast-text")?.textContent, leaving: t.hasAttribute("data-leaving") } : null;
  });

/** Pulled down behind the tabs it came from. */
async function pull(page) {
  const b = await page.locator(".toast .toast-text").boundingBox();
  const [x, y] = [b.x + 20, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) { await page.mouse.move(x, y + i * 7); await sleep(16); }
  await page.mouse.up();
}

// ---- 1. remove, then undo ---------------------------------------------------
{
  const { context, page } = await open();
  const before = await list(page, "learning");
  const asked = await removeFromSheet(page, "freezing");
  await page.waitForSelector(".toast");
  const t = await toast(page);
  ok("Yes closes the sheet and the swap is off the list at once", (await page.locator("[data-say-sheet]").count()) === 0 || !(await list(page, "learning")).includes("freezing"));
  await sleep(600);
  ok("the sheet has gone and so has the row", (await page.locator("[data-say-sheet]").count()) === 0 && !(await list(page, "learning")).includes("freezing"), (await list(page, "learning")).join("|"));
  ok("the toast is a status and says what left", t?.role === "status" && t.text === "“freezing” is off the list", JSON.stringify(t));
  ok("it was asked once, with the thing in the question", asked === "Take it off the list?" && (await page.locator('[role="dialog"]').count()) === 0, String(asked));
  const box = await page.evaluate(() => {
    const a = document.querySelector(".toast .key");
    const r = a.getBoundingClientRect();
    /* how tall it is to a finger: from the middle, up and down, for as long as it is what is under it */
    const hits = (dy) => { const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2 + dy); return !!e && (e === a || a.contains(e)); };
    let tall = 1; for (const way of [-1, 1]) for (let d = 1; d < 40 && hits(way * d); d++) tall++;
    const nav = document.querySelector('nav[aria-label="Sections"]').getBoundingClientRect();
    const tr = document.querySelector(".toast").getBoundingClientRect();
    return { tall, wide: Math.round(r.width), gap: Math.round(nav.top - tr.bottom), asWide: Math.abs(tr.left - nav.left) < 1 && Math.abs(tr.right - nav.right) < 1 };
  });
  ok("Undo is a 44px target, and the strip stands on the tab bar, as wide as it is", box.tall >= 44 && box.wide >= 44 && box.gap === 0 && box.asWide, JSON.stringify(box));
  await page.locator(".toast .key").click();
  await sleep(500);
  const back = await list(page, "learning");
  ok("Undo puts the swap back in its own place", back.join("|") === before.join("|"), `${back.join("|")} (was ${before.join("|")})`);
  ok(
    "the same row went back: its id and its date",
    wire.join(" | ") === `DELETE ${FREEZING} | POST ${FREEZING}` && savedWordsMode.rows.find((r) => r.id === FREEZING)?.created_at === SAY_SAVED[0].created_at,
    wire.join(" | ")
  );
  ok("the toast is gone once taken", (await toast(page)) === null);
  ok("the return is announced", (await page.locator("main p[role='status'].sr-only").textContent()) === "freezing is back");
  await context.close();
}

// ---- 2. it stands until they let it go, and a second removal replaces the first --
{
  const { context, page } = await open();
  await removeFromSheet(page, "freezing");
  await page.waitForSelector(".toast");
  await sleep(1500);
  await removeFromSheet(page, "landed");
  /* The swap comes off as its sheet goes, and the toast with it. */
  await page.waitForFunction(() => document.querySelector(".toast-text")?.textContent === "“landed” is off the list", null, { timeout: 3000 }).catch(() => {});
  await sleep(100);
  const t = await toast(page);
  ok("a second removal replaces the offer: one toast, the newest", (await page.locator(".toast").count()) === 1 && t?.text === "“landed” is off the list", JSON.stringify(t));
  await sleep(8000);
  ok("still offered after eight seconds: nobody is hurried", (await toast(page)) !== null);
  await pull(page);
  await sleep(500);
  ok("pulled down, it goes back behind the tabs", (await toast(page)) === null);
  ok(
    "what was let go stays removed",
    !(await list(page, "learning")).includes("freezing") && !(await list(page, "now")).includes("landed") && savedWordsMode.rows.length === 1,
    `${savedWordsMode.rows.length} saved`
  );
  await context.close();
}

// ---- 3. the keyboard --------------------------------------------------------
{
  const { context, page } = await open();
  await row(page, "freezing").focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-look='say-off']");
  await sleep(500);
  await page.locator("[data-look='say-off']").focus();
  await page.keyboard.press("Enter");
  const yes = page.getByRole("button", { name: "Take it off", exact: true });
  await yes.waitFor();
  await sleep(500);
  await yes.focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector(".toast");
  await sleep(700);
  const focused = await page.evaluate(() => {
    const w = document.activeElement?.querySelector?.(".say-pair > b");
    return w ? w.textContent.trim() : document.activeElement?.tagName;
  });
  ok("the keyboard lands on the next row once the sheet has gone", focused === "heavy rain", String(focused));
  await page.keyboard.press("Control+z");
  await sleep(500);
  ok("Ctrl+Z undoes", (await list(page, "learning")).includes("freezing") && (await toast(page)) === null);
  await context.close();
}

// ---- 4. an undo never overtakes the removal it undoes ------------------------
{
  const { context, page } = await open();
  mode.removeDelay = 1600;
  await removeFromSheet(page, "freezing");
  await page.waitForSelector(".toast");
  /* a key that has only just come up answers nobody (components/press/still.ts NEW_MS) */
  await sleep(450);
  await page.locator(".toast .key").click();
  await sleep(200);
  ok("the swap is back on screen before the removal has answered", (await list(page, "learning")).includes("freezing") && wire.length === 1);
  await sleep(2200);
  ok(
    "the put-back was sent after the removal landed, and the row is stored",
    wire.join(" | ") === `DELETE ${FREEZING} | POST ${FREEZING}` && savedWordsMode.rows.some((r) => r.id === FREEZING),
    wire.join(" | ")
  );
  await context.close();
}

// ---- 5. a removal that fails -------------------------------------------------
{
  const { context, page } = await open();
  mode.removeFails = true;
  await removeFromSheet(page, "freezing");
  await sleep(1000);
  const line = await page.locator("main [role='alert']").first().textContent().catch(() => "");
  ok(
    "a removal that fails puts the swap back and says so, with a retry",
    (await list(page, "learning")).includes("freezing") && /“freezing” didn’t come off the list\./.test(line ?? "") && /Try again/.test(line ?? ""),
    String(line)
  );
  ok("and its offer is withdrawn", (await toast(page)) === null);
  await context.close();
}

// ---- 6. an undo that fails ---------------------------------------------------
{
  const { context, page } = await open();
  mode.restoreFails = true;
  await removeFromSheet(page, "freezing");
  await page.waitForSelector(".toast");
  await sleep(300);
  await page.locator(".toast .key").click();
  await sleep(800);
  const line = await page.locator("main [role='alert']").first().textContent().catch(() => "");
  ok("an undo that fails takes the swap off again and says so", !(await list(page, "learning")).includes("freezing") && /“freezing” didn’t come back\./.test(line ?? ""), String(line));
  mode.restoreFails = false;
  await page.locator("main [role='alert'] button").first().click();
  await sleep(600);
  ok("its Try again puts it back", (await list(page, "learning")).includes("freezing") && savedWordsMode.rows.some((r) => r.id === FREEZING));
  await context.close();
}

// ---- 7. a coach's pair: hidden through the test's table, and back -----------
{
  const { context, page } = await open();
  await removeFromSheet(page, "heavy rain");
  await page.waitForSelector(".toast");
  await sleep(500);
  const off = sayMode.written.filter((w) => /^c:/.test(w.swap ?? "")).pop();
  ok("a coach's pair comes off the list and its state says hidden", !(await list(page, "learning")).includes("heavy rain") && off?.hidden === true, JSON.stringify(off));
  await page.locator(".toast .key").click();
  await sleep(700);
  const on = sayMode.written.filter((w) => /^c:/.test(w.swap ?? "")).pop();
  ok("Undo shows it again, same place, its test day kept", (await list(page, "learning")).includes("heavy rain") && on?.hidden === false && on?.due === off?.due, JSON.stringify(on));
  ok("the coach's own row was never touched", !wire.some((w) => w.startsWith("DELETE") && !w.includes(FREEZING)));
  /* taken off again, and left: the page may not write that table, so the server is asked, by name */
  await removeFromSheet(page, "heavy rain");
  await page.waitForSelector(".toast");
  await sleep(1500);
  ok("nothing is asked for while it can still be put back, or once it was", dropped.length === 0, JSON.stringify(dropped));
  await page.locator('nav.tabs a[href="/you"]').click();
  /* once they are there, however long a busy machine takes over it */
  await page.waitForURL((u) => u.pathname === "/you", { timeout: 60_000 });
  for (let i = 0; i < 40 && !dropped.length; i++) await sleep(200);
  await sleep(300);
  ok("once they have left, the phrase itself is deleted", JSON.stringify(dropped) === JSON.stringify([[off.swap]]), JSON.stringify(dropped));
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass);
console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
process.exit(failed.length ? 1 : 0);
