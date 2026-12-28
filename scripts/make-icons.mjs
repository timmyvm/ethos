/**
 * Every picture of the app that has to be a file: the icons a phone, a tab and
 * a notification wear, the iPhone's launch screen and offline page, all drawn
 * from the one rig the app draws Demos with (components/demos/rig.ts). Nothing
 * here is painted by hand, so when he changes, run it and they change with him.
 *
 *   PLAYWRIGHT_MODULE=/opt/node22/lib/node_modules/playwright/index.mjs node scripts/make-icons.mjs [name …]
 *
 *   app/icon.png, app/favicon.ico    the tab: his head alone, which is all 16 pixels will hold
 *   public/icon-192.png, icon-512    the web app's, rounded; 192 is also a notification's picture
 *   public/icon-maskable-512.png     full bleed, all of his head inside the 80% a round mask keeps
 *   public/apple-touch-icon.png      180, square and opaque: iOS rounds it itself
 *   public/badge-96.png              the mark in Android's status bar, which is white and nothing else: a voice
 *   native/ios/…/AppIcon-512@2x.png  1024, square and opaque (App Store Connect refuses a transparent one)
 *   native/ios/…/SplashName.imageset the name, white, at the size and place components/Splash.tsx has it
 *   native/www/demos.svg             him unplugged, for the page the app shows when it cannot open
 *
 * The last three are inside the app's binary: they reach nobody until a new
 * build does (docs/native/ios.md). scripts/og-card.mjs draws the link card.
 */
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const only = process.argv.slice(2);
const wanted = (name) => only.length === 0 || only.some((o) => name.includes(o));

/** the rig, as it is in the app */
export async function rig() {
  const { outputFiles } = await build({ entryPoints: [path.join(root, "components/demos/rig.ts")], bundle: true, format: "esm", write: false, logLevel: "error" });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);
}
const { cropBox, demosSvg } = await rig();
const font = pathToFileURL(path.join(root, "native/www/lexend-latin.woff2")).href;

/** What every page here starts with: the app's face, and his mouth at rest. */
export const HEAD = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Lexend; src: url("${font}") format("woff2"); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; } .d-mouth { display: none; } .d-mouth[data-rest] { display: inline; }
</style>`;

const GO = "#f5600a";
let made = 0;

/** Him on the orange, with the rig's own line round him so that his outline holds at the size of a fingernail. k is his width, x and y where he starts, line how thick, all in parts of the side. */
export function ringed(side, { pose = "mic", crop = "full", k, x, y, line }) {
  const [, , width] = cropBox(pose, crop).split(" ").map(Number);
  return `<svg viewBox="${cropBox(pose, crop)}" style="position:absolute;left:${side * x}px;top:${side * y}px;width:${side * k}px;overflow:visible">${demosSvg(pose, `r${made++}`, -1, crop, (line / k) * width)}</svg>`;
}

/** All of his head on the accent, and the mic he holds everywhere up at his mouth (components/press/brand.tsx, AppIcon). */
const ICON = { k: 1.3, x: -0.14, y: 0.1, line: 0.02 };
/** the same, drawn in far enough for a round mask */
const SAFE = { k: 1, x: 0.01, y: 0.2, line: 0.018 };
/** no mic: at 16 pixels it is dirt on his chin */
const TINY = { pose: "neutral", crop: "head", k: 1.02, x: -0.01, y: 0.075, line: 0.034 };
/** as round as a phone rounds it */
const CORNER = 0.225;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
  const shoot = async (html, w, h = w, { scale = 1, clear = false } = {}) => {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
    /* a page of its own on disk, so it may load the font from the repo */
    const file = path.join(root, `node_modules/.make-icons-${process.pid}.html`);
    writeFileSync(file, HEAD + html);
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot({ omitBackground: clear });
    await page.close();
    return png;
  };
  const tile = (look) => shoot(`<body style="width:1024px;height:1024px;background:${GO};overflow:hidden">${ringed(1024, look)}`, 1024);
  const put = async (file, data) => {
    const to = path.join(root, file);
    mkdirSync(path.dirname(to), { recursive: true });
    if (data instanceof Buffer || typeof data === "string") writeFileSync(to, data);
    else await data.toFile(to);
    console.log(`${file}  ${statSync(to).size} bytes`);
  };
  const rounded = (side) => Buffer.from(`<svg width="${side}" height="${side}"><rect width="${side}" height="${side}" rx="${side * CORNER}"/></svg>`);
  const small = { compressionLevel: 9, effort: 10, palette: true, quality: 95 };
  const cut = (master, side) => sharp(master).resize(side, side, { kernel: "lanczos3" });
  const cornered = async (master, side) => sharp(await cut(master, side).ensureAlpha().png().toBuffer()).composite([{ input: rounded(side), blend: "dest-in" }]).png(small).toBuffer();

  const icon = await tile(ICON);
  if (wanted("icon-192")) await put("public/icon-192.png", await cornered(icon, 192));
  if (wanted("icon-512")) await put("public/icon-512.png", await cornered(icon, 512));
  if (wanted("apple-touch")) await put("public/apple-touch-icon.png", await cut(icon, 180).flatten({ background: GO }).png(small).toBuffer());
  if (wanted("maskable")) await put("public/icon-maskable-512.png", await cut(await tile(SAFE), 512).flatten({ background: GO }).png(small).toBuffer());
  if (wanted("AppIcon")) await put("native/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", await sharp(icon).flatten({ background: GO }).removeAlpha().png({ compressionLevel: 9 }).toBuffer());

  if (wanted("favicon") || wanted("app/icon")) {
    const head = await tile(TINY);
    await put("app/icon.png", await cornered(head, 256));
    /* an .ico is a list of pictures, and since Vista they may be PNGs */
    const pngs = await Promise.all([16, 32, 48].map(async (side) => ({ side, data: await cornered(head, side) })));
    const dir = Buffer.alloc(6 + 16 * pngs.length);
    dir.writeUInt16LE(1, 2);
    dir.writeUInt16LE(pngs.length, 4);
    let at = dir.length;
    pngs.forEach(({ side, data }, i) => {
      const o = 6 + 16 * i;
      dir.writeUInt8(side, o);
      dir.writeUInt8(side, o + 1);
      dir.writeUInt16LE(1, o + 4);
      dir.writeUInt16LE(32, o + 6);
      dir.writeUInt32LE(data.length, o + 8);
      dir.writeUInt32LE(at, o + 12);
      at += data.length;
    });
    await put("app/favicon.ico", Buffer.concat([dir, ...pngs.map((p) => p.data)]));
  }

  if (wanted("badge")) {
    const bars = [26, 58, 84, 48, 30].map((h, i) => `<rect x="${7 + i * 18}" y="${48 - h / 2}" width="10" height="${h}" rx="5" fill="#fff"/>`).join("");
    await put("public/badge-96.png", await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96">${bars}</svg>`)).png({ compressionLevel: 9 }).toBuffer());
  }

  if (wanted("splash")) {
    /* the wordmark exactly as components/press/Wordmark.tsx sets it at 78, which is how components/Splash.tsx draws it */
    const name = `<body style="background:transparent"><span id="name" style="position:absolute;left:0;top:0;font:800 78px/1.08 Lexend;letter-spacing:-0.035em;color:#fff;white-space:nowrap"><span style="letter-spacing:0.005em">e</span>th<span style="letter-spacing:0.015em">o</span>s</span>`;
    const box = { w: 240, h: 84 };
    for (const [scale, file] of [[1, "splash-name.png"], [2, "splash-name@2x.png"], [3, "splash-name@3x.png"]]) {
      const centred = name.replace("left:0;", `left:${box.w / 2}px;transform:translateX(-50%);`);
      await put(`native/ios/App/App/Assets.xcassets/SplashName.imageset/${file}`, await sharp(await shoot(centred, box.w, box.h, { scale, clear: true })).png({ compressionLevel: 9 }).toBuffer());
    }
  }

  if (wanted("demos.svg")) {
    /* a picture on its own: his mouth at rest, and his limbs lifted on a dark page as the app lifts them (app/globals.css) */
    const css = `.d-mouth{display:none}.d-mouth[data-rest]{display:inline}@media(prefers-color-scheme:dark){svg{--demos-dark:#9a3e29;--demos-dark-lo:#7a2b19}}`;
    /* from over his ears down to his feet, which are on the key */
    await put("native/www/demos.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 0 420 429"><style>${css}</style>${demosSvg("unplugged", "d")}</svg>\n`);
  }
  await browser.close();
  const { rmSync } = await import("node:fs");
  rmSync(path.join(root, `node_modules/.make-icons-${process.pid}.html`), { force: true });
}
