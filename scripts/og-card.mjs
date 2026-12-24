/*
 * public/og.png, the link card every page shares (lib/og.ts; the launch round,
 * site audit F7). It is what a stranger is told on the landing, on the accent:
 * the sentence everybody has said, with what Ethos counts in it counted, and
 * Demos listening to it. Drawn as a 1200 x 630 page in the app's own colours and
 * face, from the app's own rig (scripts/make-icons.mjs), then photographed. No
 * generated art. It has to read in a chat's small card: at 260 wide the sentence
 * is 18 tall. Flat colour cuts to 256 without a dither, which keeps it small
 * (WhatsApp drops a preview much over 300 KB).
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
import { HEAD, ringed } from "./make-icons.mjs";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(process.argv[2] ?? path.join(root, "public/og.png"));

/** something he heard: the word on white, and which one it was */
const um = (n, word) => `<span class="um">${word}<b>${n}</b></span>`;
const html = `${HEAD}<style>
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body { position: relative; background: #f5600a; color: #fff; font-family: Lexend, sans-serif; }
  .name { position: absolute; left: 62px; top: 50px; font: 800 62px/1.08 Lexend; letter-spacing: -0.035em; }
  h1 { position: absolute; left: 64px; top: 158px; font: 800 84px/122px Lexend; letter-spacing: -0.014em; white-space: nowrap; }
  h1 > div { display: flex; align-items: center; gap: 20px; }
  .um { position: relative; display: block; margin-left: -12px; padding: 0 16px 0 12px; border-radius: 18px; background: #fff; color: #a01e52; line-height: 102px; }
  div > .um:not(:first-child) { margin-left: 8px; }
  .um b { position: absolute; right: -22px; top: -16px; width: 44px; height: 44px; border-radius: 50%; background: #e01f6c; color: #fff; font: 800 25px/44px Lexend; letter-spacing: 0; text-align: center; }
  p { position: absolute; left: 66px; bottom: 46px; font: 600 35px/1.3 Lexend; letter-spacing: -0.006em; white-space: nowrap; }
  .him { position: absolute; left: 772px; top: 186px; width: 430px; height: 430px; }
</style>
<div class="name">ethos</div>
<h1><div>${um(1, "Um,")}so I,</div><div>${um(2, "like,")}just wanted</div><div>to ${um(3, "um,")}say</div></h1>
<p>Speaking practice that counts your ums.</p>
<div class="him">${ringed(430, { pose: "listen", k: 1, x: 0, y: 0, line: 0.022 })}</div>`;

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
/* a page on disk, so it may load the font from the repo */
const file = path.join(root, `node_modules/.og-card-${process.pid}.html`);
writeFileSync(file, html);
await page.goto(pathToFileURL(file).href);
await page.evaluate(() => document.fonts.ready);
const seen = await page.evaluate(() => {
  const him = document.querySelector(".him").getBoundingClientRect();
  return { font: document.fonts.check("800 84px Lexend"), words: Math.max(...[...document.querySelectorAll("h1 > div, p")].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right; })), him: him.left + 40 };
});
if (!seen.font) throw new Error("og card: Lexend did not load");
if (seen.words > seen.him) throw new Error(`og card: the words run to ${Math.round(seen.words)} and he starts at ${Math.round(seen.him)}`);
const shot = await page.screenshot({ type: "png" });
await browser.close();
rmSync(file, { force: true });
await sharp(shot).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9, effort: 10 }).toFile(out);
console.log(`og card: ${out}, ${statSync(out).size} bytes, sha256 ${createHash("sha256").update(readFileSync(out)).digest("hex")}`);
