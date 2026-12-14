/**
 * The largest empty band on the screens where Demos stands over words
 * (#565, DESIGN 7: none over 64 at 390x844), measured across the text
 * lengths those screens really get. #564's band hid for months because
 * every camera shot one question length; this one shoots three on four
 * phones, with the home indicator's 34 where the phone has one.
 *
 *   NEXT_DIST_DIR=.next-glance NEXT_PUBLIC_SUPABASE_URL=http://supabase.local \
 *     NEXT_PUBLIC_SUPABASE_ANON_KEY=anon npx next dev -p 3661
 *   LOOK_BASE=http://localhost:3661 PLAYWRIGHT_MODULE=... node scripts/look-bands.mjs [tag]
 *
 * #567 added three screens whose words change: Practice's boss card
 * (boss: the week's cold topic, shortest, a median and the longest),
 * the Lessons hero (lessons: the Up next lesson's title) and the
 * results (results: Demos's line on the glance, a five-word line, the
 * fixture's own and a first recording's longest with its cue). The
 * cards are measured twice: the screen, and inside the card itself
 * (its padding counts as the edges).
 *
 * Env: SCENES (intro,question,idle,ready,boss,lessons,results), PHONES ("390x844:34,..."; the
 * number after the colon is the bottom inset), SHOOT ("all", or
 * "scene-WxH-variant,..."), LOOK_OUT (docs/look/bands).
 *
 * A band is the largest gap between what is drawn: each text line (its
 * range's rects), each image's opaque pixels (a still under its playing
 * clip counts, in the same box), and each box with a fill, border or
 * shadow. It prints the band, the two things either side of it, the
 * room under the last thing (the inset), and any overflow. The camera
 * measures; a band that is the design (#564's header air over a short
 * question) is read by eye, not failed.
 */
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { mkdirSync } from "node:fs";
const F = await import("./look-fixtures.mjs");
const BASE = process.env.LOOK_BASE ?? "http://localhost:3661";
const TAG = process.argv[2] ?? "now";
const ONLY = (process.env.SCENES ?? "intro,question,idle,ready,boss,lessons,results").split(",");
const SHOOT = (process.env.SHOOT ?? "").split(",");
const OUT = `${process.env.LOOK_OUT ?? "docs/look/bands"}/`;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PHONES = (process.env.PHONES ?? "320x568:0,375x667:0,390x844:34,430x932:34").split(",").map((s) => {
  const [wh, inset] = s.split(":"); const [w, h] = wh.split("x").map(Number); return { name: wh, w, h, inset: Number(inset) };
});
const CLAIMS = { short: "Zoos should exist", long: "Fast fashion should be taxed like tobacco" };
const QUESTIONS = {
  short: { quoted: "cash is just friction", question: "Friction for whom?" },
  typical: { quoted: "teams lose the hallway conversation", question: "You said teams lose the hallway conversation. Which team?" },
  long: { quoted: "every shop already takes cards so nobody actually needs coins or notes for anything they buy anymore", question: "If a storm takes the power out for three days, how does someone with no card buy food?" },
};
/* Today's own address: the topic, its path item (which gives the card its
   lesson glyph) and the trait, the shortest, a median and the longest. */
/* lib/cold-topics.ts's shortest, median and longest titles (#567). */
const BOSS = { short: "CRISPR", typical: "Milankovitch cycles", long: "The cosmic microwave background" };
/* content/lessons.ts's shortest, median and longest titles. */
const LESSON_TITLES = { short: "Fix it after", typical: "Change speed once", long: "Pause between sentences" };
/* Demos's line on the glance: a plain line, the fixture take's own (with
   its moment chip), and a first recording's lead with a cue under it. */
const LINES = {
  short: { line: "No sentence restarts in 62s." },
  typical: null,
  long: { line: "2 of 4 pauses mid-sentence, first\u00a0", cue: "Practice 2: all 4 pauses between sentences." },
};
const TOPICS = { short: "topic=t237&item=pause-1-101&trait=pause", typical: "topic=t201&item=pause-1-83&trait=pause", long: "topic=t12&item=repairs-2-5&trait=repairs" };

function bands(within) {
  /* Inside a card: only what is in it, between its top and bottom edges. */
  const root = within ? document.querySelector(within) : null;
  const rr = root?.getBoundingClientRect();
  const top0 = rr ? rr.top : 0;
  const vh = rr ? rr.bottom : innerHeight, vw = innerWidth;
  /* The words' column: the figure beside them covers every row. */
  const inside = (el) => !root || (root.contains(el) && el !== root && !el.closest(".hero-figure"));
  const out = [];
  if (rr) { out.push([top0, top0 + 0.6, "edge:top"]); out.push([vh - 0.6, vh, "edge:bottom"]); }
  const laid = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === "none" || c.visibility === "hidden") return false; } return true; };
  const shown = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === "none" || c.visibility === "hidden" || parseFloat(c.opacity) === 0) return false; } return true; };
  const add = (t, b, what) => { t = Math.max(top0, t); b = Math.min(vh, b); if (b - t > 0.5) out.push([t, b, what]); };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const n = tw.currentNode; if (!n.textContent.trim()) continue;
    const el = n.parentElement; if (!el || el.closest(".sr-only") || !shown(el) || !inside(el)) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) if (r.width > 0) add(r.top, r.bottom, "text:" + n.textContent.trim().slice(0, 24));
  }
  for (const img of document.images) {
    /* A still under its playing clip is opacity 0 in the same box. */
    if (!laid(img) || !img.complete || !img.naturalWidth || !inside(img)) continue;
    const r = img.getBoundingClientRect(); if (r.width < 8) continue;
    try {
      const W = 96, H = Math.max(1, Math.round((96 * img.naturalHeight) / img.naturalWidth));
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const x = c.getContext("2d"); x.drawImage(img, 0, 0, W, H);
      const d = x.getImageData(0, 0, W, H).data; let t = H, b = -1;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (d[(yy * W + xx) * 4 + 3] > 24) { if (yy < t) t = yy; b = yy; }
      if (b >= 0) add(r.top + (r.height * t) / H, r.top + (r.height * (b + 1)) / H, "img:" + (img.alt || img.src.split("/").pop()).slice(0, 24));
    } catch { add(r.top, r.bottom, "img?"); }
  }
  /* A drawing (the glance's stars, an icon) is drawn where its box is. */
  for (const svg of document.querySelectorAll("svg")) {
    if (svg.parentElement?.closest("svg") || !shown(svg) || !inside(svg)) continue;
    const r = svg.getBoundingClientRect(); if (r.width >= 4 && r.height >= 4) add(r.top, r.bottom, "svg:" + (svg.getAttribute("aria-label") || svg.parentElement?.className?.toString?.().slice(0, 18) || "svg"));
  }
  for (const el of document.querySelectorAll("body *")) {
    if (["HTML", "BODY", "MAIN", "SCRIPT", "STYLE"].includes(el.tagName) || !shown(el) || !inside(el)) continue;
    const c = getComputedStyle(el);
    const bg = c.backgroundColor !== "rgba(0, 0, 0, 0)" && c.backgroundColor !== "transparent";
    const bd = parseFloat(c.borderTopWidth) > 0 && c.borderTopStyle !== "none" && !/,\s*0\)$/.test(c.borderTopColor);
    const sh = c.boxShadow !== "none";
    if (!(bg || bd || sh)) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= vw * 0.98 && r.height >= vh * 0.9) continue;
    if (r.width < 4 || r.height < 4) continue;
    add(r.top, r.bottom, "box:" + (el.getAttribute("aria-label") || el.className?.toString?.().slice(0, 24) || el.tagName));
  }
  out.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [t, b, w] of out) { const m = merged[merged.length - 1]; if (m && t <= m[1] + 0.5) { if (b > m[1]) { m[1] = b; m[3] = w; } } else merged.push([t, b, w, w]); }
  let best = { gap: 0 };
  for (let i = 1; i < merged.length; i++) { const g = merged[i][0] - merged[i - 1][1]; if (g > best.gap) best = { gap: Math.round(g), at: Math.round(merged[i - 1][1]), after: merged[i - 1][3], before: merged[i][2] }; }
  /* On a screen that scrolls, the drawn thing nearest the fold under it
     says whether the scroll cuts a word or a tap, or only padding. */
  let cut = null;
  if (!root && document.documentElement.scrollHeight > vh) {
    for (const el of document.querySelectorAll("main *")) {
      if (!shown(el) || el.children.length > 0 && !el.textContent.trim()) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom > vh + 0.5 && r.height > 0 && r.top < vh + 200 && (!cut || r.top < cut.top)) cut = { top: Math.round(r.top), bottom: Math.round(r.bottom), what: (el.getAttribute("aria-label") || el.textContent.trim() || el.className?.toString?.() || el.tagName).slice(0, 28) };
    }
  }
  return { band: best.gap, at: best.at, between: `${best.after} | ${best.before}`, foot: Math.round(vh - merged[merged.length - 1][1]), ox: document.documentElement.scrollWidth - vw, oy: root ? Math.round(rr.height) : document.documentElement.scrollHeight - vh, ...(cut ? { cut } : {}) };
}

const browser = await chromium.launch({ args: ["--font-render-hinting=none", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
async function open(ph, routes) {
  const context = await browser.newContext({ viewport: { width: ph.w, height: ph.h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, permissions: ["microphone"], locale: "en-AU", timezoneId: "Australia/Melbourne", colorScheme: "light", serviceWorkers: "block" });
  await context.route("http://supabase.local/**", F.supabaseRoute);
  await context.route("**/api/tester/collect", F.collectRoute);
  await context.route("**/api/push", (r) => r.fulfill(F.json({ ok: true })));
  if (routes) await routes(context);
  await context.addInitScript(F.seed, { theme: "light", session: F.session, pose: F.POSE_PREF });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, bottom: ph.inset, left: 0, right: 0 } });
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 140)));
  return { context, page };
}
const report = async (page, scene, ph, variant, card) => {
  await sleep(1600);
  const m = await page.evaluate(bands, null);
  console.log(TAG, scene.padEnd(8), ph.name.padEnd(7), variant.padEnd(7), JSON.stringify(m));
  /* The card alone: oy is then the card's height. */
  if (card) console.log(TAG, (scene + "@card").padEnd(8), ph.name.padEnd(7), variant.padEnd(7), JSON.stringify(await page.evaluate(bands, card)));
  if (SHOOT.includes(`${scene}-${ph.name}-${variant}`) || SHOOT.includes("all")) await page.screenshot({ path: `${OUT}${TAG}-${scene}-${ph.name}-${variant}.png` });
};

for (const ph of PHONES) {
  if (ONLY.includes("intro")) for (const [v, claim] of Object.entries(CLAIMS)) {
    const { context, page } = await open(ph);
    await page.goto(`${BASE}/hostile`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Record my take/ }).waitFor({ timeout: 20000 });
    await page.evaluate((claim) => { const s = document.querySelector('section[aria-label="The claim"]'); const p = [...s.querySelectorAll("p,h2,h3,span")].find((e) => e.children.length === 0 && e.textContent.trim().length > 8 && !/claim|Argue|free/i.test(e.textContent)); if (p) p.textContent = claim; }, claim);
    await report(page, "intro", ph, v);
    await context.close();
  }
  if (ONLY.includes("question")) for (const [v, q] of Object.entries(QUESTIONS)) {
    const { context, page } = await open(ph, (c) => c.route("**/api/hostile", (r) => r.fulfill(F.json({ transcript: "x", fillersPerMin: 3, midSentencePauses: 1, question: q, finished: false }))));
    await page.goto(`${BASE}/hostile`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Record my take/ }).click({ timeout: 20000 });
    await page.getByRole("button", { name: /^Done/ }).waitFor({ timeout: 10000 });
    await sleep(900);
    await page.getByRole("button", { name: /^Done/ }).click();
    await page.getByRole("button", { name: /Record my answer/ }).waitFor({ timeout: 15000 });
    await report(page, "question", ph, v);
    await context.close();
  }
  for (const scene of ["idle", "ready"]) if (ONLY.includes(scene)) for (const [v, id] of Object.entries(TOPICS)) {
    const { context, page } = await open(ph);
    await page.goto(`${BASE}/rep?${id}${scene === "ready" ? "&ready=1" : ""}`, { waitUntil: "networkidle" }).catch(() => {});
    await page.waitForSelector('button[data-record="start"]', { timeout: 20000 }).catch(() => console.log("no record button", scene, ph.name, v));
    await report(page, scene, ph, v);
    await context.close();
  }
  if (ONLY.includes("boss")) for (const [v, title] of Object.entries(BOSS)) {
    const { context, page } = await open(ph);
    await page.goto(`${BASE}/games`, { waitUntil: "networkidle" }).catch(() => {});
    await page.waitForSelector("#boss-title span", { timeout: 20000 });
    await page.evaluate((t) => { document.querySelector("#boss-title span").textContent = t; }, title);
    await page.evaluate(() => document.querySelector("#boss-title")?.closest(".hero-stage")?.setAttribute("data-band-card", ""));
    await report(page, "boss", ph, v, "[data-band-card]");
    await context.close();
  }
  if (ONLY.includes("lessons")) for (const [v, title] of Object.entries(LESSON_TITLES)) {
    const { context, page } = await open(ph);
    await page.goto(`${BASE}/lessons`, { waitUntil: "networkidle" }).catch(() => {});
    await page.waitForSelector("main [data-up-next]", { timeout: 20000 });
    await page.evaluate((t) => { const h = document.querySelector("main .hero-stage h2"); h.textContent = t; h.closest(".hero-stage").setAttribute("data-band-card", ""); }, title);
    await report(page, "lessons", ph, v, "[data-band-card]");
    await context.close();
  }
  if (ONLY.includes("results")) for (const [v, said] of Object.entries(LINES)) {
    const { context, page } = await open(ph, async (c) => {
      await c.route("**/api/analyze", async (r) => { await sleep(1200); await r.fulfill(F.json(F.analyzeBody)); });
      await c.route("**/api/words", (r) => r.fulfill(F.json({ alternatives: ["point", "idea", "claim"], source: "model" })));
      if (F.billingApiRoute) await c.route("**/api/billing/*", F.billingApiRoute);
      /* The reminder ask has had its showing today: the glance is its own. */
      await c.addInitScript(() => {
        const d = new Date();
        localStorage.setItem("ethos.reminder.asked", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
      });
    });
    await page.goto(`${BASE}/lessons/the-cold-open`, { waitUntil: "networkidle" }).catch(() => {});
    await page.waitForSelector('main a[href*="lesson="]', { timeout: 30000 });
    await sleep(600);
    await page.getByRole("link", { name: "Start", exact: true }).click();
    await page.waitForSelector('button[data-record="start"]', { timeout: 30000 });
    await sleep(900);
    await page.click('button[data-record="start"]', { force: true });
    await page.waitForSelector('button[aria-label="Stop and score this recording"]', { timeout: 20000 });
    await sleep(5000);
    await page.click('button[aria-label="Stop and score this recording"]', { force: true });
    await page.waitForSelector("main [data-step-action]", { state: "visible", timeout: 30000 });
    await sleep(3200);
    if (said) await page.evaluate(({ line, cue }) => {
      const p = document.querySelector("[data-glance-line]"); if (!p) return;
      /* The words, with the take's own moment chip kept where it ends them. */
      const chip = p.querySelector(".whitespace-nowrap");
      if (chip && line.endsWith("\u00a0")) {
        const cut = line.trimEnd().lastIndexOf(" ");
        for (const n of [...p.childNodes]) if (n !== chip && !(n.classList?.contains("sr-only"))) n.remove();
        p.insertBefore(document.createTextNode(line.slice(0, cut + 1)), chip);
        const t = [...chip.childNodes].find((n) => n.nodeType === 3); if (t) t.textContent = line.slice(cut + 1).replace(/\u00a0$/, "");
      } else p.textContent = line;
      if (cue) {
        let c = document.querySelector("[data-glance-cue]");
        if (!c) { c = document.createElement("p"); c.setAttribute("data-glance-cue", ""); c.className = "mt-0.5 text-balance text-detail leading-[24px] font-normal text-stone-500"; p.after(c); }
        c.textContent = cue;
      }
    }, said);
    await report(page, "results", ph, v);
    await context.close();
  }
}
await browser.close();
