/**
 * The gap gate (D19, #368): no screen leaves an empty band over 64px.
 *
 * DESIGN principle 7 says a screen with room to spare gives it to its
 * stage, its art or its drop zone, never to ground. This asserts it on
 * a 390x844 phone in both themes, against the look loop's fixtures
 * (scripts/look-fixtures.mjs), so it photographs the same app the
 * camera does.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs node scripts/check-gaps.mjs
 *   node scripts/check-gaps.mjs trait say        # a subset, by screen name
 *   GAPS_VERBOSE=1 node scripts/check-gaps.mjs   # every gap, not only the largest
 *
 * What counts as content: every line of text (the text's own line
 * boxes, not its element's), every image, svg, video and canvas, every
 * control, a card standing in the flow (filled in other than the
 * ground's colour, under 70% of the screen tall: its padding is the
 * card's, not ground), and the top and bottom edges of anything else
 * with a fill, a border or a shadow, because the arc at a stage's foot
 * is a thing the eye lands on. What does not: the tab bar and its
 * fade, the footer shelf (it is the floor), scrims, the inside of an
 * absolute or aria-hidden art layer (a stage's ground: the bands over
 * it are the screen's), and anything marked `data-gap-skip`.
 *
 * Per screen the boxes in the first viewport are sorted by top and
 * merged, and every vertical gap between them is measured, the last
 * one to the top of the FooterShelf's first painted word or control
 * (E18: its own padding is ground too), or to the top of the tab
 * bar (or the viewport's foot). The gap above the first box is the
 * status bar's, not the screen's. Any gap over 64px fails.
 *
 * Two exemptions, each reported and not failed. D19: on a question of the
 * first run the band between a top-anchored answer list, or a picture, and
 * the docked key is the layout of the reference itself (Duolingo's
 * 13-question-list-dark). And the ground under the Shop's four things.
 * And a stage that takes every spare pixel by design (`data-gap-stage`:
 * Demos on his line, components/press/Stand.tsx and Walk.tsx) has its own inner bands reported as the stage's room; the ground
 * round it is measured as everywhere else.
 *
 * What comes after a recording is not measured here: each of its screens has one
 * thing on it and the ground round that thing is the design. That nothing on them is
 * covered, cut off or wider than the phone is scripts/look-results.mjs.
 *
 * Screens: the tabs, /boss, /upload, a lesson, a skill, Say it better,
 * the Shop, Settings, the paywall, recording idle and live, and every
 * screen of the introduction.
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
import {
  supabaseRoute,
  analyzeBody,
  json,
  session,
  billingApiRoute,
  resetPlan,
  SAY_SAVED,
  sayMode,
  savedWordsMode,
} from "./look-fixtures.mjs";

const BASE = process.env.BASE ?? process.env.LOOK_BASE ?? "http://localhost:3123";
const ONLY = process.argv.slice(2);
const VERBOSE = process.env.GAPS_VERBOSE === "1";
const LIMIT = 64;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const want = (name) => ONLY.length === 0 || ONLY.some((o) => name === o || name.startsWith(`${o}-`));

let failed = 0;
let passed = 0;
let reported = 0;
const lines = [];

/**
 * In the page: every content box in the viewport, merged into runs, and
 * the gaps between them. `scope` limits it to one subtree (a sheet).
 */
function measure({ scope }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const root = scope ? document.querySelector(scope) : document.body;
  if (!root) return { error: `no ${scope}` };
  const SKIP = '[data-gap-skip], nav[aria-label="Sections"], [data-footer-shelf], .flow > .shelf, .sheet-scrim, .sr-only, nextjs-portal';
  let floor = vh;
  let floorName = "viewport foot";
  const visible = (el) =>
    el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
  const CONTROL = 'button, a[href], input, textarea, select, [role="button"], [role="radio"], [role="checkbox"], [role="switch"], [role="slider"], [role="tab"]';
  /*
   * E18: the shelf's floor is its first word, not its box. The shelf's
   * own top padding is ground the eye crosses like any other, so the
   * last band runs to the top of the first painted text line or control
   * inside it (the fine print over the tap, or the tap itself).
   */
  const shelfTop = (shelf) => {
    let top = Infinity;
    const w = document.createTreeWalker(shelf, NodeFilter.SHOW_ELEMENT);
    for (let el = w.currentNode; el; el = w.nextNode()) {
      if (el.closest(".sr-only") || !visible(el)) continue;
      if (el.matches(CONTROL)) {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.width > 0) top = Math.min(top, r.top);
      }
      for (const node of el.childNodes) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rr of range.getClientRects()) if (rr.width > 0) top = Math.min(top, rr.top);
      }
    }
    return top === Infinity ? shelf.getBoundingClientRect().top : top;
  };
  if (!scope) {
    for (const [sel, name, edge] of [
      ["[data-footer-shelf], .flow > .shelf", "the footer shelf's first word", shelfTop],
      ['nav[aria-label="Sections"]', "the tab bar", (el) => el.getBoundingClientRect().top],
    ]) {
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top < floor && r.top > vh * 0.4) {
          floor = edge(el);
          floorName = name;
        }
      }
    }
  }
  const describe = (el) => {
    const text = (el.innerText ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 32);
    const alt = el.getAttribute?.("alt") ?? el.getAttribute?.("aria-label") ?? "";
    const cls = typeof el.className === "string" ? el.className.split(/\s+/).slice(0, 2).join(".") : "";
    return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` "${text}"` : alt ? ` [${alt}]` : ""}`;
  };
  /* The page's ground, so a wrapper painted in it is not a card. */
  const groundColour = getComputedStyle(document.body).backgroundColor;
  const boxes = [];
  const add = (top, bottom, left, right, el, kind) => {
    if (right <= 0 || left >= vw || bottom <= 0 || top >= floor) return;
    if (right - left < 2) return;
    boxes.push({ top: Math.max(0, top), bottom: Math.min(floor, bottom), el: describe(el), kind });
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  for (let el = walker.currentNode; el; el = walker.nextNode()) {
    // Skipped only inside the scope: a sheet's panel sits in its scrim.
    const skip = el.closest(SKIP);
    if (skip && (skip === root || root.contains(skip))) continue;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const tag = el.tagName;
    // Text: the line boxes of its own text, so a padded block's padding is not content.
    for (const node of el.childNodes) {
      if (node.nodeType !== 3 || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rr of range.getClientRects()) add(rr.top, rr.bottom, rr.left, rr.right, el, "text");
    }
    if (/^(IMG|VIDEO|CANVAS|PICTURE)$/.test(tag) || (tag === "svg" && !el.parentElement?.closest("svg"))) {
      add(r.top, r.bottom, r.left, r.right, el, "art");
      continue;
    }
    if (el.matches(CONTROL)) add(r.top, r.bottom, r.left, r.right, el, "control");
    // A surface. A card standing in the flow (filled, not the ground's
    // own colour, not an aria-hidden art layer) is a thing the eye
    // lands on, inside and out: its padding is the card's, not a band
    // of ground (principle 7: room goes to a stage or art, never to
    // ground). Anything else drawn (an outline, a shadow, an absolute
    // layer) counts by its edges only, so a stage's art layer never
    // hides the bands over it.
    if (el === document.body || el.tagName === "MAIN" || el === document.documentElement) continue;
    if (el === root) continue;
    const cs = getComputedStyle(el);
    const bg = cs.backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    const painted = (bg.length < 4 || bg[3] > 0.05) && cs.backgroundColor !== "transparent";
    const inFlow = cs.position === "static" || cs.position === "relative";
    /* A wrapper in the ground's colour is ground; an absolute shape in
       it (the arc rising into a stage) is still an edge. */
    const filled = painted && !(inFlow && cs.backgroundColor === groundColour);
    const imaged = cs.backgroundImage !== "none";
    const bordered = parseFloat(cs.borderTopWidth) > 0 && !/rgba\([^)]*,\s*0\)/.test(cs.borderTopColor);
    const shadowed = cs.boxShadow !== "none";
    /* A panel with rounded corners is a card at any height (the intro's
       stages); a square wrapper that tall is the page, not a card. */
    const rounded = parseFloat(cs.borderTopLeftRadius) > 0;
    const card =
      (filled || imaged) &&
      inFlow &&
      !el.closest("[aria-hidden]") &&
      r.width >= vw * 0.4 &&
      (rounded || r.height < vh * 0.7);
    if (card) add(r.top, r.bottom, r.left, r.right, el, "card");
    else if (filled || imaged || bordered || shadowed) {
      add(r.top, r.top + 1, r.left, r.right, el, "edge");
      add(r.bottom - 1, r.bottom, r.left, r.right, el, "edge");
    }
  }
  boxes.sort((a, b) => a.top - b.top);
  const runs = [];
  for (const b of boxes) {
    const last = runs[runs.length - 1];
    if (last && b.top <= last.bottom + 0.5) {
      if (b.bottom > last.bottom) {
        last.bottom = b.bottom;
        last.lastEl = b.el;
      }
    } else runs.push({ top: b.top, bottom: b.bottom, firstEl: b.el, lastEl: b.el });
  }
  /* A stage that takes every spare pixel (components/press/Stand.tsx,
     E18) marks itself: a band wholly inside it is room given to the
     stage, so it is reported, never failed. Bands on the ground round
     it are measured as everywhere else. */
  const stages = scope
    ? []
    : [...document.querySelectorAll("[data-gap-stage]")].map((el) => el.getBoundingClientRect());
  /* what of the band is not the stage's is held to the same 64 */
  const inStage = (top, bottom) => stages.some((r) => bottom > r.top && top < r.bottom && Math.max(0, r.top - top) + Math.max(0, bottom - r.bottom) <= 64);
  const gaps = [];
  for (let i = 1; i < runs.length; i++) {
    const at = runs[i - 1].bottom;
    const size = runs[i].top - at;
    gaps.push({ size, at, above: runs[i - 1].lastEl, below: runs[i].firstEl, stage: inStage(at, at + size) });
  }
  if (runs.length) {
    const last = runs[runs.length - 1];
    gaps.push({ size: floor - last.bottom, at: last.bottom, above: last.lastEl, below: floorName, foot: true, stage: inStage(last.bottom, floor) });
  }
  return { gaps, floor, runs: runs.length };
}

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});

async function open(theme, { fresh = false, height = 844 } = {}) {
  resetPlan();
  const context = await browser.newContext({
    viewport: { width: 390, height },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    permissions: ["microphone"],
    locale: "en-AU",
    timezoneId: "Australia/Melbourne",
    colorScheme: theme,
    serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  await context.route("**/api/analyze", async (route) => {
    await sleep(400);
    await route.fulfill(json(analyzeBody));
  });
  await context.route("**/api/push", (route) => route.fulfill(json({ ok: true })));
  await context.route("**/api/billing/*", billingApiRoute);
  await context.addInitScript(
    ({ theme, session, fresh }) => {
      if (fresh) {
        localStorage.setItem("ethos.prefs", JSON.stringify({ theme, reducedMotion: false, haptics: false }));
        return;
      }
      localStorage.setItem("ethos.welcomed", new Date().toISOString());
      localStorage.setItem("ethos.prefs", JSON.stringify({ theme, reducedMotion: false, pose: "pose_speaking", skipIntros: true, haptics: false }));
      localStorage.setItem("ethos.onboarding", JSON.stringify({ answers: { ageBand: "19-22", goal: "work", pains: ["fillers", "blank"], level: "some", context: "meetings" }, step: 6, done: true, synced: true }));
      localStorage.setItem("ethos.gates.rep1", new Date().toISOString());
      localStorage.setItem("ethos.gates.streak", new Date().toISOString());
      localStorage.setItem("sb-supabase-auth-token", JSON.stringify(session));
      localStorage.setItem("sb-supabase.local-auth-token", JSON.stringify(session));
    },
    { theme, session, fresh }
  );
  await context.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", page.url(), e.message.slice(0, 140)));
  return { context, page };
}

async function check(page, name, theme, { scope, exemptFoot = false, report = null } = {}) {
  const at = `${name} (${theme})`;
  await page.mouse.move(0, 0).catch(() => {});
  await sleep(700);
  const m = await page.evaluate(measure, { scope });
  const say = (g) => `${Math.round(g.size)}px at y${Math.round(g.at)} between ${g.above} and ${g.below}`;
  if (m.error) {
    if (report) {
      reported += 1;
      lines.push(`note  ${at}: ${m.error} (${report})`);
      return;
    }
    failed += 1;
    lines.push(`FAIL  ${at}: ${m.error}`);
    return;
  }
  /*
   * A reported scene (the settled streak celebration, E18) is measured
   * like every other and its band printed in every run, but it never
   * fails the gate: a centred moment with Demos at his size has no
   * layout that passes, and no judge asked for one.
   */
  if (report) {
    reported += 1;
    const worst = m.gaps.reduce((a, g) => (g.size > (a?.size ?? -1) ? g : a), null);
    lines.push(`note  ${at}: largest ${worst ? say(worst) : "none"} (${report}, reported, not failed)`);
    for (const g of m.gaps.filter((g) => g.size > LIMIT)) lines.push(`        ${say(g)}`);
    return;
  }
  const counted = m.gaps.filter((g) => !(exemptFoot && g.foot) && !g.stage);
  const worst = counted.reduce((a, g) => (g.size > (a?.size ?? -1) ? g : a), null);
  const ok = !worst || worst.size <= LIMIT;
  if (ok) passed += 1;
  else failed += 1;
  lines.push(`${ok ? "ok  " : "FAIL"}  ${at}: largest ${worst ? say(worst) : "none"}`);
  if (exemptFoot) {
    const foot = m.gaps.find((g) => g.foot);
    const why = typeof exemptFoot === "string" ? exemptFoot : "D19, list over docked Next";
    if (foot) lines.push(`      exempt (${why}): ${say(foot)}`);
  }
  for (const g of m.gaps.filter((g) => g.stage && g.size > LIMIT)) {
    lines.push(`      stage (E18, room the stage took): ${say(g)}`);
  }
  if (VERBOSE || !ok) {
    for (const g of m.gaps.filter((g) => g.size > 24)) lines.push(`        ${say(g)}`);
  }
}

const settled = (page) =>
  page
    .waitForFunction(() => document.querySelectorAll(".skeleton").length === 0, null, { timeout: 12000 })
    .catch(() => {});

const SCREENS = [
  ["today", "/", "main button.rc-disc:not([aria-disabled])"],
  ["lessons", "/lessons", "main h1"],
  ["games", "/games", "main h1"],
  // Flows, with no tab bar: Demos stands in whatever room is left (components/press/Stand.tsx), and that is his.
  ["boss", "/boss", "main h1"],
  ["upload", "/upload", "main h1"],
  ["log", "/history", "main .log-row"],
  ["you", "/you", "main h1"],
  ["lesson", "/lessons/the-cold-open", "main h1", { exemptFoot: "D19: three things to press at the top, and the key at the foot" }],
  ["trait-pause", "/practice/pause", "main h1"],
  ["trait-pace", "/practice/pace", "main h1"],
  ["shop", "/shop", "main h1", { exemptFoot: "four things are for sale, and the ground under them is the page's own" }],
  ["settings", "/settings", "main .go-row"],
];

for (const theme of ["light", "dark"]) {
  const { context, page } = await open(theme);
  for (const [name, path, ready, opts] of SCREENS) {
    if (!want(name)) continue;
    try {
      await page.goto(`${BASE}${path}`);
      await page.waitForSelector(ready, { timeout: 20000 });
      await settled(page);
      await sleep(900);
      await check(page, name, theme, opts);
    } catch (e) {
      failed += 1;
      lines.push(`FAIL  ${name} (${theme}): ${String(e.message ?? e).split("\n")[0]}`);
    }
  }

  /* Say it better (#507), on its own fixtures: You's row for it, the
     page full, with nothing due, and new, and the test's first line.
     The fixtures are put back after, for the screens that follow. */
  const SAY_SCREENS = [
    ["say-you", "/you", "[data-look='say-door'] .aside:not(:has(.skeleton))", {}],
    ["say", "/say", "[data-say-count]", {}],
    ["say-dry", "/say", "[data-say-dry]", { dry: true }],
    ["say-new", "/say", "main h1", { empty: true }],
    ["say-test", "/say/test", "[data-say-sentence]", {}],
  ];
  for (const [name, path, ready, mode] of SAY_SCREENS) {
    if (!want(name)) continue;
    const kept = { ...sayMode };
    const keptRows = savedWordsMode.rows;
    Object.assign(sayMode, { on: true, dry: !!mode.dry, empty: !!mode.empty, table: "ok", written: [] });
    savedWordsMode.rows = mode.empty ? [] : SAY_SAVED.map((r) => ({ ...r }));
    try {
      await page.goto(`${BASE}${path}`);
      await page.waitForSelector(ready, { timeout: 20000 });
      await settled(page);
      await sleep(900);
      await check(page, name, theme);
    } catch (e) {
      failed += 1;
      lines.push(`FAIL  ${name} (${theme}): ${String(e.message ?? e).split("\n")[0]}`);
    } finally {
      Object.assign(sayMode, kept);
      savedWordsMode.rows = keptRows;
    }
  }

  if (want("paywall")) {
    try {
      await page.goto(`${BASE}/games`);
      /* The Premium card is server-rendered (D31), so Unlock exists
         before React has hydrated it; a tap that early does nothing.
         Wait as check-sheet-touch does, and tap once more if the sheet
         has still not opened. */
      const DOOR = 'main section[aria-label="Premium"] [aria-haspopup="dialog"]';
      await page.waitForSelector(DOOR, { timeout: 20000 });
      await sleep(600);
      const slider = '[role="dialog"] [role="slider"]';
      /* The Premium game that is not today's free one opens the sheet. A forced tap lands where the key is, so it is centred first. */
      await page.$eval(DOOR, (el) => el.scrollIntoView({ block: "center" }));
      await page.click(DOOR, { force: true });
      if (!(await page.waitForSelector(slider, { timeout: 3000 }).catch(() => null))) {
        await page.$eval(DOOR, (el) => el.scrollIntoView({ block: "center" }));
        await page.click(DOOR, { force: true });
        await page.waitForSelector(slider, { timeout: 8000 });
      }
      await sleep(1400);
      await check(page, "paywall", theme, { scope: '[role="dialog"] .royal' });
    } catch (e) {
      failed += 1;
      lines.push(`FAIL  paywall (${theme}): ${String(e.message ?? e).split("\n")[0]}`);
    }
  }

  const rep = ["rep-idle", "rep-live"];
  if (rep.some(want)) {
    try {
      await page.goto(`${BASE}/rep?lesson=h4`);
      await page.waitForSelector('button[data-record="start"]', { timeout: 20000 });
      await sleep(600);
      if (want("rep-idle")) await check(page, "rep-idle", theme);
      // `force`: Record breathes, and Playwright waits for it to hold still (#242).
      await page.click('button[data-record="start"]', { force: true });
      await page.waitForSelector('button[aria-label="Stop and score this recording"]');
      await sleep(2500);
      if (want("rep-live")) await check(page, "rep-live", theme);
    } catch (e) {
      failed += 1;
      lines.push(`FAIL  rep (${theme}): ${String(e.message ?? e).split("\n")[0]}`);
    }
  }
  await context.close();

  if (want("welcome")) await walk(theme);
}

/**
 * The first run (lib/welcome-steps.ts), each screen opened where a phone that
 * was left on it opens, with nothing answered and answered. On a line of his own
 * the whole stage is Demos's (components/press/Walk.tsx); on a question the room
 * between the last answer and the key is the layout itself (D19).
 */
async function walk(theme) {
  const W = ["landing", "hello", "quick", "goal", "building", "level", "pains", "age", "routine", "daily", "remind", "months", "start", "ready"];
  const SAID = { goal: "sharper", level: "some", pains: ["rushing", "rambling"], ageBand: "18_24" };
  const at = async (id, name, over = {}, daily = "2") => {
    const { context, page } = await open(theme, { fresh: true });
    try {
      if (id !== "landing") await context.addInitScript(({ kept, daily }) => { localStorage.setItem("ethos.onboarding", kept); if (daily) localStorage.setItem("ethos.daily", daily); }, { kept: JSON.stringify({ answers: { ...SAID, ...over }, step: W.indexOf(id), done: false, start: id === "ready" ? "easy" : null, walk: 4 }), daily });
      /* a dev server still building the page hands out half of it: asked again */
      for (let go = 1; ; go++) {
        await page.goto(`${BASE}/welcome`, { waitUntil: "domcontentloaded" });
        if (await page.waitForFunction((id) => (id === "landing" ? !!document.querySelector(".landing") : document.querySelector("main")?.dataset.step === id), id, { timeout: 15000 }).then(() => true, () => false)) break;
        if (go === 4) throw new Error("it never opened there");
      }
      /* once the sentence has been said, and the record has been made */
      await sleep(id === "landing" || id === "months" ? 3600 : 1400);
      await check(page, `welcome-${name ?? id}`, theme, { exemptFoot: !["landing", "hello", "quick", "routine", "ready"].includes(id) });
    } catch (e) {
      failed += 1;
      lines.push(`FAIL  welcome-${name ?? id} (${theme}): ${String(e.message ?? e).split("\n")[0]}`);
    }
    await context.close();
  };
  for (const id of ["landing", "hello", "quick", "routine", "months", "ready"]) await at(id);
  await at("goal", "goal", { goal: null });
  await at("goal", "goal-answered");
  await at("level", "level", { level: null });
  await at("pains", "pains", { pains: [] });
  await at("pains", "pains-answered");
  await at("age", "age", { ageBand: null });
  await at("daily", "daily", {}, null);
  await at("daily", "daily-answered");
  await at("start");
}

await browser.close();
for (const l of lines) console.log(l);
console.log(
  `\n${passed}/${passed + failed} screens with no band over ${LIMIT}px` +
    (reported ? `, ${reported} reported (the celebration)` : "")
);
process.exit(failed ? 1 : 0);
