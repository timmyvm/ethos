/*
 * public/og.png, the link card every page shares (lib/og.ts; the launch
 * round, site audit F7). Drawn as a 1200 x 630 HTML page in the app's own
 * tokens (app/globals.css: ground #ffffff, ink #201e1d, the introduction's
 * sky stage), Lexend (native/www/lexend-latin.woff2, the repo's own copy)
 * and Demos's own art (public/demos-onboard-wave.webp), then photographed.
 * No generated art. Sized to read in a DM's small card: the headline is
 * about 14px tall at 260px wide. Where ImageMagick is installed the shot
 * is cut to 256 colours, about 110 KB (WhatsApp drops a preview image
 * much over 300 KB); the full-colour shot is kept where it is not.
 *
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs node scripts/og-card.mjs [out.png]
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import path from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.resolve(process.argv[2] ?? path.join(root, "public/og.png"));
const font = pathToFileURL(path.join(root, "native/www/lexend-latin.woff2")).href;
const demos = pathToFileURL(path.join(root, "public/demos-onboard-wave.webp")).href;

const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  @font-face { font-family: Lexend; src: url("${font}") format("woff2"); font-weight: 100 900; }
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 1200px; height: 630px; background: #ffffff; }
  body { font-family: Lexend, sans-serif; color: #201e1d; position: relative; overflow: hidden; }
  .words { position: absolute; left: 72px; top: 64px; bottom: 60px; width: 640px; display: flex; flex-direction: column; }
  .mark { font-size: 44px; font-weight: 800; letter-spacing: -0.012em; line-height: 1; }
  h1 { margin-top: auto; font-size: 64px; font-weight: 800; line-height: 1.06; letter-spacing: -0.012em; white-space: nowrap; }
  .sub { margin-top: 22px; font-size: 30px; font-weight: 400; line-height: 1.3; color: rgba(32, 30, 29, 0.72); white-space: nowrap; }
  .url { margin-top: auto; font-size: 26px; font-weight: 600; color: #b2432c; letter-spacing: -0.005em; }
  .stage {
    position: absolute; right: 56px; top: 56px; bottom: 56px; width: 404px; border-radius: 40px; overflow: hidden;
    background: radial-gradient(120% 70% at 50% 0%, rgba(255, 255, 255, 0.28), transparent 60%), #a8daf5;
  }
  .stage::after { content: ""; position: absolute; inset: auto 0 0 0; height: 22%; background: linear-gradient(to bottom, transparent, rgba(0, 0, 0, 0.06)); }
  .disc { position: absolute; left: 50%; top: 44%; width: 320px; height: 320px; margin: -160px 0 0 -160px; border-radius: 50%; background: #e2f4fd; opacity: 0.7; }
  .demos { position: absolute; left: 50%; bottom: 10px; width: 420px; height: 420px; margin-left: -206px; z-index: 1;
    filter: drop-shadow(0 18px 18px rgba(29, 110, 158, 0.25)); }
</style></head><body>
  <div class="words">
    <div class="mark">ethos</div>
    <h1>Practice being<br>worth listening to</h1>
    <p class="sub">Five minutes of speaking a day, measured.</p>
    <div class="url">speakethos.com</div>
  </div>
  <div class="stage"><div class="disc"></div><img class="demos" src="${demos}" alt=""></div>
</body></html>`;

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
// A file page, so it may load the font and the art from the repo.
const dir = mkdtempSync(path.join(tmpdir(), "og-card-"));
const file = path.join(dir, "card.html");
writeFileSync(file, html);
await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
const loaded = await page.evaluate(() => [document.fonts.check('800 64px Lexend'), document.querySelector("img").naturalWidth]);
// Every line of words inside its column, clear of the stage.
const over = await page.evaluate(() => [...document.querySelectorAll('.words > *')].filter((e) => e.scrollWidth > 640).map((e) => e.className || e.tagName));
if (over.length) throw new Error(`og card: too wide: ${over.join(', ')}`);
if (!loaded[0] || !loaded[1]) throw new Error(`og card: font ${loaded[0]}, Demos ${loaded[1]}px`);
await page.screenshot({ path: out, type: "png" });
await browser.close();
rmSync(dir, { recursive: true, force: true });
const small = spawnSync("convert", [out, "-strip", "-dither", "FloydSteinberg", "-colors", "256", "-define", "png:compression-level=9", `PNG8:${out}`]);
console.log(`og card: ${out}, ${statSync(out).size} bytes${small.status === 0 ? ", 256 colours" : ", full colour"}`);
