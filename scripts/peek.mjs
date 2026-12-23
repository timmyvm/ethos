/**
 * The look loop's quick camera: any screen, any state, any size, in seconds.
 *
 *   npx next dev -p 3123      (with NEXT_PUBLIC_SUPABASE_URL=http://supabase.local NEXT_PUBLIC_SUPABASE_ANON_KEY=anon)
 *   node scripts/peek.mjs /games /you                         both themes at 393x852, one sheet of pictures
 *   node scripts/peek.mjs /games --size 320x568,393x852 --theme light
 *   node scripts/peek.mjs "/you :: click text=Plan ; wait 600" --out plan
 *   node scripts/peek.mjs /history --guest | --fresh | --offline | --reduce | --full
 *
 * A scene is a path, then `::` and what to do there, one step after another with `;`:
 *   click <selector>   tap <selector>   type <selector> = <words>   press <Key>   hold <selector>   wait <ms>
 *   for <selector>     scroll <px|end>  eval <js>                   net <glob> <status|off|slow>    set <localStorage key> = <value>
 * `net` and `set` happen before the page opens, wherever they stand in the line.
 *
 * It signs in as the person in look-fixtures.mjs, keeps a phone's safe areas
 * (59 over, 34 under, as an iPhone has them), and says aloud any error the page threw,
 * anything wider than the phone, and any request that failed.
 */
import { mkdirSync } from "node:fs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); if (i < 0) return fallback; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
const OUT = flag("out", "peek"); const DIR = String(flag("dir", process.env.PEEK_DIR ?? "/tmp/peek")).replace(/\/?$/, "/");
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light,dark")).split(",");
const GUEST = !!flag("guest", false), FRESH = !!flag("fresh", false), OFFLINE = !!flag("offline", false), REDUCE = !!flag("reduce", false), FULL = !!flag("full", false), DESK = !!flag("desk", false), BARE = !!flag("noinsets", false);
const SCALE = Number(flag("scale", 1.5)); const COLS = Number(flag("cols", 0)); const SETTLE = Number(flag("settle", 900));
if (GUEST) process.env.LOOK_GUEST = "1";
if (FRESH) process.env.LOOK_FRESH = "1";
/* after the two above: the fixtures read them as they load */
const { LAUNCH, open, phone, playwright, sleep } = await import("./phone.mjs");
const { chromium } = await playwright();
mkdirSync(DIR, { recursive: true });
const scenes = argv.map((a) => { const [path, ...rest] = a.split("::"); return { path: path.trim(), steps: rest.join("::").split(";").map((s) => s.trim()).filter(Boolean) }; });

const browser = await chromium.launch(LAUNCH);
const shots = [];
const jobs = [];
for (const [w, h] of SIZES) for (const theme of THEMES) for (const [n, scene] of scenes.entries()) jobs.push({ w, h, theme, scene, n });

async function run({ w, h, theme, scene, n }) {
  const set = {}; const net = []; const run = [];
  for (const s of scene.steps) {
    const [, verb, rest] = s.match(/^(\w+)\s*([\s\S]*)$/) ?? [];
    if (verb === "set") { const [k, ...v] = rest.split("="); set[k.trim()] = v.join("=").trim(); }
    else if (verb === "net") net.push(rest.split(/\s+/));
    else run.push([verb, rest]);
  }
  const { context, page, said } = await phone(browser, { w, h, theme, scale: SCALE, guest: GUEST, fresh: FRESH, reduce: REDUCE, desk: DESK, insets: !BARE, set, net });
  const name = `${OUT}-${n}-${w}x${h}-${theme}`;
  try {
    await open(page, scene.path, said);
    if (OFFLINE) await context.setOffline(true);
    await sleep(run.length ? 500 : 0);
    for (const [verb, rest] of run) {
      if (verb === "click") await page.locator(rest).first().click({ timeout: 6000 });
      else if (verb === "tap") await page.locator(rest).first().tap({ timeout: 6000 });
      else if (verb === "type") { const [sel, ...v] = rest.split("="); await page.locator(sel.trim()).first().fill(v.join("=").trim()); }
      else if (verb === "press") await page.keyboard.press(rest);
      else if (verb === "hold") { const b = await page.locator(rest).first().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await sleep(120); }
      else if (verb === "wait") await sleep(Number(rest));
      else if (verb === "for") await page.locator(rest).first().waitFor({ timeout: 12000 });
      else if (verb === "scroll") await page.evaluate((y) => window.scrollTo(0, y === "end" ? document.body.scrollHeight : Number(y)), rest);
      else if (verb === "eval") await page.evaluate(rest);
      else said.push(`no such step: ${verb}`);
    }
    await sleep(SETTLE);
    const wide = await page.evaluate(() => {
      const W = document.documentElement.clientWidth; const out = [];
      for (const el of document.querySelectorAll("body *")) { const r = el.getBoundingClientRect(); if (r.width && (r.right > W + 1.5 || r.left < -1.5) && getComputedStyle(el).position !== "fixed") { let p = el.parentElement, cut = false; while (p) { const o = getComputedStyle(p); if (/hidden|auto|scroll|clip/.test(o.overflowX + o.overflow)) { cut = true; break; } p = p.parentElement; } if (!cut) out.push(`${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).split(" ").slice(0, 3).join(".")} ${Math.round(r.left)}..${Math.round(r.right)}`); } }
      return out.slice(0, 4);
    });
    if (wide.length) said.push(`WIDER THAN THE PHONE ${wide.join(" | ")}`);
    await page.screenshot({ path: `${DIR}${name}.png`, fullPage: FULL });
    shots.push({ name, at: jobs.findIndex((j) => j.w === w && j.h === h && j.theme === theme && j.n === n), w, h });
  } catch (e) { said.push(`FAILED ${e.message.split("\n")[0]}`); await page.screenshot({ path: `${DIR}${name}.png` }).catch(() => {}); shots.push({ name, at: 999, w, h }); }
  for (const s of [...new Set(said)]) console.log(`${scene.path} ${w}x${h} ${theme}: ${s}`);
  await context.close();
}
let next = 0;
await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, async () => { while (next < jobs.length) await run(jobs[next++]); }));

/* One sheet of them all, to look at once. */
shots.sort((a, b) => a.at - b.at);
if (shots.length > 1) {
  const cols = COLS || Math.min(6, shots.length);
  const page = await browser.newPage({ viewport: { width: cols * 330 + 16, height: 900 }, deviceScaleFactor: 1 });
  const { readFileSync } = await import("node:fs");
  await page.setContent(`<body style="margin:0;padding:8px;background:#5a5860;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;font:12px sans-serif;color:#fff;align-items:start">${shots.map((s) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(`${DIR}${s.name}.png`).toString("base64")}"><figcaption style="padding:4px 0">${s.name}</figcaption></figure>`).join("")}`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${DIR}${OUT}.png`, fullPage: true });
  console.log(`${DIR}${OUT}.png  (${shots.length} pictures)`);
} else if (shots[0]) console.log(`${DIR}${shots[0].name}.png`);
await browser.close();
