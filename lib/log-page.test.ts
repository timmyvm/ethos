import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { RepSpine } from "./client-data";
import { CUT } from "./groove";
import type { Said } from "./life";
import { logLine, logList } from "./log";

vi.mock("next/navigation", () => ({ usePathname: () => "/history", useRouter: () => ({ push: () => {}, prefetch: () => {} }) }));

const { LogTop } = await import("@/components/log/LogTop");
const { LogRow, mid } = await import("@/components/log/LogRow");
const { LogList } = await import("@/components/log/LogList");
const { LogEmpty } = await import("@/components/log/LogEmpty");

const text = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ([,.])/g, "$1").trim();
const row = (i: number, over: Partial<RepSpine> = {}): RepSpine => ({ id: `r${i}`, created_at: new Date(2026, 10, 1 + i, 18).toISOString(), lesson_id: "lesson:the-cold-open:1", stars: 1, ethos_index: 600 + i, mode: "daily", ...over });

/** The top of the Log: their number, and the line of it all. */
describe("the top of the Log", () => {
  const top = (n: readonly number[], up = 0) => renderToStaticMarkup(createElement(LogTop, { line: logLine(n.map((v, i) => row(i, { ethos_index: v })))!, up }));

  it("says the number they are on, and how far up it is only when it is up", () => {
    expect(text(top([611, 690, 662], 51))).toContain("662 Your Ethos number, up 51 since your first");
    const down = text(top([690, 655]));
    expect(down).toContain("655 Your Ethos number, out of 1000");
    expect(down).not.toMatch(/down|since|−|-\d/);
  });

  it("has a bar a recording, the best in gold with its number over it, and dots for the ones to come", () => {
    const html = top([611, 690, 662], 51);
    expect(html.match(/data-up=""/g)).toHaveLength(3);
    expect(html.match(/<i /g)).toHaveLength(48);
    expect(html.match(/data-best=""/g)).toHaveLength(1);
    expect(html).toMatch(/class="log-best"[^>]*>690</);
    expect(text(html)).toMatch(/690 611 662$/);
  });

  it("says a best that is also an end once, at that end", () => {
    const html = top([604, 598, 631], 27);
    expect(html).not.toContain("log-best");
    expect(html).toMatch(/data-best="">631</);
    expect(top([690, 655])).toMatch(/data-best="">690</);
  });

  it("is one bar and a row of dots for one recording, and says its number once", () => {
    const html = top([604]);
    expect(html.match(/data-up=""/g)).toHaveLength(1);
    expect(text(html).match(/604/g)).toHaveLength(1);
    expect(html).not.toContain("data-best=\"\"");
  });

  it("says it is the whole way where a bar is more than one of them", () => {
    expect(text(top(Array.from({ length: 60 }, (_, i) => 560 + i), 59))).toContain("560 Day 1 to today 619");
    expect(text(top(Array.from({ length: 48 }, (_, i) => 560 + i), 47))).not.toContain("Day 1");
  });

  it("stands on a floor, with the best one's number over the top of its own bar", () => {
    expect(top([611, 690, 662], 51)).toContain('data-stands=""');
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.log-best \{[^}]*top: calc\(var\(--log-tall\) \* \(1 - var\(--h\)\) - 20px\)/);
  });

  it("is one picture to a screen reader, with the numbers in it", () => {
    expect(top([611, 690, 662], 51)).toContain('aria-label="A bar for each of your 3 recordings, from 611 to 662. The best is 690"');
  });
});

const props = (rows: RepSpine[], over = {}) => ({ list: logList(rows, []), said: new Map<string, Said>(), read: true, order: new Map(rows.map((r, i) => [r.id, i])), pool: undefined, now: new Date(2026, 11, 20, 9), best: null, beaten: new Set<string>(), landed: null, found: null, onOpen: () => {}, onMonth: () => {}, ...over });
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

  it("stands day one under the ones the free plan holds back", () => {
    const rows = Array.from({ length: 20 }, (_, i) => row(i));
    const held = logList(rows, [], new Date(rows[15].created_at).getTime());
    const html = renderToStaticMarkup(createElement(LogList, { ...props(rows), list: held, older: createElement("button", { "data-older": "" }, `${held.hidden} older`) }));
    expect(html.indexOf('data-rep="r15"')).toBeLessThan(html.indexOf("data-older"));
    expect(html.indexOf("data-older")).toBeLessThan(html.indexOf('data-rep="r0"'));
    expect(html).toContain("14 older");
  });

  it("cuts a boss they beat in gold, and says that it is one, in words and aloud", () => {
    const rows = [row(0), row(1, { lesson_id: "boss:crispr", mode: "boss" }), row(2, { lesson_id: "boss:crispr", mode: "boss" })];
    const said = new Map<string, Said>(rows.map((r) => [r.id, { ...r, duration_s: 60, fillers: [], pauses: [] }]));
    const html = list(rows, { said, beaten: new Set(["r2"]) });
    const rowOf = (id: string) => html.slice(html.indexOf(`data-rep="${id}"`)).split("</a>")[0];
    expect(rowOf("r2")).toContain(CUT.gold);
    expect(text(rowOf("r2"))).toMatch(/, beaten/);
    expect(rowOf("r1")).toContain(CUT.cream);
    expect(rowOf("r1")).not.toMatch(/beaten/);
    expect(html).toMatch(/aria-label="CRISPR, [^"]+, Ethos 602, beaten"/);
  });

  it("lays every stretch out before it is drawn, and draws no groove for one that is far away", () => {
    const rows = Array.from({ length: 60 }, (_, i) => row(i));
    const said = new Map<string, Said>(rows.map((r) => [r.id, { ...r, duration_s: 60, fillers: [], pauses: [] }]));
    const html = list(rows, { said });
    expect(html.match(/--n:12/g)!.length).toBeGreaterThanOrEqual(3);
    expect(html.match(/href="\/rep\//g)).toHaveLength(60);
    const cut = html.match(/stroke="#ff4d90"/g)!.length / 2;
    expect(cut).toBeGreaterThan(5);
    expect(cut).toBeLessThan(25);
  });
});

describe("a row", () => {
  it("is flat, has no lip, and says all of itself once to a screen reader", () => {
    const html = renderToStaticMarkup(createElement(LogRow, { id: "a", href: "/rep/a", title: "A rule you live by", day: "Yesterday", index: 690, best: true, of: null, label: "A rule you live by, Yesterday, Ethos 690, your best" }));
    expect(html).toMatch(/^<a [^>]*class="go-row log-row"/);
    expect(html).toContain('aria-label="A rule you live by, Yesterday, Ethos 690, your best"');
    expect(text(html)).toBe("A rule you live by Yesterday, your best 690");
    expect(html).not.toMatch(/class="[^"]*\bkey\b/);
  });
});

describe("a side with nothing on it", () => {
  it("says what will be there, has Demos asleep, and one key", () => {
    const html = renderToStaticMarkup(createElement(LogEmpty, { title: "T", body: "B", children: createElement("a", { className: "key" }, "Talk for a minute") }));
    expect(html).toContain('data-pose="asleep"');
    expect(html.match(/class="key"/g)).toHaveLength(1);
  });
  it("is never what somebody with recordings sees because a read failed", () => {
    const daily = readFileSync("components/log/DailyLog.tsx", "utf8");
    expect(daily.indexOf("log.failed && !known")).toBeLessThan(daily.indexOf("<LogEmpty"));
    const games = readFileSync("components/log/GamesLog.tsx", "utf8");
    expect(games.indexOf("if (failed)")).toBeLessThan(games.indexOf("<LogEmpty"));
  });
});
