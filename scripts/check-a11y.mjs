/**
 * What a screen reader, a voice and a high-contrast setting get (#448).
 *
 * Read from the accessibility tree and computed style of a real browser:
 *
 *   1. A result that lands is announced: the focus goes to what it is of, and the
 *      score, the stars and what was counted are said once, when they are all there.
 *   2. Record is called Record, so "Tap Record" finds it; Stop's
 *      name starts with the word shown.
 *   3. How far up they are is "up 51", never the triangle's own name, and the Log's line
 *      says which of its bars it is on.
 *   4. A word with a better one says that it has one.
 *   5. A Log row says what it shows: its topic, its day and its number.
 *   6. A badge says whether it is earned.
 *   7. Increase Contrast makes every edge, second line and key that is down firmer, in
 *      both themes.
 *   8. The marks on their words are told apart by their shape (#453): a filler in a
 *      box, a word with a better one underlined, a pause a chip with its seconds, so
 *      none is told from another by its colour alone.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-a11y.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import { analyzeBody, json, seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
async function open(theme = "light") {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne",
    colorScheme: theme, serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.route("**/api/analyze", async (route) => {
    await sleep(500);
    return route.fulfill(json(analyzeBody));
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
  return { context, page, errors };
}
const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(600);
};
/** What assistive tech is given for an element: its text without anything aria-hidden. */
const heard = (el) => {
  const walk = (n) => {
    if (n.nodeType === 3) return n.nodeValue ?? "";
    if (n.nodeType !== 1) return "";
    if (n.getAttribute("aria-hidden") === "true") return "";
    const text = [...n.childNodes].map(walk).join("");
    // A box of its own (a block, a flex item) is its own stop: a pause, not a run-on.
    const own = getComputedStyle(n).display !== "inline" || getComputedStyle(n.parentElement).display.includes("flex");
    return own ? ` ${text} ` : text;
  };
  return walk(el).replace(/\s+/g, " ").trim();
};

// ---- 1 and 2. the recorder --------------------------------------------------
{
  const { context, page, errors } = await open();
  await page.goto(`${BASE}/rep?lesson=h4`);
  const record = page.locator('button[data-record="start"]');
  await record.waitFor({ timeout: 20000 });
  await sleep(600);
  ok("the microphone is called what is written on it, Talk", (await page.getByRole("button", { name: "Talk", exact: true }).count()) === 1);
  await record.click({ force: true });
  const stop = page.locator('button[data-record="stop"]');
  await stop.waitFor({ timeout: 15000 });
  const stopName = await stop.getAttribute("aria-label");
  const over = (await page.locator("main [data-record-cue]").textContent()).trim();
  ok("Stop says what it does by its own name: with nothing new to say there is no line over it", over === "" && /^Stop /.test(stopName ?? ""), `${over} / ${stopName}`);
  await sleep(2800);
  await stop.click({ force: true });
  /* The first of the screens after it takes the focus as it lands, and says all of it once, when it is all there. */
  await page.waitForSelector("main [data-glance] h1", { state: "attached", timeout: 20000 });
  await sleep(300);
  const landed = await page.evaluate(() => {
    const h = document.querySelector("main [data-glance] h1");
    return { focused: document.activeElement === h, text: h?.textContent.trim() ?? "", early: document.querySelector("main [data-glance] [role=status]")?.textContent ?? "" };
  });
  ok("a result that lands takes the focus to what it is of, and says no number before there is one to see", landed.focused && landed.text.length > 0 && landed.early === "", JSON.stringify(landed));
  await page.waitForSelector("main [data-glance-door]", { timeout: 20000 });
  await page.waitForFunction(() => (document.querySelector("main [data-glance] [role=status]")?.textContent ?? "") !== "", null, { timeout: 9000 }).catch(() => {});
  const told = await page.evaluate(() => document.querySelector("main [data-glance] [role=status]")?.textContent ?? "");
  ok("and then the score, the stars and what was counted, in one line", /^Your score, \d+ of 1000\. .*[123] of 3 stars\. \d+ .+\.$/.test(told), told);

  // 3 and 4, in the sheet that holds them.
  await page.locator("main [data-glance-door]").click();
  await page.waitForSelector("[data-look=every-number]", { timeout: 4000 });
  await sleep(700);
  /* The words, as the browser draws them and as they are heard: each kind is told from the others with no colour at all, and in words. */
  const words = await page.evaluate((heardSrc) => {
    const heard = new Function(`return (${heardSrc})`)();
    const one = (sel) => {
      const w = document.querySelector(`[data-look=every-number] .words .spoken${sel}`);
      if (!w) return null;
      const s = getComputedStyle(w.querySelector(".chip") ?? w);
      return { heard: heard(w), line: [s, ...[...w.querySelectorAll("u")].map((u) => getComputedStyle(u))].map((c) => c.textDecorationLine).find((l) => l !== "none") ?? "none", box: !/, 0\)$|transparent/.test(s.backgroundColor), heavy: Number(s.fontWeight) >= 700 };
    };
    return { filler: one("[data-word-mark=filler]"), better: one("[data-better]"), plain: one(":not([data-better], [data-word-mark], [data-pause-moment])"), pause: one("[data-pause-moment]") };
  }, heard.toString());
  ok("a word with a better one says so, and not only in green", /^\S.*, has a better one$/.test((words.better?.heard ?? "").replace(/\s+,/, ",")), JSON.stringify(words.better));
  ok(
    "a filler stands in a box, a word with a better one is underlined, and the rest is only words",
    words.filler?.box && words.filler.heavy && words.better?.line === "underline" && !words.better.box && words.plain?.line === "none" && !words.plain.box && !words.plain.heavy,
    JSON.stringify(words)
  );
  ok("a filler is counted aloud, and a pause says how long it was", /, counted$/.test((words.filler?.heard ?? "").replace(/\s+,/, ",")) && (words.pause === null || /^\d+\.\ds of quiet$/.test(words.pause.heard)), JSON.stringify([words.filler?.heard, words.pause?.heard]));
  ok("the recorder threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 3. the top of the Log, in words ---------------------------------------------
{
  const { context, page } = await open();
  await page.goto(`${BASE}/history`);
  await settle(page);
  /* The number is a key, so its name is all of what it shows and how far up they are; the bars are one thing to
     run a thumb or the arrows along, and it says which one it is on. */
  const top = await page.evaluate(() => {
    const el = document.querySelector("main .log-top"), line = el?.querySelector("[role='slider']");
    return { said: el?.querySelector("button")?.getAttribute("aria-label") ?? "", line: line?.getAttribute("aria-label") ?? "", on: line?.getAttribute("aria-valuetext") ?? "", marks: /[▲▼]/.test(el?.textContent ?? "") };
  });
  ok("the Log says the number and how far up it is in words, with no triangle", /^\d+, your last score, out of 1000(, up \d+ since (day 1|\d+ \w+))?(, .+)?$/i.test(top.said.replace(/\s/g, " ")) && !top.marks, JSON.stringify(top));
  ok("its line is one thing, named with its two ends, and says which bar it is on", /^A bar for each of your (last )?\d+ scores, from \d+ to \d+/.test(top.line) && /^\d+, .+, .+/.test(top.on), `${top.line} / ${top.on}`);

  // ---- 5. a Log row says every number it shows --------------------------------
  /* Daily is a month of days (#987): a day pressed opens its recordings. A row shows what was
     talked about, its day where the sheet's title does not say it, and its number, and its name
     says all of it in the order it stands. The record beside it is only a picture. */
  await page.locator("button.log-day[data-spoken]:not([data-shut])").first().click();
  await page.waitForSelector('[role="dialog"] a[href^="/rep/"]', { timeout: 10_000 });
  const row = await page.evaluate(() => {
    const a = document.querySelector('[role="dialog"] a[href^="/rep/"]');
    if (!a) return null;
    return { label: a.getAttribute("aria-label"), title: a.querySelector(".log-title")?.textContent.trim() ?? "", day: a.querySelector("small")?.textContent.trim() ?? "", number: a.querySelector(".log-n")?.textContent.trim() ?? "", hidden: a.querySelector(".log-mark svg")?.getAttribute("aria-hidden") };
  });
  ok(
    "a Log row's name starts with its topic and carries its day and its score",
    !!row && row.title.length > 0 && row.label.startsWith(`${row.title}, ${row.day ? `${row.day}, ` : ""}`) && row.label.includes(`score ${row.number}`) && row.hidden === "true",
    JSON.stringify(row)
  );
  await context.close();
}

// ---- 6. a badge says whether it is earned --------------------------------------
{
  const { context, page } = await open();
  await page.goto(`${BASE}/you`);
  await settle(page);
  await page.locator("[data-look=you-all]").click();
  await page.locator("[role=dialog] [data-badge]").first().waitFor();
  await sleep(900);
  const badges = await page.evaluate((heardSrc) => {
    const heard = new Function(`return (${heardSrc})`)();
    return [...document.querySelectorAll("[role=dialog] [data-badge]")].map((b) => ({ said: heard(b), won: !b.hasAttribute("data-not") }));
  }, heard.toString());
  const stated = badges.filter((b) => (b.won ? / Earned \d/ : / Not yet\. \S/).test(b.said));
  ok("every badge says earned or not, in words", badges.length > 0 && stated.length === badges.length, `${stated.length}/${badges.length}: ${badges.slice(0, 2).map((b) => b.said).join(" | ")}`);
  ok("and both kinds are on the page", badges.some((b) => b.won) && badges.some((b) => !b.won));
  await context.close();
}

// ---- 7. Increase Contrast -------------------------------------------------------
for (const theme of ["light", "dark"]) {
  const { context, page } = await open(theme);
  await page.goto(`${BASE}/settings/data`);
  await settle(page);
  /* How far each stands off the ground it is on, as WCAG reckons it: a row's second line, the edge of a key, and the words on one that is down. */
  const read = () =>
    page.evaluate(() => {
      const probe = document.createElement("i");
      document.body.appendChild(probe);
      const rgb = (css) => {
        probe.style.color = css;
        return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number);
      };
      const light = (c) => {
        const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ground = light(rgb("var(--ground)"));
      const off = (css) => { const l = light(rgb(css)); return Math.round(((Math.max(l, ground) + 0.05) / (Math.min(l, ground) + 0.05)) * 10) / 10; };
      const caption = document.querySelector("main .go-row small");
      const out = { caption: caption ? off(getComputedStyle(caption).color) : null, edge: off("var(--edge)"), down: off("var(--off-ink)") };
      probe.remove();
      return out;
    });
  const normal = await read();
  await page.emulateMedia({ contrast: "more", colorScheme: theme });
  await sleep(300);
  const more = await read();
  ok(
    `${theme}: Increase Contrast firms every edge, every second line and what is down`,
    more.edge > normal.edge && more.edge >= 3 && more.caption > normal.caption && more.caption >= 7 && more.down > normal.down && more.down >= 4.5,
    `${JSON.stringify(normal)} → ${JSON.stringify(more)}`
  );
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass);
console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
process.exit(failed.length ? 1 : 0);
