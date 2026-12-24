/**
 * The 11px floor, measured on every screen (#450).
 *
 * The smallest type an iPhone sets is 11pt. The app's micro labels, its
 * unit suffixes and a narrow tile's unit were 10. They are 11 now, and
 * 10% more ink does not fit where 10 was cut to the pixel, so this walks
 * the app at 390 and at 320 and checks what the change could break:
 *
 *   1. nothing a person reads is under 11px, on any screen, the results
 *      and their sheet included. The one exception is named: the cents
 *      on the paywall stair's faces, a price's superscript;
 *   2. no column head or tile label prints over its neighbour, or closer
 *      to it than 3px, and no page scrolls sideways;
 *   3. the Log, at five widths: every recording's title (what was
 *      talked about) whole, in three lines at most, its number on the
 *      row's middle, and every row one height that a thumb can hit;
 *   4. a recording's take line at 320 (the three tiles' place since
 *      #458): one line of words, on the column, at the floor or over;
 *   5. no heavy line of letters is tracked past -0.015em (#454): Outfit
 *      at 700 and over is drawn close, and past that its pairs touch
 *      ("st", "ct", "with"). Numbers are not letters and keep their own
 *      tracking; the roulette's reel is the one named exception;
 *   6. no title ends in a full stop (#454): a heading of one sentence is
 *      a name, and two sentences keep both stops. What Demos says, in
 *      his bubble, is speech and keeps its own.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-type.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { analyzeBody, json, seed, session, supabaseRoute, SAVED_ROWS, savedWordsMode } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const FLOOR = 11;
/** The tightest a line of letters at weight 700 or over may be tracked, in em (scripts/look-kerning.mjs). */
const TRACK_FLOOR = -0.015;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const SCREENS = [
  "/", "/lessons", "/lessons/the-cold-open", "/games", "/history", "/rep/rep-22", "/you", "/settings", "/shop", "/say", "/say/test",
  "/rep?lesson=h4", "/boss", "/hostile", "/upload", "/calibrate", "/practice/pause", "/terms", "/privacy", "/about",
  "/signin", "/signup", "/tester", "/games?paywall=1",
];

/** In the page: type under the floor, and small labels that crowd or cover a neighbour. */
const measure = ({ floor, trackFloor }) => {
  const under = [];
  const crowded = [];
  const tight = [];
  const inkOf = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    if (!walker.currentNode.nodeValue?.trim()) continue;
    const el = walker.currentNode.parentElement;
    if (!el || seen.has(el) || el.closest("nextjs-portal, script, style, noscript, .sr-only")) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0 || box.width === 0 || box.height === 0) continue;
    const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 26);
    const size = parseFloat(cs.fontSize);
    if (size < floor - 0.01) under.push(`${size}px “${text}”`);
    // A heavy line of letters, tracked in further than the face allows.
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join("");
    if (Number(cs.fontWeight) >= 700 && /[A-Za-z]{2}/.test(own) && !el.closest(".home-reel")) {
      const em = (parseFloat(cs.letterSpacing) || 0) / size;
      if (em < trackFloor - 0.0005) tight.push(`${Math.round(em * 1000) / 1000}em at ${size}px/${cs.fontWeight} “${text}”`);
    }

    const cls = typeof el.className === "string" ? el.className : "";
    if (!/label-micro|label-data|text-suffix|home-unit/.test(cls)) continue;
    const ink = inkOf(el);
    for (const sib of el.parentElement ? [...el.parentElement.children] : []) {
      if (sib === el || getComputedStyle(sib).visibility === "hidden" || getComputedStyle(sib).display === "none") continue;
      const other = inkOf(sib);
      if (!other.width || other.bottom <= ink.top + 0.5 || other.top >= ink.bottom - 0.5) continue;
      const gap = other.left >= ink.right ? other.left - ink.right : ink.left >= other.right ? ink.left - other.right : -1;
      if (gap < 3) crowded.push(`“${text}” is ${gap < 0 ? "over" : `${Math.round(gap * 10) / 10}px from`} “${(sib.textContent ?? "").trim().slice(0, 16)}”`);
    }
    if (cs.whiteSpace === "nowrap" && el.scrollWidth > el.clientWidth + 1 && cs.overflow !== "visible") crowded.push(`“${text}” is cut`);
  }
  // Titles: every heading on the screen that is not something Demos says.
  const stops = [];
  for (const el of document.querySelectorAll("h1, h2, h3, h4, .large-title, .section-head, .detail-head")) {
    if (el.closest("nextjs-portal, .sr-only, [data-speech]")) continue;
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (cs.display === "none" || cs.visibility === "hidden" || box.width === 0) continue;
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    // One sentence and a full stop: a stop inside, then a space, is a second sentence.
    if (/[^.]\.$/.test(text) && !/[.!?]\s/.test(text.slice(0, -1))) stops.push(`“${text.slice(0, 48)}”`);
  }
  const de = document.documentElement;
  return {
    under: [...new Set(under)], crowded: [...new Set(crowded)], tight: [...new Set(tight)], stops: [...new Set(stops)],
    sideways: Math.max(0, de.scrollWidth - de.clientWidth),
  };
};

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
async function open(width) {
  const context = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.route("**/api/analyze", async (route) => {
    await sleep(400);
    return route.fulfill(json(analyzeBody));
  });
  await context.addInitScript(seed, { theme: "light", session });
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  savedWordsMode.rows = SAVED_ROWS.map((r) => ({ ...r }));
  const page = await context.newPage();
  return { context, page };
}
const settle = async (page) => {
  await page.waitForSelector("main", { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelectorAll(".skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(700);
};

// ---- 1 and 2. every screen, at 390 and at 320 ---------------------------------
for (const width of [390, 320]) {
  const { context, page } = await open(width);
  const under = [];
  const crowded = [];
  const tight = [];
  const stops = [];
  const sideways = [];
  let screens = 0;
  const take = async (name) => {
    const res = await page.evaluate(measure, { floor: FLOOR, trackFloor: TRACK_FLOOR });
    screens += 1;
    for (const u of res.under) under.push(`${name}: ${u}`);
    for (const c of res.crowded) crowded.push(`${name}: ${c}`);
    for (const t of res.tight) tight.push(`${name}: ${t}`);
    for (const t of res.stops) stops.push(`${name}: ${t}`);
    if (res.sideways > 1) sideways.push(`${name}: ${res.sideways}px`);
  };
  for (const path of SCREENS) {
    await page.goto(`${BASE}${path}`);
    await settle(page);
    if (path.includes("paywall")) {
      await page.waitForSelector('[role="dialog"] [role="slider"]', { timeout: 8000 }).catch(() => {});
      await sleep(900);
    }
    await take(path);
  }
  // The results and their sheet, after a take.
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector('button[data-record="start"]', { timeout: 20000 });
  await sleep(600);
  await page.click('button[data-record="start"]', { force: true });
  await page.waitForSelector('button[data-record="stop"]', { timeout: 15000 });
  await sleep(2800);
  await page.click('button[data-record="stop"]', { force: true });
  await page.waitForSelector("main [data-glance-door]", { timeout: 20000 });
  await sleep(1500);
  await take("the results");
  await page.locator("main [data-glance-door]").click();
  await page.waitForSelector("[data-look=every-number]", { timeout: 4000 });
  await sleep(900);
  await take("Every number");

  ok(`${width}: nothing a person reads is under ${FLOOR}px, on ${screens} screens`, screens >= 25 && under.length === 0, under.slice(0, 5).join(" | "));
  ok(`${width}: no head or label crowds or covers its neighbour`, crowded.length === 0, crowded.slice(0, 5).join(" | "));
  ok(`${width}: no page scrolls sideways`, sideways.length === 0, sideways.join(" | "));
  ok(`${width}: no heavy line of letters is tracked past ${TRACK_FLOOR}em`, tight.length === 0, `${tight.length}: ${tight.slice(0, 5).join(" | ")}`);
  ok(`${width}: no title ends in a full stop`, stops.length === 0, `${stops.length}: ${stops.slice(0, 8).join(" | ")}`);

  // The smallest words about money: the price on each month of the price line, never under the floor.
  await page.goto(`${BASE}/you?paywall=1`);
  await page.waitForSelector('[role="dialog"] [role="slider"]', { timeout: 20000 }).catch(() => {});
  await sleep(900);
  const months = await page.evaluate(() => [...document.querySelectorAll("[data-month] b")].map((c) => parseFloat(getComputedStyle(c).fontSize)));
  ok(`${width}: the price on each month of the price line is ${FLOOR}px or more`, months.length === 7 && months.every((c) => c >= FLOOR), months.join(","));
  await context.close();
}

// ---- 3. the Log's list, at five widths ------------------------------------------
/* A row is the recording's own groove, what was talked about over its day, and
   its number. Held here: every row is one height, so a list of any length is laid
   out before it is drawn; a title takes three lines at most and is not cut (every
   topic there is goes through a row in scripts/check-log.mjs); no day is cut; and
   the number is on the middle of the row, clear of the words. */
for (const width of [320, 360, 375, 390, 430]) {
  const { context, page } = await open(width);
  await page.goto(`${BASE}/history`);
  await settle(page);
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('main a[href^="/rep/"]')].map((a) => {
      const title = a.querySelector(".log-title");
      const day = a.querySelector("small");
      const box = a.getBoundingClientRect();
      const t = title.getBoundingClientRect();
      const num = a.querySelector(".log-n").getBoundingClientRect();
      return {
        text: title.textContent.trim().slice(0, 30),
        lines: Math.round(t.height / parseFloat(getComputedStyle(title).lineHeight)),
        clamped: title.scrollHeight > title.clientHeight + 1,
        day: day.scrollWidth <= day.clientWidth + 1,
        inside: t.top >= box.top && day.getBoundingClientRect().bottom <= box.bottom && t.right <= num.left,
        height: Math.round(box.height),
        off: Math.round(Math.abs(num.top + num.height / 2 - (box.top + box.height / 2))),
      };
    })
  );
  const most = Math.max(...rows.map((r) => r.lines));
  ok(
    `Log at ${width}: a title takes three lines at most, whole, inside its row and clear of the number`,
    rows.length >= 3 && most <= 3 && rows.every((r) => r.inside) && (width < 360 || !rows.some((r) => r.clamped)),
    `${rows.length} rows, most ${most} lines${rows.some((r) => r.clamped) ? `, cut: ${rows.filter((r) => r.clamped).map((r) => r.text).join(" | ")}` : ""}`
  );
  ok(`Log at ${width}: no day is cut`, rows.every((r) => r.day), rows.filter((r) => !r.day).map((r) => r.text).join(" | "));
  ok(
    `Log at ${width}: every row is one height, 44px or taller, its number on the row's middle`,
    new Set(rows.map((r) => r.height)).size === 1 && rows[0].height >= 44 && rows.every((r) => r.off <= 2),
    JSON.stringify(rows.map((r) => [r.height, r.off]))
  );
  await context.close();
}

// ---- 4. a recording's head at 320 -----------------------------------------------------
/* Length, pace and held pauses were three tiles here, whose labels this
   section kept inside their tiles at the 11px floor (#450), then one line
   of words under the rows' head (#458). That line went too (#484,
   Timothy 16 Nov: underlined, remove), so what is held now is the head
   with the rows' headline straight under it: no tile, no take line, and
   the headline on the page's column at the floor or over it. */
{
  const { context, page } = await open(320);
  await page.goto(`${BASE}/rep/rep-22`);
  await settle(page);
  const line = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll("main .label-micro")].some((l) => l.textContent.trim() === "Held pauses");
    const take = !!document.querySelector("main [data-take-line]");
    const el = document.querySelector("main [data-dimension-headline]");
    if (!el) return { tiles, take, found: false };
    const column = el.closest("section").getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el);
    const ink = range.getBoundingClientRect();
    return {
      tiles,
      take,
      found: true,
      text: el.textContent.trim(),
      size: parseFloat(getComputedStyle(el).fontSize),
      past: Math.round(Math.max(ink.right - column.right, column.left - ink.left) * 10) / 10,
    };
  });
  ok("a recording at 320: no tiles and no take line under the head", !line.tiles && !line.take, JSON.stringify(line));
  ok("and the rows' headline stays on the page's column, at 11px or over", line.found && line.past <= 0 && line.size >= 11, `${line.size}px, ${line.past} past the column`);
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass);
console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
process.exit(failed.length ? 1 : 0);
