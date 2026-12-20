// Renders vibe-board.html to Demos-vibe-board.png and .pdf, one folder up.
// node docs/brand/demos-pack/src/render-vibe-board.cjs [out.png]
const path = require("path");
let pw;
try { pw = require("playwright"); } catch { pw = require("/opt/node22/lib/node_modules/playwright"); }

(async () => {
  const src = path.join(__dirname, "vibe-board.html");
  const outDir = path.join(__dirname, "..");
  const png = process.argv[2] || path.join(outDir, "Demos-vibe-board.png");
  const pdf = process.argv[3] || (process.argv[2] ? null : path.join(outDir, "Demos-vibe-board.pdf"));
  const browser = await pw.chromium.launch({ args: ["--font-render-hinting=none"] });
  const page = await browser.newPage({ viewport: { width: 2400, height: 1600 }, deviceScaleFactor: 1 });
  await page.goto("file://" + src);
  await page.waitForSelector("body[data-ready='1']");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({ path: png, fullPage: false });
  if (pdf) {
    await page.emulateMedia({ media: "screen" });
    await page.pdf({ path: pdf, width: "2400px", height: "1600px", printBackground: true, pageRanges: "1" });
  }
  await browser.close();
  console.log("wrote", png, pdf || "");
})();
