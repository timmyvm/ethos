import { readFileSync } from "node:fs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { RepSpine } from "./client-data";
import { CUT } from "./groove";
import type { Said } from "./life";
import { logCaption, logLine, logList } from "./log";

vi.mock("next/navigation", () => ({ usePathname: () => "/history", useRouter: () => ({ push: () => {}, prefetch: () => {} }) }));

const { LogTop } = await import("@/components/log/LogTop");
const { LogRow, mid } = await import("@/components/log/LogRow");
const { LogList } = await import("@/components/log/LogList");
const { LogEmpty } = await import("@/components/log/LogEmpty");
const { Roll } = await import("@/components/log/Roll");
const { noteFor } = await import("@/components/log/notes");

const text = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ([,.])/g, "$1").trim();
/** What a number says that is on wheels: the one figure of each that is words. */
const rolled = (html: string) => html.replace(/<[^>]+>/g, "");
const row = (i: number, over: Partial<RepSpine> = {}): RepSpine => ({ id: `r${i}`, created_at: new Date(2026, 10, 1 + i, 18).toISOString(), lesson_id: "lesson:the-cold-open:1", stars: 1, ethos_index: 600 + i, mode: "daily", ...over });

/** The top of the Log: a number, and the line of it all. */
describe("the top of the Log", () => {
  const top = (n: readonly number[], over: Partial<ComponentProps<typeof LogTop>> = {}) => {
    const line = logLine(n.map((v, i) => row(i, { ethos_index: v })))!;
    return renderToStaticMarkup(createElement(LogTop, {
      number: String(line.last), caption: logCaption(line), back: `${line.last} now`,
      line: { bars: line.bars.map((b) => ({ id: b.r.id, h: b.h, tone: b.hue ?? undefined })), places: line.places },
      tell: (i: number) => ({ number: String(line.bars[i].n), day: "Mon 2 Nov", about: "A rule you live by", href: `/rep/${line.bars[i].r.id}` }), ...over,
    }));
  };
  const number = (html: string) => rolled(html.slice(html.indexOf('class="log-wheels"') - 6).split("</button>")[0]);

  it("says the number they are on, and what stands under it, once", () => {
    const html = top([611, 690, 662]);
    expect(number(html)).toBe("662");
    expect(text(html).replace(/\s/g, " ")).toContain("out of 1000, up 51 since day 1");
  });

  it("has a place for each of them, and for the next one", () => {
    expect(top([611, 690, 662]).match(/<i style="--h/g)).toHaveLength(7);
    expect(top(Array.from({ length: 12 }, (_, i) => 600 + i)).match(/<i style="--h/g)).toHaveLength(13);
  });

  it("stands on a floor, has no numbers under it, and keeps a sideways thumb to itself", () => {
    const html = top([611, 690, 662]);
    expect(html).toContain('data-stands=""');
    expect(html).toContain('data-no-swipe=""');
    expect(text(html.slice(html.indexOf('<div class="log-line"')))).toBe("");
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.log-line \{[^}]*touch-action: pan-y/);
  });

  it("is a slider to somebody who cannot see it, with a day and a topic at every step", () => {
    const html = top([611, 690, 662], { said: "A bar for each of your 3 recordings" });
    expect(html).toMatch(/role="slider"[^>]*aria-label="A bar for each of your 3 recordings"[^>]*aria-valuemax="3"[^>]*aria-valuenow="3"[^>]*aria-valuetext="662, Mon 2 Nov, A rule you live by"/);
  });

  it("says the one that was chosen when they come back from it: its number, its day, the way to it, and where they are now", () => {
    const html = top([611, 690, 662], { chosen: "r1" });
    expect(number(html)).toMatch(/^690.*662 now$/);
    expect(html).toMatch(/href="\/rep\/r1"[^>]*>Open it</);
    expect(text(html)).toContain("Mon 2 Nov. A rule you live by. Open it");
    expect(html).not.toContain("out of 1000");
  });

  it("does not offer the way back to now where they are at now", () => {
    expect(top([611, 690, 662], { chosen: "r2" })).not.toContain("log-now");
    /* a number that is about all of them is not the newest one's */
    expect(top([611, 690, 662], { chosen: "r2", sums: true })).toContain("log-now");
  });

  it("says when one the free plan holds back was, and not what it was", () => {
    const html = top([611, 690, 662], { chosen: "r0", tell: () => ({ number: "611", day: "Sun 1 Nov", shut: { says: "Not open yet" } }) });
    expect(text(html)).toContain("Sun 1 Nov. Not open yet.");
    expect(html).not.toContain("href=");
  });

  it("is a row of dots, and says nothing, while it is read", () => {
    const html = renderToStaticMarkup(createElement(LogTop, { number: null, caption: null, line: null, tell: () => ({ number: "", day: "" }) }));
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

  it("marks day one, and says one is too short in place of its number, and never as a zero", () => {
    const html = list([row(0), row(1, { scorable: false, ethos_index: null }), row(2, { ethos_index: null })]);
    const labels = [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]).filter((l) => l.includes(", "));
    expect(labels).toHaveLength(3);
    expect(labels[0]).toMatch(/, not scored$/);
    expect(labels[1]).toMatch(/, too short to score$/);
    expect(labels[2]).toMatch(/, Day 1, [^,]+, Ethos 600$/);
    expect(text(html)).toMatch(/Day 1, [^,]+ 600$/);
    expect(html).not.toMatch(/log-n">0</);
  });

  it("writes the day after \"Day 1\" as the middle of a sentence, in the row and in its name", () => {
    const one = row(0);
    const at = new Date(one.created_at);
    const html = list([one], { now: at });
    expect(text(html)).toMatch(/Day 1, today 600$/);
    expect(html).toMatch(/aria-label="[^"]+, Day 1, today, Ethos 600"/);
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
    expect(rowOf("r2")).toContain(CUT.gold);
    expect(rowOf("r2")).toContain('fill="var(--good)"');
    expect(rowOf("r1")).toContain(CUT.cream);
    expect(rowOf("r1")).toContain('fill="var(--paper)"');
    expect(html).toMatch(/aria-label="CRISPR, [^"]+, Ethos 602, beaten"/);
  });

  it("draws no groove for one that is far away", () => {
    const rows = Array.from({ length: 60 }, (_, i) => row(i));
    const said = new Map<string, Said>(rows.map((r) => [r.id, { ...r, duration_s: 60, fillers: [], pauses: [] }]));
    const html = list(rows, { said });
    expect(html.match(/href="\/rep\//g)).toHaveLength(60);
    const cut = html.match(/stroke="#ff4d90"/g)!.length / 2;
    expect(cut).toBeGreaterThan(5);
    expect(cut).toBeLessThan(25);
  });
});

describe("a row", () => {
  const one = (over = {}) => renderToStaticMarkup(createElement(LogRow, { id: "a", href: "/rep/a", title: "A rule you live by", under: "Yesterday", proud: "your best", number: "690", best: true, of: null, label: "A rule you live by, Yesterday, Ethos 690, your best", ...over }));
  it("is flat, has no lip, and says all of itself once to a screen reader", () => {
    const html = one();
    expect(html).toMatch(/^<a [^>]*class="go-row log-row"/);
    expect(html).toContain('aria-label="A rule you live by, Yesterday, Ethos 690, your best"');
    expect(text(html)).toBe("A rule you live by Yesterday, your best 690");
    expect(html).not.toMatch(/class="[^"]*\bkey\b/);
  });
  it("has a gold label for the best, a tick for a game that was won, and paper for the rest", () => {
    expect(one()).toContain('fill="#ffc21a"');
    expect(one({ best: false, won: true })).toContain('fill="var(--good)"');
    expect(one({ best: false })).toContain('fill="var(--paper)"');
  });
});

describe("a side with nothing on it", () => {
  it("says what will be there, has Demos on the key, and only the one key", () => {
    const html = renderToStaticMarkup(createElement(LogEmpty, { title: "T", body: "B", pose: "asleep", children: createElement("a", { className: "key" }, "Talk for a minute") }));
    expect(html).toContain('data-pose="asleep"');
    expect(html.match(/class="key"/g)).toHaveLength(1);
  });
  it("is never what somebody with recordings sees because a read failed", () => {
    const sides = readFileSync("components/log/LogSides.tsx", "utf8");
    expect(sides.indexOf("if (stuckGames)")).toBeLessThan(sides.indexOf('title="No games yet"'));
    expect(sides.indexOf("if (stuck)")).toBeLessThan(sides.indexOf('title="Nothing here yet"'));
  });
});
