/**
 * Who drops a file: a page opened many times in Safari's engine, each through a door of its own that writes down
 * what came and what went, so that a file that never arrives was never asked for, or never answered, or answered
 * and not heard. Once as the tests open a page, with everything it asks for passing through them, and once plain.
 *
 *   LOOK_BASE=http://localhost:3124 node scripts/look-stall.mjs [webkit|chromium] [how many]
 */
import http from "node:http";
const TO = new URL(process.env.LOOK_BASE ?? "http://localhost:3124"), engine = process.argv[2] ?? "webkit", MANY = Number(process.argv[3] ?? 24);
const { phone, playwright, sleep, LAUNCH } = await import("./phone.mjs"), kit = await playwright();
const browser = await (engine === "webkit" ? kit.webkit.launch() : kit.chromium.launch(LAUNCH));
if (engine === "webkit") { const make = browser.newContext.bind(browser); browser.newContext = (o) => make({ ...o, permissions: [] }); }
const PATHS = ["/games", "/", "/history", "/you"], tally = {};
async function once(mode, path, n) {
  const log = new Map(); let k = 0;
  const door = http.createServer((req, res) => {
    const id = `${++k} ${req.url.split("?")[0]}`, one = { url: req.url, came: Date.now(), answered: 0, went: 0, left: 0 }; log.set(id, one);
    const up = http.request({ host: TO.hostname, port: TO.port, path: req.url, method: req.method, headers: { ...req.headers, host: TO.host } }, (r) => { one.answered = Date.now(); res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    up.on("error", () => { res.destroy(); }); res.on("finish", () => { one.went = Date.now(); }); res.on("close", () => { if (!one.went) one.left = Date.now(); }); req.pipe(up);
  });
  await new Promise((d) => door.listen(0, d));
  const at = `http://localhost:${door.address().port}`, asked = new Map();
  let context, page;
  if (mode === "tests") ({ context, page } = await phone(browser, {})); else { context = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }); page = await context.newPage(); }
  page.on("request", (r) => { if (r.url().startsWith(at)) asked.set(r, { url: r.url().slice(at.length), type: r.resourceType(), since: Date.now() }); });
  page.on("requestfailed", (r) => { const a = asked.get(r); if (a) a.end = `failed: ${r.failure()?.errorText}`; });
  /* a browser does not announce all that it has: what has come is what the page itself can name */
  const has = async () => { const [born, all] = await page.evaluate(() => [performance.timeOrigin, performance.getEntriesByType("resource").filter((e) => e.responseEnd > 0).map((e) => e.name)]).catch(() => [0, []]), names = new Set(all); for (const [r, a] of asked) if (a.since < born - 40) asked.delete(r); for (const a of asked.values()) if (names.has(at + a.url)) a.end ??= "came"; return [...asked.values()].filter((a) => !a.end && /script|font|stylesheet/.test(a.type)); };
  const t = Date.now(); await page.goto(at + path, { waitUntil: "commit", timeout: 20000 }).catch((e) => console.log("  goto:", e.message.split("\n")[0]));
  let left = []; for (let i = 0; i < 24; i++) { await sleep(500); left = await has(); if (i > 4 && !left.length) break; }
  const words = await page.evaluate(() => document.querySelector("main")?.innerText.replace(/\s+/g, " ").slice(0, 46) ?? "").catch(() => "?");
  const stuck = left.filter((a) => Date.now() - a.since > 6000), key = `${mode} ${path}`; (tally[key] ??= { opened: 0, stuck: 0 }).opened++;
  if (stuck.length) { tally[key].stuck++; console.log(`STUCK ${key} #${n}, ${((Date.now() - t) / 1000).toFixed(1)} s, "${words}"`); for (const s of stuck.slice(0, 7)) { const seen = [...log.values()].filter((o) => o.url === s.url); console.log(`   ${s.type} ${s.url.slice(0, 84)}: ${seen.length ? seen.map((o) => (o.went ? "answered in full" : o.answered ? "answered, and not all of it went" : o.left ? "let go of by the browser" : "asked, and the server has not answered")).join("; ") : "never got to the door"}`); } }
  await context.close(); door.close(); door.closeAllConnections();
}
for (const mode of ["tests", "plain"]) for (let n = 0; n < MANY; n += 4) await Promise.all([0, 1, 2, 3].map((i) => once(mode, PATHS[(n + i) % PATHS.length], n + i).catch((e) => console.log("  lost:", e.message.split("\n")[0]))));
console.log(engine, browser.version(), JSON.stringify(tally)); await browser.close();
