/*
 * public/og.png, the link card every page shares (lib/og.ts; the launch round,
 * site audit F7). It is the landing's own opening (components/press/Pitch.tsx):
 * the sentence everybody has said, on the booth's ink with the record it is kept
 * on behind it, every um in it caught and numbered, and Demos counting them. So a
 * link and the page it opens are one picture. Drawn as a 1200 x 630 page in the
 * app's own colours and face, from the app's own rig (scripts/make-icons.mjs),
 * then photographed. No generated art. It has to read in a chat's small card: at
 * 260 wide the sentence is 18 tall. Flat colour cuts to 256 without a dither,
 * which keeps it small (WhatsApp drops a preview much over 300 KB).
 *
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs node scripts/og-card.mjs [out.png]
 *
 * A new drawing takes a new `v` in lib/og.ts, and its sum in lib/og.test.ts.
 */
import { createHash } from "node:crypto";
import { readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";
import { HEAD, rig } from "./make-icons.mjs";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(process.argv[2] ?? path.join(root, "public/og.png"));

/* the booth's own colours, the dark tokens (app/globals.css) */
const INK = "#232120", STEP = ["#2b2927", "#343130", "#3e3b39"], EDGE = "#524d4a", LIGHT = "#f3f1ef", FAINT = "#77716c";
const UM = { face: "#51182f", word: "#ff9cc4", mark: "#e01f6c" };
/** the sentence, a row at a time, with the number of each um in it */
const ROWS = [[["Um,", 1], ["so"], ["I,"]], [["like,", 2], ["just"], ["wanted"]], [["to"], ["um,", 3], ["say"]]];
const WORDS = ROWS.flat();
/** the record behind it, as the landing draws it (Pitch.tsx `Pressed`): the words are on its groove, a bar each, and the ums are white */
const ring = (r, how) => `<circle cx="200" cy="200" r="${r}" ${how}/>`;
const record = `<svg class="record" viewBox="0 0 400 400" fill="none">${ring(200, `fill="${STEP[0]}"`)}${ring(158, `fill="${STEP[1]}"`)}${ring(100, `fill="${STEP[0]}"`)}${[189, 178, 147, 136, 125].map((r) => ring(r, `stroke="${STEP[2]}" stroke-width="1.2"`)).join("")}${ring(64, `fill="${STEP[2]}"`)}${ring(52, `stroke="${EDGE}" stroke-width="1.2"`)}${ring(7, `fill="${INK}"`)}${WORDS.map(([, um], i) => `<path transform="rotate(${-36 + i * 10} 200 200)" d="${um ? "M200 109v14" : "M200 112v8"}" stroke="${um ? "#fff" : FAINT}" stroke-width="3.6" stroke-linecap="round"/>`).join("")}</svg>`;
/** him, with all of his own tail, and three on his counter */
const { demosSvg } = await rig();
const him = `<svg class="him" viewBox="-8 0 436 450">${demosSvg("count", "og")}</svg>`;
/** something he heard: the word in its pink, and which one it was */
const said = ([word, um]) => (um ? `<span class="um">${word}<b>${um}</b></span>` : `<span>${word}</span>`);
const html = `${HEAD}<style>
  /* what is on his counter is set in the app's own name for the face */
  html, body { --font-lexend: Lexend; width: 1200px; height: 630px; overflow: hidden; }
  body { position: relative; background: ${INK}; color: ${LIGHT}; font-family: Lexend, sans-serif; }
  .record { position: absolute; left: 915px; top: 232px; width: 1010px; height: 1010px; transform: translate(-50%, -50%); }
  .name { position: absolute; left: 62px; top: 46px; font: 800 58px/1.08 Lexend; letter-spacing: -0.035em; }
  h1 { position: absolute; left: 64px; top: 146px; font: 800 86px/126px Lexend; letter-spacing: -0.012em; white-space: nowrap; }
  h1 > div { display: flex; align-items: center; gap: 22px; }
  .um { position: relative; display: block; padding: 0 16px 0 14px; border-radius: 20px; background: ${UM.face}; color: ${UM.word}; line-height: 106px; }
  h1 > div > .um:first-child { margin-left: -14px; }
  .um b { position: absolute; right: -22px; top: -16px; width: 46px; height: 46px; border-radius: 50%; background: ${UM.mark}; color: #fff; font: 700 26px/46px Lexend; letter-spacing: 0; text-align: center; }
  p { position: absolute; left: 65px; bottom: 44px; font: 600 36px/1.3 Lexend; letter-spacing: -0.006em; white-space: nowrap; }
  /* on ink his arms and feet are the lighter brown, as they are on the booth */
  .him { --demos-dark: #9a3e29; --demos-dark-lo: #7a2b19; position: absolute; left: 768px; bottom: -14px; width: 440px; }
</style>
${record}
<div class="name">ethos</div>
<h1>${ROWS.map((row) => `<div>${row.map(said).join("")}</div>`).join("")}</h1>
<p>Speaking practice that counts your ums.</p>
${him}`;

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
/* a page on disk, so it may load the font from the repo */
const file = path.join(root, `node_modules/.og-card-${process.pid}.html`);
writeFileSync(file, html);
await page.goto(pathToFileURL(file).href);
await page.evaluate(() => document.fonts.ready);
const seen = await page.evaluate(() => {
  const him = document.querySelector(".him").getBoundingClientRect();
  /* he has had all of them */
  document.querySelector(".d-count").textContent = "3";
  return { font: document.fonts.check("800 86px Lexend"), words: Math.max(...[...document.querySelectorAll("h1 > div, p")].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right; })), him: him.left + 44 };
});
if (!seen.font) throw new Error("og card: Lexend did not load");
if (seen.words > seen.him) throw new Error(`og card: the words run to ${Math.round(seen.words)} and he starts at ${Math.round(seen.him)}`);
const shot = await page.screenshot({ type: "png" });
await browser.close();
rmSync(file, { force: true });
await sharp(shot).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9, effort: 10 }).toFile(out);
console.log(`og card: ${out}, ${statSync(out).size} bytes, sha256 ${createHash("sha256").update(readFileSync(out)).digest("hex")}`);
