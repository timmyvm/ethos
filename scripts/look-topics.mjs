/**
 * Everything somebody is ever asked to talk about, on the screen they say it to: every day's
 * topic, the lessons' forty five practices and the games' questions, each with the one thing
 * to do under it and whatever else can come to stand there while they talk. One length hides
 * what another does, so all of them are drawn by the recorder's own part (components/rep/Minute.tsx
 * `Topic`) and sized by its own rule (lib/topic-lines.ts) in the page itself, at five widths, and
 * what is measured is what they leave of the page under them.
 *
 *   node scripts/look-topics.mjs                                    all of them
 *   node scripts/look-topics.mjs lessons --size 320x568 --theme dark --dir /tmp/x      and the longest of each, photographed
 *
 * It fails when words run off the side or are more than three lines, or four on a computer (--size 1280x800); when they leave the booth no
 * room for a clock of 48 or for bars of 40, or a game's room none for what stands in it; when Record
 * is off the phone or the page scrolls; and when a line that comes while they talk is taller than the
 * room kept for it, which would move all of it under them. And it holds the recorder's own page
 * against what it draws, so that what is measured here is what is there.
 *
 * Today shows a day's topics too, and shrinks a long one (scripts/check-today.mjs, "still");
 * the boss's are `node scripts/look-games.mjs fit`, and Hostile Q&A's longest claim is
 * `node scripts/look-hostile.mjs side-long`.
 */
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";
import { resetPlan } from "./look-fixtures.mjs";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv.splice(i, 2)[1]; };
const DIR = flag("dir", "").replace(/([^/])$/, "$1/");
const SIZES = flag("size", "320x568,360x640,375x667,393x852,440x956").split(",").map((s) => s.split("x").map(Number));
const THEME = flag("theme", "light");
if (DIR) mkdirSync(DIR, { recursive: true });

/* ---- what the recorder would say, said and drawn by the recorder's own code ---- */
const root = fileURLToPath(new URL("..", import.meta.url));
const { build } = await import("esbuild");
const bundle = async (contents, how) => (await build({ stdin: { contents, resolveDir: root, loader: "tsx" }, bundle: true, write: false, jsx: "automatic", platform: "browser", define: { "process.env.NODE_ENV": '"production"' }, loader: { ".css": "empty" }, external: ["@capacitor/*"], logLevel: "error", ...how })).outputFiles[0].text;
const A = await import(`data:text/javascript;base64,${Buffer.from(await bundle(`
  import { createElement } from "react";
  import { renderToStaticMarkup } from "react-dom/server.browser";
  import { Topic } from "./components/rep/Minute";
  export { TOPICS } from "./lib/topics"; export { LESSONS } from "./content/lessons"; export { GAMES } from "./lib/games";
  export { resolveRepConfig } from "./lib/rep-config"; export { askOf, goalOf, liveSays, newsBefore, tipRooms } from "./lib/rep-screen"; export { liveTipsFor } from "./lib/live-tips";
  export const drawn = (words, props) => renderToStaticMarkup(createElement(Topic, props, words));
`, { format: "esm" })).toString("base64")}`);
const FIT = await bundle('export { fitTopic } from "./lib/topic-lines";', { format: "iife", globalName: "__topics" });

/** One of them, as app/rep/page.tsx hands it to its `Topic`: what stands there before they talk and while they do, and each line that can come. `spent` is somebody who has had the day's scores, who is told so there: the most there can be. */
const said = (name, input, spent = true) => {
  const config = A.resolveRepConfig({ premium: true, pool: "all", ...input }), ask = A.askOf(config), goal = A.goalOf(config, null), cap = config.maxSeconds, game = A.GAMES.find((g) => g.id === input.game);
  const rest = ask.also || ask.tip, news = spent ? A.newsBefore({ left: 0, game: !!game, boss: false }) : null;
  const before = config.revealOnRecord ? "The question comes when you press Talk" : ask.topic, during = config.hidePrompt ? "From memory now" : ask.topic;
  const comes = game ? [] : A.liveTipsFor({ tips: config.tips }).filter((t) => !t.video).map((t) => A.liveSays({ seconds: 0, goal, cap, tip: t.text, line: ask.tip }));
  const stands = [{ topic: before, tips: [rest, ...(news ? [news] : [])] }, { topic: during, tips: game ? [rest] : [...A.tipRooms(ask.tip, goal, cap), ...comes] }];
  const cutRoom = config.cutIns.length ? game?.cutInLines : undefined;
  /* while they talk: the thing to do, each tactic at its moment, that they are there, and that it is about to stop */
  const live = game ? [] : [...new Set([ask.tip, ...comes, ...[goal, cap - 1].map((seconds) => A.liveSays({ seconds, goal, cap, line: ask.tip }))])];
  /* the question itself is the longest thing that will be said to them, also where it is kept back until they press */
  return { name, words: ask.topic, html: A.drawn(before, { tip: rest, stands, cutRoom }), live: live.map((tip) => ({ tip, html: A.drawn(during, { tip, stands, cutRoom, held: true }) })) };
};
const ALL = {
  topics: { at: "/rep?topic=t12", own: ["t12", { topic: "t12" }], list: A.TOPICS.map((t) => said(t.id, { topic: t.id })) },
  lessons: { at: "/rep?lesson=the-landing&q=1", own: ["the-landing 1", { lesson: "the-landing", q: "1" }], list: A.LESSONS.flatMap((l) => l.practices.map((_, i) => said(`${l.id} ${i + 1}`, { lesson: l.id, q: String(i + 1) }))) },
  games: { at: "/rep?game=qa&q=qa2", own: ["qa 1 qa2", { game: "qa", q: "qa2", level: 1 }], list: A.GAMES.flatMap((g) => g.levels.flatMap((l) => g.questions.map((q) => said(`${g.id} ${l.n} ${q.id}`, { game: g.id, q: q.id, level: l.n })))) },
};

/** In the page: each of them in the recorder's own place for it, and what that leaves. How tall the words are is all that what is under them goes by, so the rest of the page is looked at once for each height there is, with the one of them that has the most to say. */
const measure = async ({ own, list }) => {
  const place = document.querySelector(".says-top").parentElement, box = (el) => el.getBoundingClientRect();
  /* a room is laid out again once the words over it have another height, which is a frame or two later, or more on a busy machine: until nothing under them has moved for eight frames */
  const rests = async () => { const under = () => [...document.querySelectorAll("main :is(.rec-booth, .clock, .stage-line, .game-set, .set > *, .rec)")].map((e) => { const r = box(e); return `${Math.round(r.top)} ${Math.round(r.height)}`; }).join(); for (let was = "", same = 0, n = 0; same < 8 && n < 240; n++) { await new Promise((r) => requestAnimationFrame(r)); const is = under(); same = is === was ? same + 1 : 0; was = is; } };
  const tall = Math.round(box(place).height);
  const put = (html) => { const t = document.createElement("template"); t.innerHTML = html; place.replaceChildren(...t.content.firstElementChild.childNodes); const says = place.querySelector(".says-top"); window.__topics.fitTopic(says, says.querySelector("[data-longest]")); return says; };
  const lines = (el) => { const range = document.createRange(); range.selectNodeContents(el); return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size; };
  const off = (says) => [...says.querySelectorAll(".topic, .tip")].some((el) => el.scrollWidth > el.clientWidth + 1);
  put(own);
  /* the page keeps its own words' height while it is pressed and no other time, so by itself it is as tall as these are */
  const page = { was: tall, is: Math.round(box(place).height) };
  const out = list.map((x) => {
    const says = put(x.html), h = Math.round(box(place).height), wrong = off(says) ? ["runs off the side"] : [], longest = says.querySelector("[data-longest]"), n = lines(longest);
    if (n > (Number(getComputedStyle(longest).getPropertyValue("--lines")) || 3)) wrong.push(`${n} lines`);
    /* what is seen and the room kept for it are one over the other, each as tall as the taller: so the place is measured with the line in it, and with the room alone */
    for (const { tip, html } of x.live) { const now = put(html), over = off(now), all = box(now).height; now.lastElementChild.style.display = "none"; const more = Math.round(all - box(now).height); if (over) wrong.push(`“${tip}” runs off the side`); if (more > 0) wrong.push(`“${tip}” is ${more}px taller than the room for it`); }
    return { name: x.name, words: x.words, html: x.html, lines: n, h, wrong };
  });
  for (const h of new Set(out.map((x) => x.h))) {
    const same = out.filter((x) => x.h === h), most = same.reduce((a, b) => (b.words.length > a.words.length ? b : a)), wrong = [];
    put(most.html); await rests();
    const booth = document.querySelector("main .rec-booth"), rec = box(document.querySelector("main .rec")), under = box(place).bottom;
    let clock = null, bars = null, room;
    if (booth) {
      const el = booth.querySelector(".clock"), row = booth.querySelector(".stage-line");
      clock = Math.round(parseFloat(getComputedStyle(el).fontSize)); bars = Math.round(box(row).height); room = Math.round(box(booth).top - under);
      /* on a computer it is beside them, and then they have the page's whole height */
      if (box(booth).left < box(place).right ? room < 4 : under > innerHeight - 24) wrong.push(`the booth is ${room} under the words`);
      if (clock < 48) wrong.push(`the clock is ${clock}px`);
      if (bars < 40) wrong.push(`the bars have ${bars}px`);
      if (box(el).bottom > box(row).top + box(row).height / 2) wrong.push("the clock is on the row");
    } else {
      /* a game's room: what stands in it is clear of the words over it, and there is some of it to see */
      const words = [...place.querySelectorAll(".topic > .keeps > span:not(.invisible), .says-top > :last-child .tip")].flatMap((e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; });
      const things = [...document.querySelectorAll("main .set :is(.door-frame, .panel-clock, .set-figure)")].filter((e) => getComputedStyle(e).opacity !== "0").map(box);
      room = Math.round(Math.min(...things.map((t) => t.top)) - under);
      if (things.some((t) => words.some((r) => r.right > t.left + 2 && r.left < t.right - 2 && r.bottom - r.height * 0.18 > t.top + 1 && r.top < t.bottom - 1))) wrong.push("what stands in the room is in the words");
      if (box(document.querySelector("main .game-set")).height < 96) wrong.push(`the room has ${Math.round(box(document.querySelector("main .game-set")).height)}px for what stands in it`);
    }
    if (rec.bottom > innerHeight) wrong.push("Record is off the phone");
    if (document.documentElement.scrollHeight > innerHeight + 1) wrong.push("the page scrolls");
    for (const x of same) { x.wrong.push(...wrong); Object.assign(x, { clock, bars, room }); }
  }
  return { page, out };
};

/* `fit` is all it ever does, and may be said (lib/topics.test.ts) */
const asked = argv.filter((a) => a !== "fit"), kinds = Object.keys(ALL).filter((k) => !asked.length || asked.some((a) => k.startsWith(a)));
if (!kinds.length) { console.log(`nothing by that name: ${Object.keys(ALL).join(", ")}`); process.exit(1); }
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0;
for (const [w, h] of SIZES) for (const kind of kinds) {
  const { at, own, list } = ALL[kind];
  const { context, page, said: threw } = await phone(browser, { w, h, theme: THEME, reduce: true, desk: w >= 900 });
  resetPlan("code");
  if (!(await wake(page, at, threw, 'main button[data-record="start"]:not([aria-disabled])'))) { bad++; console.log(`✗ ${w}x${h} ${kind}: the recorder never woke`); await context.close(); continue; }
  await sleep(700);
  await page.addScriptTag({ content: FIT });
  /* less motion makes every change a transition of 1ms, and here they are changed and measured in one breath */
  await page.addStyleTag({ content: ":root .says-top.says-top.says-top, :root .says-top.says-top.says-top * { transition: none !important; }" });
  const { page: its, out: all } = await page.evaluate(measure, { own: said(...own, false).html, list });
  const wrong = all.filter((x) => x.wrong.length), most = Math.max(...all.map((x) => x.lines)), least = (k) => Math.min(...all.map((x) => x[k]));
  const other = Math.abs(its.was - its.is) > 1;
  if (wrong.length || other || !all.length) bad++;
  console.log(`${wrong.length || other || !all.length ? "✗" : "✓"} ${w}x${h} ${kind}: ${all.length}, ${[1, 2, 3, 4, 5, 6].map((n) => [all.filter((x) => x.lines === n).length, n]).filter(([k]) => k).map(([k, n]) => `${k} on ${n} line${n > 1 ? "s" : ""}`).join(", ")}, ${kind === "games" ? `${least("room")}px or more over what stands in the room` : `the clock ${least("clock")}px or more, and the bars ${least("bars")}px`}`);
  if (other) console.log(`    the recorder's own words are ${its.was}px tall for ${own[0]} and ${its.is}px here: what stands over the booth is not what this draws any more (app/rep/page.tsx, \`before\` and \`during\`)`);
  for (const x of wrong.slice(0, 8)) console.log(`    ${x.name}: ${[...new Set(x.wrong)].join("; ")}  “${x.words}”`);
  if (wrong.length > 8) console.log(`    and ${wrong.length - 8} more`);
  if (DIR) { const long = all.filter((x) => x.lines === most).reduce((a, b) => (b.h > a.h ? b : a)); await page.evaluate(measure, { own: long.html, list: [{ ...long, live: [] }] }); const file = `${DIR}topics-${kind}-${w}x${h}-${THEME}.png`; await page.screenshot({ path: file }); console.log(`    ${file}  (${long.name})`); }
  const broke = threw.filter((x) => x.startsWith("THREW")); if (broke.length) { bad++; console.log(`    ${broke[0]}`); }
  await context.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
