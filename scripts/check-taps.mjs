/**
 * The tap, checked in a real browser (#459; Timothy, 12 Nov: "the orange
 * button is ugly", then "8 for home and 10 for feedback").
 *
 * A tap has no colour of its own: ink on the page, cut from the card on
 * a coloured card, an arrow where it moves you on. This holds that on
 * the screens themselves, in both themes:
 *
 *  1. On every screen it visits no element is filled with the terracotta
 *     the tap used to be, every ink tap's word holds 4.5:1 on its fill
 *     and its fill 3:1 on what is behind it, and a tab keeps one tap.
 *  2. The Premium sheet has one key, white on its own royal ground.
 *  3. Record is orange and the one round key, Stop is red, and after it the way
 *     on is the one orange key on the screen, its words on one line at 320 too.
 *
 * Today has one key, the record, and it is scripts/check-today.mjs. Games, the
 * boss and Upload are the new keys, and theirs is scripts/check-press.mjs.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-taps.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
const F = await import("./look-fixtures.mjs");

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const near = (a, b, by = 1) => Math.abs(a - b) <= by;

/** Runs in the page: every tap on screen, measured. */
const measure = () => {
  const parse = (css) => {
    const n = (css.match(/-?\d*\.?\d+(e-?\d+)?/g) ?? []).map(Number);
    if (css.startsWith("color(")) return { c: n.slice(0, 3).map((v) => Math.round(v * 255)), a: n[3] ?? 1 };
    return { c: n.slice(0, 3), a: n[3] ?? 1 };
  };
  const lum = ([r, g, b]) => {
    const f = (v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
  };
  /** The first filled thing behind `el`: what its fill has to stand out on. */
  const behind = (el) => {
    for (let n = el.parentElement; n; n = n.parentElement) {
      const bg = parse(getComputedStyle(n).backgroundColor);
      if (bg.a > 0.5) return bg.c;
    }
    return parse(getComputedStyle(document.body).backgroundColor).c;
  };
  const taps = [...document.querySelectorAll(".tap, .tap-tonal, .royal .key:not([data-tone=\"quiet\"], [data-tone=\"plain\"])")].filter(shown).map((el) => {
    const s = getComputedStyle(el);
    const fill = parse(s.backgroundColor).c;
    const word = parse(s.color).c;
    const r = el.getBoundingClientRect();
    return {
      kind: el.classList.contains("key") ? el.dataset.tone : el.classList.contains("tap") ? "ink" : "tonal",
      text: el.innerText.trim().slice(0, 40),
      fill,
      word,
      wordOnFill: ratio(word, fill),
      fillOnBehind: ratio(fill, behind(el)),
      h: Math.round(r.height),
      radius: parseFloat(s.borderTopLeftRadius),
      onRoyal: !!el.closest(".royal"),
    };
  });
  // Anything still wearing the fill the tap used to be.
  const orange = [...document.querySelectorAll("body *")].filter((el) => {
    if (!shown(el)) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) return false;
    const bg = parse(getComputedStyle(el).backgroundColor);
    return bg.a > 0.5 && Math.abs(bg.c[0] - 198) <= 2 && Math.abs(bg.c[1] - 113) <= 2 && Math.abs(bg.c[2] - 57) <= 2;
  }).length;
  return { taps, orange };
};

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});

async function open(theme, signedIn = true) {
  F.resetPlan("free");
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
    permissions: ["microphone", "camera", "notifications"], locale: "en-AU", timezoneId: "Australia/Melbourne",
    colorScheme: theme, serviceWorkers: "block", reducedMotion: "reduce",
  });
  await context.route("http://supabase.local/**", F.supabaseRoute);
  await context.route("**/api/analyze", async (route) => {
    await sleep(600);
    await route.fulfill(F.json(F.analyzeBody));
  });
  await context.route("**/api/push", (r) => r.fulfill(F.json({ ok: true })));
  await context.route("**/api/words", (r) => r.fulfill(F.json({ alternatives: ["point", "idea", "claim"], source: "model" })));
  await context.route("**/api/billing/*", F.billingApiRoute);
  await context.route("**/api/tester/collect", F.collectRoute);
  if (signedIn) await context.addInitScript(F.seed, { theme, session: F.session, pose: F.POSE_PREF });
  else await context.addInitScript((t) => localStorage.setItem("ethos.prefs", JSON.stringify({ theme: t })), theme);
  await context.addInitScript(() => {
    const d = new Date();
    localStorage.setItem("ethos.reminder.asked", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", page.url(), e.message.slice(0, 200)));
  const go = async (path, ready = "main") => {
    await page.goto(`${BASE}${path}`);
    await page.waitForSelector(ready, { timeout: 60000 });
    await page.waitForFunction(() => !document.querySelector("main .skeleton"), null, { timeout: 30000 }).catch(() => {});
    await sleep(900);
  };
  return { context, page, go };
}

/** What every screen holds: no orange fill, and each ink tap legible where it stands. */
function hold(theme, name, m, { taps }) {
  ok(`${theme} ${name}: nothing wears the old terracotta fill`, m.orange === 0, `${m.orange} found`);
  const ink = m.taps.filter((t) => t.kind === "ink");
  const worstWord = Math.min(...m.taps.map((t) => t.wordOnFill), 99);
  const worstFill = Math.min(...ink.map((t) => t.fillOnBehind), 99);
  ok(`${theme} ${name}: each tap's word holds 4.5:1 on its fill`, worstWord >= 4.5, m.taps.length ? worstWord.toFixed(1) : "no tap");
  ok(`${theme} ${name}: each ink tap holds 3:1 on what is behind it`, worstFill >= 3, ink.length ? worstFill.toFixed(1) : "no ink tap");
  if (taps !== undefined) {
    ok(`${theme} ${name}: ${taps.ink} ink and ${taps.tonal} tonal`, ink.length === taps.ink && m.taps.length - ink.length === taps.tonal, m.taps.map((t) => `${t.kind} "${t.text}"`).join(", "));
  }
}

for (const theme of ["light", "dark"]) {
  /* ---- 1. The screens a person with an account sees ------------------------ */
  const { context, page, go } = await open(theme);
  const SCREENS = [
    ["one lesson", "/lessons/the-cold-open", "main a[data-lesson-key]", { ink: 0, tonal: 0 }],
    ["You", "/you", "main .you-facts b", { ink: 0, tonal: 0 }],
    ["Hostile", "/hostile", "main h1", undefined],
  ];
  for (const [name, path, ready, taps] of SCREENS) {
    await go(path, ready);
    hold(theme, name, await page.evaluate(measure), { taps });
  }

  /* ---- 2. The Premium sheet: one white key, cut from the royal ground ------- */
  await go("/you?paywall=1", '[role="dialog"] .royal .key[data-tone="card"]');
  await sleep(1200);
  const wall = (await page.evaluate(measure)).taps.filter((t) => t.onRoyal);
  ok(`${theme} Premium sheet: one white key, never orange or ink on it`, wall.length === 1 && wall[0].kind === "card", wall.map((t) => `${t.kind} "${t.text}"`).join(", "));
  ok(`${theme} Premium sheet: its word 4.5:1 on it, the key 3:1 on the ground`, wall.every((t) => Math.min(...t.fill) > 200 && t.wordOnFill >= 4.5 && t.fillOnBehind >= 3), wall.map((t) => `${t.wordOnFill.toFixed(1)} and ${t.fillOnBehind.toFixed(1)}`).join(", "));
  await page.keyboard.press("Escape");
  await sleep(500);

  /* ---- 3. Record, the take, and the way on --------------------------------- */
  await go("/", "main button.rc-disc:not([aria-disabled])");
  await page.locator("main button.rc-disc").click();
  await page.waitForSelector('button[data-record="start"]', { timeout: 60000 });
  await sleep(1200);
  const tokens = await page.evaluate(() => {
    const probe = document.createElement("i");
    document.body.append(probe);
    const read = (v) => {
      probe.style.color = `var(${v})`;
      return getComputedStyle(probe).color;
    };
    const out = { go: read("--go"), on: "rgb(255, 255, 255)", stop: read("--bad") };
    probe.remove();
    return out;
  });
  const record = await page.evaluate(() => {
    const el = document.querySelector('button[data-record="start"]');
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { fill: s.backgroundColor, word: s.color, w: Math.round(r.width), h: Math.round(r.height), radius: /%/.test(s.borderTopLeftRadius) ? r.width / 2 : parseFloat(s.borderTopLeftRadius) };
  });
  ok(`${theme} Record: orange, with white on it`, record.fill === tokens.go && record.word === tokens.on, `${record.fill} with ${record.word}`);
  ok(`${theme} Record: round, and the biggest thing to press`, record.w === record.h && record.w >= 96 && record.radius >= record.w / 2 - 1, `${record.w} by ${record.h}`);
  await page.click('button[data-record="start"]', { force: true });
  await page.waitForSelector('button[data-record="stop"]', { timeout: 20000 });
  await sleep(900);
  const stop = await page.evaluate(() => getComputedStyle(document.querySelector('button[data-record="stop"]')).backgroundColor);
  ok(`${theme} Stop: the take in progress keeps its red`, stop === tokens.stop, stop);
  await sleep(3200);
  await page.click('button[data-record="stop"]', { force: true });
  /* the way on is the last thing to come on every screen after it */
  await page.waitForFunction(() => { const k = document.querySelector("main[data-results] .shelf .key"); return !!k && k.getAttribute("aria-disabled") !== "true" && getComputedStyle(k).visibility !== "hidden"; }, null, { timeout: 45000 });
  await sleep(600);
  const wayOn = () =>
    page.evaluate(() => {
      const keys = [...document.querySelectorAll("main[data-results] .shelf .key")];
      const [el] = keys;
      const s = getComputedStyle(el);
      const probe = document.createElement("i");
      document.body.append(probe);
      probe.style.color = "var(--go)";
      const go = getComputedStyle(probe).color;
      probe.remove();
      const range = document.createRange();
      range.selectNodeContents(el);
      const words = range.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return { h: Math.round(box.height), fill: s.backgroundColor, go, lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size, inside: words.left >= box.left && words.right <= box.right, coloured: keys.filter((k) => (k.dataset.tone ?? "go") === "go").length };
    });
  const on = await wayOn();
  ok(`${theme} way on: one orange key, and it is the main one`, on.coloured === 1 && on.fill === on.go, JSON.stringify(on));
  ok(`${theme} way on: as tall as a key is`, on.h >= 44, `${on.h}px`);
  await page.setViewportSize({ width: 320, height: 700 });
  await sleep(500);
  const narrow = await wayOn();
  ok(`${theme} way on at 320: one line, with its words inside it`, narrow.lines === 1 && narrow.inside, JSON.stringify(narrow));
  await context.close();

  /* ---- 4. The doors a stranger sees ----------------------------------------- */
  const out = await open(theme, false);
  for (const [name, path] of [["Sign in", "/signin"], ["Sign up", "/signup"], ["Forgot", "/auth/forgot"], ["About", "/about"]]) {
    await out.go(path, "main");
    hold(theme, name, await out.page.evaluate(measure), {});
  }
  await out.context.close();
}

await browser.close();
const failed = findings.filter((f) => !f.pass).length;
console.log(`\n${findings.length - failed}/${findings.length} passed`);
process.exit(failed ? 1 : 0);
