/**
 * The look loop's camera for the INTRODUCTION (DECISIONS #249).
 *
 * `scripts/look.mjs` photographs the app as a returning user sees it,
 * which means its fixture has already finished the walk — so it cannot
 * photograph the walk. This one starts from a genuinely empty browser
 * and taps through every screen, shooting each, and shooting the
 * answered state of every question that has one, because Demos's reply
 * only exists after a tap and a screen nobody photographed answered is
 * half a screen.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3123
 *   node scripts/look-welcome.mjs after
 *   LOOK_BLUR=4 node scripts/look-welcome.mjs squint
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";

const [, , TAG = "after"] = process.argv;
const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const OUT = (
  process.env.LOOK_OUT ?? new URL("../docs/look/welcome/", import.meta.url).pathname
).replace(/\/?$/, "/");
mkdirSync(OUT, { recursive: true });
const BLUR = Number(process.env.LOOK_BLUR ?? 0) || 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

import { supabaseRoute } from "./look-fixtures.mjs";

/**
 * The answers this walk gives, one per question. `pains` is two taps so
 * the reply is the SECOND one: a reply is an answer to what you just
 * did, and the camera should catch it doing that.
 */
const ANSWERS = [
  { id: "name", type: "text", value: "Tim" },
  { id: "ageBand", type: "row", labels: ["18 to 24"] },
  /* The goal, the place and the beat went with #501. */
  { id: "pains", type: "row", labels: ["I rush", "I ramble"] },
  { id: "level", type: "row", labels: ["A bit, a class or a few talks"] },
  /* The hour went with #552: the first recording's glance asks it. */
];

// Hinting off: headless Linux Chromium rounds each glyph advance to a
// whole pixel and prints "Ne xt", "4 O ctober". Phones never do (#325).
const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });

async function shootTheme(theme) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "en-AU",
    timezoneId: "Australia/Melbourne",
    colorScheme: theme,
    /* The app's offline shell takes over fetches once it controls a
       page, and Playwright's routes no longer see them: the mocked host
       goes quiet and a later screen photographs its skeletons. The
       camera shoots the app, not the shell (#289). */
    serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", supabaseRoute);
  // An EMPTY browser, apart from the theme: this is the one screen in
  // the app whose whole subject is a person who has nothing stored.
  await context.addInitScript((t) => {
    localStorage.setItem(
      "ethos.prefs",
      JSON.stringify({ theme: t, reducedMotion: false, haptics: false })
    );
  }, theme);
  await context.addInitScript((blur) => {
    const css = document.createElement("style");
    css.textContent =
      "nextjs-portal{display:none!important}" +
      (blur ? ` html{filter:blur(${blur}px)}` : "");
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  }, BLUR);

  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", page.url(), e.message.slice(0, 140)));
  page.on("console", (m) => {
    if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 160));
  });

  const shot = async (name, settle = 700) => {
    // Park the pointer off-screen first: a shot taken with the cursor
    // still resting on the button it just pressed photographs the hover
    // state, and every after-shot came back with a darker CTA than the
    // app actually ships.
    await page.mouse.move(0, 0);
    await sleep(settle);
    await page.screenshot({ path: `${OUT}${name}-${TAG}-${theme}.png`, fullPage: true });
    console.log(`shot  ${name}-${TAG}-${theme}`);
  };
  const next = async () => {
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await sleep(450);
  };

  await page.goto(`${BASE}/welcome`);
  await page.waitForSelector("main h1");

  /* The room's door (#475); the scene has its own camera,
     scripts/look-room.mjs. Not now is the way to the questions. */
  await shot("room-door");
  await page.getByRole("button", { name: "Not now", exact: true }).click();
  await sleep(450);

  let k = 0;
  for (const q of ANSWERS) {
    if (q.type === "beat") {
      await shot("beat");
      await next();
      continue;
    }
    k += 1;
    // Unanswered first: the question as it is actually met.
    await shot(`q${k}-${q.id}`);
    if (q.type === "text") {
      await page.getByLabel("Your name").fill(q.value);
      await page.getByLabel("Your name").blur();
    } else {
      for (const label of q.labels) {
        const box = typeof label === "string" && (/^I /.test(label) || label.startsWith("Um,"));
        await page
          .getByRole(box ? "checkbox" : "radio", typeof label === "string" ? { name: label, exact: true } : { name: label })
          .click();
        await sleep(300);
      }
    }
    // Answered: his reply, and the nod that came with it.
    await shot(`q${k}-${q.id}-answered`, 600);
    await next();
  }

  /* The plan being made (#552): mid-tick, then on to the plan by itself. */
  await page.getByRole("heading", { name: "Hand-crafting your lessons" }).waitFor();
  await shot("crafting", 1300);
  await page.getByText("Your first month").waitFor({ timeout: 8000 });
  await shot("plan", 1100);
  // The account ask, the walk's last screen (#277). The plan's tap says
  // Next when it opens the ask; Start is kept for the floor (intro-b-10).
  await sleep(600);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  // The pact stands between (#528, scripts/look-pact.mjs is its camera),
  // the way on since #552: no "Not now". Held, as a phone that cannot shake.
  const pact = page.getByRole("dialog", { name: "Shake to promise" });
  await pact.waitFor({ timeout: 10000 });
  await shot("pact", 900);
  if (await pact.getByRole("button", { name: "Not now" }).count()) console.log("FAIL  the pact still offers Not now");
  const hold = page.locator('[role="dialog"] button[aria-label^="Shake your phone"]');
  const at = await hold.boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await sleep(2200);
  await page.mouse.up();
  await pact.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByText("Keep this").waitFor();
  await shot("account", 900);
  await context.close();
}

await shootTheme("light");
await shootTheme("dark");
await browser.close();
console.log(`done → ${OUT}`);
