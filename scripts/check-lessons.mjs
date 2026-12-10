/**
 * The lesson flow, end to end, in a real browser (DECISIONS #269, #273).
 *
 * A lesson is only a lesson if its three practices join up. This walks
 * the join: Lessons → a lesson → its first practice → a recording →
 * the debrief, and checks the two things that make it a lesson rather
 * than three unrelated recordings.
 *
 *   1. The recording is FILED against the practice it came from
 *      (`lesson:<id>:<n>`), because lib/lesson-progress.ts reads
 *      progress back out of the log and nothing else records it.
 *   2. The debrief's loudest button is the NEXT PRACTICE of the same
 *      lesson, not the road's next unit. A lesson ends as a lesson,
 *      the way a game ends as a game (#194).
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next build && npx next start -p 3123
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs \
 *     node scripts/check-lessons.mjs
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { analyzeBody, json, seed, session, supabaseRoute } from "./look-fixtures.mjs";

const BASE = process.env.LOOK_BASE ?? "http://localhost:3123";
const LESSON = process.env.CHECK_LESSON ?? "the-cold-open";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];
const ok = (name, pass, detail = "") => {
  findings.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne",
});
await context.route("http://supabase.local/**", supabaseRoute);
/* What the recording was filed as. The debrief's own behaviour is
   downstream of this one string, so read it off the wire rather than
   trusting the screen. */
let filedAs = null;
await context.route("**/api/analyze", async (route) => {
  const body = route.request().postData() ?? "";
  const hit = /name="lessonId"\r?\n\r?\n([^\r\n]+)/.exec(body);
  filedAs = hit ? hit[1] : (route.request().postDataJSON?.()?.lessonId ?? null);
  await sleep(300);
  await route.fulfill(json(analyzeBody));
});
await context.addInitScript(seed, { theme: "light", session });
await context.addInitScript(() => {
  const css = document.createElement("style");
  css.textContent = "nextjs-portal{display:none!important}";
  document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
});
const page = await context.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", page.url(), e.message.slice(0, 90)));

// ---- 1. Lessons lists them, grouped, with their art ----------------------
await page.goto(`${BASE}/lessons`);
await page.waitForSelector("main [data-trait] h2");
await page.evaluate(async () => {
  const h = document.body.scrollHeight;
  for (let y = 0; y < h; y += window.innerHeight) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
  window.scrollTo(0, 0);
});
await sleep(600);
/* Each lesson's glyph is a mask on a span since #559 (.lesson-glyph,
   its file in --glyph), so it is read off the style and loaded here. */
const art = await page.evaluate(() =>
  Promise.all(
    [...document.querySelectorAll("main .lesson-glyph")]
      .map((el) => el.style.getPropertyValue("--glyph").match(/url\("?([^")]+)/)?.[1] ?? "")
      .map((src) => new Promise((done) => {
        if (!src.includes("/lessons/")) return done(0);
        const img = new Image();
        img.onload = () => done(img.naturalWidth);
        img.onerror = () => done(0);
        img.src = src;
      }))
  )
);
/* Fifteen rows plus the up-next card, which shows one of them again. */
ok("every lesson row has its glyph", art.length >= 15 && art.every((w) => w > 0), `${art.filter((w) => w > 0).length}/${art.length}`);
/* The feedback round after #296: the gallery read as a paid store. The
   list is rows, one tap on top, and nothing paid anywhere near it. The
   tap is the one under Up next's stage (the cohesion pass; it was the
   card's terracotta square, M03): one filled tap on the page, and it is
   the link that starts the next practice. A tap is found by its fill's
   class since #459 (`.tap` on the page, `.tap-tonal` on a coloured
   card); it was the terracotta utility. */
const list = await page.evaluate(() => ({
  rows: document.querySelectorAll("main a[data-lesson]").length,
  taps: document.querySelectorAll("main :is(.tap, .tap-tonal)").length,
  tapIsUpNext: !!document.querySelector('main a[data-up-next][href*="lesson="].tap'),
  upNext: document.querySelector("main [data-up-next]")?.getAttribute("data-up-next") ?? null,
  paid: /premium/i.test(document.querySelector("main")?.textContent ?? "") ||
    !!document.querySelector('main [class*="plum-"]'),
}));
ok("fifteen rows, one tap, on the lesson that is next", list.rows === 15 && list.taps === 1 && list.tapIsUpNext && !!list.upNext, JSON.stringify(list));
ok("nothing on the list says paid", !list.paid);

// ---- 2. A lesson opens, and its last practice is the harder one ----------
await page.goto(`${BASE}/lessons/${LESSON}`);
await page.waitForSelector("main h1");
const practices = await page.$$eval("main ol li", (els) => els.map((e) => e.textContent ?? ""));
ok("the lesson has three practices", practices.length === 3, String(practices.length));
ok(
  "the last one is the harder one, and says how",
  /No notes/i.test(practices[2] ?? "") && !/No notes/i.test(practices[0] ?? ""),
  (practices[2] ?? "").slice(-60)
);
ok("the tier is never on the screen", !/tier/i.test(await page.textContent("main")));
/* Round 2: one lesson is a detail screen with its own tap. The tab bar
   is gone, Start is docked at the foot (FooterShelf, 16px over the
   edge), and the free height went into the stage, never into a band
   over 64px between the list and Start (principle 7). */
await page.waitForSelector('main a[href*="lesson="]');
await sleep(300);
const foot = await page.evaluate(() => {
  const tap = document.querySelector('main a[href*="lesson="]').getBoundingClientRect();
  const list = document.querySelector("main ol").getBoundingClientRect();
  return {
    nav: !!document.querySelector('nav[aria-label="Sections"]'),
    gap: Math.round(innerHeight - tap.bottom),
    band: Math.round(tap.top - list.bottom),
  };
});
ok(
  "the lesson hides the tab bar and docks its tap at the foot, with no band over it",
  !foot.nav && foot.gap === 16 && foot.band <= 64,
  JSON.stringify(foot)
);

// ---- 3. Into the first practice -----------------------------------------
await page.getByRole("link", { name: "Start", exact: true }).click();
await page.waitForSelector('button[data-record="start"]');
const url = new URL(page.url());
ok(
  "the practice number travels with the lesson",
  url.searchParams.get("lesson") === LESSON && url.searchParams.get("q") === "1",
  url.search
);
const prompt = (await page.textContent("main")) ?? "";
ok(
  "the prompt is the practice's own",
  /overrated piece of advice/i.test(prompt),
  prompt.replace(/\s+/g, " ").slice(0, 70)
);

// ---- 4. Record it --------------------------------------------------------
await page.click('button[data-record="start"]', { force: true });
await page.waitForSelector('button[aria-label="Stop and score this recording"]');
await sleep(2500);
await page.click('button[aria-label="Stop and score this recording"]', { force: true });
await page.waitForSelector('[role="status"], main .arrive-x', { timeout: 20000 });
await sleep(2500);
ok("the recording is filed against the practice", filedAs === `lesson:${LESSON}:1`, String(filedAs));

// ---- 5. The debrief ends the lesson inside the lesson --------------------
const dialog = await page.$('[role="dialog"]');
if (dialog) await page.keyboard.press("Escape").catch(() => {});
/* #427: the results are one glance; there are no steps to walk, so the
   tap and the exits are on screen from its first frame. */
await sleep(600);
/* A button's name: what a screen reader says, its aria-label or its text. */
const buttons = await page.$$eval("main button", (els) =>
  els
    .map((e) => (e.getAttribute("aria-label") ?? e.textContent ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
);
/* The loudest button is the one wearing the tap's fill (lib/ui.ts:
   `.tap`, ink since #459), not the first one in the document: the
   debrief's first button is the transcript's play control. */
const primary = await page.$$eval("main button", (els) => {
  const hit = els.find(
    (e) => e.classList.contains("tap") && e.className.includes("w-full") && e.className.includes("min-h-12")
  );
  return (hit?.textContent ?? "").replace(/\s+/g, " ").trim();
});
ok("the debrief's loudest button is the next practice", /Practice 2 of 3/.test(primary), primary);
ok(
  "and the road's next unit is not offered at all",
  !buttons.some((b) => /Next lesson/.test(b)),
  buttons.join(" | ").slice(0, 120)
);
/* #427: the quiet exit moved into the header: its back reads the
   practice's name, and its name starts with that name and says where it
   goes, "The cold open, back to the lesson" (its review, WCAG 2.5.3). */
ok(
  "the quiet exit is back to the lesson",
  buttons.some((b) => /^\S.*, back to the lesson$/.test(b)),
  buttons.join(" | ").slice(0, 120)
);

// ---- 6. Unknown is not zero ---------------------------------------------
/* The review after the list shipped. A failed read of the log used to
   land as "nothing done": Up next said Start on a lesson they may have
   finished. And the lesson page started at zero, so for a returning user
   its button said "Start" until the log arrived, and a tap in
   that window filed practice 1 again. */
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: "en-AU", timezoneId: "Australia/Melbourne", serviceWorkers: "block",
  });
  await ctx.route("http://supabase.local/**", supabaseRoute);
  let failReps = true;
  let holdReps = 0;
  /* Registered second, so it runs first; anything it passes on reaches
     the fixture above. */
  await ctx.route("http://supabase.local/rest/v1/reps**", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    if (holdReps) await sleep(holdReps);
    if (failReps) return route.fulfill(json({ message: "upstream", code: "500" }, 500));
    return route.fallback();
  });
  await ctx.addInitScript(seed, { theme: "light", session });
  await ctx.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(css));
  });
  const p = await ctx.newPage();

  await p.goto(`${BASE}/lessons`);
  await p.waitForSelector('main [role="alert"]');
  const failedRead = await p.evaluate(() => ({
    upNext: !!document.querySelector("main [data-up-next]"),
    progress: [...document.querySelectorAll("main a[data-lesson] [data-progress]")].filter(
      (e) => getComputedStyle(e).visibility !== "hidden"
    ).length,
    retry: !!document.querySelector('main [role="alert"] button'),
  }));
  ok(
    "a failed read draws no up-next card and no progress, and offers a retry",
    !failedRead.upNext && failedRead.progress === 0 && failedRead.retry,
    JSON.stringify(failedRead)
  );
  failReps = false;
  await p.click('main [role="alert"] button');
  const back = await p.waitForSelector("main [data-up-next]", { timeout: 10000 }).then(() => true, () => false);
  ok("the retry brings the card back", back);

  /* Round 2: the count under the title (M26). While the log is in
     flight its line is held at its height with no number in it, never
     "0 of 45"; when it lands it is the earned count and the card under
     it has not moved. */
  holdReps = 2500;
  await p.goto(`${BASE}/lessons`);
  await p.waitForSelector("main h1");
  await sleep(400);
  const countLine = () =>
    p.evaluate(() => {
      const line = document.querySelector("main .large-title-subtitle");
      const first = document.querySelector("main > .mt-5");
      return {
        text: (line?.textContent ?? "").trim(),
        h: line ? Math.round(line.getBoundingClientRect().height) : 0,
        top: first ? Math.round(first.getBoundingClientRect().top) : -1,
      };
    });
  const held = await countLine();
  ok("while the log is in flight the count's line is held, with no number in it", held.h === 20 && !/\d/.test(held.text), JSON.stringify(held));
  await p.waitForFunction(() => /of \d+ practices/.test(document.querySelector("main .large-title-subtitle")?.textContent ?? ""), null, { timeout: 10000 }).catch(() => {});
  const count = await countLine();
  ok(
    "and lands as the earned count without moving the card",
    /^\d+ of 45 practices$/.test(count.text) && count.h === 20 && count.top === held.top,
    JSON.stringify(count)
  );

  await p.goto(`${BASE}/lessons/${LESSON}`);
  await p.waitForSelector("main h1");
  await sleep(400);
  const inFlight = await p.evaluate(() => ({
    labelled: [...document.querySelectorAll("main a, main button")]
      .map((e) => (e.textContent ?? "").trim())
      .filter((t) => /^(Start|Practice \d of \d|Run it again)$/.test(t)),
    held: !!document.querySelector("main button[disabled][aria-busy]"),
  }));
  ok(
    "while the log is in flight the lesson's button names no practice and cannot be pressed",
    inFlight.labelled.length === 0 && inFlight.held,
    JSON.stringify(inFlight)
  );
  const landed = await p
    .waitForSelector('main a[href*="lesson="]', { timeout: 10000 })
    .then((a) => a.textContent(), () => null);
  ok("and names it once the log is in", /^Start$/.test((landed ?? "").trim()), String(landed));
  holdReps = 0;

  /* 320px, the narrowest phone: "3 PRACTICES" once wrapped to two lines
     in every row and in the up-next card. The labels print only when
     they are news now (M10): "2 of 3", "Done", and the row's "Carry on". */
  await p.setViewportSize({ width: 320, height: 700 });
  await p.goto(`${BASE}/lessons`);
  await p.waitForSelector("main [data-up-next]");
  const wrapped = await p.$$eval("main [data-progress-label]", (els) =>
    els
      .filter((e) => e.getBoundingClientRect().height > 1.5 * parseFloat(getComputedStyle(e).lineHeight))
      .map((e) => e.textContent)
  );
  ok("at 320px every progress label holds one line", wrapped.length === 0, JSON.stringify(wrapped));
  await ctx.close();
}

// ---- 7. The lessons follow the school pool (#492) ------------------------
/* Six lesson practices named a topic that needs a job (lib/topics.ts
   `not`). Someone under 18 is shown the lesson's stand-in on the lesson
   page and on the recorder its Start opens, cold or opened from Lessons;
   a grown-up sees the lesson as written; and the page the server sends,
   which knows nobody's answers, names none of the three. */
{
  const SIX = [["closed-mouth", 3], ["finish-it", 2], ["or-rather", 2], ["change-gear", 2], ["short-and-concrete", 1], ["second-pass", 1]];
  const JOB = /worst job you(?:'|&#x27;|&#39;)ve ever done|Explain your work to a ten-year-old|job you(?:'|&#x27;|&#39;)re not qualified for/i;
  const person = async (ageBand) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
      locale: "en-AU", timezoneId: "Australia/Melbourne", serviceWorkers: "block",
    });
    await ctx.route("http://supabase.local/**", supabaseRoute);
    await ctx.addInitScript(seed, { theme: "light", session });
    await ctx.addInitScript((a) => {
      const o = JSON.parse(localStorage.getItem("ethos.onboarding") ?? "{}");
      o.answers = { ...o.answers, ageBand: a, context: null };
      localStorage.setItem("ethos.onboarding", JSON.stringify(o));
    }, ageBand);
    return ctx;
  };
  /* Practice q's line once the page has read the pool ("Ag" is a held line's invisible measure). */
  const lineOf = async (p, q) => {
    await p.waitForFunction(
      (n) => {
        const t = document.querySelectorAll("main ol li p.text-read")[n - 1]?.textContent?.trim();
        return !!t && t !== "Ag";
      },
      q,
      { timeout: 10000 }
    ).catch(() => {});
    return p.$$eval("main ol li p.text-read", (ps, n) => ps[n - 1]?.textContent?.trim() ?? null, q);
  };
  const recorderTopic = async (p, id, q) => {
    await p.goto(`${BASE}/rep?lesson=${id}&q=${q}`);
    await p.waitForSelector('button[data-record="start"]', { timeout: 20000 }).catch(() => {});
    return p.$eval("main h1", (e) => e.textContent.replace(/\s+/g, " ").trim()).catch(() => null);
  };
  const seen = {};
  for (const [tag, ageBand] of [["under 18", "u18"], ["grown-up", "18_24"]]) {
    const ctx = await person(ageBand);
    const p = await ctx.newPage();
    seen[tag] = [];
    for (const [id, q] of SIX) {
      const server = await ctx.request.get(`${BASE}/lessons/${id}`).then((r) => r.text());
      await p.goto(`${BASE}/lessons/${id}`);
      const line = await lineOf(p, q);
      const topic = await recorderTopic(p, id, q);
      seen[tag].push({ id, q, server: JOB.test(server), line, topic });
    }
    if (tag === "under 18") {
      /* Opened from Lessons, the topic is drawn in the first frame: no held line, no job. */
      await p.goto(`${BASE}/lessons`);
      await p.waitForSelector('main a[data-lesson="closed-mouth"]');
      await p.evaluate(() => {
        window.__lines = [];
        new MutationObserver(() =>
          document.querySelectorAll("main ol li p.text-read").forEach((e) => window.__lines.push(e.textContent))
        ).observe(document.body, { subtree: true, childList: true, characterData: true });
      });
      await p.click('main a[data-lesson="closed-mouth"]');
      await p.waitForURL("**/lessons/closed-mouth**");
      await lineOf(p, 3);
      const lines = await p.evaluate(() => window.__lines ?? null);
      ok(
        "opened from Lessons, the under-18's stand-in is there in the first frame",
        Array.isArray(lines) && lines.length > 0 && !lines.includes("Ag") && !lines.some((t) => JOB.test(t)),
        lines ? `${lines.length} frames` : "a full load, not an open from inside the app"
      );
    }
    await ctx.close();
  }
  const all = [...seen["under 18"], ...seen["grown-up"]];
  ok("the page the server sends names no job prompt on the six lessons", all.every((r) => !r.server), JSON.stringify(all.filter((r) => r.server).map((r) => r.id)));
  const minor = seen["under 18"];
  ok(
    "someone under 18 meets a stand-in, the same on the lesson and on its recorder",
    minor.every((r) => r.line && !JOB.test(r.line) && r.topic?.includes(r.line)),
    JSON.stringify(minor.filter((r) => !(r.line && !JOB.test(r.line) && r.topic?.includes(r.line))))
  );
  const grown = seen["grown-up"];
  ok(
    "a grown-up meets the six as written",
    grown.every((r) => JOB.test(r.line ?? "") && r.topic?.includes(r.line)),
    JSON.stringify(grown.filter((r) => !(JOB.test(r.line ?? "") && r.topic?.includes(r.line))))
  );
}

await browser.close();
const failed = findings.filter((f) => !f.pass).length;
console.log(`\n${findings.length - failed}/${findings.length} checks passed`);
process.exit(failed ? 1 : 0);
