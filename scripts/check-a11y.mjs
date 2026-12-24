/**
 * What a screen reader, a voice and a high-contrast setting get (#448).
 *
 * Read from the accessibility tree and computed style of a real browser:
 *
 *   1. A result that lands is announced: the focus goes to what it is of, and the
 *      score, the stars and what was counted are said once, when they are all there.
 *   2. Record is called Record, so "Tap Record" finds it; Stop's
 *      name starts with the word shown.
 *   3. A change is "Up 3" or "Down 3", never the triangle's own name.
 *   4. A swap says which half is which: "Say … instead of …".
 *   5. A Log row says what it shows: its topic, its day and its number.
 *   6. A badge says whether it is earned.
 *   7. Increase Contrast makes every edge, second line and key that is down firmer, in
 *      both themes.
 *   8. The marks on their words are told apart by their shape (#453): a filler in a
 *      box, a word worth another underlined, a pause a chip with its seconds, and one
 *      that missed a hollow chip, so none is told from another by its colour alone.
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
  ok("Record has a microphone on it and is called Record", (await page.getByRole("button", { name: "Record", exact: true }).count()) === 1);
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
  ok("and then the score, the stars and what was counted, in one line", /^Your Ethos number, \d+ of 1000\. .*[123] of 3 stars\. \d+ .+\.$/.test(told), told);

  // 3 and 4, in the sheet that holds them.
  await page.locator("main [data-glance-door]").click();
  await page.waitForSelector("[data-look=every-number]", { timeout: 4000 });
  await sleep(700);
  const swap = await page.evaluate((heardSrc) => {
    const heard = new Function(`return (${heardSrc})`)();
    const row = document.querySelector("[data-look=every-number] [data-better]");
    return row ? { heard: heard(row), seen: row.innerText.replace(/\s+/g, " ").trim() } : null;
  }, heard.toString());
  ok("a swap says which half is which", !!swap && /^Say this instead Say “.+” instead of “.+”/.test(swap.heard), JSON.stringify(swap));

  // 8. The transcript's marks, as the browser draws them: each is told from the others with no colour at all, and in words.
  const marks = await page.evaluate(() => {
    const one = (sel) => {
      const w = document.querySelector(`[data-look=every-number] .words ${sel}`);
      if (!w) return null;
      const s = getComputedStyle(w);
      return { line: s.textDecorationLine, box: !/, 0\)$|transparent/.test(s.backgroundColor) || s.boxShadow !== "none", hollow: /, 0\)$|transparent/.test(s.backgroundColor) && s.boxShadow !== "none", heavy: Number(s.fontWeight) >= 700, said: w.getAttribute("aria-label") ?? w.textContent };
    };
    return { filler: one(".um"), marked: one(".tw[data-word-mark=vague], .words .tw[data-word-mark=repeat]"), plain: one(".tw:not([data-word-mark])"), pause: one(".hush:not([data-miss])"), missed: one(".hush[data-miss]") };
  });
  ok(
    "a filler stands in a box, a word worth another is underlined, and the rest is only words",
    marks.filler?.box && marks.filler.heavy && marks.marked?.line === "underline" && !marks.marked.box && marks.plain?.line === "none" && !marks.plain.box && !marks.plain.heavy,
    JSON.stringify(marks)
  );
  ok("a pause says how long it was, and one that missed is hollow", /\d/.test(marks.pause?.said ?? "") && !marks.pause.hollow && !!marks.missed?.hollow, JSON.stringify([marks.pause, marks.missed]));
  ok("the recorder threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 3. the top of the Log is one picture, in words ----------------------------
{
  const { context, page } = await open();
  await page.goto(`${BASE}/history`);
  await settle(page);
  /* How far up they are is said in words, and only when it is up; the bars and the
     numbers round them are one picture with one name. */
  const top = await page.evaluate(() => {
    const el = document.querySelector("main [data-look='log-top']");
    const line = el?.querySelector("[role='img']");
    return { said: el?.querySelector("p")?.textContent.replace(/\s+/g, " ").trim() ?? "", line: line?.getAttribute("aria-label") ?? "", marks: /[▲▼]/.test(el?.textContent ?? "") };
  });
  ok("the Log says the number and how far up it is in words, with no triangle", /^\d+Your Ethos number, (up \d+ since your first|out of 1000)$/.test(top.said) && !top.marks, JSON.stringify(top));
  ok("its line is one picture, named with its two ends", /^A bar for each of your (last )?\d+ recordings, from \d+ to \d+/.test(top.line), top.line);

  // ---- 5. a Log row says every number it shows --------------------------------
  /* A row shows what was talked about, its day and its number, and its name says
     all three in the order they stand. The record beside them is only a picture. */
  const row = await page.evaluate(() => {
    const a = document.querySelector('main a[href^="/rep/"]');
    if (!a) return null;
    return { label: a.getAttribute("aria-label"), title: a.querySelector(".log-title")?.textContent.trim() ?? "", day: a.querySelector("small")?.textContent.trim() ?? "", number: a.querySelector(".log-n")?.textContent.trim() ?? "", hidden: a.querySelector(".groove")?.getAttribute("aria-hidden") };
  });
  ok(
    "a Log row's name starts with its topic and carries its day and Ethos number",
    !!row && row.title.length > 0 && row.label.startsWith(`${row.title}, ${row.day}, `) && row.label.includes(`Ethos ${row.number}`) && row.hidden === "true",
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
