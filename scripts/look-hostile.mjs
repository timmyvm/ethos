/**
 * Hostile Q&A's verdict screen, reached the way a person reaches it (the
 * camera future.md asked for before "Your take, measured" was touched):
 * the take, two questions answered, the verdict, with the take's own
 * numbers in the card under it. The server is answered by the camera:
 * /api/analyze banks the take with the fixtures' measured body, and
 * /api/hostile asks two questions, then gives a verdict.
 *
 *   NEXT_DIST_DIR=.next-glance NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *     NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3661
 *   LOOK_BASE=http://localhost:3661 PLAYWRIGHT_MODULE=... node scripts/look-hostile.mjs [tag]
 *
 * Prints the card's four labels and notes, and fails when one says
 * "WPM", "/min" or "≥" (#495's words: lib/metric-labels.ts).
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
import * as F from "./look-fixtures.mjs";

const TAG = process.argv[2] ?? "after";
const BASE = process.env.LOOK_BASE ?? "http://localhost:3661";
const OUT = `${process.env.LOOK_OUT ?? "docs/look/hostile"}/`;
mkdirSync(OUT, { recursive: true });
const SIZES = (process.env.LOOK_SIZES ?? "390x844-light,375x667-light,390x844-dark").split(",").map((s) => {
  const [wh, theme] = s.split("-");
  const [w, h] = wh.split("x").map(Number);
  return { name: s, w, h, theme };
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const VERDICT = {
  held: { score: 74, citedMoment: "“teams lose the hallway conversation”", improve: "Name one team that proves it." },
  answered: { score: 61, citedMoment: "“that depends on the company”", improve: "Answer yes or no before the reason." },
  composed: { score: 68, citedMoment: "a 1.4s pause before your second answer", improve: "Hold the pause, then speak." },
  coachLine: "You held the claim. The second answer dodged the question.",
};

const browser = await chromium.launch({
  args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});
let fails = 0;
for (const size of SIZES) {
  const context = await browser.newContext({
    viewport: { width: size.w, height: size.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: size.theme, serviceWorkers: "block",
  });
  await context.route("http://supabase.local/**", F.supabaseRoute);
  await context.route("**/api/analyze", async (route) => {
    await sleep(300);
    await route.fulfill(F.json({ ...F.analyzeBody, mode: "daily" }));
  });
  let asked = 0;
  await context.route("**/api/hostile", async (route) => {
    const body = route.request().postData() ?? "";
    await sleep(400);
    if (/name="phase"\r\n\r\nverdict/.test(body)) return route.fulfill(F.json({ verdict: VERDICT }));
    asked += 1;
    const questions = [
      { question: "You said teams lose the hallway conversation. Which team?", quoted: "teams lose the hallway conversation" },
      { question: "If a remote team ships faster, does your claim fall?", quoted: "ships faster" },
    ];
    const q = questions[asked - 1] ?? null;
    return route.fulfill(F.json({ transcript: "Remote work makes teams worse because teams lose the hallway conversation.", fillersPerMin: 3, midSentencePauses: 1, question: q, finished: !q }));
  });
  await context.route("**/api/tester/collect", F.collectRoute);
  await context.addInitScript(F.seed, { theme: size.theme, session: F.session, pose: F.POSE_PREF });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 160)));
  await page.goto(`${BASE}/hostile`, { waitUntil: "networkidle" });

  const record = async (label) => {
    await page.getByRole("button", { name: label }).click({ timeout: 15000 });
    await page.getByRole("button", { name: /^Done/ }).waitFor({ timeout: 10000 });
    await sleep(1200);
    await page.getByRole("button", { name: /^Done/ }).click();
  };
  try {
    await record(/Record my take/);
    await record(/Record my answer/);
    await record(/Record my answer/);
    await page.getByText("The verdict").waitFor({ timeout: 20000 });
    await page.locator("text=Your take, measured").waitFor({ timeout: 15000 });
    await sleep(1500);
  } catch (e) {
    fails++;
    console.log(`FAIL  ${size.name}: never reached the verdict (${e.message.split("\n")[0]})`);
    await page.screenshot({ path: `${OUT}${TAG}-${size.name}-stuck.png` });
    await context.close();
    continue;
  }
  const card = page.locator(".card", { hasText: "Your take, measured" });
  const stats = await card.evaluate((el) =>
    [...el.querySelectorAll(".label-micro")].map((l) => ({
      label: l.textContent?.trim(),
      value: l.nextElementSibling?.textContent?.trim(),
      note: l.nextElementSibling?.nextElementSibling?.textContent?.trim(),
    }))
  );
  for (const s of stats) {
    console.log(`${size.name}: ${s.label} = ${s.value} (${s.note})`);
    if (/WPM|\/min|≥/.test(`${s.label} ${s.note}`)) {
      fails++;
      console.log(`FAIL  ${size.name}: "${s.label}" / "${s.note}" says it the old way`);
    }
  }
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}${TAG}-${size.name}-verdict.png` });
  await card.screenshot({ path: `${OUT}${TAG}-${size.name}-card.png` });
  await context.close();
}
await browser.close();
console.log(fails ? `\n${TAG}: ${fails} failure(s)` : `\n${TAG}: every check passed`);
process.exit(fails ? 1 : 0);
