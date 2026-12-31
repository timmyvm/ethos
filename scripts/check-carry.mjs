/**
 * Today, the recorder, the record a recording is cut into and the end of the first run
 * are the same few things in other places, and going from one to another is those things
 * moving (components/press/carry.ts). This goes both ways with time held
 * (scripts/carried.mjs), and holds what a film was looked at for:
 *
 *   talk      the record is pressed: its label is the Record key, which in the first frame of the
 *             recorder is where it was in the last frame of Today. There is none of him over there
 *   back      the cross, and the same backwards
 *   home      a recording that won something, and the record it was cut into is Today's: it does not
 *             move by a pixel on any frame, and the address is Today's own
 *   plain     an ordinary one has no page about its record: they are on Today, and it is cut there
 *   guest     somebody with no account is asked to put their name on it, last of all; Later, that one
 *             grows into Today's
 *   steps     from one screen to the next after a recording the key at the foot is there on every
 *             frame, whole, and gets to where it is on it without a jump; so does he, between two
 *             screens that both have him to be seen (he is only on one where something happened,
 *             #989, and on the page of the record he is down behind it, where nobody sees him); and
 *             their record, on the way to having a name put on it
 *   boss      he hops off his key in Games on to the floor of the page it opens, and back
 *   cover     a game's card is the cover of its room: the wall begins as that square and is the
 *             whole phone a third of a second on, with Games standing behind it until then. What
 *             stands on the card ends on the same thing in the room, within 3 px. And the cross:
 *             the same the other way about, in 280 ms
 *   lamp      the same for Hostile Q&A, whose room is its own page: and once the lamp is where it
 *             hangs its light falls on him, behind the ledge, with the two keys on the front of it
 *   reads     "I'm ready", on the boss's reading: the key draws in to the round one, and what is
 *             left of the time comes down to be the line. He goes with the reading
 *   booth     from the wait to the score, and on from page to page to the record a groove is cut in, and
 *             from an ordinary day's last page to Today; and back to the recorder to say it again:
 *             every one of them has a booth, and it is one panel all the way
 *   hostile   and after a round of it, another claim: half of him is behind the ledge in his own
 *             room, so he does not walk back into it. He goes with the verdict, from where he
 *             stands, and comes up from behind that, whole
 *   first     the end of the first run, where he stands on the key: the dots on the topic they picked
 *             are the recorder's line, the key draws in to the round one, and he goes with the page
 *   browser   the phone's own back: it is simply there, and nothing moves
 *   twice     pressed twice, as quick as a machine and as slow as a thumb, is one recorder and
 *             one back from it: the second press is on nothing that has come since the first
 *   enter     and so is Enter twice, on the last key of the first run
 *   middle    back, half way through it: Today, whole
 *   slow      the recorder takes its time: the key stays down until it is there, and it is
 *             still one move
 *   late      after eight seconds it is a new page
 *   still     with less motion it is there at once, in its first frame
 *   cold      the recorder was opened by its address, and the database is slow: Today's
 *             shapes are there at once under the page that is going, never a blank one
 *
 * On every frame of every move there is one of him, one key and never two records, none of
 * them jumps, and at the end nothing of the last page is left. And where both pages have a booth it
 * is the same one: the picture is never more than 15 of 255 brighter or darker on the way than it is
 * at either end. Boxes are not enough to say so: a booth that went out and came on again as the next
 * one, a white blink between two black panels, was in its place on every frame it could be seen on.
 *
 *   node scripts/check-carry.mjs [name...]  --size 393x852,768x1024  --theme light,dark  --lite
 *   node scripts/check-carry.mjs talk back first browser --webkit      as Safari does it (it has no mic to record with)
 */
import sharp from "sharp";
import { apart, at, crossed, drawn, hold, holdable, left, letGo, THERE_MS } from "./carried.mjs";
import { answers as round } from "./hostile-fixtures.mjs";
import { BASE, IPHONE, LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";
import * as F from "./look-fixtures.mjs";
import { BUSY, forgetChunks, quietly, settle } from "./today-kit.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(`--${name}`); if (i < 0) return d; const v = argv[i + 1]; if (v === undefined || v.startsWith("--")) { argv.splice(i, 1); return true; } argv.splice(i, 2); return v; };
/* and a computer's window, where the page is a column in the middle of it */
const SIZES = String(flag("size", "393x852,320x568,1280x800")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light")).split(",");
const LITE = !!flag("lite", false), WEBKIT = !!flag("webkit", false);

const kit = await playwright();
const start = () => (WEBKIT ? kit.webkit.launch() : kit.chromium.launch(LAUNCH));
let browser = await start();
const alive = async () => { if (!browser.isConnected()) browser = await start(); return browser; };
let passed = 0, failed = 0, heard = [];
const ok = (what, pass, detail = "") => heard.push([what, !!pass, detail]);

const DISC = "button.rc-disc:not([aria-disabled])", CROSS = ".flow-bar button, .flow-bar a", FRAME = 1000 / 60;
const WALKED = { answers: { ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some" }, step: 8, done: false, start: null, walk: 5 };

/** How bright the whole picture is, from 0 to 255; and whether what is on it has a booth that can be seen. */
const bright = async (page) => { const { channels } = await sharp(await page.screenshot()).stats(), [r, g, b] = channels; return Math.round((r.mean + g.mean + b.mean) / 3); };
const hasBooth = (page) => page.evaluate(() => [...document.querySelectorAll(".flow .booth:not(.pane)")].some((e) => { const b = e.getBoundingClientRect(); return !e.closest(".last-page") && b.width > 0 && getComputedStyle(e).visibility !== "hidden"; }));
/** From one booth to another it is one panel, and so the picture is as bright on the way as it is at its two ends, or somewhere between them. The one end is the page before; the other is the next one as the move ends, and once whatever is only on it has come (`rest`). */
const BLINK = 15;
function onePanel(what, [from, ...way], rest) {
  const ends = [from, way.at(-1), rest], [dark, light] = [Math.min(...ends) - BLINK, Math.max(...ends) + BLINK], out = way.findIndex((b) => b < dark || b > light);
  ok(`${what}: one booth, and no blink on the way`, out < 0, `${way[out]} of 255 ${Math.round(out * FRAME)} ms in, from ${from} to ${way.at(-1)} and ${rest}: ${way.join(" ")}`);
}

/** Held from here, where the address is the same on both sides of it: one screen of the recorder into the next. */
const holdHere = async (page) => { await hold(page); await page.evaluate(() => { document.documentElement.dataset.crossing = "step"; }); };
const letGoHere = async (page) => { await letGo(page); await page.evaluate(() => { if (document.documentElement.dataset.crossing === "step") delete document.documentElement.dataset.crossing; }); };
/** How bright it is on every frame of so many ms, from this one on. */
async function filmed(page, ms) { const all = []; for (let t = 0; t <= ms; t += FRAME) { await at(page, t); all.push(await bright(page)); } return all; }

/** Down with the finger, and what is on the page as it lifts. */
async function press(page, sel) {
  const b = await page.locator(sel).first().boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await sleep(320);
  const was = { ...(await drawn(page)), booth: await hasBooth(page), bright: await bright(page) };
  await page.mouse.up();
  return was;
}

/** One crossing from its first frame to its last, against the last frame of the page before. `stands` are the things that are where they were from beginning to end, and `late` those that were not on it. */
async function through(page, was, path, kind, stands = [], late = []) {
  const since = Date.now(), how = await crossed(page, path);
  if (!how && Date.now() - since > 7000) throw new Error("Timeout: the server took longer over the page than a move waits");
  /* and before that the key comes up again, because nobody is left holding one down for a page that may never come (components/home/Today.tsx) */
  if (Date.now() - since > 5500) throw new Error("Timeout: the server took longer over the page than a key is held down for it");
  ok("it is one page into the other", how === kind, `${how || "a plain change of page"}`);
  if (how !== kind) return;
  await at(page, 0);
  const first = await drawn(page);
  /* the wide key of the first run is not one of these on its own page */
  const pairs = kind === "first" ? ["line", "wide key"] : kind === "on" ? ["record", "him", "key"] : kind === "back" ? ["key", "line"] : kind === "in" ? ["key"] : ["him", "key"];
  for (const what of pairs.filter((x) => !late.includes(x))) {
    const [a, b] = what === "wide key" ? [was.wide[0]?.box, first.key[0]?.box] : [was[what][0]?.box, first[what][0]?.box];
    ok(`${what}: the first frame has it where the last one did`, apart(a, b) < 1, `${JSON.stringify(a)} then ${JSON.stringify(b)}`);
  }
  const frames = [first], lights = [was.bright, await bright(page)];
  for (let t = FRAME; t < THERE_MS - 1; t += FRAME) { await at(page, t); frames.push(await drawn(page)); lights.push(await bright(page)); }
  await at(page, THERE_MS - 1); frames.push(await drawn(page));
  await letGo(page); await sleep(900);
  const rest = await drawn(page);
  if (was.booth && await hasBooth(page)) onePanel(`to ${path}`, lights, await bright(page));
  const most = (what) => Math.max(...frames.map((f) => f[what].length));
  for (const what of late) ok(`${what}: never two of it, and there at the end`, most(what) <= 1 && frames.at(-1)[what][0]?.o > 0.98, JSON.stringify(frames.map((f) => f[what].map((x) => x.o))));
  for (const what of ["him", "key"].filter((x) => !late.includes(x) && !(x === "him" && (kind === "in" || kind === "back" || kind === "first")))) ok(`${what}: one of it on every frame`, frames.every((f) => f[what].length === 1 && f[what][0].o > 0.98), JSON.stringify(frames.map((f) => f[what].map((x) => x.o)).find((x) => x.length !== 1 || x[0] <= 0.98)));
  if (kind === "in" || kind === "back" || kind === "first") ok("him: never two of him, and none left on the recorder", frames.every((f) => f.him.length <= 1) && (kind === "back" ? rest.him.length === 1 : rest.him.length === 0), JSON.stringify({ frames: frames.map((f) => f.him.length), rest: rest.him.length }));
  ok("the record is never drawn twice", most("record") <= 1, `${most("record")}`);
  /* home with one more on it, the label turns over and the record comes up as every key does, which is all at once: what may not move is the record */
  for (const what of (kind === "on" ? ["record"] : kind === "in" || kind === "back" || kind === "first" ? ["key"] : ["him", "key"]).filter((x) => !late.includes(x))) {
    const boxes = [...frames.map((f) => f[what][0]?.box), rest[what][0]?.box], way = apart(boxes[0], boxes.at(-1));
    const steps = boxes.slice(1).map((b, i) => apart(boxes[i], b));
    /* a spring this long covers less than a fifth of its way in a frame */
    ok(`${what}: never jumps`, Math.max(...steps) <= Math.max(3, way * 0.24), `${Math.max(...steps)} px in a frame, of ${way}, ${Math.round((steps.indexOf(Math.max(...steps)) + 1) * FRAME)} ms in`);
    if (stands.includes(what)) ok(`${what}: does not move`, boxes.every((b) => apart(b, boxes[0]) < 1), `by ${Math.max(...boxes.map((b) => apart(b, boxes[0])))}`);
  }
  if (kind === "in" || kind === "first") ok("line: the dots end where the row is", apart(frames.at(-1).line[0]?.box, rest.line[0]?.box) < 1.5, `${JSON.stringify(frames.at(-1).line[0]?.box)} then ${JSON.stringify(rest.line[0]?.box)}`);
  ok("they can press it by the end", rest.ready);
  ok("the address is its own", rest.path === path, rest.path);
  ok("nothing is left behind", (await left(page)).length === 0, (await left(page)).join(", "));
}
const whole = async (page, path, at = "") => { const is = await drawn(page); const him = path === "/rep" ? is.him.length === 0 : is.him.length === 1; ok(`${at ? `${at}: ` : ""}it is ${path === "/" ? "Today" : "the recorder"}, whole`, is.path === path && him && is.key.length === 1 && is.ready, JSON.stringify(is)); const x = await left(page); ok("nothing is left behind", x.length === 0, x.join(", ")); };

/** Whether anything at all moves in, from the first frame of the next page. */
const watched = (page, path) => page.evaluate((path) => {
  window.__arrived = null;
  const look = () => { if (location.pathname === path && document.querySelector(path === "/" ? ".today" : ".rec")) { const wrap = document.querySelector(".flow").closest("[data-page]"); window.__arrived = { crossing: document.documentElement.dataset.crossing ?? null, push: /push-/.test(wrap?.className ?? ""), over: !!document.querySelector(".last-page > .flow"), opacity: getComputedStyle(wrap ?? document.body).opacity }; } else requestAnimationFrame(look); };
  look();
}, path);
const arrived = async (page) => { await page.waitForFunction(() => window.__arrived, null, { timeout: 40_000 }); return page.evaluate(() => window.__arrived); };
const there = (page, path) => page.waitForFunction((path) => location.pathname === path && document.querySelector(path === "/rep" ? ".rec" : ".today .rc"), path, { timeout: 40_000 });
/** Two presses in one place, so many ms apart. */
const two = async (page, sel, gap) => { const b = await page.locator(sel).first().boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2]; await page.touchscreen.tap(...at); if (gap) await sleep(gap); await page.touchscreen.tap(...at); };
const talk = async (page) => { await page.locator(DISC).click(); await there(page, "/rep"); await sleep(1300); };

/** Speaks for a few seconds, and the answer that comes back is a row like any other. */
async function record(page) {
  await page.waitForSelector("[data-record=start]", { timeout: 40_000 });
  for (let i = 0; i < 9 && !(await page.$("[data-record=stop]")); i++) { await page.evaluate(() => document.querySelector("[data-record=start]")?.click()); await sleep(900); }
  await sleep(2600);
  await page.evaluate(() => document.querySelector("[data-record=stop]").click());
  await page.waitForSelector("[data-results]", { timeout: 40_000 });
}
/** Everything cut into the record that is up, and its colour. */
const grooves = (page) => page.evaluate(() => [...document.querySelectorAll(".rc-spin path")].map((p) => `${getComputedStyle(p).stroke} ${p.getAttribute("d")}`).sort());
const step = (page) => page.evaluate(() => document.querySelector("[data-results]")?.dataset.step ?? null);
/** Through what comes after a recording, to the last of it before `stop`. */
async function onTo(page, stop, w) {
  const seen = [];
  for (let i = 0; i < 12; i++) {
    const was = await step(page);
    if (!was) throw new Error(`left the results after ${seen.join(", ")}`);
    seen.push(was);
    await sleep(600); await page.mouse.click(w / 2, 14);
    await page.waitForFunction(() => { const k = document.querySelector("[data-results] .shelf .key"); return k && k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 25_000 });
    await sleep(1300);
    if (was === stop) return seen;
    const n = await page.locator("[data-results] .shelf .key").evaluateAll((ks) => Math.max(0, ks.findIndex((k) => /^(Done for|Not now|Later|Skip)/.test(k.innerText.trim()))));
    await page.locator("[data-results] .shelf .key").nth(n).click();
    for (let j = 0; j < 60 && (await step(page)) === was; j++) await sleep(100);
  }
  throw new Error(`never got to ${stop}: ${seen.join(", ")}`);
}

/** What comes after a recording, and what stays while it does. Behind a record he is down where none of him is seen (components/record/Disc.tsx `shy`), and then he is not on that screen. */
const RESULTS = { him: '[data-results] .demos:not([data-him="down"] .demos)', key: "[data-results] .shelf > .key", record: "[data-results] :is([data-carries], .rc-face)" };
/** Every frame of the next second or so: how much of each of `parts` can be seen, and where it is. A screen goes by its step, by which of `screens` is there, or by its address. */
const film = (page, parts = RESULTS, screens = []) => page.evaluate(([parts, screens]) => {
  const out = (window.__film = []), t0 = performance.now();
  const seen = (e) => { let o = 1; for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const c = getComputedStyle(x); if (c.visibility === "hidden" || c.display === "none") return 0; o *= Number(c.opacity); } return Math.round(o * 100) / 100; };
  const of = (e) => { const b = e?.getBoundingClientRect(); return b && b.width ? { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, o: seen(e) } : null; };
  const look = () => {
    const t = performance.now() - t0, step = document.querySelector("[data-results]")?.dataset.step ?? screens.find((s) => document.querySelector(s)) ?? location.pathname;
    out.push({ t, step, ...Object.fromEntries(Object.entries(parts).map(([name, sel]) => [name, of(document.querySelector(sel))])) });
    if (t < 1000) requestAnimationFrame(look);
  };
  look();
}, [parts, screens]);
/** What was filmed, held: `what` is on every frame and gets there without a jump. For 600ms of the next one: then he ducks for the line on purpose. */
async function stayed(page, from, what) {
  await sleep(1150);
  const all = await page.evaluate(() => window.__film), first = all.find((f) => f.step !== from);
  if (!first) return ok(`${from}: something comes after it`, false);
  const frames = all.filter((f) => f.t < first.t + 600), at = `${from} to ${first.step}, ${what}`;
  const gone = frames.filter((f) => !f[what] || f[what].o < 0.98);
  ok(`${at}: there on every frame, whole`, !gone.length, gone.length ? `${gone.length} of ${frames.length} frames without, the first ${Math.round(gone[0].t)} ms in (${gone[0][what]?.o ?? "none"})` : "");
  const on = frames.filter((f) => f[what]), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(a.w - b.w) / 2, way = on.length ? far(on[0][what], on.at(-1)[what]) : 0;
  /* a spring this long covers less than a fifth of its way in a frame, and a busy machine drops some */
  const jump = on.slice(1).map((f, i) => ({ t: f.t, d: far(f[what], on[i][what]), may: Math.max(8, way * 0.24 * Math.max(1, Math.ceil((f.t - on[i].t) / FRAME - 0.4))) })).find((j) => j.d > j.may);
  ok(`${at}: never jumps`, !jump, jump && `${Math.round(jump.d)} px in a frame, of ${Math.round(way)}, ${Math.round(jump.t)} ms in`);
}
/** What was filmed, where he does not go from the one to the other: he is on the first until it has gone, and comes straight up on the next. */
async function comesUp(page, from) {
  await sleep(1150);
  const all = await page.evaluate(() => window.__film), next = all.find((f) => f.step !== from);
  if (!next) return ok(`${from}: something comes after it`, false);
  const [here, there] = [all.filter((f) => f.step === from && f.him), all.filter((f) => f.step === next.step && f.him)].map((f) => f.map((x) => x.him)), at = `${from} to ${next.step}, him`, told = (f) => f.map((x) => `${Math.round(x.x)},${Math.round(x.y)} ${x.o}`).join(" | ");
  ok(`${at}: he goes with the page, from where he stands`, here.length > 0 && here.every((x) => Math.hypot(x.x - here[0].x, x.y - here[0].y) < 3) && here.at(-1).o < 0.5, told(here));
  ok(`${at}: and comes straight up on the next, whole`, there.length > 0 && there.every((x, i) => x.o > 0.98 && Math.abs(x.x - there[0].x) < 3 && (!i || x.y < there[i - 1].y + 3)), told(there));
}

/** Whether the screen that is up after a recording has him on it. */
const hasHim = (page) => page.evaluate((sel) => [...document.querySelectorAll(sel)].some((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest('[data-him="down"]'); }), RESULTS.him);

/** The last question of the first run, and it is answered: the topic is picked, the key is up, and the next thing is the microphone. */
const LAST = { path: "/welcome", ready: ".flow .shelf .key", set: { "ethos.onboarding": JSON.stringify(WALKED), "ethos.daily": "2" }, fresh: true };
const toLast = async (page) => { await sleep(1600); await page.locator(".choice").first().click(); await page.waitForSelector(".flow .shelf .key:not([aria-disabled])", { timeout: 20_000 }); await sleep(2200); };

/** A game's card, pressed: its cover grows from the square on the card to the whole window, with Games behind it, and is the wall of the room that game is played in. */
async function intoRoom(page, { w, h, card, to }) {
  const b = await page.locator(`${card} .pk-cover`).first().boundingBox();
  const wall = () => page.evaluate(() => { const r = document.querySelector(".game-wall")?.getBoundingClientRect(); return { box: r ? [r.left, r.top, r.width, r.height].map(Math.round) : null, games: !!document.querySelector(".last-page .last-place h1") }; });
  await hold(page);
  const since = Date.now();
  await page.locator(card).first().click();
  const how = await crossed(page, to);
  /* a page that took this long to come is a new page (components/press/carry.ts), and says nothing about the move: it is taken again */
  if (!how && Date.now() - since > 7000) throw new Error("Timeout: the server took longer over the page than a move waits");
  ok("the card’s cover goes over into the room", how === "cover", `${how || "a plain change of page"}`);
  if (how !== "cover") return;
  await at(page, 0);
  const first = await wall();
  ok("it begins as the square on the card, with Games behind it", first.games && apart(first.box, [b.x, b.y, b.width, b.height]) < 6, `${JSON.stringify(first.box)} from ${JSON.stringify([b.x, b.y, b.width, b.height].map(Math.round))}`);
  await at(page, 160);
  const half = await wall();
  ok("it is on its way, and Games is still behind it", half.games && half.box[2] > b.width * 1.5, JSON.stringify(half.box));
  await at(page, 319);
  const last = await wall();
  ok("and is the whole window a third of a second on", apart(last.box, [0, 0, w, h]) < 6 || last.box[2] >= w - 6, JSON.stringify(last.box));
  const lands = await landed(page, ".flow");
  ok("what was on the card is on the same thing in the room: one of each, and never two", lands.length > 0 && lands.every(([, far]) => far !== null && far < 3), JSON.stringify(lands));
  await letGo(page); await sleep(700);
  ok("nothing is left behind", (await left(page)).length === 0 && !(await wall()).games, (await left(page)).join(", "));
}
/** A door, a lamp: one thing with one name on a card and in its room (`data-lands`). How far each that is on its way is from the one `there` that it goes to, at whichever side is furthest. */
const landed = (page, there) => page.evaluate((there) => [...document.querySelectorAll(".cover-art [data-lands]")].map((is) => {
  const name = is.getAttribute("data-lands"), to = [...document.querySelectorAll(`${there} [data-lands="${name}"]`)].find((e) => !e.closest(".cover-art"));
  const [a, b] = [is, to].map((e) => e?.getBoundingClientRect());
  return [name, a && b ? Math.round(Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.right - b.right), Math.abs(a.bottom - b.bottom)) * 10) / 10 : null];
}), there);
/** The room's own cross: it is the way in the other way about, and at the end of it the room is its card again. */
async function outOfRoom(page, { w, h, card }) {
  const wall = () => page.evaluate(() => { const r = document.querySelector(".last-page .game-wall")?.getBoundingClientRect(); return r ? [r.left, r.top, r.width, r.height].map(Math.round) : null; });
  await hold(page);
  await page.locator(CROSS).first().click();
  const how = await page.waitForFunction(() => location.pathname === "/games" && document.querySelector(".pk[data-cover]") && (window.__carried || "a plain change of page"), null, { timeout: 40_000 }).then((r) => r.jsonValue());
  ok("out of it by the cross is one move too", how === "out", how);
  if (how !== "out") return;
  await sleep(80); await at(page, 0);
  const first = await wall();
  ok("it begins as the whole window", apart(first, [0, 0, w, h]) < 6 || first?.[2] >= w - 6, JSON.stringify(first));
  await at(page, 279);
  const b = await page.locator(`${card} .pk-cover`).first().boundingBox(), last = await wall(), lands = await landed(page, `${card} .pk-cover`);
  ok("and is the square on its card in 280", apart(last, [b.x, b.y, b.width, b.height]) < 3, `${JSON.stringify(last)} on ${JSON.stringify([b.x, b.y, b.width, b.height].map(Math.round))}`);
  ok("with what stood in it on what stands on that", lands.length > 0 && lands.every(([, far]) => far !== null && far < 3), JSON.stringify(lands));
  await letGo(page); await sleep(700);
  const rest = await page.evaluate((card) => ({ crossing: document.documentElement.dataset.crossing ?? null, over: !!document.querySelector(".last-page, .cover-art"), picture: getComputedStyle(document.querySelector(`${card} svg`)).visibility }), card);
  ok("and then it is Games, with its picture on the card and nothing over it", !rest.crossing && !rest.over && rest.picture === "visible", JSON.stringify(rest));
}

const CASES = {
  talk: { run: async (page) => { await hold(page); await through(page, await press(page, DISC), "/rep", "in"); } },
  back: { run: async (page) => { await talk(page); await hold(page); await through(page, await press(page, CROSS), "/", "back"); } },
  home: {
    mic: true, wins: true,
    run: async (page, { w }) => {
      const before = await grooves(page);
      await talk(page); await record(page);
      const seen = await onTo(page, "groove", w);
      ok("the groove is the last thing before Today", seen.at(-1) === "groove" && !seen.slice(0, -1).includes("groove"), seen.join(", "));
      const cut = await grooves(page);
      /* on a computer Today has it in its own half, so there it goes across, and still never jumps */
      await hold(page); await through(page, await press(page, "[data-results] .shelf .key"), "/", "on", []);
      const now = await grooves(page);
      ok("and the one they made is on it, as it was cut", now.length > before.length && now.join() === cut.join(), `${before.length} lines before, ${cut.length} cut, ${now.length} on Today, ${now.filter((d) => !cut.includes(d)).length} of them other ones`);
    },
  },
  plain: {
    mic: true,
    run: async (page, { w }) => {
      const before = await grooves(page);
      await talk(page); await record(page);
      const seen = await onTo(page, "stripe", w);
      ok("after an ordinary one there is no page about its record", !seen.includes("groove"), seen.join(", "));
      const had = await hasBooth(page), from = await bright(page);
      await hold(page); await page.locator("[data-results] .shelf .key").first().click(); await there(page, "/");
      const lights = await filmed(page, THERE_MS);
      await letGo(page); await sleep(900);
      if (had) onePanel("the days in a row to Today", [from, ...lights], await bright(page));
      await sleep(2500);
      const now = await grooves(page);
      ok("it is on the one on Today", now.length > before.length, `${before.length} lines before, ${now.length} now`);
      await whole(page, "/");
    },
  },
  guest: {
    mic: true, life: 0, guest: true,
    run: async (page, { w }) => {
      await talk(page); await record(page);
      const seen = await onTo(page, "name", w);
      ok("their name on it comes last, and no other page about a record before it", seen.at(-1) === "name" && !seen.includes("groove"), seen.join(", "));
      await hold(page); await press(page, '[data-results] .key:has-text("Later")');
      const how = await crossed(page, "/"); ok("Later is one move too", how === "on", `${how || "a plain change of page"}`);
      /* the one with their name on it goes from over Today's, and until it has gone they are in one place */
      for (const ms of [0, 34, 67, 100]) {
        await at(page, ms);
        const [name, disc] = await page.evaluate(() => [".last-page [data-carries]", ".today .rc-disc"].map((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && [r.left, r.top, r.width, r.height]; }));
        ok(`${ms} ms: it is one record`, apart(name, disc) < 1.5, `${JSON.stringify(name)} over ${JSON.stringify(disc)}`);
      }
      await letGo(page); await sleep(1500); await whole(page, "/");
    },
  },
  steps: {
    mic: true, wins: true,
    run: async (page, { w }) => {
      await talk(page); await record(page);
      const seen = [];
      for (let i = 0; i < 6; i++) {
        const was = await step(page);
        seen.push(was);
        await sleep(600); await page.mouse.click(w / 2, 14);
        await page.waitForFunction(() => { const k = document.querySelector("[data-results] .shelf .key"); return k && k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 25_000 }); await sleep(900);
        if (was === "groove") {
          const seen = await page.evaluate(() => [...document.querySelectorAll('[data-results] [data-him="down"] .demos')].reduce((n, him) => { const r = him.getBoundingClientRect(); for (const x of [0.3, 0.5, 0.7]) for (const y of [0.15, 0.4, 0.7]) if (him.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y))) n++; return n; }, 0));
          ok("behind their record there is none of him to be seen", seen === 0, `${seen} of nine places on him`);
          break;
        }
        const n = await page.locator("[data-results] .shelf .key").evaluateAll((ks) => Math.max(0, ks.findIndex((k) => /^(Done for|Not now|Later|Skip)/.test(k.innerText.trim()))));
        const had = await hasHim(page);
        await film(page); await page.locator("[data-results] .shelf .key").nth(n).click();
        await stayed(page, was, "key"); if (had && await hasHim(page)) await stayed(page, was, "him");
      }
      ok("a day's recording, all of it", ["score", "heard", "stripe", "groove"].every((x) => seen.includes(x)), seen.join(", "));
    },
  },
  booth: {
    mic: true, wins: true, waits: 2200,
    run: async (page, { w }) => {
      await talk(page);
      await page.waitForSelector("[data-record=start]", { timeout: 40_000 });
      for (let i = 0; i < 9 && !(await page.$("[data-record=stop]")); i++) { await page.evaluate(() => document.querySelector("[data-record=start]")?.click()); await sleep(900); }
      await sleep(2600);
      await page.evaluate(() => document.querySelector("[data-record=stop]").click());
      await page.waitForSelector(".wait-booth", { timeout: 40_000 }); await sleep(900);
      const wait = await bright(page);
      await holdHere(page); await page.waitForSelector("[data-results]", { timeout: 40_000 });
      const comes = await filmed(page, THERE_MS);
      await letGoHere(page); await sleep(300);
      onePanel("the wait to the score", [wait, ...comes], await bright(page));
      const seen = [];
      for (let i = 0; i < 6; i++) {
        const was = await step(page);
        seen.push(was);
        await sleep(600); await page.mouse.click(w / 2, 14);
        await page.waitForFunction(() => { const k = document.querySelector("[data-results] .shelf .key"); return k && k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 25_000 }); await sleep(900);
        if (was === "groove") break;
        const n = await page.locator("[data-results] .shelf .key").evaluateAll((ks) => Math.max(0, ks.findIndex((k) => /^(Done for|Not now|Later|Skip)/.test(k.innerText.trim()))));
        const had = await hasBooth(page), from = await bright(page);
        await holdHere(page); await page.locator("[data-results] .shelf .key").nth(n).click();
        const lights = await filmed(page, THERE_MS + 120);
        await letGoHere(page); await sleep(700);
        ok(`${was}: it stands in a booth, and so does what comes after it`, had && await hasBooth(page), await step(page));
        onePanel(`${was} to ${await step(page)}`, [from, ...lights], await bright(page));
      }
      /* and out of the last of them to say it again, on the same page: the recorder's is that one too, and its key is whole from the first frame */
      const again = page.locator("[data-results] .shelf .key").filter({ hasText: /again/i }), last = await bright(page);
      await holdHere(page); await again.first().click();
      const back = await filmed(page, 117), key = (await drawn(page)).key;
      for (let t = 117 + FRAME; t <= THERE_MS + 120; t += FRAME) { await at(page, t); back.push(await bright(page)); }
      await letGoHere(page); await sleep(900);
      ok("the recorder again: its key is there, whole, as it is", key.length === 1 && key[0].o > 0.88 && apart(key[0].box, (await drawn(page)).key[0]?.box) < 18, JSON.stringify([key, (await drawn(page)).key]));
      onePanel("the last of them to the recorder again", [last, ...back], await bright(page));
      ok("a day's recording, all of it", ["score", "heard", "stripe", "groove"].every((x) => seen.includes(x)), seen.join(", "));
    },
  },
  boss: {
    path: "/games", ready: 'a[href="/boss"]',
    run: async (page) => {
      const HIM = { him: ".boss-him .demos, .boss-room .demos" };
      /* the page he goes to, built: it is the move that is looked at, and not how long this server takes over a page */
      await fetch(`${BASE}/boss`).then((r) => r.text()).catch(() => {});
      await film(page, HIM); await page.locator('a[href="/boss"]').first().click(); await stayed(page, "/games", "him");
      await sleep(900);
      await film(page, HIM); await page.locator(".flow-bar button, .flow-bar a").first().click(); await stayed(page, "/boss", "him");
      /* and he is one of him, behind his key and holding on to it */
      await sleep(500);
      const is = await page.evaluate(() => { const [him, key, paw] = [".boss-him .demos", ".boss-face", ".boss-paw"].map((s) => document.querySelector(s)), k = key.getBoundingClientRect(); return { one: document.querySelectorAll(".boss-him .demos").length, over: him.contains(document.elementFromPoint(k.right - 70, k.top + 8)), paw: Number(getComputedStyle(paw).opacity) }; });
      ok("back on it: one of him, behind it, and his paw on it", is.one === 1 && !is.over && is.paw === 1, JSON.stringify(is));
    },
  },
  cover: { path: "/games", ready: ".pk[data-cover]:not([aria-disabled])", run: async (page, { w, h }) => { const card = ".pk[data-cover]:not([aria-disabled])"; await intoRoom(page, { w, h, card, to: "/rep" }); await outOfRoom(page, { w, h, card }); } },
  /* Hostile Q&A has a room of its own, on a page of its own (components/hostile/Room.tsx) */
  lamp: {
    path: "/games", ready: 'a.pk[href="/hostile"]',
    run: async (page, { w, h }) => {
      await intoRoom(page, { w, h, card: 'a.pk[href="/hostile"]', to: "/hostile" });
      await sleep(900);
      /* it is let down, and only then is it lit; and the page is all there under it */
      const is = await page.evaluate(() => { const o = (s) => { const e = document.querySelector(s); return e ? Number(getComputedStyle(e).opacity) : null; }; const r = (s) => document.querySelector(s)?.getBoundingClientRect(); const [ledge, him, keys] = [r(".hq-front"), r(".hq-him"), r(".hq-pair .key")]; return { lit: !!document.querySelector('.hq-lamp[data-part="light"][data-on]') && o('.hq-lamp[data-part="light"] > svg') === 1, him: him.top < ledge.top && him.bottom > ledge.top, keys: keys.top > ledge.top }; });
      ok("and then the lamp is on him, behind the ledge, with the two keys on the front of it", is.lit && is.him && is.keys, JSON.stringify(is));
      await outOfRoom(page, { w, h, card: 'a.pk[href="/hostile"]' });
    },
  },
  reads: {
    path: "/boss", ready: "main .shelf .key:not([aria-disabled])",
    run: async (page) => {
      await page.locator("main .shelf .key:not([aria-disabled])").click();
      await page.waitForSelector(".boss-reads > .key:not([aria-disabled])", { timeout: 40_000 }); await sleep(1200);
      /* he stays on the reading, or is already gone where there was no room: the recorder has none of him */
      await hold(page); await through(page, await press(page, ".boss-reads > .key"), "/rep", "first");
    },
  },
  hostile: {
    mic: true, path: "/hostile", ready: 'main [data-pair="a"]',
    run: async (page, { context }) => {
      const RECORD = 'main button[data-record="start"]:not([aria-disabled])', STOP = 'main button[data-record="stop"]', NEXT = '[data-verdict][data-told] > .key:not([aria-disabled="true"])';
      const HIM = { him: ".flow .demos" }, SCREENS = ["[data-verdict]", ".hq"];
      await round(context);
      await page.locator('main [data-pair="a"]').click();
      for (let i = 0; i < 3; i++) { await page.waitForSelector(RECORD, { timeout: 40_000 }); await sleep(900); await page.click(RECORD); await page.waitForSelector(STOP, { timeout: 40_000 }); await sleep(3300); await page.click(STOP); }
      await page.waitForSelector("[data-verdict]", { timeout: 40_000 });
      await page.waitForSelector(NEXT, { timeout: 40_000 }); await sleep(1500);
      await film(page, HIM, SCREENS); await page.click(NEXT); await comesUp(page, "[data-verdict]");
    },
  },
  first: {
    ...LAST,
    run: async (page, { w }) => {
      await toLast(page);
      const place = await page.getAttribute(".walk-him", "data-place");
      /* on a computer he stands beside them, whole, in the booth at the left. The first run is wider than the recorder there, and it is a page like any other */
      if (w >= 900) return ok("he stands beside the two topics", place === "beside", place);
      /* on a phone he stands on the key, at its right, beside what there is to know before anybody talks (app/look/front.css) */
      const on = await page.evaluate(() => { const him = document.querySelector(".walk-him .demos").getBoundingClientRect(), key = document.querySelector(".flow .shelf > .key").getBoundingClientRect(); return { seen: Number(getComputedStyle(document.querySelector(".walk-him")).opacity), wide: Math.round(him.width), feet: Math.round(him.bottom - him.width * 0.0476 - key.top), right: Math.round(key.right - him.right) }; });
      ok("he stands on the key, at its right", place === "key" && on.seen === 1 && on.wide >= 110 && Math.abs(on.feet) <= 3 && Math.abs(on.right) <= 8, `${place} ${JSON.stringify(on)}`);
      await hold(page); await through(page, await press(page, ".flow .shelf .key"), "/rep", "first");
    },
  },
  browser: { run: async (page) => { await talk(page); await watched(page, "/"); await page.goBack(); const is = await arrived(page); ok("nothing moves", !is.crossing && !is.push && is.opacity === "1", JSON.stringify(is)); await sleep(700); await whole(page, "/"); } },
  twice: {
    run: async (page) => {
      for (const gap of [0, 120, 240]) {
        const n = await page.evaluate(() => history.length), at = `${gap} ms apart`;
        await two(page, DISC, gap); await sleep(2000); await whole(page, "/rep", at);
        ok(`${at}: one recorder`, (await page.evaluate(() => history.length)) <= n + 1, `${(await page.evaluate(() => history.length)) - n} pages on`);
        ok(`${at}: and nobody is recording`, !(await page.$("[data-record=stop]")));
        await two(page, CROSS, gap); await sleep(2000); await whole(page, "/", at);
        const sheet = await page.evaluate(() => document.querySelector("[role=dialog]")?.getAttribute("aria-label") ?? null);
        ok(`${at}: and nothing on Today was pressed`, !sheet, `“${sheet}” is open`);
        if (sheet || new URL(page.url()).pathname !== "/") { await page.goto(`${BASE}/`); await page.waitForSelector(DISC, { timeout: 40_000 }); await sleep(1700); }
      }
      /* and so is any other key at the foot of a page without tabs, on its way to one that has them */
      await page.goto(`${BASE}/no-such-page`); await page.waitForSelector("main .key", { timeout: 40_000 }); await sleep(1700);
      await two(page, "main .key", 180); await sleep(2200);
      const is = await page.evaluate(() => ({ path: location.pathname, open: document.querySelector("[role=dialog]")?.getAttribute("aria-label") ?? null }));
      ok("home from a page that is not there, 180 ms apart: it is Today, and nothing on it was pressed", is.path === "/" && !is.open, JSON.stringify(is));
    },
  },
  enter: {
    ...LAST,
    run: async (page) => {
      await toLast(page);
      const n = await page.evaluate(() => history.length);
      await page.locator(".flow .shelf .key").first().focus(); await page.keyboard.press("Enter"); await page.keyboard.press("Enter");
      await there(page, "/rep"); await sleep(1500); await whole(page, "/rep");
      ok("one recorder", (await page.evaluate(() => history.length)) === n + 1, `${(await page.evaluate(() => history.length)) - n} pages on`);
    },
  },
  middle: {
    run: async (page) => {
      await hold(page); await press(page, DISC); await crossed(page, "/rep"); await at(page, 130); await letGo(page);
      await page.goBack(); await there(page, "/"); await sleep(1400); await whole(page, "/");
      /* and Talk still opens it */
      await talk(page); await whole(page, "/rep");
    },
  },
  slow: {
    held: true,
    run: async (page, { answers }) => {
      await hold(page); const was = await press(page, DISC); answers(1700); await sleep(700);
      const is = await drawn(page);
      ok("the key stays down until it is there", is.path === "/" && apart(is.key[0]?.box, was.key[0]?.box) < 0.5, JSON.stringify([is.path, was.key, is.key]));
      await through(page, was, "/rep", "in");
    },
  },
  late: { held: true, run: async (page, { answers }) => { await hold(page); await press(page, DISC); answers(8600); ok("it is a new page", (await crossed(page, "/rep")) === false); await letGo(page).catch(() => {}); await sleep(900); await whole(page, "/rep"); } },
  still: {
    reduce: true,
    run: async (page) => {
      for (const [sel, path] of [[DISC, "/rep"], [CROSS, "/"]]) { await watched(page, path); await page.locator(sel).first().click(); const is = await arrived(page); ok(`${path}: at once`, !is.crossing && !is.push && is.opacity === "1", JSON.stringify(is)); await sleep(900); await whole(page, path); }
    },
  },
  cold: {
    path: "/rep", ready: "[data-record=start]", late: 3000,
    run: async (page) => {
      await watched(page, "/"); await page.locator(CROSS).first().click();
      const is = await arrived(page); ok("no push, and the recorder goes from over it", !is.push && is.over && is.opacity === "1", JSON.stringify(is));
      await sleep(260);
      const shapes = await page.evaluate(() => { const r = document.querySelector(".today .rc-unread"); return { there: !!r, seen: r ? Number(getComputedStyle(r).opacity) : 0 }; });
      ok("onto Today's shapes, which waited for nothing", shapes.there && shapes.seen > 0.2, JSON.stringify(shapes));
      await page.waitForSelector(DISC, { timeout: 20_000 }); await sleep(900); await whole(page, "/");
    },
  },
};

const wanted = argv.length ? Object.keys(CASES).filter((n) => argv.includes(n)) : Object.keys(CASES).filter((n) => !WEBKIT || !CASES[n].mic);
if (!wanted.length) { console.log(`Nothing called ${argv.join(", ")}. There is ${Object.keys(CASES).join(" ")}`); process.exit(1); }

/** The pages it goes to, built, so that what is looked at is the move and not a dev server at work. In a phone of its own: a second page in the same one is somebody whose app has crashed. */
async function built(paths) {
  const { context, page } = await phone(await alive(), { scale: 1, mic: !WEBKIT });
  for (const p of paths) await page.goto(`${BASE}${p}`, { waitUntil: "domcontentloaded", timeout: 60_000 }).then(() => page.waitForSelector(".flow", { timeout: 40_000 })).catch(() => {});
  await context.close();
}

async function one(name, [w, h], theme) {
  const c = CASES[name];
  heard = [];
  F.repsMode.rows = F.lifeRows(c.life ?? 12); F.extraReps.length = 0; F.session.user.is_anonymous = !!c.guest;
  const { context, page, said } = await phone(await alive(), { w, h, theme, scale: 1, reduce: !!c.reduce, fresh: !!c.fresh, mic: !WEBKIT, ...(WEBKIT ? { ua: IPHONE } : null), set: { ...(LITE ? { "ethos.prefs": JSON.stringify({ theme, reducedMotion: false, liteGraphics: true, pose: "pose_speaking", skipIntros: true, haptics: false }) } : null), ...(c.set ?? {}) } });
  if (c.guest) await context.addInitScript(() => { if (!sessionStorage.getItem("asked")) { sessionStorage.setItem("asked", "1"); localStorage.removeItem("ethos.gates.rep1"); localStorage.removeItem("ethos.gates.streak"); } });
  let sent = false;
  /* the row is about what they were asked to talk about */
  const lesson = async () => { const q = new URL(page.url()).searchParams; return `lesson:${q.get("lesson")}:${q.get("q")}`; };
  await context.route("**/api/analyze", async (r) => {
    await sleep(c.waits ?? 400);
    /* one that wins something has a page about its record: here the badge for 800 */
    const body = { ...F.analyzeBody, repId: "rep-live", ...(c.wins ? { ethosIndex: 905 } : null) }, m = body.metrics;
    if (!sent) { sent = true; F.repsMode.rows = [...F.repsMode.rows, { ...F.reps.at(-1), id: "rep-live", client_id: null, lesson_id: await lesson(), created_at: new Date().toISOString(), duration_s: m.durationS, transcript: body.transcript, filler_count: m.fillerCount, fillers: m.fillers, pauses: m.pauses, stars: m.stars, ethos_index: body.ethosIndex, scorable: true, voice: null }]; }
    await r.fulfill(F.json(body));
  });
  let bad = null;
  try {
    await settle(context);
    if (c.late) await context.route("http://supabase.local/rest/v1/reps**", async (r) => { await sleep(c.late); await r.fallback(); });
    /* the recorder's page, held from before Today is open: a build has asked for it by the time anybody presses */
    let free; const answered = new Promise((r) => { free = r; });
    if (c.held) await context.route((u) => u.pathname === "/rep" && u.searchParams.has("_rsc"), async (r) => { await answered; await r.continue().catch(() => {}); });
    /* somebody else's edit is not sent to the page in the middle of a move */
    await context.routeWebSocket?.(/webpack-hmr/, () => {});
    await holdable(context);
    if (!(await wake(page, c.path ?? "/", said, c.ready ?? DISC))) throw new Error("the page never woke");
    await sleep(c.path ? 700 : 1700);
    await c.run(page, { w, h, context, answers: (ms) => setTimeout(free, ms) });
  } catch (e) { bad = e.message.split("\n")[0]; }
  const heardSaid = quietly(said);
  if (bad) ok(bad, false);
  if (heardSaid.length) ok("the page is quiet", false, heardSaid.slice(0, 2).join(" / "));
  await context.close().catch(() => {});
  /* a server that was building something is not the app */
  return bad || heardSaid.some((x) => BUSY.test(x));
}

await built(["/", "/rep?lesson=the-cold-open&q=1", ...(wanted.some((n) => CASES[n].path === "/welcome") ? ["/welcome"] : [])]);
for (const size of SIZES) for (const theme of THEMES) for (const name of wanted) {
  for (let go = 0; go < 3; go++) { if (!(await one(name, size, theme))) break; if (go < 2) { forgetChunks(); await sleep(3000); } }
  const wrong = heard.filter(([, pass]) => !pass);
  passed += heard.length - wrong.length; failed += wrong.length;
  console.log(`${wrong.length ? "FAIL" : "ok  "} ${name} ${size.join("x")} ${theme}${LITE ? " lite" : ""}${WEBKIT ? " webkit" : ""}: ${heard.length - wrong.length} of ${heard.length}`);
  for (const [what, , detail] of wrong) console.log(`       ${what}${detail ? `: ${String(detail).slice(0, 260)}` : ""}`);
}
await browser.close();
console.log(`${passed} held, ${failed} did not.`);
process.exit(failed ? 1 : 0);
