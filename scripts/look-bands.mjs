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
 * Env: SCENES (intro,question,idle,ready), PHONES ("390x844:34,..."; the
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
const ONLY = (process.env.SCENES ?? "intro,question,idle,ready").split(",");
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
const TOPICS = { short: "topic=t237&item=pause-1-101&trait=pause", typical: "topic=t201&item=pause-1-83&trait=pause", long: "topic=t12&item=repairs-2-5&trait=repairs" };

function bands() {
  const vh = innerHeight, vw = innerWidth;
  const out = [];
  const laid = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === "none" || c.visibility === "hidden") return false; } return true; };
  const shown = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === "none" || c.visibility === "hidden" || parseFloat(c.opacity) === 0) return false; } return true; };
  const add = (t, b, what) => { t = Math.max(0, t); b = Math.min(vh, b); if (b - t > 0.5) out.push([t, b, what]); };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const n = tw.currentNode; if (!n.textContent.trim()) continue;
    const el = n.parentElement; if (!el || el.closest(".sr-only") || !shown(el)) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) if (r.width > 0) add(r.top, r.bottom, "text:" + n.textContent.trim().slice(0, 24));
  }
  for (const img of document.images) {
    /* A still under its playing clip is opacity 0 in the same box. */
    if (!laid(img) || !img.complete || !img.naturalWidth) continue;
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
  for (const el of document.querySelectorAll("body *")) {
    if (["HTML", "BODY", "MAIN", "SCRIPT", "STYLE"].includes(el.tagName) || !shown(el)) continue;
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
  return { band: best.gap, at: best.at, between: `${best.after} | ${best.before}`, foot: Math.round(vh - merged[merged.length - 1][1]), ox: document.documentElement.scrollWidth - vw, oy: document.documentElement.scrollHeight - vh };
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
const report = async (page, scene, ph, variant) => {
  await sleep(1600);
  const m = await page.evaluate(bands);
  console.log(TAG, scene.padEnd(8), ph.name.padEnd(7), variant.padEnd(7), JSON.stringify(m));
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
}
await browser.close();
