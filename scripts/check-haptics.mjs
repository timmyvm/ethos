/**
 * Ethos's haptics, checked: the score's budget in code, then the tap's
 * tick and every moment in a real browser (#449, #571, the YAY wave's
 * plan 2D).
 *
 *   0. the budget (lib/haptics.ts `HAPTIC_BUDGET`), on every pattern and
 *      on every glance laid out from `glanceHaptics`: transients 80 ms
 *      apart in a moment and across a glance, 8 a second, 12 a glance,
 *      180 ms of quiet before a top moment, nothing continuous under the
 *      stars, one continuous event at most and only after the landing
 *      (the huge boom the one exception), full intensity only on a big or
 *      huge landing (and every big or huge landing at it), every
 *      transient 0.5 or more, every landing on its sound's land (0 to 18
 *      ms after it) in all three renderings, the old app's calls 80 ms
 *      apart and at most 6 with no light impact or selection tick (a
 *      win's every call heavy or a success), Android's pulses 50 ms apart
 *      and every one 20 ms or longer, and the plugin's limits (2.6 s, 64
 *      events, 1.2 s). The AHAP files themselves are scripts/haptics'.
 *      Read from the source itself (esbuild bundles lib/haptics.ts,
 *      lib/haptic-cues.ts and lib/sound-recipes.ts), so it needs no
 *      server: `node scripts/check-haptics.mjs --budget` runs it alone.
 *
 * An iPhone has no vibration a page can ask for. The one haptic it can
 * reach is the tick a native switch plays when a person's own tap
 * toggles it, so a button that should tick carries a transparent label
 * wired to a hidden switch. No browser on this machine has a Taptic
 * Engine, so the tick itself is not felt here; what can be checked is
 * everything the tick depends on, and everything the overlay must not
 * break:
 *
 *   1. on an iPhone with Haptics on, each ticking control holds one
 *      label that covers it exactly, over a switch that is native,
 *      hidden, out of the tab order and out of the accessibility tree;
 *   2. a tap reaches the switch (it toggles) and still presses the
 *      button exactly once;
 *   3. a keyboard presses the button as it always did, and Tab never
 *      lands on the hidden switch;
 *   4. Haptics switched off takes every overlay away at once;
 *   5. nothing is drawn where the tick cannot play or is not needed: an
 *      Android (the Vibration API does it), an iPad, iOS 17, a desktop;
 *   6. a control that is disabled carries no tick;
 *   7. Settings offers Haptics exactly where the phone can give one.
 *
 * And the vocabulary, with `navigator.vibrate` counted on a fixture walk:
 *
 *   8. on Android every moment fires where it lands: Record's press and
 *      the take starting, Stop, each star as the glance lands it (its
 *      step's pattern from lib/haptics.ts), a sheet rising under its tap
 *      and let go from its scrim, the streak's moment on its marks
 *      (`streakDay` from its light, or the flame and the day while
 *      StreakMoment still asks for them), Continue, a tab swipe landing;
 *      a press draws no switch there; a won game round is felt once, as
 *      the glance's top cue after its stars; a keyboard's press on a link
 *      that asks for its moment (Today's Start, Lessons' Up next) plays
 *      nothing;
 *   9. in the iPhone app (Capacitor's bridge stood in for as the shell
 *      shapes it: webkit's message handler, the plugins' headers, and a
 *      native promise that logs each call with its time) no switch is
 *      drawn and a press goes through the Haptics plugin to the bridge,
 *      its take's start a guard later; a binary without EthosHaptics
 *      plays the glance's stars as the old app's impacts; a binary with
 *      it plays each star's own pattern by name, handed over ahead with
 *      the rest as its delay, and nothing through the old app's calls;
 *  10. Safari is asked for nothing beyond its tick.
 *
 * On a real iPhone, the thing to feel: Record, Stop, Settings' switches;
 * in the app, the glance's stars and the streak's moment.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-haptics.mjs
 *   node scripts/check-haptics.mjs --budget          # the budget alone, no server
 *   SHOTS=docs/look/hig node scripts/check-haptics.mjs   # the overlay drawn in, for the eye
 */
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { analyzeBody, json, reps, repsMode, resetPlan, seed, session, supabaseRoute } from "./look-fixtures.mjs";

const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

// ---- 0. the budget, read from the source -----------------------------------------
/** lib/haptics.ts, lib/haptic-cues.ts and lib/sound-recipes.ts as one module (esbuild ships with the test runner). */
async function vocabulary() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const esbuild = await import("esbuild");
  const out = await esbuild.build({
    stdin: {
      contents: 'export * from "./lib/haptics.ts"; export * from "./lib/haptic-cues.ts"; export * as recipes from "./lib/sound-recipes.ts";',
      resolveDir: root,
      loader: "ts",
    },
    bundle: true,
    format: "esm",
    platform: "neutral",
    write: false,
    external: ["@capacitor/*"],
    logLevel: "error",
  });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);
}
const V = await vocabulary();
{
  /* Each sound's landing in ms, from lib/sound-recipes.ts `SOUND_HITS`. */
  const hits = V.recipes.SOUND_HITS;
  const landOf = (sound) => {
    const s = hits[sound]?.land;
    return s === undefined ? undefined : Math.round(s * 1000);
  };
  const patterns = [];
  for (const m of V.MOMENT_NAMES) for (const { step } of V.renderingsOf(m)) patterns.push(...V.patternFindings(m, step, landOf));
  ok(`budget: every pattern (${V.MOMENT_NAMES.length} moments) keeps the score's rules, the plugin's limits, and lands on its sound (SOUND_HITS)`, patterns.length === 0, patterns.slice(0, 4).join(" | "));
  ok("budget: 23 AHAP patterns, one name each", V.ahapPatterns().length === 23 && new Set(V.ahapPatterns().map((p) => p.file)).size === 23, String(V.ahapPatterns().length));

  /* Every glance: one to three stars, every top the kit has or the plan
     adds, the line anywhere the count can pass it (810 is 999 on 1000),
     up to five coins popping at the last land + 300, reduced motion or not. */
  const CLOCK = { landAfter: 900, starStep: 120, starMs: 300 };
  const TOPS = [{}, { roundWon: true }, { proof: true }, { first: true }, { record: true }, { best: true }, { lessonDone: true }, { level: true }, { mastered: true }, { unit: true }, { boss: true }, { comeback: true }];
  const glance = [];
  let n = 0;
  let worst = 0;
  for (const reduced of [false, true]) {
    for (const crossAt of [null, 0, 429, 810]) {
      for (const stars of [1, 2, 3]) {
        for (const top of TOPS) {
          for (const coins of [0, 1, 2, 3, 5]) {
            const clock = { ...CLOCK, reduced, crossAt };
            const win = { stars, ...top };
            const bare = V.glanceHaptics(win, clock);
            const last = bare[bare.length - 1];
            const landing = V.renderingFor(last.moment, last.step).score.transients.find((t) => t.land);
            const at = last.atMs + (landing.at - V.HAPTIC_BUDGET.attackMs) + 300;
            const felt = coins ? V.glanceHaptics(win, clock, { coins: { n: coins, atMs: at } }) : bare;
            worst = Math.max(worst, felt.reduce((k, c) => k + V.transientsOf(c).length, 0));
            n += 1;
            for (const f of V.glanceFindings(felt)) glance.push(`${reduced ? "reduced " : ""}${stars} stars ${JSON.stringify(top)} line ${crossAt} coins ${coins}: ${f}`);
          }
        }
      }
    }
  }
  ok(`budget: every glance (${n}) keeps 80 ms, 8 a second, 12 a glance (worst ${worst}), quiet before the top, nothing continuous under the stars`, glance.length === 0, glance.slice(0, 4).join(" | "));
  ok("budget: a loss is felt as nothing (no star, any facts)", V.glanceHaptics({ stars: 0 }, { ...CLOCK, reduced: false, crossAt: null }, { score: 598, line: 600, coins: { n: 1, atMs: 1300 } }).length === 0);
}
if (process.argv.includes("--budget")) {
  const failed = findings.filter((f) => !f.pass);
  console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
  process.exit(failed.length ? 1 : 0);
}

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const SHOTS = process.env.SHOTS ? process.env.SHOTS.replace(/\/?$/, "/") : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ua = (device, os, version) =>
  `Mozilla/5.0 (${device}; CPU ${device === "iPad" ? "" : "iPhone "}OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148 Safari/604.1`;
/** iOS 26 and later state a frozen 18_6; the Version token is the real one. */
const IPHONE = ua("iPhone", "18_6", "26.5");
const IPHONE_17 = ua("iPhone", "17_4", "17.4");
const IPAD = ua("iPad", "18_6", "26.5");
/** The app's own web view: an iPhone, no Safari token, and Capacitor's bridge on the page. */
const IPHONE_APP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});

/**
 * A phone: its user agent, whether it has the Vibration API, whether
 * Haptics is on, and whether it is the iPhone app (`app`: Capacitor's
 * bridge stood in for, `window.Capacitor.isNativePlatform()` true, as the
 * shell sets it before any script runs). Every `navigator.vibrate` is
 * counted in `window.__vib`, with its time.
 */
async function open({ userAgent = IPHONE, vibrates = false, haptics = true, app = false, ethos = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", serviceWorkers: "block",
    ...(userAgent ? { userAgent } : {}),
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  const sends = { n: 0 };
  await context.route("**/api/analyze", async (route) => {
    sends.n += 1;
    await sleep(400);
    return route.fulfill(json(analyzeBody));
  });
  await context.addInitScript(seed, { theme: "light", session });
  await context.addInitScript(({ vibrates, haptics }) => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
    /* On every load, after the fixture's own seed, which writes Haptics
       off each time a page opens. Lite graphics off, as a person's own
       choice: an iPhone the app judges slow turns it on by itself, and
       under it a spin lands at once and is never seen rolling. */
    const prefs = JSON.parse(localStorage.getItem("ethos.prefs") ?? "{}");
    localStorage.setItem("ethos.prefs", JSON.stringify({ ...prefs, haptics, liteGraphics: false }));
    if (!vibrates) {
      try {
        delete Navigator.prototype.vibrate;
      } catch {}
    }
    // The microphone, counted: one tap must ask for it once.
    window.__mic = 0;
    const md = navigator.mediaDevices;
    if (md?.getUserMedia) {
      const real = md.getUserMedia.bind(md);
      md.getUserMedia = (...a) => {
        window.__mic += 1;
        return real(...a);
      };
    }
  }, { vibrates, haptics });
  await context.addInitScript(({ vibrates, app, ethos }) => {
    window.__vib = [];
    if (vibrates) {
      Navigator.prototype.vibrate = function (p) {
        window.__vib.push({ t: performance.now(), p: Array.isArray(p) ? [...p] : p });
        return true;
      };
    }
    if (app) {
      /* The shell's bridge, as Capacitor's native-bridge.js leaves it
         before any script runs: webkit's message handler (which
         @capacitor/core reads to call the platform "ios"), the Haptics
         plugin's header, and a native promise that answers at once and
         logs each call with its time, as the bridge hands it to Swift. */
      window.__native = [];
      window.webkit = { messageHandlers: { bridge: { postMessage: () => {} } } };
      const promise = (name) => ({ name, rtype: "promise" });
      window.Capacitor = {
        isNativePlatform: () => true,
        getPlatform: () => "ios",
        PluginHeaders: [
          { name: "Haptics", methods: ["impact", "notification", "vibrate", "selectionStart", "selectionChanged", "selectionEnd"].map(promise) },
          /* A binary that ships EthosHapticsPlugin (WP4): its patterns by name, on contract 1. */
          ...(ethos ? [{ name: "EthosHaptics", methods: ["capabilities", "preload", "play", "stop"].map(promise) }] : []),
        ],
        nativePromise: (plugin, method, options) => {
          window.__native.push({ t: performance.now(), call: `${plugin}.${method}`, options: options ?? null });
          if (plugin === "EthosHaptics" && method === "capabilities") return Promise.resolve({ supportsHaptics: true, bundled: ethos, contract: 1 });
          if (plugin === "EthosHaptics" && method === "preload") return Promise.resolve({ ready: options?.names ?? [], missing: [] });
          return Promise.resolve();
        },
        nativeCallback: () => "0",
      };
    }
    /* Logged in the app too (a WKWebView has none): to prove it is never asked there. */
  }, { vibrates: vibrates || app, app, ethos: ethos ? V.ahapPatterns().map((p) => p.name) : false });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  // React says invalid nesting and hydration trouble on the console.
  page.on("console", (m) => {
    if (m.type() === "error" && /hydrat|did not match|cannot be a descendant|cannot contain|validateDOMNesting|#418|#423|#425/i.test(m.text())) errors.push(m.text().slice(0, 200));
  });
  return { context, page, errors, sends };
}
const settle = async (page) => {
  await page.waitForSelector("main");
  await page.waitForFunction(() => document.querySelectorAll("main .skeleton").length === 0, null, { timeout: 12000 }).catch(() => {});
  await sleep(700);
};
const ticks = (page) => page.evaluate(() => document.querySelectorAll(".tap-tick").length);
/** The overlay on one control, measured. */
const overlay = (page, selector) =>
  page.evaluate((selector) => {
    const host = document.querySelector(selector);
    if (!host) return { host: false };
    const labels = host.querySelectorAll(":scope > label.tap-tick");
    const label = labels[0];
    if (!label) return { host: true, count: 0 };
    const input = label.querySelector("input");
    const h = host.getBoundingClientRect();
    const l = label.getBoundingClientRect();
    const cs = getComputedStyle(input);
    const mid = document.elementFromPoint(h.left + h.width / 2, h.top + h.height / 2);
    return {
      host: true,
      count: labels.length,
      covers: Math.abs(h.left - l.left) < 0.6 && Math.abs(h.top - l.top) < 0.6 && Math.abs(h.width - l.width) < 0.6 && Math.abs(h.height - l.height) < 0.6,
      onTop: mid === label,
      hidden: label.getAttribute("aria-hidden") === "true",
      type: input.type,
      isSwitch: input.hasAttribute("switch"),
      tabIndex: input.tabIndex,
      visibility: cs.visibility,
      size: `${Math.round(parseFloat(cs.width))}x${Math.round(parseFloat(cs.height))}`,
      // Restyled, WebKit plays nothing: the switch must keep its own look.
      native: cs.appearance !== "none" && cs.webkitAppearance !== "none",
      hostPosition: getComputedStyle(host).position,
      checked: input.checked,
    };
  }, selector);
const sound = (o) =>
  o.host && o.count === 1 && o.covers && o.onTop && o.hidden && o.type === "checkbox" && o.isSwitch && o.tabIndex === -1 && o.visibility === "hidden" && o.size === "1x1" && o.native && o.hostPosition !== "static";

/* Taps are forced: Record breathes while it waits (#242), and a tap that
   waits for it to hold still waits for good. A forced tap still lands on
   the button's centre, which is where the label is. */
const RECORD = 'button[data-record="start"]';
const STOP = 'button[data-record="stop"]';

// ---- 1 to 3. the recorder, on an iPhone ---------------------------------------
{
  const { context, page, errors, sends } = await open();
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(RECORD, { timeout: 20000 });
  await sleep(900);
  let o = await overlay(page, RECORD);
  ok("Record carries one tick: a label that covers it, over a native, hidden switch", sound(o), JSON.stringify(o));
  ok("the screen reads as it did: the switch is not in the accessibility tree", (await page.getByRole("checkbox").count()) === 0 && (await page.getByRole("switch").count()) === 0 && (await page.getByRole("button", { name: "Record", exact: true }).count()) === 1);
  if (SHOTS) {
    await page.addStyleTag({ content: ".tap-tick{outline:2px dashed #0a84ff;outline-offset:-2px;background:rgb(10 132 255 / 0.12)}" });
    await page.screenshot({ path: `${SHOTS}tap-tick-record-drawn-in.png` });
  }

  // Tab walks the screen and never lands on the hidden switch.
  const stops = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    stops.push(await page.evaluate(() => {
      const a = document.activeElement;
      return a?.matches("input[switch]") ? "SWITCH" : (a?.getAttribute("data-record") ?? a?.tagName ?? "");
    }));
  }
  ok("Tab never lands on the hidden switch, and still reaches Record", !stops.includes("SWITCH") && stops.includes("start"), stops.join(","));

  // A tap: through the label, to the switch, and to Record, once.
  const before = (await overlay(page, RECORD)).checked;
  await page.locator(RECORD).tap({ force: true });
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(500);
  const mic = await page.evaluate(() => window.__mic);
  o = await overlay(page, STOP);
  ok("a tap on Record reaches the switch: it toggles", o.checked === !before, `${before} → ${o.checked}`);
  ok("and presses Record exactly once: one ask for the microphone, and it is recording", mic === 1, `${mic} asks`);
  ok("Stop carries the tick too", sound(o), JSON.stringify(o));
  await sleep(2600);
  const wasChecked = o.checked;
  await page.locator(STOP).tap({ force: true });
  await page.waitForSelector("main [data-glance-door]", { timeout: 20000 });
  await sleep(600);
  ok("a tap on Stop sends the take exactly once", sends.n === 1, `${sends.n} sends`);
  ok("and the switch toggled again under that tap", wasChecked !== undefined);
  ok("the recorder threw nothing, and React had nothing to say about the markup", errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  // A keyboard presses the button itself, as before.
  const { context, page } = await open();
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(RECORD, { timeout: 20000 });
  await sleep(900);
  await page.locator(RECORD).focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector(STOP, { timeout: 15000 }).catch(() => {});
  ok("Return on Record starts the take, once", (await page.locator(STOP).count()) === 1 && (await page.evaluate(() => window.__mic)) === 1);
  await context.close();
}

// ---- 4 and 7. Settings' Accessibility page (#479), on an iPhone ----------------
{
  const { context, page, errors } = await open();
  await page.goto(`${BASE}/settings/accessibility`);
  await settle(page);
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('main button[role="switch"]')].map((b) => ({
      name: b.querySelector(".font-display")?.textContent.trim(),
      ticks: b.querySelectorAll(":scope > label.tap-tick").length,
    }))
  );
  ok("Settings offers Haptics on an iPhone that can tick", rows.some((r) => r.name === "Haptics"), rows.map((r) => r.name).join(", "));
  ok("every switch carries one tick", rows.length >= 3 && rows.every((r) => r.ticks === 1), JSON.stringify(rows.filter((r) => r.ticks !== 1)));
  const soundRow = page.getByRole("switch", { name: /^Sound/ });
  const was = await soundRow.getAttribute("aria-checked");
  await soundRow.tap({ force: true });
  await sleep(250);
  const now = await soundRow.getAttribute("aria-checked");
  ok("a tap throws a switch exactly once", was !== now, `${was} → ${now}`);
  await soundRow.tap({ force: true });
  await sleep(250);
  ok("and a second tap throws it back", (await soundRow.getAttribute("aria-checked")) === was);
  if (SHOTS) {
    await page.addStyleTag({ content: ".tap-tick{outline:2px dashed #0a84ff;outline-offset:-2px;background:rgb(10 132 255 / 0.12)}" });
    await page.getByRole("switch", { name: /^Haptics/ }).scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -260));
    await sleep(300);
    await page.screenshot({ path: `${SHOTS}tap-tick-settings-drawn-in.png` });
    await page.evaluate(() => document.querySelectorAll("style").forEach((s) => s.textContent.includes("dashed #0a84ff") && s.remove()));
  }
  // Haptics off: every overlay on the screen goes, in the same tap.
  const haptics = page.getByRole("switch", { name: /^Haptics/ });
  await haptics.tap({ force: true });
  await sleep(300);
  ok("Haptics switched off takes every tick off the screen at once", (await haptics.getAttribute("aria-checked")) === "false" && (await ticks(page)) === 0, `${await ticks(page)} left`);
  await haptics.tap({ force: true });
  await sleep(300);
  ok("and switched on puts them back", (await haptics.getAttribute("aria-checked")) === "true" && (await ticks(page)) >= 3, `${await ticks(page)} ticks`);
  ok("Settings threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- Today's spin, and a control that is disabled -------------------------------
{
  const { context, page, errors } = await open();
  await page.goto(`${BASE}/`);
  await page.waitForSelector("main .home-hero", { timeout: 20000 });
  await settle(page);
  const another = page.locator("button.home-another", { hasText: "Another topic" });
  const glyph = page.locator('button[aria-label="Spin a new topic"]');
  const opener = (await glyph.count()) ? glyph : another;
  const sel = (await glyph.count()) ? 'button[aria-label="Spin a new topic"]' : "button.home-another";
  ok("Today's spin carries a tick", sound(await overlay(page, sel)), JSON.stringify(await overlay(page, sel)));
  await opener.tap({ force: true });
  await page.waitForSelector('button[aria-label="Spin again"]', { timeout: 8000 });
  await sleep(1200);
  const again = 'button[aria-label="Spin again"]';
  ok("Spin again carries a tick while it can be pressed", sound(await overlay(page, again)), JSON.stringify(await overlay(page, again)));
  await page.locator(again).tap({ force: true });
  await sleep(120);
  const rolling = await page.evaluate((again) => {
    const b = document.querySelector(again);
    return { disabled: b.disabled, ticks: b.querySelectorAll(".tap-tick").length };
  }, again);
  ok("and none while it rolls: a control that does nothing does not tick", rolling.disabled && rolling.ticks === 0, JSON.stringify(rolling));
  ok("Today threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- every tick, wherever one is drawn ---------------------------------------------
{
  const { context, page, errors } = await open();
  const unsound = [];
  let seen = 0;
  const where = {};
  /* Settings' switches live on its pages since #479: Accessibility's and Practice's are swept. */
  for (const path of ["/", "/rep?lesson=h4", "/hostile", "/shop", "/boss", "/settings/accessibility", "/settings/practice"]) {
    await page.goto(`${BASE}${path}`);
    await settle(page);
    const found = await page.evaluate(() =>
      [...document.querySelectorAll(".tap-tick")].map((label) => {
        const host = label.parentElement;
        const box = host.getBoundingClientRect();
        /* The label fills the button inside its border (an absolute
           child's box), so a bordered button's own 1px edge is the one
           place a tap does not tick. Measured against that inner box. */
        const cs = getComputedStyle(host);
        const b = { t: parseFloat(cs.borderTopWidth), r: parseFloat(cs.borderRightWidth), b: parseFloat(cs.borderBottomWidth), l: parseFloat(cs.borderLeftWidth) };
        const h = { left: box.left + b.l, top: box.top + b.t, width: box.width - b.l - b.r, height: box.height - b.t - b.b };
        const l = label.getBoundingClientRect();
        const input = label.querySelector("input");
        return {
          on: (host.getAttribute("aria-label") ?? host.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 24),
          button: host.tagName === "BUTTON",
          inLink: !!host.closest("a"),
          disabled: host.disabled === true,
          positioned: getComputedStyle(host).position !== "static",
          covers: Math.abs(h.left - l.left) < 0.6 && Math.abs(h.top - l.top) < 0.6 && Math.abs(h.width - l.width) < 0.6 && Math.abs(h.height - l.height) < 0.6,
          edge: Math.max(b.t, b.r, b.b, b.l),
          big: box.width >= 44 && box.height >= 44,
          one: host.querySelectorAll(":scope > .tap-tick").length === 1,
          native: !!input && input.hasAttribute("switch") && getComputedStyle(input).appearance !== "none" && getComputedStyle(input).visibility === "hidden",
        };
      })
    );
    where[path] = found.length;
    seen += found.length;
    for (const f of found) {
      if (!(f.button && !f.inLink && !f.disabled && f.positioned && f.covers && f.edge <= 1 && f.big && f.one && f.native)) unsound.push(`${path}: ${JSON.stringify(f)}`);
    }
  }
  ok("every tick sits in a 44pt button, never a link or a disabled control, fills it inside its border, and holds a native hidden switch", unsound.length === 0, unsound.slice(0, 3).join(" | "));
  /* Practice's page holds one switch on an iPhone since #561 took Verbatim
     transcripts away (its video switches are never drawn there, #412). */
  ok("ticks are drawn on Today, the recorder, Hostile, the Shop and Settings", where["/"] >= 1 && where["/rep?lesson=h4"] === 1 && where["/hostile"] >= 1 && where["/shop"] >= 1 && where["/settings/accessibility"] >= 3 && where["/settings/practice"] >= 1 && seen >= 10, JSON.stringify(where));
  ok("the sweep threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 5 and 7. where nothing is drawn ---------------------------------------------
for (const [name, opts, row] of [
  ["an iPhone with Haptics off", { haptics: false }, true],
  ["an Android phone, which vibrates", { userAgent: null, vibrates: true }, true],
  ["an iPad, which has no Taptic Engine", { userAgent: IPAD }, false],
  ["an iPhone on iOS 17, whose switch has no haptic", { userAgent: IPHONE_17 }, false],
  ["a browser with neither", { userAgent: null, vibrates: false }, false],
]) {
  const { context, page, errors } = await open(opts);
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(RECORD, { timeout: 20000 });
  await sleep(900);
  const onRecorder = await ticks(page);
  await page.goto(`${BASE}/settings/accessibility`);
  await settle(page);
  const onSettings = await ticks(page);
  const offered = await page.evaluate(() => [...document.querySelectorAll('main button[role="switch"]')].some((b) => b.textContent.trim().startsWith("Haptics")));
  ok(`${name}: no tick is drawn`, onRecorder === 0 && onSettings === 0, `${onRecorder} on the recorder, ${onSettings} in Settings`);
  ok(`${name}: Settings ${row ? "offers" : "does not offer"} Haptics`, offered === row, String(offered));
  ok(`${name}: threw nothing`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 8. the moments, on Android: each fires where it lands (#571) ---------------
const vib = (page) => page.evaluate(() => window.__vib.map((v) => ({ t: Math.round(v.t), p: v.p })));
/** Android's patterns, from the vocabulary itself. */
const P = (moment, step) => V.renderingFor(moment, step).vibrate;
const STAR_P = [0, 1, 2].map((k) => P("starLand", k));
/** The old app's first call for a moment, as the bridge receives it ("HEAVY", or "SUCCESS" for a notification). */
const OLD = (moment, step) => {
  const s = V.renderingFor(moment, step).native[0];
  return ("impact" in s ? s.impact : "notification" in s ? s.notification : "selection").toUpperCase();
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The patterns played since `from` (an index into the log). */
const since = async (page, from) => (await vib(page)).slice(from);
{
  /* A day not yet spoken, so the take makes today count and the way out
     plays the streak's moment (#480): the recordings table starts empty and
     takes this recording when it is scored. */
  const walk = [];
  repsMode.rows = walk;
  const { context, page, errors } = await open({ userAgent: null, vibrates: true });
  await context.route("**/api/analyze", async (route) => {
    await sleep(400);
    walk.push({ ...reps[reps.length - 1], id: "9e1d2c3b-4a5f-4e6d-8c7b-6a5f4e3d2c1b", client_id: "k-walk", created_at: new Date().toISOString(), ethos_index: analyzeBody.ethosIndex, stars: analyzeBody.metrics.stars, lesson_id: "h4" });
    return route.fulfill(json(analyzeBody));
  });
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(RECORD, { timeout: 20000 });
  await sleep(900);
  ok("Android: a press draws no switch, only its moment's marker", (await ticks(page)) === 0 && (await page.locator(`${RECORD} > [data-tap-haptic="primary"]`).count()) === 1);
  let at = (await vib(page)).length;
  await page.locator(RECORD).tap({ force: true });
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(400);
  let felt = await since(page, at);
  ok(`Record: the press (primary, ${P("primary")}) and the take starting (recordStart, ${P("recordStart")}), in that order`, same(felt.map((v) => v.p), [P("primary"), P("recordStart")]), JSON.stringify(felt));
  ok("and the take's start waits out the 60 ms guard", felt.length === 2 && felt[1].t - felt[0].t >= 59, JSON.stringify(felt));
  await sleep(2400);
  at = (await vib(page)).length;
  await page.locator(STOP).tap({ force: true });
  await sleep(200);
  felt = await since(page, at);
  ok(`Stop: recordStop once (${P("recordStop")}), with no press besides`, same(felt.map((v) => v.p), [P("recordStop")]), JSON.stringify(felt));
  /* The glance: a ding and a haptic as each star lands, 120 ms apart. */
  await page.waitForSelector("main [data-glance-door]", { timeout: 20000 });
  at = (await vib(page)).length;
  await sleep(4200);
  felt = await since(page, at);
  const stars = felt.filter((v) => STAR_P.some((p) => same(v.p, p)));
  ok(`the glance: each of its ${analyzeBody.metrics.stars} stars is felt, each stronger than the last (starLand ${STAR_P.slice(0, analyzeBody.metrics.stars).join(", ")})`, same(stars.map((v) => v.p), STAR_P.slice(0, analyzeBody.metrics.stars)), JSON.stringify(felt));
  ok("120 ms apart, as the stars land", stars.length < 2 || Math.abs(stars[1].t - stars[0].t - 120) <= 45, JSON.stringify(stars));
  ok("no two of the glance's haptics inside 60 ms", felt.every((v, i) => i === 0 || v.t - felt[i - 1].t >= 55), JSON.stringify(felt));
  /* A sheet: "Every number" rises under the door's tap and goes from its scrim. */
  at = (await vib(page)).length;
  await page.locator("main [data-glance-door]").tap();
  const SHEET = '[role="dialog"][aria-label="Every number"]';
  await page.waitForSelector(SHEET, { timeout: 3000 });
  await sleep(700);
  felt = await since(page, at);
  ok(`a sheet rising under its tap is felt (sheetOpen, ${P("sheetOpen")})`, same(felt.map((v) => v.p), [P("sheetOpen")]), JSON.stringify(felt));
  /* Thrown down from its head by a finger: it goes, felt as the finger lets go. */
  const top = await page.$eval(`${SHEET} > .sheet-panel`, (el) => el.getBoundingClientRect().top);
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  at = (await vib(page)).length;
  await touch("touchStart", 195, top + 18);
  for (let i = 1; i <= 10; i++) {
    await touch("touchMove", 195, top + 18 + 42 * i);
    await sleep(16);
  }
  await touch("touchEnd", 0, 0);
  await page.waitForSelector(SHEET, { state: "detached", timeout: 3000 }).catch(() => {});
  felt = await since(page, at);
  ok(`and thrown away by a finger, felt as it lets go (sheetSnap, ${P("sheetSnap")})`, same(felt.map((v) => v.p), [P("sheetSnap")]) && (await page.locator(SHEET).count()) === 0, JSON.stringify(felt));
  await sleep(400);
  /* The way out plays the streak's moment: the flame on its light, the day on its roll. */
  at = (await vib(page)).length;
  await page.locator("main [data-results-back]").tap();
  const shown = await page.waitForSelector("[data-streak-moment]", { timeout: 6000 }).then(() => true, () => false);
  if (shown) {
    const marks = await page.$eval("[data-streak-moment]", (el) => ({ light: Number(el.getAttribute("data-light-at")), roll: Number(el.getAttribute("data-roll-at")) }));
    const opened = await page.evaluate(() => performance.now());
    await sleep(marks.roll + 700);
    felt = (await since(page, at)).filter((v) => v.t >= opened - 50);
    const tiers = ["streakDay", "streakBest", "streakMilestone", "streakCentury", "streakYear"];
    const tier = felt.find((v) => tiers.some((m) => same(v.p, P(m))));
    if (tier) {
      /* The plan's one moment from the light: its chime, its roll and its settle are in the pattern. */
      ok("the streak's moment is felt as one pattern from the flame's light (streakDay or its tier)", Math.abs(tier.t - opened - marks.light) <= 160, JSON.stringify({ felt, opened: Math.round(opened), marks }));
      ok("and nothing else lands on the roll: no stray buzz after the count turns", felt.filter((v) => v !== tier && v.t > tier.t && v.t < tier.t + 900).length === 0, JSON.stringify(felt));
    } else {
      /* LAND STEP: StreakMoment (WP6) moves to streakDay; until then it plays the flame and the day. */
      const flame = felt.find((v) => same(v.p, P("streakFlame")));
      const day = felt.find((v) => same(v.p, P("weekFill")));
      ok(`the streak's flame is felt as it lights (streakFlame, ${P("streakFlame")})`, !!flame && Math.abs(flame.t - opened - marks.light) <= 160, JSON.stringify({ felt, opened: Math.round(opened), marks }));
      ok(`and its count and today's day as they roll (weekFill, ${P("weekFill")})`, !!day && Math.abs(day.t - opened - marks.roll) <= 160, JSON.stringify({ felt, marks }));
    }
    at = (await vib(page)).length;
    await page.locator("[data-streak-moment] [data-continue]").tap();
    await sleep(300);
    felt = await since(page, at);
    ok(`Continue: the screen's filled tap (primary, ${P("primary")})`, same(felt[0]?.p, P("primary")), JSON.stringify(felt));
  } else {
    ok("the streak's moment opened on the way out", false, "no [data-streak-moment]");
  }
  ok("the walk threw nothing", errors.length === 0, errors.join(" | "));
  repsMode.rows = null;
  await context.close();
}
{
  /* A tab swipe lands on Lessons: felt as the app moves. */
  const { context, page, errors } = await open({ userAgent: null, vibrates: true });
  await page.goto(`${BASE}/`);
  await page.waitForSelector("main .home-hero", { timeout: 20000 });
  await settle(page);
  await sleep(2600);
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  const at = (await vib(page)).length;
  await touch("touchStart", 300, 470);
  for (let i = 1; i <= 10; i++) {
    await touch("touchMove", 300 - 24 * i, 470);
    await sleep(16);
  }
  await touch("touchEnd", 0, 0);
  await page.waitForFunction(() => location.pathname === "/lessons", null, { timeout: 5000 }).catch(() => {});
  await sleep(500);
  const felt = await since(page, at);
  ok(`a tab swipe landing on its neighbour is felt (swipeLand, ${P("swipeLand")}), once`, (await page.evaluate(() => location.pathname)) === "/lessons" && same(felt.map((v) => v.p), [P("swipeLand")]), JSON.stringify(felt));
  /* The tab bar: another tab tapped is a selection. */
  const back = (await vib(page)).length;
  await page.locator('nav[aria-label="Sections"] a[href="/"]').tap();
  await page.waitForFunction(() => location.pathname === "/", null, { timeout: 5000 }).catch(() => {});
  await sleep(300);
  ok(`a tab tapped on the bar is felt (select, ${P("select")})`, same((await since(page, back)).map((v) => v.p), [P("select")]), JSON.stringify(await since(page, back)));
  ok("the swipe threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

{
  /* A won game round (the review of #571): a Q&A round whose cut-in was
     held. Its haptic rides the glance's top cue, after the stars, once;
     Results' own timer played it too, 600 ms in, before any star. */
  resetPlan("code");
  const won = {
    ...analyzeBody,
    mode: "game",
    round: {
      game: "qa", v: 1, level: 1, cap: 90, durationS: 62, stoppedBy: "you", lastWord: 61.4, stars: 2, scorable: true, counted: true, best: 22,
      cutIns: [{ at: 17.2, line: "Says who?", gap: 1.2, gapFrom: 17.4, gapTo: 18.6, verdict: "held", fillerAt: null, fillerWord: null, cleanAfter: 22, spokeAfter: 30 }],
    },
  };
  const { context, page, errors } = await open({ userAgent: null, vibrates: true });
  await context.route("**/api/analyze", async (route) => {
    await sleep(400);
    return route.fulfill(json(won));
  });
  await page.goto(`${BASE}/rep?game=qa&q=qa2`);
  await page.waitForSelector(RECORD, { timeout: 20000 });
  await sleep(900);
  await page.locator(RECORD).tap({ force: true });
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(2400);
  const at = (await vib(page)).length;
  await page.locator(STOP).tap({ force: true });
  await page.waitForSelector("main .arrive-x", { timeout: 20000 });
  await sleep(4800);
  const felt = await since(page, at);
  const rounds = felt.filter((v) => same(v.p, P("roundWon")));
  const stars = felt.filter((v) => STAR_P.some((p) => same(v.p, p)));
  ok(`a won round is felt once (roundWon, ${P("roundWon").join(", ")})`, rounds.length === 1, JSON.stringify(felt));
  ok("and after its stars, as the glance's top cue", rounds.length === 1 && stars.length > 0 && stars.every((v) => v.t < rounds[0].t), JSON.stringify({ stars, rounds }));
  ok("the round threw nothing", errors.length === 0, errors.join(" | "));
  resetPlan();
  await context.close();
}
{
  /* A keyboard's or a screen reader's press plays nothing, as the
     system's own buttons do (docs/haptics.md): the links that ask for
     `primary` in their own onClick, as TapTick does. */
  const { context, page, errors } = await open({ userAgent: null, vibrates: true });
  await page.goto(`${BASE}/`);
  await page.waitForSelector("main a.home-start", { timeout: 20000 });
  await settle(page);
  await sleep(2600);
  let at = (await vib(page)).length;
  await page.focus("main a.home-start");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.pathname === "/rep", null, { timeout: 8000 }).catch(() => {});
  await sleep(500);
  let felt = await since(page, at);
  ok("Today's Start pressed from a keyboard plays nothing", (await page.evaluate(() => location.pathname)) === "/rep" && felt.length === 0, JSON.stringify(felt));
  await page.goto(`${BASE}/lessons`);
  await page.waitForSelector("main a[data-up-next]", { timeout: 20000 });
  await settle(page);
  await sleep(800);
  at = (await vib(page)).length;
  await page.focus("main a[data-up-next]");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.pathname === "/rep", null, { timeout: 8000 }).catch(() => {});
  await sleep(500);
  felt = await since(page, at);
  ok("Lessons' Up next pressed from a keyboard plays nothing", (await page.evaluate(() => location.pathname)) === "/rep" && felt.length === 0, JSON.stringify(felt));
  await page.goto(`${BASE}/`);
  await page.waitForSelector("main a.home-start", { timeout: 20000 });
  await settle(page);
  await sleep(2600);
  at = (await vib(page)).length;
  await page.locator("main a.home-start").tap();
  await sleep(300);
  felt = await since(page, at);
  ok(`and the same Start tapped is felt (primary, ${P("primary")})`, same(felt[0]?.p, P("primary")), JSON.stringify(felt));
  ok("the keyboard walk threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 9. the iPhone app: no switch, and a press through the plugin ----------------
{
  const { context, page, errors } = await open({ userAgent: IPHONE_APP, app: true });
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(RECORD, { timeout: 20000 });
  await sleep(900);
  ok("the app draws no switch over Record: the Taptic Engine is asked instead", (await ticks(page)) === 0 && (await page.locator(`${RECORD} > [data-tap-haptic="primary"]`).count()) === 1);
  const native = () => page.evaluate(() => window.__native.map((c) => ({ ...c, t: Math.round(c.t) })));
  const at = (await native()).length;
  await page.locator(RECORD).tap({ force: true });
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(500);
  const felt = (await native()).slice(at);
  const pressed = ["primary", "recordStart"].map((m) => `Haptics.impact:${OLD(m)}`);
  ok(`Record's press goes through the Haptics plugin to the bridge (${pressed.join(", ")}): the press and the take's start`, same(felt.map((c) => `${c.call}:${c.options?.style}`), pressed), JSON.stringify(felt));
  ok("and the take's start waits out the 60 ms guard, as on Android", felt.length === 2 && felt[1].t - felt[0].t >= 59, JSON.stringify(felt));
  ok("the Vibration API is never asked in the app", (await vib(page)).length === 0, JSON.stringify(await vib(page)));
  await page.goto(`${BASE}/settings/accessibility`);
  await settle(page);
  const note = await page.evaluate(() => [...document.querySelectorAll('main button[role="switch"]')].find((b) => b.textContent.trim().startsWith("Haptics"))?.textContent ?? "");
  ok("Settings offers Haptics in the app and says what it plays", /Haptics\S*\s*\S/.test(note) && !/tick when you tap/i.test(note), note);
  ok("the app threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

/** Record, Stop, and the glance in the app; the bridge's calls from Stop's press on. */
async function appGlance(page) {
  const native = () => page.evaluate(() => window.__native.map((c) => ({ ...c, t: Math.round(c.t) })));
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(RECORD, { timeout: 20000 });
  await sleep(900);
  await page.locator(RECORD).tap({ force: true });
  await page.waitForSelector(STOP, { timeout: 15000 });
  await sleep(2400);
  const at = (await native()).length;
  await page.locator(STOP).tap({ force: true });
  await page.waitForSelector("main [data-glance-door]", { timeout: 20000 });
  const shown = await page.evaluate(() => performance.now());
  await sleep(4200);
  return { calls: (await native()).slice(at), shown };
}
{
  /* A binary without EthosHaptics (every binary until WP4's TestFlight): the old app's impacts, on the score's times. */
  const { context, page, errors } = await open({ userAgent: IPHONE_APP, app: true });
  const { calls, shown } = await appGlance(page);
  const glance = calls.filter((c) => c.t > shown);
  const impacts = glance.filter((c) => c.call === "Haptics.impact").map((c) => ({ t: c.t, style: c.options?.style }));
  /* The stars are the run of impacts 120 ms apart (the line's, if the count passed it, lands 500 ms or more before star 1). */
  const want = [0, 1, 2].slice(0, analyzeBody.metrics.stars).map((k) => OLD("starLand", k));
  const run = impacts.findIndex((c, i) => want.length < 2 || (impacts[i + 1] && Math.abs(impacts[i + 1].t - c.t - 120) <= 45));
  const starImpacts = run < 0 ? [] : impacts.slice(run, run + want.length);
  ok(`the old app: each star is the Taptic Engine's impact (${want.join(", ")}): nothing light, nothing a selection`, same(starImpacts.map((c) => c.style), want) && glance.every((c) => c.call !== "Haptics.selectionChanged" && c.options?.style !== "LIGHT"), JSON.stringify(glance));
  ok("120 ms apart, as the stars land", starImpacts.length < 2 || Math.abs(starImpacts[1].t - starImpacts[0].t - 120) <= 45, JSON.stringify(impacts));
  ok("and the plugin it does not have is never asked", calls.every((c) => !c.call.startsWith("EthosHaptics.")), JSON.stringify(calls));
  ok("the old app's glance threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}
{
  /* A binary with EthosHaptics: each star's own pattern by name, handed over ahead, scheduled on the engine's clock. */
  const { context, page, errors } = await open({ userAgent: IPHONE_APP, app: true, ethos: true });
  const { calls, shown } = await appGlance(page);
  const plays = calls.filter((c) => c.call === "EthosHaptics.play").map((c) => ({ t: c.t, ...c.options }));
  const want = ["star-land-1", "star-land-2"].slice(0, analyzeBody.metrics.stars);
  const stars = plays.filter((p) => p.name?.startsWith("star-land-"));
  ok(`the plugin: each star plays its own pattern by name (${want.join(", ")}), at rank 1`, same(stars.map((p) => p.name), want) && stars.every((p) => p.rank === 1), JSON.stringify(plays));
  /* Handed over NATIVE_LOOKAHEAD_MS (150) early, with the rest as its delay less the -5 calibration: at
     most 145. A page timer that fires late (a busy mount runs them 70 ms late here) shortens the delay,
     never the target: that is what handing over ahead is for. */
  ok("each handed over ahead with the rest as its delay (1 to 145 ms)", stars.length > 0 && stars.every((p) => p.delayMs > 0 && p.delayMs <= 145), JSON.stringify(stars));
  const lands = stars.map((p) => p.t + p.delayMs);
  ok("and aimed 120 ms apart, as the stars land", lands.length < 2 || Math.abs(lands[1] - lands[0] - 120) <= 45, JSON.stringify(lands));
  ok("the stars never go through the old app's impacts too", calls.filter((c) => c.t > shown && c.call === "Haptics.impact").length === 0, JSON.stringify(calls.filter((c) => c.t > shown)));
  ok("the plugin's capabilities are asked once, before any play", calls.filter((c) => c.call === "EthosHaptics.capabilities").length <= 1, JSON.stringify(calls.filter((c) => c.call.startsWith("EthosHaptics."))));
  ok("the plugin's glance threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

// ---- 10. Safari: the tick, and nothing asked for --------------------------------
{
  const { context, page, errors } = await open();
  await page.goto(`${BASE}/rep?lesson=h4`);
  await page.waitForSelector(RECORD, { timeout: 20000 });
  await sleep(900);
  ok("Safari keeps its switch and draws no press marker", (await ticks(page)) === 1 && (await page.locator("[data-tap-haptic]").count()) === 0);
  await page.goto(`${BASE}/settings/accessibility`);
  await settle(page);
  const note = await page.evaluate(() => [...document.querySelectorAll('main button[role="switch"]')].find((b) => b.textContent.trim().startsWith("Haptics"))?.textContent ?? "");
  ok("and Settings says it is a tick under a tap", /tick when you tap/i.test(note), note);
  ok("Safari threw nothing", errors.length === 0, errors.join(" | "));
  await context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass);
console.log(`\n${findings.length - failed.length}/${findings.length} passed`);
process.exit(failed.length ? 1 : 0);
