/**
 * Everything somebody is ever asked to talk about, on the screen they say it to: a day's 365
 * topics, the lessons' forty five practices and the games' questions, each with the one thing
 * to do under it and whatever else can come to stand there while they talk. One length hides
 * what another does, so all of them are set in the recorder's own title and in its own size
 * (components/rep/Minute.tsx), at five widths.
 *
 *   node scripts/look-topics.mjs                                    all of them
 *   node scripts/look-topics.mjs lessons --size 320x568 --theme dark --dir /tmp/x      and the longest of each, photographed
 *
 * It fails when words run off the side, when he is less than 10 under them or the clock less
 * than 24, when so many words leave no room for him or for a clock (they give way to them,
 * down to 64 tall and to 24), when Record is off the phone or the page scrolls, and when a
 * line that comes while they talk is taller than the room kept for it, which would move all
 * of it under them.
 *
 * Today shows a day's topics too, and shrinks a long one (scripts/check-today.mjs, "still");
 * the boss's are `node scripts/look-games.mjs fit`, and Hostile Q&A's longest claim is
 * `node scripts/look-hostile.mjs side-long`.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LAUNCH, open, phone, playwright, sleep } from "./phone.mjs";
import { resetPlan } from "./look-fixtures.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv.splice(i, 2)[1]; };
const DIR = flag("dir", "").replace(/([^/])$/, "$1/");
const SIZES = flag("size", "320x568,360x640,375x667,393x852,440x956").split(",").map((s) => s.split("x").map(Number));
const THEME = flag("theme", "light");
if (DIR) mkdirSync(DIR, { recursive: true });

/* ---- what the recorder would say, said by the recorder's own code ---- */
const root = fileURLToPath(new URL("..", import.meta.url));
const { build } = await import("esbuild");
const built = await build({
  stdin: { contents: 'export { TOPICS } from "./lib/topics"; export { LESSONS } from "./content/lessons"; export { GAMES } from "./lib/games"; export { resolveRepConfig } from "./lib/rep-config"; export { askOf, goalOf, liveSays, tipRooms } from "./lib/rep-screen"; export { liveTipsFor } from "./lib/live-tips"; export { curly } from "./lib/typeset";', resolveDir: root, loader: "ts" },
  bundle: true, format: "esm", platform: "neutral", mainFields: ["module", "main"], write: false, external: ["@capacitor/*"], logLevel: "error",
});
const A = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString("base64")}`);
const said = (name, input) => {
  const config = A.resolveRepConfig({ premium: true, pool: "all", ...input }), ask = A.askOf(config), goal = A.goalOf(config, null), ready = ask.also || ask.tip;
  const live = [ask.tip, ...A.liveTipsFor({ game: input.game, tips: config.tips }).filter((t) => !t.video).map((t) => t.text), ...[goal, config.maxSeconds - 1].map((seconds) => A.liveSays({ seconds, goal, cap: config.maxSeconds, line: ask.tip }))];
  return { name, words: A.curly(ask.topic), long: ask.topic.length, ready: A.curly(ready), room: A.tipRooms(ready, goal, config.maxSeconds).map(A.curly), live: [...new Set(live)].map(A.curly) };
};
const ALL = {
  topics: { at: "/rep?topic=t12", list: A.TOPICS.map((t) => said(t.id, { topic: t.id })) },
  lessons: { at: "/rep?lesson=the-landing&q=1", list: A.LESSONS.flatMap((l) => l.practices.map((_, i) => said(`${l.id} ${i + 1}`, { lesson: l.id, q: String(i + 1) }))) },
  games: { at: "/rep?game=qa&q=qa2", list: A.GAMES.flatMap((g) => g.levels.flatMap((l) => g.questions.map((q) => said(`${g.id} ${l.n} ${q.id}`, { game: g.id, q: q.id, level: l.n })))) },
};
/** the lengths at which a topic steps down, read from where they are kept */
const STEPS = /topic\.length > (\d+) \? "s" : topic\.length > (\d+) \? "m"/.exec(readFileSync(`${root}components/rep/Minute.tsx`, "utf8"))?.slice(1).map(Number);
if (!STEPS) { console.log("FAIL  the recorder no longer says how long a topic is before it steps down (components/rep/Minute.tsx sizeOf)"); process.exit(1); }

/** One after another, in the page's own title and line, and what each does to what is under it: him, and the clock that is there while they talk. */
const measure = ({ list, steps }) => {
  const [kept, seen] = document.querySelector(".says-top").children, stage = document.querySelector("main .stage"), rec = document.querySelector("main .rec");
  const h1 = seen.querySelector("h1.topic"), tip = seen.querySelector(".tip"), its = kept.querySelector(".topic"), lines = kept.querySelector(".tip");
  const box = (el) => el.getBoundingClientRect();
  const clock = Object.assign(document.createElement("p"), { className: "clock", textContent: "0:00" }); clock.style.animation = "none"; stage.append(clock);
  const keeps = (el, all) => el.querySelector(".keeps").replaceChildren(...all.map((t) => Object.assign(document.createElement("span"), { textContent: t, className: "invisible" })));
  const out = list.map((x) => {
    for (const el of [h1, its]) { if (x.long > steps[0]) el.dataset.size = "s"; else if (x.long > steps[1]) el.dataset.size = "m"; else delete el.dataset.size; }
    keeps(its, [x.words]); keeps(lines, x.room); h1.querySelector(".keeps > span").textContent = x.words; tip.textContent = x.ready;
    const under = box(kept).bottom, him = box(stage.querySelector(".stage-him .d-up")), his = box(stage.querySelector(".stage-him .demos")).height, wrong = [];
    if (h1.scrollWidth > h1.clientWidth + 1 || tip.scrollWidth > tip.clientWidth + 1) wrong.push("runs off the side");
    const room = Math.round(him.top - under), over = Math.round(box(clock).top + (box(clock).height - parseFloat(getComputedStyle(clock).fontSize) * 0.72) / 2 - under);
    if (room < 10) wrong.push(`he is ${room} under the words`);
    if (over < 24) wrong.push(`the clock is ${over} under the words`);
    if (his < 64) wrong.push(`he is ${Math.round(his)} tall`);
    if (box(rec).bottom > innerHeight) wrong.push("Record is off the phone");
    if (document.documentElement.scrollHeight > innerHeight + 1) wrong.push("the page scrolls");
    const size = Math.round(parseFloat(getComputedStyle(clock).fontSize));
    if (size < 24) wrong.push(`the clock is ${size}px`);
    for (const line of x.live) { tip.textContent = line; const more = Math.round(box(seen).height - box(kept).height); if (more > 0) wrong.push(`“${line}” is ${more}px taller than the room for it`); }
    tip.textContent = x.ready;
    return { name: x.name, words: x.words, lines: Math.round(box(h1).height / parseFloat(getComputedStyle(h1).lineHeight)), room: Math.min(room, over), clock: size, wrong };
  });
  clock.remove();
  return out;
};

/* `fit` is all it ever does, and may be said (lib/topics.test.ts) */
const asked = argv.filter((a) => a !== "fit"), kinds = Object.keys(ALL).filter((k) => !asked.length || asked.some((a) => k.startsWith(a)));
if (!kinds.length) { console.log(`nothing by that name: ${Object.keys(ALL).join(", ")}`); process.exit(1); }
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0;
for (const [w, h] of SIZES) for (const kind of kinds) {
  const { at, list } = ALL[kind];
  const { context, page, said: threw } = await phone(browser, { w, h, theme: THEME });
  resetPlan("code");
  await open(page, at, threw);
  await page.waitForSelector('main button[data-record="start"]:not([aria-disabled])', { timeout: 25_000 });
  await sleep(700);
  const all = await page.evaluate(measure, { list, steps: STEPS });
  const wrong = all.filter((x) => x.wrong.length), most = Math.max(...all.map((x) => x.lines)), least = Math.min(...all.map((x) => x.room));
  if (wrong.length || !all.length) bad++;
  console.log(`${wrong.length || !all.length ? "✗" : "✓"} ${w}x${h} ${kind}: ${all.length}, ${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [all.filter((x) => x.lines === n).length, n]).filter(([k]) => k).map(([k, n]) => `${k} on ${n} line${n > 1 ? "s" : ""}`).join(", ")}, never less than ${least}px under the words, and the clock ${Math.min(...all.map((x) => x.clock))}px or more`);
  for (const x of wrong.slice(0, 8)) console.log(`    ${x.name}: ${[...new Set(x.wrong)].join("; ")}  “${x.words}”`);
  if (wrong.length > 8) console.log(`    and ${wrong.length - 8} more`);
  if (DIR) { const long = all.find((x) => x.lines === most && x.room === Math.min(...all.filter((y) => y.lines === most).map((y) => y.room))); await page.evaluate(measure, { list: [{ ...list.find((x) => x.name === long.name), live: [] }], steps: STEPS }); const file = `${DIR}topics-${kind}-${w}x${h}-${THEME}.png`; await page.screenshot({ path: file }); console.log(`    ${file}  (${long.name})`); }
  const broke = threw.filter((x) => x.startsWith("THREW")); if (broke.length) { bad++; console.log(`    ${broke[0]}`); }
  await context.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
