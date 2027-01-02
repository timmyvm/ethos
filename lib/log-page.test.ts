import { readFileSync } from "node:fs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { RepSpine } from "./client-data";
import { CUT } from "./groove";
import type { Said } from "./life";
import { lineScale, logCaption, logLine, logList } from "./log";

vi.mock("next/navigation", () => ({ usePathname: () => "/history", useRouter: () => ({ push: () => {}, prefetch: () => {} }) }));

const { LogTop } = await import("@/components/log/LogTop");
const { LogRow, mid } = await import("@/components/log/LogRow");
const { LogList } = await import("@/components/log/LogList");
const { LogEmpty, LogYet } = await import("@/components/log/LogEmpty");
const { LogCalendar, LogCalendarGhost } = await import("@/components/log/LogCalendar");
const { wentSays } = await import("@/components/log/GamesList");
const { Roll } = await import("@/components/log/Roll");
const { noteFor } = await import("@/components/log/notes");

const text = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ([,.])/g, "$1").trim();
/** What a number says that is on wheels: the one figure of each that is words. */
const rolled = (html: string) => html.replace(/<[^>]+>/g, "");
const row = (i: number, over: Partial<RepSpine> = {}): RepSpine => ({ id: `r${i}`, created_at: new Date(2026, 10, 1 + i, 18).toISOString(), lesson_id: "lesson:the-cold-open:1", stars: 1, ethos_index: 600 + i, mode: "daily", ...over });

/** The top of the Log: a score, and the line of it all. */
describe("the top of the Log", () => {
  const top = (n: readonly number[], over: Partial<ComponentProps<typeof LogTop>> = {}) => {
    const line = logLine(n.map((v, i) => row(i, { ethos_index: v })))!;
    return renderToStaticMarkup(createElement(LogTop, {
      number: String(line.last), caption: logCaption(line), back: `${line.last} now`,
      line: { bars: line.bars.map((b) => ({ id: b.r.id, h: b.h })), places: line.places, now: line.now, best: line.best },
      tell: (i: number) => ({ number: String(line.bars[i].n), when: "Mon 2 Nov, Pausing" }), ...over,
    }));
  };
  const number = (html: string) => rolled(html.slice(html.indexOf('class="log-wheels"') - 6).split("</button>")[0]);

  /* How far they have come is the number the Log is for, and it was 17px of green words in a sentence beside an empty corner (31 Dec, #989). */
  it("says their last score and what it is, and holds how far up they are as a figure of its own across from it", () => {
    const html = top([611, 690, 662]);
    expect(rolled(html.slice(html.indexOf('class="log-wheels"') - 6).split('<span class="log-up"')[0])).toBe("662");
    expect(html).toContain('<span class="log-up"><b class="fig">+51</b><span class="cap">since day\u00a01</span></span></button>');
    /* under it: what the number is, and then its day and what it was for, which is said nowhere else at rest */
    expect(text(html.slice(html.indexOf('<div class="log-said"'), html.indexOf('<div class="log-plot"')))).toBe("your last score, out of 1000 Mon 2 Nov, Pausing");
    /* and aloud it is one sentence, each part of it once */
    expect(html).toContain('aria-label="662, your last score, out of 1000, up 51 since day\u00a01, Mon 2 Nov, Pausing"');
  });

  it("has a place for each of them, and for the next one", () => {
    const places = (html: string) => html.match(/<i (?:data-best="" )?style="--h/g);
    expect(places(top([611, 690, 662]))).toHaveLength(7);
    expect(places(top(Array.from({ length: 12 }, (_, i) => 600 + i)))).toHaveLength(13);
  });

  /* It had no axis and no legend, and read as a flat grey comb (31 Dec, #989). It is an instrument now: in a booth, with a scale. */
  it("stands on a floor in its booth, has no numbers on its bars, and keeps a sideways thumb to itself", () => {
    const html = top([611, 690, 662]);
    expect(html).toMatch(/^<section data-look="log-top" class="log-top booth" data-dark=""/);
    expect(html).toContain('data-stands=""');
    expect(html).toContain('data-no-swipe=""');
    /* the line a thumb has is the bars and nothing else */
    const line = html.slice(html.indexOf('<div class="log-line"'));
    expect(text(line.slice(0, line.indexOf("</div></div>")))).toBe("");
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.log-line \{[^}]*touch-action: pan-y/);
  });

  it("is read against round scores and their usual one, with the first day and the last under it, and says once what its marks mean", () => {
    const n = [611, 690, 662], scale = lineScale(logLine(n.map((v, i) => row(i, { ethos_index: v })))!.bars, 662);
    const html = top(n, { scale, ends: ["1 Nov", "3 Nov"], meant: [{ mark: "usual", says: "your usual score", at: 662 }, { mark: "good", says: "up on the one before" }] });
    /* 650 would stand on their usual's own figure, so it is not drawn */
    expect(text(html.slice(html.indexOf('<div class="log-scale"')))).toBe("600 700 662 1 Nov 3 Nov your usual score, 662 up on the one before");
    expect(html).toMatch(/<i data-usual="" style="--at:0\.813"><b>662<\/b><\/i>/);
    expect(html).toMatch(/<span data-mark="usual">your usual score<span class="sr-only">, 662<\/span><\/span><span data-mark="good">up on the one before<\/span>/);
    /* and none of it is the slider's: that is still the bars alone */
    expect(html).toMatch(/<div class="log-scale" aria-hidden="true">/);
    /* while it is read there is room for all of it: the two days are dots where they will be, and no rule is drawn before there is a score to draw it at */
    const reading = renderToStaticMarkup(createElement(LogTop, { number: null, caption: null, line: null, tell: () => ({ number: "", when: "" }), scale, ends: ["1 Nov", "3 Nov"] }));
    expect(reading).toMatch(/<div class="log-ends" aria-hidden="true">(?:<span aria-hidden="true" class="block[^"]*"[^>]*><span class="skeleton[^"]*"[^>]*>[^<]*<\/span><\/span>){2}<\/div><p class="log-meant" aria-hidden="true"><\/p>/);
    expect(text(reading)).toBe("");
    expect(reading).not.toContain("log-scale");
  });

  /* While it loaded the booth was a black slab with no words, and the month dropped when the scores landed (31 Dec, #989; DESIGN.md, section 7). */
  it("says on the first frame what nobody had to be asked: what the number is, and what the dashes mean", () => {
    const reading = renderToStaticMarkup(createElement(LogTop, { look: "daily", number: null, caption: { is: "your last score, out of 1000", news: null }, line: null, meant: [{ mark: "usual", says: "your usual score" }], tell: () => ({ number: "", when: "" }) }));
    expect(text(reading)).toBe("your last score, out of 1000 your usual score");
    /* the number, its day and the two ends of the line are dots, each where it will be */
    expect(reading.match(/class="skeleton/g)).toHaveLength(4);
    expect(reading).not.toMatch(/<button|role="slider"|log-up/);
    /* and the three numbers under it are there at their size from the same frame */
    const sides = readFileSync("components/log/LogSides.tsx", "utf8");
    expect(sides).toContain("<LogSummary sum={null} quiet={quiet} now={now} />");
    expect(sides).toMatch(/caption: was\?\.caption \?\? READING, line: null, meant: READING_MEANT/);
  });

  /* All three judges: the colours looked as if they meant something, and nobody could say what. So each of its three means one thing, and it is said under the line. */
  it("is the booth's ink: at rest, at full strength for the one the number is about and gold for their best, and no colour of a skill or of a key anywhere in it", () => {
    const css = readFileSync("app/globals.css", "utf8");
    /* at rest it is the booth's shape ink, 3.3 to 1 on the panel: at --voice-2 it was 2.08 to 1, and twenty bars in twenty two read as switched off (31 Dec, #989) */
    expect(css).toMatch(/\.log-line \.line > i\[data-up\] \{ background: var\(--ink-3\); \}/);
    expect(css).toMatch(/\.log-line \.line > i\[data-up\]\[data-best\] \{ background: var\(--gold\); \}/);
    expect(css).toMatch(/\.log-line \.line > i\[data-this\]:not\(\[data-best\]\) \{ background: var\(--ink\) !important; \}/);
    /* in dark the gold was lost under the theme's own ink at rest: no theme has a say in it now, the booth does */
    expect(css).not.toMatch(/data-theme="dark"\] \.log-line \.line > i\[data-up\]/);
    expect(readFileSync("app/look/log.css", "utf8")).toMatch(/\.log-top \.log-line \.line > i\[data-up\]\[data-best\] \{ background: var\(--gold\); \}/);
    for (const f of ["components/log/LogTop.tsx", "components/log/LogSides.tsx", "components/log/LogCalendar.tsx"]) expect(readFileSync(f, "utf8")).not.toMatch(/var\(--(?:pink|blue|amber|teal|violet|go)\b/);
    /* Green is what went up, and a colour is never a speck beside grey (DESIGN.md, section 3): no bar of a score has a green cap, on the page or in the stylesheet. Nothing of a recording's colour is written into the page. */
    for (const f of ["components/log/LogTop.tsx", "app/look/log.css"]) expect(readFileSync(f, "utf8")).not.toMatch(/data-higher/);
    expect(top([611, 690, 662])).not.toContain("background:");
    /* it is one figure: how far up they are, and only where they are up */
    expect(readFileSync("app/look/log.css", "utf8")).toMatch(/\.log-up > \.fig \{[^}]*color: var\(--good-ink\)/);
    expect(top([611, 690, 662])).toContain('<b class="fig">+51</b>');
    for (const n of [[690, 684, 655], [640, 655, 640], [600, 640, 610], [604]]) expect(top(n), String(n)).not.toContain("log-up");
    /* their best is said in gold, once: where the last score is the best. Where it is not, the pane under the booth has it, and what stands here is the day */
    expect(top([611, 640, 690])).toContain('<p class="log-news" data-tone="gold">Your best</p>');
    expect(top([611, 640, 690])).toContain('<b class="fig">+79</b>');
    expect(top([690, 684, 655])).toContain('<p class="cap">your last score, out of 1000</p><p class="cap">Mon 2 Nov, Pausing</p>');
    expect(top([690, 684, 655])).not.toMatch(/[Yy]our best/);
  });

  it("is a slider to somebody who cannot see it, with a day and what it was for at every step", () => {
    const html = top([611, 690, 662], { said: "A bar for each of your 3 scores" });
    expect(html).toMatch(/role="slider"[^>]*aria-label="A bar for each of your 3 scores"[^>]*aria-valuemax="3"[^>]*aria-valuenow="3"[^>]*aria-valuetext="662, Mon 2 Nov, Pausing"/);
  });

  it("says the one that was chosen when they come back from it: its score, its day, what it was for, and where they are now", () => {
    const html = top([611, 690, 662], { chosen: "r1", tell: () => ({ number: "690", when: "Mon 2 Nov, Pausing", more: { says: "Your best", tone: "gold" } }) });
    expect(number(html)).toMatch(/^690.*662 now$/);
    /* the way back stands where how far up they are stood, and that is not said of one that is not the last */
    expect(html).not.toContain("log-up");
    expect(text(html)).toContain("Mon 2 Nov, Pausing Your best");
    expect(html).not.toContain("out of 1000");
    /* the list under it begins with that one, so there is no second way to it here */
    expect(html).not.toContain("href=");
  });

  it("does not offer the way back to now where they are at now", () => {
    expect(top([611, 690, 662], { chosen: "r2" })).not.toContain("log-now");
    /* a number that is about all of them is nobody's own */
    const bars = [0, 1, 2].map((i) => ({ id: `r${i}`, h: 1 }));
    expect(top([611, 690, 662], { chosen: "r2", line: { bars, places: 7, now: null, best: null } })).toContain("log-now");
  });

  it("says when one the free plan holds back was, and that it is safe", () => {
    const html = top([611, 690, 662], { chosen: "r0", tell: () => ({ number: "611", when: "Sun 1 Nov, Fillers", more: { says: "Kept safe" } }) });
    expect(text(html)).toContain("Sun 1 Nov, Fillers Kept safe");
    expect(html).not.toContain("href=");
  });

  it("is a row of dots, and says nothing, while it is read", () => {
    const html = renderToStaticMarkup(createElement(LogTop, { number: null, caption: null, line: null, tell: () => ({ number: "", when: "" }) }));
    expect(html).not.toContain("data-up");
    expect(html).not.toMatch(/role="slider"|<button/);
    expect(html.match(/<i style="--h/g)).toHaveLength(7);
  });
});

describe("a number that rolls", () => {
  it("is read off the page as itself, and nothing else of its wheels is", () => {
    for (const n of ["662", "7", "1000", "5.0s", "4 of 5", "0:45"]) expect(rolled(renderToStaticMarkup(createElement(Roll, { text: n })))).toBe(n);
  });
  it("keeps the last figure on the same wheel, whatever comes before it", () => {
    const wheels = (n: string) => renderToStaticMarkup(createElement(Roll, { text: n })).split('class="log-wheel"').slice(1);
    expect(wheels("662")).toHaveLength(6);
    expect(wheels("662").filter((w) => w.includes("data-shut"))).toHaveLength(3);
    expect(rolled(`<span class="log-wheel"${wheels("662")[5]}`)).toBe("2");
    expect(rolled(`<span class="log-wheel"${wheels("7")[5]}`)).toBe("7");
  });
});

describe("what the line sounds like", () => {
  it("is as high as the bar is tall, and in tune whatever they are", () => {
    const up = [1 / 3, 0.5, 0.7, 0.85, 1].map(noteFor);
    expect([...up].sort((a, b) => a - b)).toEqual(up);
    /* five notes to an octave: no two of them are a semitone apart */
    const all = [...new Set(Array.from({ length: 101 }, (_, i) => noteFor(1 / 3 + (i / 100) * (2 / 3))))].sort((a, b) => a - b);
    expect(all).toHaveLength(11);
    for (let i = 1; i < all.length; i++) expect(Math.round(12 * Math.log2(all[i] / all[i - 1]))).toBeGreaterThanOrEqual(2);
  });
});

const props = (rows: RepSpine[], over = {}) => ({ list: logList(rows, []), turn: "now", deep: true, said: new Map<string, Said>(), read: true, order: new Map(rows.map((r, i) => [r.id, i])), pool: undefined, now: new Date(2026, 11, 20, 9), best: null, beaten: new Set<string>(), landed: null, onOpen: () => {}, onMonth: () => {}, ...over });
const list = (rows: RepSpine[], over = {}) => renderToStaticMarkup(createElement(LogList, props(rows, over)));

describe("the list", () => {
  it("is every recording newest first, a month at a time, each a way to its own page", () => {
    const html = list(Array.from({ length: 45 }, (_, i) => row(i)));
    expect([...html.matchAll(/href="\/rep\/(r\d+)"/g)].map((m) => m[1])).toEqual(Array.from({ length: 45 }, (_, i) => `r${44 - i}`));
    expect([...html.matchAll(/<h3[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual(["December", "November"]);
  });

  it("names no month when there is only the one", () => {
    expect(list([row(0), row(3)])).not.toContain("<h3");
  });

  it("comes two screens at a time, and all of it for somebody on their way back to the middle", () => {
    const rows = Array.from({ length: 60 }, (_, i) => row(i % 28, { id: `r${i}` }));
    expect(list(rows).match(/href="\/rep\//g)).toHaveLength(60);
    expect(list(rows, { deep: false }).match(/href="\/rep\//g)!.length).toBeLessThan(40);
    expect(list(rows.slice(0, 20), { deep: false }).match(/href="\/rep\//g)).toHaveLength(20);
  });

  it("marks day one, says one is too short, and shows the stars of one made after the day's scores, and never a zero", () => {
    const html = list([row(0), row(1, { scorable: false, ethos_index: null }), row(2, { ethos_index: null, stars: 0 }), row(3, { ethos_index: null, stars: 2 })]);
    const labels = [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]).filter((l) => l.includes(", "));
    expect(labels).toHaveLength(4);
    expect(labels[0]).toMatch(/, 2 of 3 stars, no score$/);
    expect(labels[1]).toMatch(/, not scored$/);
    expect(labels[2]).toMatch(/, too short to score$/);
    expect(labels[3]).toMatch(/, Day 1, [^,]+, score 600$/);
    expect(html.match(/class="log-stars"/g)).toHaveLength(1);
    expect(text(html)).toMatch(/Day 1, [^,]+ 600$/);
    expect(html).not.toMatch(/log-n">0</);
  });

  it("writes the day after \"Day 1\" as the middle of a sentence, in the row and in its name", () => {
    const one = row(0);
    const at = new Date(one.created_at);
    const html = list([one], { now: at });
    expect(text(html)).toMatch(/Day 1, today 600$/);
    expect(html).toMatch(/aria-label="[^"]+, Day 1, today, score 600"/);
    expect(mid("Yesterday")).toBe("yesterday");
    expect(mid("Sat 28 Nov")).toBe("Sat 28 Nov");
  });

  it("starts with what was too short, and day one is the first with something in it", () => {
    const html = list([row(0, { scorable: false, ethos_index: null }), row(1)]);
    expect(html).toMatch(/data-rep="r1"[^>]*data-day-one="true"/);
    expect(html).not.toMatch(/data-rep="r0"[^>]*data-day-one/);
  });

  it("has day one, under a heading of its own, before the ones the free plan holds back", () => {
    const rows = Array.from({ length: 20 }, (_, i) => row(i));
    const held = logList(rows, [], new Date(rows[15].created_at).getTime());
    const html = renderToStaticMarkup(createElement(LogList, { ...props(rows), list: held, older: createElement("button", { "data-older": "" }, `${held.hidden} older`) }));
    expect(html.indexOf('data-rep="r15"')).toBeLessThan(html.indexOf(">Day 1</h3>"));
    expect(html.indexOf(">Day 1</h3>")).toBeLessThan(html.indexOf('data-rep="r0"'));
    expect(html.indexOf('data-rep="r0"')).toBeLessThan(html.indexOf("data-older"));
    expect(html).toContain("14 older");
    /* the heading has said it */
    expect(text(html.slice(html.indexOf('data-rep="r0"')))).not.toContain("Day 1");
  });

  it("cuts a boss they beat in gold, ticks it, and says so aloud", () => {
    const rows = [row(0), row(1, { lesson_id: "boss:crispr", mode: "boss" }), row(2, { lesson_id: "boss:crispr", mode: "boss" })];
    const said = new Map<string, Said>(rows.map((r) => [r.id, { ...r, duration_s: 60, fillers: [], pauses: [] }]));
    const html = list(rows, { said, beaten: new Set(["r2"]) });
    const rowOf = (id: string) => html.slice(html.indexOf(`data-rep="${id}"`)).split("</a>")[0];
    expect(rowOf("r2")).toContain('stroke="var(--ink)"');
    expect(rowOf("r1")).toContain('class="log-mark"');
    expect(html).toMatch(/aria-label="CRISPR, [^"]+, the boss, score 602, beaten"/);
    /* and it is the only kind of row that says what it was made for: every other one is a day's talking */
    expect(text(html).match(/the boss/g)).toHaveLength(2);
  });

  it("draws no groove for one that is far away", () => {
    const rows = Array.from({ length: 60 }, (_, i) => row(i));
    const said = new Map<string, Said>(rows.map((r) => [r.id, { ...r, duration_s: 60, fillers: [], pauses: [] }]));
    const html = list(rows, { said });
    expect(html.match(/href="\/rep\//g)).toHaveLength(60);
    expect(html.match(/class="log-mark"/g)).toHaveLength(60);
  });
});

describe("a row", () => {
  const one = (over = {}) => renderToStaticMarkup(createElement(LogRow, { id: "a", href: "/rep/a", title: "A rule you live by", under: "Yesterday", proud: "your best", number: "690", best: true, of: null, label: "A rule you live by, Yesterday, score 690, your best", ...over }));
  it("is flat, has no lip, and says all of itself once to a screen reader", () => {
    const html = one();
    expect(html).toMatch(/^<a [^>]*class="go-row log-row"/);
    expect(html).toContain('aria-label="A rule you live by, Yesterday, score 690, your best"');
    expect(text(html)).toBe("A rule you live by Yesterday, your best 690");
    expect(html).not.toMatch(/class="[^"]*\bkey\b/);
  });
  it("has a gold label for the best, a tick for a game that was won, and paper for the rest", () => {
    expect(one()).toContain('stroke="#d9a400"');
    expect(one({ best: false, won: true })).toContain('stroke="var(--ink)"');
    expect(one({ best: false })).toContain('fill="var(--well)"');
  });
  it("of a game is half out of that game's sleeve, says which it was and how it went, and that it was won", () => {
    const html = one({ title: "Zoos should exist", went: "Hostile Q&A, held your ground", number: "74", best: false, won: true, proud: null, sleeve: createElement("i", { "data-cover": "" }) });
    expect(html).toMatch(/class="log-sleeve"><span class="log-mark"[^>]*>[^]*<span class="log-cover"><i data-cover="">/);
    expect(text(html)).toBe("Zoos should exist Hostile Q&amp;A, held your ground Yesterday 74 Won");
    expect(text(one({ went: "Interrupted, talked over me", number: "0s", won: false, proud: null, sleeve: "x" }))).not.toContain("Won");
  });
  it("of a game says which it was once: a round that was left has only that to be called by", () => {
    expect(wentSays({ name: "Hostile Q&A", title: "Zoos should exist", verdict: "Held your ground" })).toBe("Hostile Q&A, held your ground");
    expect(wentSays({ name: "Interrupted", title: "Would you rather be respected or liked?", verdict: null })).toBe("Interrupted");
    expect(wentSays({ name: "Hostile Q&A", title: "Hostile Q&A", verdict: null })).toBe("No verdict");
    const html = list([row(0), row(1, { lesson_id: "hostile-take" })]);
    expect(text(html).match(/Hostile Q&amp;A/g)).toHaveLength(1);
  });
});

/** The month of days (components/log/LogCalendar.tsx): what each of them is, to somebody who sees it and to somebody who hears it. */
describe("the month", () => {
  const look = () => readFileSync("app/look/log.css", "utf8");
  const on = (y: number, m: number, d: number, i: number, over: Partial<RepSpine> = {}) => row(i, { id: `d${i}`, created_at: new Date(y, m, d, 18).toISOString(), ...over });
  const month = (every: RepSpine[], now: Date, over: Partial<ComponentProps<typeof LogCalendar>> = {}) => renderToStaticMarkup(createElement(LogCalendar, { every, rows: every, dayOne: every[0]?.id ?? null, now, pool: undefined, said: new Map(), best: null, beaten: new Set<string>(), landed: null, talk: "/rep", onOpen: () => {}, ...over }));
  /** Each day that is drawn: its date as it reads, and what its key is called. */
  const cells = (html: string) => html.split('<div class="log-cell"').slice(1).map((c) => ({ date: /class="log-date"[^>]*>([^<]*)</.exec(c)?.[1], says: /aria-label="([^"]*)"/.exec(c)?.[1] ?? null, talk: c.includes("data-talk") }));

  /* Everybody who opened the Log on 1 January met a sheet of grey dates (31 Dec, the last review). */
  it("has the last two weeks in it on the first of the next, each day a key as it was, and says whose day it is", () => {
    const every = Array.from({ length: 40 }, (_, i) => on(2026, 10, 22 + i, i)), now = new Date(2027, 0, 1, 9);
    const html = month(every, now), here = cells(html);
    expect(html).toContain("<h2>December and January</h2>");
    expect(here).toHaveLength(21);
    expect(here.filter((c) => c.says?.includes(", 6"))).toHaveLength(18);
    /* the heading over them is both, so a day of December says that it is one, the 1st says where January begins, and after it a day is only its number */
    expect(here[17].says).toMatch(/^31 December, 639/);
    expect(here[18]).toMatchObject({ talk: true, says: "Talk for a minute" });
    expect(month([...every, on(2027, 0, 1, 40)], now)).toMatch(/aria-label="1 January, 640/);
    expect(month([...every, on(2027, 0, 2, 41)], new Date(2027, 0, 2, 20))).toMatch(/aria-label="2, 641/);
    /* and while it is read it has the same days in the same places */
    const ghost = renderToStaticMarkup(createElement(LogCalendarGhost, { now }));
    expect(ghost).toMatch(/^<section class="log-cal" aria-hidden="true">/);
    expect(ghost).toContain("<h2>December and January</h2>");
    expect(cells(ghost).map((c) => c.date)).toEqual(here.map((c) => c.date));
    expect(here.map((c) => c.date).filter((d) => /[A-Z]/.test(d!))).toEqual(["14 Dec", "1 Jan"]);
    /* a week is as tall with nothing in it as with a key, so nothing moves when the keys land, whichever weeks they were away */
    expect(look()).toMatch(/\n\.log-cell:not\(\[data-ahead\]\) > \.log-none \{ flex: none; height: calc\(var\(--disc\) \+ 3px\); \}/);
  });

  it("has no week there is nothing to see in", () => {
    const html = month([on(2026, 11, 29, 0), on(2026, 11, 30, 1), on(2026, 11, 31, 2)], new Date(2027, 0, 1, 9)), here = cells(html);
    expect(here).toHaveLength(7);
    expect(html).toContain("<h2>December and January</h2>");
    expect(here.map((c) => c.says).filter(Boolean)).toEqual(["29 December, 600", "30 December, 601, up on the one before", "31 December, 602, up on the one before", "Talk for a minute"]);
  });

  /*
   * Fifteen of the twenty two days somebody practised were flat grey discs, so a month of showing up was drawn as if it were
   * switched off (31 Dec, the last review). A day practised is gold on Today, on You and in his tail, and it is gold here.
   * That it does not open is said by its having no ring and no lip, and by its answer.
   */
  it("draws a day the free plan holds back in gold's own tint, flat, and the day of their best in gold", () => {
    const every = [on(2026, 11, 7, 0, { ethos_index: 700 }), on(2026, 11, 8, 1), on(2026, 11, 9, 2, { ethos_index: null, scorable: false }), on(2026, 11, 28, 3)];
    const html = month(every, new Date(2026, 11, 30, 9), { rows: [every[3]], best: "d0" });
    expect(html).toMatch(/<button type="button" class="log-day" data-spoken="" data-shut="" data-ink="gold" data-no="" data-why="" aria-disabled="true" aria-label="7, 700, your best, kept safe">/);
    expect(html).toMatch(/<button type="button" class="log-day" data-spoken="" data-shut="" data-no="" data-why="" aria-disabled="true" aria-label="8, 601, kept safe">/);
    expect(html).toMatch(/<button type="button" class="log-day" data-short="" data-shut=""/);
    const css = look();
    expect(css).toMatch(/button\.log-day\[data-shut\]\[data-spoken\] \{ background: var\(--gold-tint\); color: var\(--gold-ink\); \}/);
    expect(css).toMatch(/button\.log-day\[data-shut\]\[data-ink="gold"\] \{ background: var\(--gold\); color: #3d2700; \}/);
    /* the row that says how many there are is the key to them, so its disc is one of them */
    expect(css).toMatch(/\.log-kept \{[^}]*background: var\(--gold-tint\); color: var\(--gold-ink\)/);
    /* no ring and no lip on any of them */
    expect(css.match(/button\.log-day\[data-shut\][^{]*\{[^}]*\}/g)!.join()).not.toMatch(/box-shadow|--depth|outline/);
    for (const shut of html.split('data-shut=""').slice(1)) expect(shut.slice(0, shut.indexOf("</button>"))).not.toContain("log-ring");
  });

  /* The tabs cut the month's first row through its keys at the sizes of most iPhones (31 Dec, the last review; DESIGN.md, section 2). How it stands at each size is measured by scripts/check-log.mjs. */
  it("has the line give way for a whole row over the tabs, and what the dashes mean in one row with the two days", () => {
    const css = look();
    expect(css).toMatch(/@supports \(height: mod\(100px, 77px\)\)/);
    expect(css).toMatch(/\.log-top\[data-look="daily"\] \.log-ends \{ display: contents; \}/);
    /* the window as it opens, and not as a browser's bars come and go: nothing on the page may move with a scroll */
    expect(css.slice(css.indexOf("@supports (height: mod")).replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/dvh/);
  });
});

const sides = () => readFileSync("components/log/LogSides.tsx", "utf8");
describe("a side with nothing on it", () => {
  const key = createElement("a", { className: "key" }, "Talk for a minute");
  /* He was as wide as the phone, asleep on a white page under an empty booth: a cartoon on the page a number is about (31 Dec, the last review). */
  it("is the instrument it will be, in one booth: what will be there, its rules and its dots, him asleep among them, and the one key", () => {
    const html = renderToStaticMarkup(createElement(LogYet, { title: "T", body: "B", scored: true, children: key }));
    expect(html).toMatch(/^<section class="log-top log-yet booth" data-look="log-empty" data-dark="" data-scored="">/);
    expect(html.match(/ booth"/g)).toHaveLength(1);
    expect(html).toContain('data-pose="asleep"');
    expect(html.match(/class="key"/g)).toHaveLength(1);
    /* a place for each of the first seven, and nothing on any of them; and what a score is out of, which is known of anybody's */
    expect(html).not.toContain("data-up");
    expect(text(html.slice(html.indexOf('<div class="log-scale"'), html.indexOf('<div class="log-line"')))).toBe("1000 750 500 250");
    /* a game's bar is how close it came, and has no figure */
    const games = renderToStaticMarkup(createElement(LogYet, { title: "T", body: "B", wide: true, children: key }));
    expect(text(games.slice(games.indexOf('<div class="log-scale"')))).toBe("Talk for a minute");
    /* he lies on its floor, about as wide as half of a phone */
    expect(readFileSync("app/look/log.css", "utf8")).toMatch(/\.log-yet-him \{ --him: 200px;/);
  });
  it("stands the month beside it in half a window, with today in it the one orange key, and has the key itself anywhere else", () => {
    expect(sides()).toMatch(/const month = half && talk !== null;/);
    expect(sides()).toMatch(/\{month \? null : <KeyLink href="\/">Talk for a minute<\/KeyLink>\}/);
    expect(sides()).toMatch(/if \(month\) body = recordings\(talk\);/);
  });
  it("has Demos on the key where one recording waits and is all there is", () => {
    const html = renderToStaticMarkup(createElement(LogEmpty, { title: "T", body: "B", pose: "waiting", children: key }));
    expect(html).toContain('data-pose="waiting"');
    expect(html).toContain('class="stands-room"');
    expect(html.match(/class="key"/g)).toHaveLength(1);
  });
  it("is never what somebody with recordings sees because a read failed", () => {
    expect(sides().indexOf("if (stuckGames)")).toBeLessThan(sides().indexOf('title="No games yet"'));
    expect(sides().indexOf("if (stuck)")).toBeLessThan(sides().indexOf('title="Nothing here yet"'));
  });
  /* "4 older recordings. Not open yet." read as if they were lost, or still coming, and a press on it gave nothing at all. */
  it("says of what the free plan holds back that it is safe and what is open, and answers a press", () => {
    const older = sides().slice(sides().indexOf("function Older("));
    expect(older).toMatch(/data-why="">Kept safe\. The free plan opens the last \{FREE_DAYS\}/);
    expect(older).toMatch(/data-no="" aria-disabled="true"/);
    expect(sides()).not.toMatch(/[Nn]ot open yet/);
  });
});
