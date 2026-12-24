/**
 * The apple-design pass, checked in a real browser (DECISIONS #321):
 * the large title handing over to the bar (on Today, on the greeting's
 * line, not its padded box), the nav lens a thumb can slide, the sheet
 * that keeps a flick's momentum and resists past its top, the segmented
 * thumb, and reduced transparency going solid.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-apple.mjs
 *
 * And capitals (D10, DESIGN principle 4): on every screen it visits, no
 * 844pt stretch of the page holds more than three lines of tracked caps
 * (.label-data, .label-micro, the PremiumMark chip), a table's head row
 * counting once. Settings' group heads and the Stair's months are named
 * uses and do not count.
 *
 * Shots land in docs/look/apple/ (APPLE_OUT to move them).
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
import { seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const OUT = (process.env.APPLE_OUT ?? new URL("../docs/look/apple/", import.meta.url).pathname).replace(/\/?$/, "/");
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch();
async function open(theme, extra = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: "en-AU",
    timezoneId: "Australia/Melbourne",
    colorScheme: theme,
    serviceWorkers: "block",
    ...extra,
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.addInitScript(seed, { theme, session });
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  return { context, page: await context.newPage() };
}

/** A pointer drag in steps, `ms` long, so velocity is real. */
async function drag(page, [x0, y0], [x1, y1], ms, steps = 12) {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
    await sleep(ms / steps);
  }
}
/**
 * A gesture at a phone's event rate: pointer events dispatched in the
 * page 8ms apart. Playwright's mouse waits on a round trip per move,
 * 100ms and more on a busy page, which turns every flick into a haul.
 */
async function gesture(page, sel, points, { release = true } = {}) {
  return page.evaluate(
    async ({ sel, points, release }) => {
      const el = document.querySelector(sel);
      const fire = (type, [x, y]) =>
        el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, buttons: type === "pointerup" ? 0 : 1 }));
      fire("pointerdown", points[0]);
      for (const p of points.slice(1)) {
        await new Promise((r) => setTimeout(r, 8));
        fire("pointermove", p);
      }
      const at = new DOMMatrixReadOnly(getComputedStyle(el).transform);
      if (release) fire("pointerup", points[points.length - 1]);
      return { x: at.m41, y: at.m42 };
    },
    { sel, points, release }
  );
}
const line = ([x0, y0], [x1, y1], n) =>
  Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);

/** The tab bar's labels: their words, whether each sits whole inside
 *  its own tab, and the active and resting colours. */
const navWords = (page) =>
  page.evaluate(() => {
    const tabs = [...document.querySelectorAll(".nav-glass .nav-tab")];
    const labels = tabs.map((t) => t.querySelector(".nav-label"));
    const whole = labels.every((l, i) => {
      if (!l) return false;
      const r = l.getBoundingClientRect();
      const t = tabs[i].getBoundingClientRect();
      const next = labels[i + 1]?.getBoundingClientRect();
      return (
        l.scrollWidth <= l.clientWidth + 0.5 &&
        r.width > 8 &&
        r.left >= t.left - 0.5 &&
        r.right <= t.right + 0.5 &&
        (!next || next.left - r.right >= 6)
      );
    });
    const active = tabs.find((t) => t.getAttribute("aria-current") === "page");
    const rest = tabs.find((t) => t !== active);
    const ink = getComputedStyle(document.documentElement).getPropertyValue("--color-ink").trim();
    const probe = document.createElement("span");
    probe.style.color = ink;
    document.body.appendChild(probe);
    const inkRgb = getComputedStyle(probe).color;
    probe.remove();
    const activeColor = active ? getComputedStyle(active.querySelector(".nav-label")).color : "";
    const restColor = rest ? getComputedStyle(rest.querySelector(".nav-label")).color : "";
    return {
      labels: labels.map((l) => l?.textContent ?? ""),
      whole,
      activeInk: activeColor === inkRgb,
      restQuiet: !!restColor && restColor !== inkRgb,
      activeColor,
      restColor,
    };
  });

/**
 * Tracked-caps lines in the worst 844pt stretch of the page (D10). Every
 * visible caps label is placed by its line on the page; labels on one
 * line (a table's head row) count once; the window slides from each line
 * down. Waits for the skeletons, so a label is counted where it lands.
 */
const CAPS_MAX = 3;
async function capsLines(page) {
  await page
    .waitForFunction(() => document.querySelectorAll(".skeleton").length === 0, null, { timeout: 8000 })
    .catch(() => {});
  await sleep(300);
  return page.evaluate(() => {
    const H = 844;
    const shown = (e) => {
      for (let p = e; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (s.visibility === "hidden" || s.display === "none" || s.opacity === "0") return false;
      }
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && e.textContent.trim() !== "";
    };
    const tops = [];
    for (const e of document.querySelectorAll(".label-data, .label-micro")) {
      if (e.closest(".group-head, .months, nav")) continue;
      if (getComputedStyle(e).textTransform !== "uppercase" || !shown(e)) continue;
      const r = e.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(e).lineHeight) || r.height;
      const n = Math.max(1, Math.round(r.height / lh));
      for (let i = 0; i < n; i++) tops.push({ y: Math.round(r.top + scrollY + i * lh), t: e.textContent.trim().slice(0, 14) });
    }
    tops.sort((a, b) => a.y - b.y);
    const lines = [];
    for (const t of tops) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(t.y - last.y) <= 6) last.t.push(t.t);
      else lines.push({ y: t.y, t: [t.t] });
    }
    let worst = [];
    for (const l of lines) {
      const win = lines.filter((m) => m.y >= l.y && m.y < l.y + H);
      if (win.length > worst.length) worst = win;
    }
    return { count: worst.length, lines: worst.map((l) => `${l.y}:${l.t.join("|")}`) };
  });
}
const capsOk = async (page, label) => {
  const caps = await capsLines(page);
  ok(`${label}: ${CAPS_MAX} or fewer lines of capitals per viewport`, caps.count <= CAPS_MAX, `${caps.count}: ${caps.lines.join(", ")}`);
};

const translateY = (page, sel) =>
  page.$eval(sel, (el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);

for (const theme of ["light", "dark"]) {
  const { context, page } = await open(theme);

  // 1. The large title hands over to the bar.
  await page.goto(`${BASE}/you`);
  await page.waitForSelector("main h1.large-title");
  await sleep(800);
  let bar = await page.$eval(".screen-bar", (el) => ({ edge: el.hasAttribute("data-edge"), collapsed: el.hasAttribute("data-collapsed") }));
  ok(`${theme}: at rest the bar is clear and the large title is the header`, !bar.edge && !bar.collapsed);
  await page.evaluate(() => window.scrollTo(0, 420));
  await sleep(500);
  bar = await page.$eval(".screen-bar", (el) => ({ edge: el.hasAttribute("data-edge"), collapsed: el.hasAttribute("data-collapsed") }));
  ok(`${theme}: scrolled, the bar is material and carries the small title`, bar.edge && bar.collapsed);
  await page.screenshot({ path: `${OUT}you-scrolled-${theme}.png`, clip: { x: 0, y: 0, width: 390, height: 320 } });
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(300);
  await capsOk(page, `${theme}: You`);

  // 2. The sheet: a slow short pull springs home; a flick dismisses;
  //    pushing up resists.
  if (theme === "light") {
    const trait = page.locator("main button", { hasText: "Pace" }).first();
    if (await trait.count()) {
      await trait.click();
      await page.waitForSelector("[role=dialog] .sheet-panel");
      await sleep(900);
      const box = await page.$eval("[role=dialog] .sheet-panel", (el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 24, h: r.height }; });
      await page.screenshot({ path: `${OUT}sheet-open-${theme}.png` });

      await drag(page, [box.x, box.y], [box.x, box.y - 160], 300);
      const up = await translateY(page, "[role=dialog] .sheet-panel");
      ok("up past the top resists (rubber band)", up < 0 && up > -110, `${Math.round(up)}px for 150px of finger`);
      await page.mouse.up();
      await sleep(900);
      ok("and springs back to rest", Math.abs(await translateY(page, "[role=dialog] .sheet-panel")) < 1);

      await drag(page, [box.x, box.y], [box.x, box.y + 70], 700);
      await page.mouse.move(box.x, box.y + 70);
      await sleep(160);
      await page.mouse.up();
      await sleep(900);
      const stayed = await page.$("[role=dialog] .sheet-panel");
      ok("a slow short pull springs home", !!stayed && Math.abs(await translateY(page, "[role=dialog] .sheet-panel")) < 1);

      // A flick: 90px in 64ms. It must leave from where the finger let
      // go, not jump to the top first, and it must go.
      const released = (await gesture(page, "[role=dialog] .sheet-panel", line([box.x, box.y], [box.x, box.y + 90], 8))).y;
      await sleep(16);
      const next = await translateY(page, "[role=dialog] .sheet-panel").catch(() => Infinity);
      ok("a flick leaves from where it was let go", next >= released - 1, `${Math.round(released)} → ${Math.round(next)}px`);
      await page.waitForSelector("[role=dialog]", { state: "detached", timeout: 1500 }).then(
        () => ok("and the flick dismisses", true),
        () => ok("and the flick dismisses", false)
      );
    } else {
      ok("the trait sheet opens from You", false, "no Pace row");
    }

    // 3. The nav lens: slide from You to Log and let go.
    const glass = await page.$eval(".nav-glass", (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y + r.height / 2, w: r.width }; });
    const tabX = (i) => glass.x + 6 + ((glass.w - 12) / 5) * (i + 0.5);
    await gesture(page, ".nav-glass", line([tabX(4), glass.y], [tabX(3) - 6, glass.y], 16), { release: false });
    const pressed = await page.$eval(".nav-glass", (el) => el.hasAttribute("data-dragging"));
    ok("sliding along the bar takes the well", pressed);
    await page.screenshot({ path: `${OUT}nav-drag-${theme}.png`, clip: { x: 0, y: 740, width: 390, height: 104 } });
    await page.$eval(".nav-glass", (el) => el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true })));
    await page.waitForURL(/\/history/, { timeout: 3000 }).then(
      () => ok("letting go on Log goes to Log", true),
      () => ok("letting go on Log goes to Log", false, page.url())
    );
    await sleep(900);
    const wellX = await page.$eval(".nav-well", (el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41);
    // The layout width, fractional: offsetWidth rounds, and a 67.6px
    // tab read as 68 is 1.2px off by the fourth tab.
    const step = await page.$eval(".nav-well", (el) => parseFloat(getComputedStyle(el).width));
    ok("and the well rests on it", Math.abs(wellX - step * 3) < 1, `${wellX.toFixed(1)} vs ${(step * 3).toFixed(1)}`);
    await capsOk(page, "Log");
  }

  // 3b. The tab bar's words (round 2): five labels under the marks, the
  //     tab you are on in ink, and the last block of a tab screen clear
  //     of the capsule by the 28px rhythm (--nav-clear follows --nav-h).
  await page.goto(`${BASE}/you`);
  await page.waitForSelector(".nav-glass .nav-label");
  await sleep(600);
  const words = await navWords(page);
  ok(`${theme}: the tab bar names every tab under its mark`, words.labels.join(",") === "Today,Lessons,Practice,Log,You" && words.whole, JSON.stringify(words.labels));
  ok(`${theme}: the tab you are on is the one in ink`, words.activeInk && words.restQuiet, `${words.activeColor} vs ${words.restColor}`);
  const clear = await page.evaluate(async () => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 400));
    const glass = document.querySelector(".nav-glass").getBoundingClientRect();
    const main = document.querySelector("main");
    const last = [...main.querySelectorAll(":scope > *")].filter((e) => e.getBoundingClientRect().height > 0).pop();
    return { gap: Math.round(glass.top - last.getBoundingClientRect().bottom), h: Math.round(glass.height) };
  });
  ok(`${theme}: the last block clears the capsule by the rhythm`, clear.gap >= 27, `${clear.gap}px over a ${clear.h}px capsule`);
  await page.screenshot({ path: `${OUT}nav-labels-${theme}.png`, clip: { x: 0, y: 740, width: 390, height: 104 } });

  // 4. Settings' Appearance (#479): the segmented thumb slides on the spring.
  await page.goto(`${BASE}/settings/appearance`);
  await page.waitForSelector(".segmented");
  await sleep(600);
  await capsOk(page, `${theme}: Settings`);
  const target = theme === "light" ? "dark" : "light";
  await page.getByRole("radio", { name: target }).click();
  await sleep(40);
  const easing = await page.$eval(".segmented-thumb", (el) => getComputedStyle(el).transitionTimingFunction);
  ok(`${theme}: segmented thumb moves on a spring`, easing.startsWith("linear("));
  await sleep(700);
  await page.getByRole("radio", { name: theme }).click();
  await sleep(700);
  await context.close();
}

// 1b. On Today the hand-over keys on the greeting's line, not its box.
//     The greeting keeps 6px of clip room over and under its line for an
//     ellipsis (`.home .large-title`), so its box reaches 6px under the
//     line; read on the box, the small title came 6px of scroll after
//     the greeting had gone under the frost, the bar empty between
//     (lib/title-handover.ts). Scrolled a pixel at a time, the bar takes
//     the title on the first pixel the line is 6px under the bar's foot.
//     At 390 and 360; under 360 Today's bar shows no small title.
for (const width of [390, 360]) {
  const { context, page } = await open("light", { viewport: { width, height: 844 } });
  await page.goto(`${BASE}/`);
  await page.waitForSelector("main h1.large-title");
  await sleep(900);
  const hand = await page.evaluate(async () => {
    const h = document.querySelector("main h1.large-title");
    const bar = document.querySelector(".screen-bar");
    const settle = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))));
    let out = null;
    for (let y = 0; y <= 240 && !out; y++) {
      window.scrollTo(0, y);
      await settle();
      const pad = getComputedStyle(h).paddingBottom;
      const foot = h.getBoundingClientRect().bottom - parseFloat(pad);
      const due = foot - 6 < bar.getBoundingClientRect().bottom;
      const got = bar.hasAttribute("data-collapsed");
      if (due || got) out = { y: Math.round(window.scrollY), due, got, pad };
    }
    window.scrollTo(0, 0);
    return out;
  });
  ok(
    `${width}: Today's small title arrives on the scroll the greeting's line goes under the bar`,
    !!hand && hand.due && hand.got,
    hand ? `at scrollY ${hand.y}: line under ${hand.due}, bar title ${hand.got}, padding ${hand.pad}` : "never handed over"
  );
  await context.close();
}

// 4b. 320px, the narrowest phone: every label still whole, none touching.
{
  const { context, page } = await open("light", { viewport: { width: 320, height: 700 } });
  await page.goto(`${BASE}/lessons`);
  await page.waitForSelector(".nav-glass .nav-label");
  await sleep(600);
  const words = await navWords(page);
  ok("320px: every tab label is whole and apart", words.labels.length === 5 && words.whole, JSON.stringify(words.labels));
  await capsOk(page, "320px: Lessons");
  await page.screenshot({ path: `${OUT}nav-labels-320.png`, clip: { x: 0, y: 596, width: 320, height: 104 } });
  await context.close();
}

// 5. Reduced transparency: the glass goes solid.
{
  const { context, page } = await open("light", { reducedMotion: "no-preference" });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
  await page.goto(`${BASE}/you`);
  await page.waitForSelector(".nav-glass");
  const filter = await page.$eval(".nav-glass", (el) => getComputedStyle(el).backdropFilter);
  ok("reduced transparency: the nav drops its blur", filter === "none", filter);
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass).length;
console.log(`\n${findings.length - failed}/${findings.length} passed`);
process.exit(failed ? 1 : 0);
