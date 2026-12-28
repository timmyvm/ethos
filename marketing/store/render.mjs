/**
 * The App Store pictures, all of them, from the app as it is today:
 *
 *   node marketing/store/render.mjs                         into /tmp/ethos-store/
 *   node marketing/store/render.mjs --dir ~/Desktop/store
 *   node marketing/store/render.mjs --only ums,pen          these, by name (marketing/store/frames.mjs)
 *   node marketing/store/render.mjs --again                 lay them out again round the screens photographed last time
 *
 * It wants the app running, on a production build (LOOK_BASE, or http://localhost:3124, or a
 * dev server on 3123), with the look loop's two variables (STATE.md, section 10): its server
 * is marketing/store/screens.mjs, so it needs no key and nothing is sent anywhere. Four minutes,
 * nearly all of them the app's: `--again` is ten seconds.
 *
 * What comes out:
 *   1320x2868/ and 1206x2622/   01-ums.png to 08-stripe.png, the two sizes App Store Connect asks for
 *                               (docs/native/app-review.md, section 3): PNG, no transparency
 *   sheet-180.png               all eight at the size of a thumb, which is how most people see them
 *   row-light.png, row-dark.png  the store's own row, in both of its themes
 *   screens/, pages/            the app's screens they are made of, and the pages they are laid out on
 *
 * It leaves with 1, and says why, when a screen could not be reached, when words are under the
 * store's rounded corners or too small for a thumb, when a picture says what its screen does not,
 * when one is not the size asked for, when his tail has not as many gold stripes as the last
 * picture's phone says, when it goes over the side of one picture and hangs in the next, or when
 * something the app says is half hidden: he is standing on it, or the picture ends in it.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; return v === undefined || v.startsWith("--") ? true : v; };
const DIR = path.resolve(String(flag("dir", process.env.STORE_DIR ?? "/tmp/ethos-store")));
const ONLY = String(flag("only", "")).split(",").filter(Boolean);
const AGAIN = !!flag("again", false);
/** a phone's own points, three pixels to one: the largest iPhone, and the one with the Dynamic Island in the middle */
const SIZES = [[440, 956], [402, 874]];

if (!process.env.LOOK_BASE) {
  const up = async (base) => fetch(base, { signal: AbortSignal.timeout(20_000) }).then((r) => r.ok, () => false);
  process.env.LOOK_BASE = (await up("http://localhost:3124")) ? "http://localhost:3124" : "http://localhost:3123";
}
/* after LOOK_BASE: the cameras read it as they load */
const { FRAMES, SHOTS, W, pages } = await import("./frames.mjs");
const { shoot } = await import("./screens.mjs");
const { playwright } = await import("../../scripts/phone.mjs");
const wrong = [];

/* --------------------------------------------------------------- the screens */
const screens = ([w, h]) => path.join(DIR, "screens", `${w}x${h}/`);
for (const size of SIZES) {
  const missing = SHOTS.filter((n) => !AGAIN || !existsSync(`${screens(size)}${n}.json`));
  if (!missing.length) continue;
  const failed = await shoot(missing, { w: size[0], h: size[1], dir: screens(size), log: (line) => console.log(`screen  ${line}`) });
  if (failed.length) { console.log(`Not made: these screens could not be reached at ${process.env.LOOK_BASE}: ${failed.join(", ")}. What each was stuck on is beside them in ${screens(size)}`); process.exit(1); }
}

/* -------------------------------------------------------------- the pictures */
const { chromium } = await playwright();
const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
const made = {};
for (const size of SIZES) {
  const [wide, tall] = size.map((n) => n * 3); const out = path.join(DIR, `${wide}x${tall}`), laid = path.join(DIR, "pages", `${wide}x${tall}`); for (const d of [out, laid]) mkdirSync(d, { recursive: true });
  const shot = (n) => { const file = `${screens(size)}${n}`; return { ...JSON.parse(readFileSync(`${file}.json`, "utf8")), src: pathToFileURL(`${file}.png`).href }; };
  const { html, ledger, days, untrue } = pages({ shot, wide, tall }); wrong.push(...untrue);
  if (ledger.gold !== days || ledger.split.length) wrong.push(`${wide}: ${ledger.gold} gold stripes for ${days} days, ${ledger.split.length} of them across two pictures`);
  if (ledger.stray.length) wrong.push(`${wide}: his tail is over the side of picture ${ledger.stray.join(", ")} above the floor, and a scrap of it hangs in the next`);
  made[wide] = [];
  /* a picture that has gone from the set, or moved in it, is not left lying beside the new ones */
  const names = FRAMES.map((f, i) => `${String(i + 1).padStart(2, "0")}-${f.name}.png`);
  for (const old of readdirSync(out)) if (/^\d\d-.*\.png$/.test(old) && !names.includes(old)) rmSync(path.join(out, old));
  for (const [i, f] of FRAMES.entries()) {
    const name = `${String(i + 1).padStart(2, "0")}-${f.name}`; const file = path.join(out, `${name}.png`); made[wide].push(file);
    if (ONLY.length && !ONLY.includes(f.name)) continue;
    const page = await browser.newPage({ viewport: { width: wide, height: tall }, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => wrong.push(`${name} ${wide}: ${e.message}`));
    const at = path.join(laid, `${name}.html`); writeFileSync(at, html[i]);
    await page.goto(pathToFileURL(at).href); await page.waitForSelector("[data-inked]", { state: "attached" });
    /* every word clear of the corners the store rounds off, and big enough for a thumb */
    for (const x of await page.evaluate((k) => {
      const bad = [], R = 124, IN = 26, w = 1320, h = innerHeight / k;
      for (const el of document.querySelectorAll("h2 > span, .frame > p")) {
        const range = document.createRange(); range.selectNodeContents(el); const b = range.getBoundingClientRect(); const [l, t, r, m] = [b.left, b.top, b.right, b.bottom].map((n) => n / k); const says = el.textContent;
        if (l < 60 || r > w - 60) bad.push(`“${says}” runs from ${Math.round(l)} to ${Math.round(r)}`);
        for (const [x, y] of [[l, t], [r, t], [l, m], [r, m]]) { const cx = Math.min(Math.max(x, R), w - R), cy = Math.min(Math.max(y, R), h - R); if (Math.hypot(x - cx, y - cy) > R - IN) bad.push(`“${says}” is under a corner`); }
        const size = parseFloat(getComputedStyle(el).fontSize); if ((size * 180) / w < 10) bad.push(`“${says}” is ${((size * 180) / w).toFixed(1)} high at 180 wide`);
      }
      return bad;
    }, wide / W)) wrong.push(`${name} ${wide}: ${x}`);
    /* what the app says can be read whole, or it is behind him whole. An empty part of a drawing hides nothing. */
    const { w: points, lines = [] } = shot(f.of);
    for (const said of await page.evaluate(({ points, lines }) => [...document.querySelectorAll(".phone img, .piece img")].flatMap((img) => {
      const b = img.getBoundingClientRect(), z = b.width / points, on = (x, y) => document.elementsFromPoint(b.left + x * z, b.top + y * z).find((e) => !e.matches("svg, .behind")) === img;
      return lines.filter(([, l, t, w, h]) => { let seen = 0, not = 0; for (let i = 0; i < 24; i++) for (const j of [0.3, 0.5, 0.7]) on(l + (w * (i + 0.5)) / 24, t + h * j) ? seen++ : not++; return seen > 2 && not > 2; }).map(([said]) => said);
    }), { points, lines })) wrong.push(`${name} ${wide}: “${said}” is half hidden`);
    await sharp(await page.screenshot()).flatten({ background: f.ground }).removeAlpha().png({ compressionLevel: 9 }).toFile(file);
    const m = await sharp(file).metadata(); if (m.width !== wide || m.height !== tall || m.hasAlpha) wrong.push(`${name}: ${m.width} x ${m.height}${m.hasAlpha ? ", with transparency" : ""}`);
    await page.close();
  }
  console.log(`made    ${out}  (${days} stripes: ${ledger.each.map((e) => (e.own ? `${e.own} of his and ${e.gold}` : e.gold)).join(", ")})`);
}

/* ------------------------------------------------------- and how they are met */
const all = made[1320].filter((f) => existsSync(f)).map((f) => pathToFileURL(f).href);
const strip = async (file, { width, gap, radius, ground, line, pad }) => {
  const page = await browser.newPage({ viewport: { width: Math.round(pad * 2 + all.length * width + (all.length - 1) * gap), height: Math.round(pad * 2 + (width * 2868) / 1320) }, deviceScaleFactor: 1 });
  const html = path.join(DIR, "pages", "row.html");
  writeFileSync(html, `<!doctype html><style>*{margin:0}body{display:flex;gap:${gap}px;padding:${pad}px;background:${ground}}img{display:block;width:${width}px;border-radius:${radius}px;box-shadow:0 0 0 1px ${line}}</style>${all.map((s) => `<img src="${s}">`).join("")}`);
  await page.goto(pathToFileURL(html).href); await page.screenshot({ path: path.join(DIR, file) }); await page.close();
};
await strip("sheet-180.png", { width: 180, gap: 14, radius: 0, ground: "#5a5860", line: "transparent", pad: 14 });
await strip("row-light.png", { width: 236, gap: 12, radius: 22, ground: "#ffffff", line: "#d6d6d8", pad: 20 });
await strip("row-dark.png", { width: 236, gap: 12, radius: 22, ground: "#000000", line: "#3a3a3c", pad: 20 });
await browser.close();

for (const x of new Set(wrong)) console.log(`WRONG   ${x}`);
console.log(`${path.join(DIR, "sheet-180.png")}, row-light.png, row-dark.png. ${wrong.length ? `${new Set(wrong).size} wrong.` : "Nothing wrong."}`);
process.exit(wrong.length ? 1 : 0);
