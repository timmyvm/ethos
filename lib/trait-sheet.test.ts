import { RESTART_RULES } from "./restarts";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/lessons";
import type { RepRow } from "./client-data";
import { lifeOf, type Filed } from "./life";
import { skillRows as resultRows } from "./numbers";
import { computeMetrics } from "./metrics";
import { BAND_WORD, bandOf } from "./dimension-rows";
import { FIVE, JUDGED, LINE_BARS, ROW_BARS, WORTH, bandIn, barsOf, betterIs, countIn, countThen, figureOf, gained, lessonNext, placed, placesOf, practiseHref, practiseLabel, printed, readingOf, saysOf, sinceDayOne, skillLine, skillRows, tallerIs, unitOf, waysOf } from "./trait-sheet";

const SAID = "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";
let made = 0;
/** A stored recording with just what the readings read. */
const rep = (over: Partial<RepRow> = {}): RepRow =>
  ({ id: `r${++made}`, lesson_id: null, created_at: new Date(Date.UTC(2026, 0, made)).toISOString(), duration_s: 60, transcript: SAID, wpm: 155, filler_count: 3, fillers: [], pauses: [{ t: 9, len: 1.1, kind: "pre" }, { t: 20, len: 1.4, kind: "mid" }], dimensions: { tier1: { repairs: 66 }, anchors: {}, tier2: null }, ...over }) as unknown as RepRow;

describe("one number a skill, by the minute", () => {
  it("counts what the score counted: every filler, the pauses that landed, the restarts its score was made of", () => {
    const r = rep({ duration_s: 120, filler_count: 6 });
    expect(readingOf("fillers", r)).toBe(3);
    expect(readingOf("pause", r)).toBe(0.5);
    expect(printed("repairs", readingOf("repairs", r)!)).toBe("1.0");
    expect(readingOf("pace", r)).toBe(155);
  });

  it("agrees with the recording's own page, for a minute of talking", () => {
    const r = rep();
    const metrics = { ...computeMetrics([], 60), durationS: 60, wpm: 155, fillerCount: 3, repairCount: 1, pauses: r.pauses, substance: { wordCount: 64, distinctRatio: 0.62, repeatShare: 0 } } as never;
    const page = Object.fromEntries(resultRows({ metrics, tier1: r.dimensions!.tier1, scored: true }).map((x) => [x.key, x.value]));
    const you = Object.fromEntries(skillRows(FIVE, [r], null).map((x) => [x.key, x.value]));
    /* there it is how many, and here how many a minute, so a whole one has its decimal */
    expect(you.fillers).toBe(`${page.fillers}.0`);
    expect(you.repairs).toBe(`${page.repairs}.0`);
    expect(you.pace).toBe(page.pace);
    /* "1 of 2" there: the one that landed is the one that is counted here */
    expect(page.pause.startsWith(`${parseFloat(you.pause!)} of`)).toBe(true);
    expect(you.range).toMatch(/^\d+%$/);
  });

  it("reads the newest recording that measured anything, and never one too short to score", () => {
    const short = rep({ transcript: "Okay then.", duration_s: 5, filler_count: 0, wpm: 7 });
    const rows = [rep({ wpm: 120 }), rep({ wpm: 148 }), short];
    expect(skillRows(["pace"], rows, null)[0].value).toBe("148");
  });

  it("has no number for what nobody counted: never a nought", () => {
    expect(skillRows(FIVE, [], null).every((r) => r.value === null && r.better === null)).toBe(true);
    expect(readingOf("repairs", rep({ dimensions: null }))).toBeNull();
    expect(readingOf("structure", rep())).toBeNull();
    expect(readingOf("fillers", rep({ duration_s: 0 }))).toBeNull();
  });

  it("the coach's four are out of 100, from the last one the coach read", () => {
    const judged = rep({ dimensions: { tier1: {}, anchors: {}, tier2: { structure: { score: 71.6 } } } as never });
    expect(skillRows(JUDGED, [judged, rep()], null)[0]).toMatchObject({ key: "structure", value: "72", says: "72 out of 100.", hue: null });
  });
});

/* Nobody has ever talked about their own voice by the minute: on a lesson it is what they did, and how long they talked. */
describe("one recording of a skill, as it was counted", () => {
  const plain = (r: RepRow, k: Parameters<typeof countIn>[0]) => { const c = countIn(k, r)!; return `${c.n} ${c.of}`.replaceAll("\u00a0", " "); };
  it("says how many, of what, and in how long", () => {
    const r = rep({ duration_s: 63.4, filler_count: 4, fillers: [{ word: "um", t: 1 }, { word: "like", t: 2 }] as never });
    expect(plain(r, "fillers")).toBe("4 ums and likes in 63 seconds");
    expect(plain(r, "pause")).toBe("1 clean pause in 63 seconds");
    expect(plain(r, "repairs")).toMatch(/^\d+\+? sentences? started twice in 63 seconds$/);
    expect(countThen(countIn("fillers", r)!).replaceAll("\u00a0", " ")).toBe("4 in 63");
  });
  it("calls an um an um, and says a pace and a share as they are", () => {
    const r = rep({ filler_count: 1, fillers: [{ word: "um", t: 1 }] as never });
    expect(plain(r, "fillers")).toBe("1 um in 60 seconds");
    expect(plain(r, "pace")).toBe("155 words a minute");
    expect(plain(r, "range")).toMatch(/^\d+% different words$/);
    expect(countIn("repairs", rep({ dimensions: null }))).toBeNull();
  });
});

/* Fillers went down and Pausing up, and nothing said that both were good: a number with a unit and no meaning. */
describe("how it went, in one word", () => {
  it("is the word its recording's own page has for it, off the score it got there", () => {
    const r = rep({ dimensions: { tier1: { fillers: 78, pause: 61, repairs: 70, pace: 32, range: 49.6 }, anchors: {}, tier2: { structure: { score: 71.6 } } } as never });
    expect(FIVE.map((key) => [key, BAND_WORD[bandIn(key, r)!]])).toEqual(expect.arrayContaining([["fillers", "Strong"], ["pause", "Okay"], ["repairs", "Strong"], ["pace", "Work on this"], ["range", "Okay"]]));
    expect(bandIn("structure", r)).toBe(bandOf(72));
  });
  it("is the newest recording's that has a number for it, and none where that one was not scored for it", () => {
    const scored = rep({ dimensions: { tier1: { fillers: 80 }, anchors: {}, tier2: null } as never });
    expect(skillRows(["fillers"], [rep(), scored], null)[0].band).toBe("strong");
    expect(skillRows(["fillers"], [scored, rep()], null)[0].band).toBeNull();
    expect(skillRows(["fillers"], [], null)[0].band).toBeNull();
  });
});

describe("which way it has gone since day one", () => {
  it("says what it was on day one for every one of the five, and only whether it is better", () => {
    const one = rep({ filler_count: 9, wpm: 180 });
    const [fillers, pace, pause] = skillRows(["fillers", "pace", "pause"], [one, rep({ filler_count: 2, wpm: 182 })], one);
    expect(fillers.since).toEqual({ says: "9.0 on day 1", good: true });
    expect(pace.since).toEqual({ says: "180 on day 1", good: false });
    expect(pause.since).toEqual({ says: "1.0 on day 1", good: false });
    expect(skillRows(["fillers"], [one], one)[0].since).toBeNull();
  });
  it("is said in words, and only when it is better", () => {
    expect(sinceDayOne("fillers", 2.8, 9.3)).toBe("Down from 9.3 on day 1");
    expect(sinceDayOne("fillers", 9.3, 2.8)).toBeNull();
    expect(sinceDayOne("pause", 1.8, 1)).toBe("Up from 1.0 on day 1");
    expect(sinceDayOne("pause", 1, 1.8)).toBeNull();
    expect(sinceDayOne("range", 62.4, 51.7)).toBe("Up from 52% on day 1");
  });
  it("for pace, better is nearer to the stretch that is easy to follow, from either side", () => {
    expect(sinceDayOne("pace", 150, 184)).toBe("Down from 184 on day 1");
    expect(sinceDayOne("pace", 140, 96)).toBe("Up from 96 on day 1");
    expect(sinceDayOne("pace", 184, 150)).toBeNull();
    /* both are easy to follow, so neither is the better of the two */
    expect(sinceDayOne("pace", 158, 132)).toBeNull();
  });
  it("does not call it progress when one recording is only unlike another", () => {
    expect(sinceDayOne("repairs", 0.9, 1)).toBeNull();
    expect(sinceDayOne("range", 62, 61)).toBeNull();
    expect(sinceDayOne("pace", 130, 128)).toBeNull();
  });
  it("needs a day one that is another recording", () => {
    const one = rep({ filler_count: 9 });
    expect(skillRows(["fillers"], [one], one)[0].better).toBeNull();
    expect(skillRows(["fillers"], [one, rep({ filler_count: 2 })], one)[0].better).toBe("Down from 9.0 on day 1");
  });
  it("says nothing of day one where its restarts were counted another way (lib/restarts.ts)", () => {
    const at = (repairs: number, rules?: number) => rep({ dimensions: { tier1: { repairs }, anchors: {}, tier2: null, ...(rules ? { restartRules: rules } : {}) } as never });
    const [then, now, first] = [at(0), at(100, RESTART_RULES), at(0, RESTART_RULES)];
    expect(skillRows(["repairs"], [then, now], then)[0]).toMatchObject({ better: null, since: null });
    expect(skillRows(["repairs"], [first, now], first)[0].better).toMatch(/^Down from .* on day 1$/);
  });
  /* on the sheet it is a figure, in green, across from the number: what anybody gets who takes the one that is printed from the other */
  it("is a figure too, off the two numbers as they are printed, and nothing where it is no better", () => {
    expect(gained("fillers", 2.8, 9.3)).toBe("\u22126.5");
    expect(gained("fillers", 0.84, 14.4)).toBe("\u221213");
    expect(gained("pause", 1.8, 1)).toBe("+0.8");
    expect(gained("range", 62.4, 51.7)).toBe("+10");
    expect(gained("pace", 150, 184)).toBe("\u221234");
    const day1 = rep({ filler_count: 9 });
    const at = (n: number) => skillRows(["fillers"], [day1, rep({ filler_count: n })], day1)[0];
    expect([at(2).gain, at(2).better]).toEqual(["\u22127.0", "Down from 9.0 on day 1"]);
    expect([at(12).gain, at(12).better]).toEqual([null, null]);
  });
  it("nowhere says anybody got worse", () => {
    for (const key of [...FIVE, ...JUDGED]) for (const [now, then] of [[1, 90], [90, 1]]) expect(sinceDayOne(key, now, then) ?? "").not.toMatch(/worse|more than|less than|slipped/i);
  });
});

describe("its own line over time", () => {
  const rows = Array.from({ length: 60 }, (_, i) => rep({ filler_count: Math.max(0, 12 - Math.floor(i / 5)) }));
  /* "Under 9.3 to 2.8 the bars climb from short to tall, and the picture says the opposite of its number" (two of the last reviewers, 31 Dec, #995): a bar is how many there were, and it comes down with them */
  it("says at its first end the number the gain over it was taken from, however the ways were rounded", () => {
    /* 7 ums in 45.42 seconds is 9.247 a minute: kept to two places it is 9.25, and that is 9.3 */
    const rows = [rep({ duration_s: 45.42, filler_count: 7 }), rep({ duration_s: 60, filler_count: 3 })];
    expect(readingOf("fillers", rows[0])!.toFixed(3)).toBe("9.247");
    expect(skillLine("fillers", rows, rows[0], waysOf(rows))!.ends[0].n).toBe(figureOf("fillers", readingOf("fillers", rows[0])!));
    expect(skillLine("fillers", rows, rows[0], waysOf(rows))!.ends[0].n).toBe("9.2");
  });
  it("is a bar a recording, as many as the line has places for, and the ums come down as there are fewer", () => {
    const line = skillLine("fillers", rows, rows[0])!;
    expect(line.bars).toHaveLength(LINE_BARS);
    expect(line.ends.map((e) => e.n)).toEqual(["10", "1.0"]);
    expect(line.bars[0]).toBe(1);
    expect(line.bars[LINE_BARS - 1]).toBeCloseTo(0.1, 5);
    expect(line.bars.every((b) => b > 0 && b <= 1)).toBe(true);
  });
  /* Twelve bars and thirty six dots was a page nobody had finished. */
  it("has half the places, twice as wide, until there is more to put in them", () => {
    expect([2, 24, 25, 48, 366].map(placesOf)).toEqual([24, 24, 48, 48, 48]);
    expect(skillLine("fillers", rows.slice(0, 12), rows[0])!.places).toBe(24);
    expect(skillLine("fillers", rows, rows[0], waysOf(rows))!.places).toBe(48);
  });
  it("ends on the number its sheet says", () => {
    const line = skillLine("fillers", rows, rows[0])!;
    expect(line.ends[1].n).toBe(skillRows(["fillers"], rows, rows[0])[0].figure);
    /* with motion off it is there at once */
    expect(readFileSync("components/you/Five.tsx", "utf8")).toMatch(/useState\(\(\) => \(still\(\) \? n : 0\)\)/);
  });
  /* It was not drawn for one: that was only the number again. In a booth it is the first bar and the places for the rest, so it has its day, and the number is not said twice (#995) */
  it("is one bar and its day for one recording, and nothing where there is none", () => {
    expect(skillLine("fillers", rows.slice(0, 2), rows[0])!.bars).toHaveLength(2);
    const one = skillLine("fillers", rows.slice(0, 1), rows[0], waysOf(rows.slice(0, 1)))!;
    expect(one.bars).toHaveLength(1);
    expect(one.ends).toEqual([{ n: null, at: "day\u00a01" }]);
    expect(skillLine("structure", rows, rows[0], waysOf(rows))).toBeNull();
  });
  /* The longer somebody practised the flatter it got, because only the last 48 were on it (DECISIONS #864). */
  it("is still the whole way from day one once there are more of them than places", () => {
    const line = skillLine("fillers", rows, rows[0], waysOf(rows))!;
    expect(line.bars).toHaveLength(LINE_BARS);
    expect(line.whole).toBe(true);
    expect(line.ends.map((e) => e.n)).toEqual(["12", "1.0"]);
    /* a bar that is some of them stands at their mean, so it comes down all the way */
    for (let i = 1; i < line.bars.length; i++) expect(line.bars[i]).toBeLessThanOrEqual(line.bars[i - 1]);
  });
  /* They said only when: "day 1" and "yesterday". Somebody who read the bars the wrong way had nothing to put them right (31 Dec, #995), so each end has its number as well, and the last of them is the one over the line. */
  it("says what its two ends were and when, so nobody has to work out what a bar is", () => {
    const at = (i: number) => new Date(rows[i].created_at);
    const says = (some: RepRow[], now: Date, ways: ReturnType<typeof waysOf> | null = waysOf(some)) => skillLine("fillers", some, rows[0], ways, now)!.ends.map(({ n, at }) => `${n} ${at}`.replace(/\u00a0/g, " "));
    expect(says(rows.slice(0, 9), at(8))).toEqual(["12 on day 1", "11 today"]);
    /* the last one was not always made today */
    expect(says(rows.slice(0, 9), at(9))).toEqual(["12 on day 1", "11 yesterday"]);
    expect(says(rows, at(59))).toEqual(["12 on day 1", "1.0 today"]);
    /* a skill that has only been scored since: when that was, and not day one */
    expect(says(rows.slice(1, 9), at(59))[0]).toMatch(/^12 on \d+ [A-Z][a-z]{2}$/);
    /* the first of them could not be read, so it is the last of them, from the day the first of those was, and never day 1 */
    expect(says(rows, at(59), null)[0]).toMatch(/^10 on \d+ [A-Z][a-z]{2}$/);
    /* a share is said as the figure over it is: so many of every hundred */
    expect(skillLine("range", rows, rows[0])!.ends.every(({ n }) => /^\d+$/.test(n!))).toBe(true);
  });
  it("has no number for a first one whose restarts were counted by other rules: that is not what it was then (lib/restarts.ts)", () => {
    const was = (repairs: number, rules?: number) => rep({ dimensions: { tier1: { repairs }, anchors: {}, tier2: null, ...(rules ? { restartRules: rules } : {}) } as never });
    const [old, first, now] = [was(0), was(0, RESTART_RULES), was(100, RESTART_RULES)];
    expect(skillLine("repairs", [old, now], old)!.ends[0]).toEqual({ n: null, at: "on day\u00a01" });
    expect(skillLine("repairs", [first, now], first)!.ends[0].n).toMatch(/^[\d.]+$/);
  });
});

/* Past ninety recordings the page has only the newest of them, and the phone keeps what the rest came to (lib/kept-count.ts). */
describe("a skill all the way", () => {
  const rows = Array.from({ length: 30 }, (_, i) => rep({ filler_count: 30 - i, wpm: 120 + i, dimensions: { tier1: { repairs: 66 }, anchors: {}, tier2: i % 3 ? null : { structure: { score: 50 + i } } } as never }));
  it("is every recording that can say it, the oldest first, and when the first of those was", () => {
    const ways = waysOf(rows);
    expect(ways.fillers).toEqual({ at: rows[0].created_at, n: rows.map((_, i) => 30 - i) });
    expect(ways.structure!.n).toEqual([50, 53, 56, 59, 62, 65, 68, 71, 74, 77]);
    expect(ways.credibility).toBeUndefined();
  });
  it("comes to the same gone through once or gone on with", () => {
    expect(waysOf(rows.slice(12), waysOf(rows.slice(0, 12)))).toEqual(waysOf(rows));
    expect(waysOf([], waysOf(rows))).toEqual(waysOf(rows));
  });
  it("reads a short read's numbers as it reads a list's row", () => {
    const short = rows.map((r) => ({ id: r.id, created_at: r.created_at, duration_s: r.duration_s, wpm: r.wpm, filler_count: r.filler_count, fillers: r.fillers, pauses: r.pauses, transcript: r.transcript, dimensions: { tier1: { repairs: 66 }, anchors: { restartCount: null }, tier2: { structure: { score: r.dimensions?.tier2?.structure?.score ?? null }, credibility: { score: null } } } }));
    expect(waysOf(short)).toEqual(waysOf(rows));
  });
});

/*
 * Each row is its own line: how far somebody has come, seen without opening anything
 * (Timothy: "i like the how a persons progression is visual").
 */
describe("its line in the row", () => {
  const rows = Array.from({ length: 60 }, (_, i) => rep({ filler_count: Math.max(0, 12 - Math.floor(i / 5)) }));
  const bars = (some: RepRow[], ways: ReturnType<typeof waysOf> | null = waysOf(some)) => skillRows(["fillers"], some, some[0] ?? null, ways)[0].bars;
  /* Twenty two recordings at 60 to 64 different words in a hundred were one block of the same bar. */
  it("stands round the middle where there is no best, so what is seen is what changed, and a steady one is not a row of stubs", () => {
    const steady = barsOf("range", [62, 60, 64, 61]);
    expect(Math.min(...steady)).toBeGreaterThan(0.4);
    /* and goes from the foot to the top where there is all of that to climb */
    const climbs = barsOf("structure", [20, 55, 90]);
    expect(climbs[0]).toBeLessThan(0.12);
    expect(climbs[2]).toBeCloseTo(1, 5);
    expect(Math.max(...steady) - Math.min(...steady)).toBeGreaterThan(0.1);
    /* a small change is still drawn as a small one, and never stretched into a big one */
    expect(Math.max(...steady)).toBeLessThan(0.7);
    /* all the same is an even line, and one by itself has nothing to be held against */
    expect(new Set(barsOf("range", [60, 60, 60])).size).toBe(1);
    expect(barsOf("range", [60])).toEqual([0.5]);
    /* and never so low that it is a dot, which is one nobody has made yet; or, of what there should be less of, one with none at all */
    for (const key of [...FIVE, ...JUDGED]) barsOf(key, [3, 90, 41, 0, 200]).forEach((b, i) => {
      const fewer = key === "fillers" || key === "repairs";
      if (i === 3 && fewer) return expect(b, key).toBe(0);
      expect(b, key).toBeGreaterThan(fewer ? 0.03 : 0.05);
      expect(b, key).toBeLessThanOrEqual(1);
    });
  });
  /* It was taller for better on all nine (#969), so under a number that had come down the bars went up. They agree with it now, and which way is better is said beside them. */
  it("agrees with the number: of ums and restarts a bar is how many there were, and of the rest taller is better", () => {
    expect(barsOf("fillers", [12, 6, 3])).toEqual([1, 0.5, 0.25]);
    expect(barsOf("repairs", [4, 2, 1])).toEqual([1, 0.5, 0.25]);
    /* a few are drawn as a few, and never stretched into a lot: five a minute is the top until there have been more */
    expect(barsOf("fillers", [1, 2])).toEqual([0.2, 0.4]);
    expect([...FIVE, ...JUDGED].filter((key) => tallerIs(key) === "Fewer is shorter")).toEqual(["fillers", "repairs"]);
    const better: Record<string, number[]> = { pause: [0, 2, 5], range: [50, 60, 70], structure: [40, 60, 90], credibility: [40, 60, 90], engagement: [40, 60, 90], confidence: [40, 60, 90] };
    for (const [key, n] of Object.entries(better)) { const b = barsOf(key as never, n); expect(b[0], key).toBeLessThan(b[1]); expect(b[1], key).toBeLessThan(b[2]); expect(tallerIs(key as never), key).toBe("Taller is better"); }
    /* pace is how near it is to the middle of what is easy to follow, from either side: with all of that drawn as the top, somebody who always talks at a good one had a flat wall */
    const [fast, near, easy, also, slow] = barsOf("pace", [210, 170, 158, 132, 80]);
    expect(fast).toBeLessThan(near);
    expect(near).toBeLessThan(easy);
    expect(easy).toBeCloseTo(also, 5);
    expect(easy).toBeGreaterThan(0.75);
    expect(easy).toBeLessThan(1);
    expect(slow).toBeLessThan(near);
  });
  it("is the line's own dot where there was not one, and a bar where there was: the fewest there can be is never drawn as none", () => {
    expect(barsOf("fillers", [0, 0])).toEqual([0, 0]);
    expect(barsOf("repairs", [3, 0, 1])[1]).toBe(0);
    expect(barsOf("fillers", [200, 0.1])[1]).toBeGreaterThan(0.03);
    /* some of them put together, one of which had an um in it, had an um in it */
    const [first, one, none, last] = barsOf("fillers", [9, 0, 0, 1, 0, 0, 0, 4], 4);
    expect([first, none, last]).toEqual([1, 0, 4 / 9]);
    expect(one).toBeGreaterThan(0.03);
  });
  it("touches the top on pace only right where it is easy to follow", () => {
    expect(barsOf("pace", [145])).toEqual([1]);
    expect(Math.max(...barsOf("pace", [128, 170]))).toBeLessThan(0.9);
  });
  it("puts none together before they are the right way up: far too fast and far too slow are not a good one between them", () => {
    const [, middle] = barsOf("pace", [145, 80, 210, 80, 210, 145], 3);
    expect(middle).toBeLessThan(0.4);
  });
  it("is a bar for each recording while there is room, and then the same whole way as its sheet, in fewer steps", () => {
    expect([0, 1, 2, ROW_BARS, 60].map((n) => bars(rows.slice(0, n)).length)).toEqual([0, 1, 2, ROW_BARS, ROW_BARS]);
    expect(bars(rows.slice(0, 1))[0]).toBeGreaterThan(0);
    /* fewer and fewer ums: the last is the shortest of them */
    expect(bars(rows).at(-1)).toBe(Math.min(...bars(rows)));
    expect(bars(rows)[0]).toBeCloseTo(skillLine("fillers", rows, rows[0], waysOf(rows))!.bars[0], 5);
    /* only the last of them where the first could not be read */
    expect(bars(rows, null)).toEqual(skillLine("fillers", rows.slice(-ROW_BARS), null)!.bars);
  });
  it("leaves out one that cannot say, and never draws it as a nought", () => {
    expect(skillRows(["repairs"], [rep({ dimensions: null }), rep()], null)[0].bars).toHaveLength(1);
    expect(skillRows(["structure"], rows, null)[0]).toMatchObject({ value: null, bars: [] });
  });
  it("stands up out of its dots once a visit, once there is something to stand", () => {
    const five = readFileSync("components/you/Five.tsx", "utf8");
    expect(five).toMatch(/let stood = false;/);
    expect(five).toMatch(/useState\(\(\) => stood \|\| still\(\)\)/);
    expect(five).toMatch(/if \(!ready \|\| up\) return;/);
    /* as many places as a row has room for, and the seven a pane has */
    expect(five).toMatch(/slots = ROW_BARS, /);
    expect(five).toMatch(/to=\{up \? bars\.length : 0\} slots=\{slots\}/);
    /* and not before all of it is here, or it would stand up as one line and turn into another */
    expect(five).toMatch(/useStood\(rows !== null && ways !== null\)/);
  });
  it("stands on a floor, there and on the sheet, because each bar is a recording and not a voice", () => {
    const five = readFileSync("components/you/Five.tsx", "utf8"), booth = readFileSync("components/press/SoFar.tsx", "utf8");
    expect(five.match(/<Line stands /g)).toHaveLength(1);
    /* the sheet's is in a booth, laid out as the top of the Log is, and so is Since day one's (31 Dec, #995) */
    expect(five).toMatch(/<SoFar\s+hue=\{row\.hue\}\s+figure=\{row\.figure\}\s+of=\{unitOf\(row\.key\)\}/);
    expect(booth.match(/<Line stands /g)).toHaveLength(1);
    expect(booth).toMatch(/<div className="so-far booth" data-dark=""/);
  });
  it("tells a recording that had none from one nobody has made: the first is a dot in the skill's colour, and any other is taller than a dot", () => {
    for (const [file, bars] of [["app/globals.css", ".skill-bars > .line > i[data-up]"], ["app/look/lessons.css", ".so-far-plot > .line > i[data-up]"]] as const) {
      const css = readFileSync(file, "utf8"), rule = css.slice(css.indexOf(bars), css.indexOf("}", css.indexOf(bars)));
      expect(rule, bars).toMatch(/min-height: calc\(var\(--dot\) \+ 4px \* (min\(1, var\(--h\) \* 999\)|var\(--is\))\)/);
    }
  });
  it("says what it is and how it went, to somebody who cannot see it as well: a pane's number is said in the sentence that says which way is better, and one of the coach's four says what it is in plain words before it", () => {
    const five = readFileSync("components/you/Five.tsx", "utf8");
    /* a skill, as a pane (31 Dec, #989: a number is held): the figure is the number its sheet states, with its unit under it, and nobody can tell from a number which way is better, so its name to a screen reader is that sheet's own sentence, and how the last one went */
    const pane = five.slice(five.indexOf("function Pane("), five.indexOf("const PaneToCome"));
    expect(pane).toMatch(/<b className="fig" data-size="s" data-long=\{held && held\.n\.length > 3 \? "" : undefined\}>\{held\?\.n \?\? "\\u00a0"\}<\/b>/);
    expect(pane).toMatch(/aria-label=\{`\$\{row\.name\}\. \$\{says\}\$\{row\.band \? ` \$\{BAND_WORD\[row\.band\]\}` : ""\}`\}/);
    /* One of the coach's four was a row with what it is under its name. As a pane it has no room for that line, so a screen reader is told it first, and then the number in its sentence: nothing it was told is lost */
    expect(pane).toMatch(/const says = row\.hue \? \(row\.says \?\? stopped\(WHAT_IT_IS\[row\.key\]\)\) : `\$\{stopped\(WHAT_IT_IS\[row\.key\]\)\}\$\{row\.says \? ` \$\{row\.says\}` : ""\}`;/);
    /* and what it is ends in one mark: a question keeps its own, and takes no stop after it */
    expect(five).toMatch(/const stopped = \(what: string\) => \(\/\[\.!\?\]\$\/\.test\(what\) \? what : `\$\{what\}\.`\);/);
    expect(five).not.toMatch(/function Row\(/);
  });
});

describe("what the sheet says about it", () => {
  it("says something about every one of the nine, in the app's words", () => {
    for (const key of [...FIVE, ...JUDGED]) {
      expect(WORTH[key].length, key).toBeGreaterThan(20);
      expect(`${WORTH[key]} ${saysOf(key, 3)} ${saysOf(key, 0)}`, key).not.toMatch(/—|\bconfidence\b|\breps?\b/i);
    }
  });
  it("says its number in one sentence, and which way is better", () => {
    const says = (...a: Parameters<typeof saysOf>) => saysOf(...a).replace(/\u00a0/g, " ");
    expect(says("fillers", 3.84)).toBe("3.8 ums and likes a minute. Fewer is better.");
    expect(says("pause", 3.8)).toBe("3.8 clean pauses a minute. More is better.");
    expect(says("repairs", 0.9)).toBe("0.9 restarts a minute. Fewer is better.");
    expect(says("pace", 135)).toBe("135 words a minute. 130 to 160 is easy to follow.");
    expect(says("range", 63.2)).toBe("63 of every 100 words were new ones. More is better.");
    expect(says("structure", 74)).toBe("74 out of 100.");
    /* on the sheet the figure stands with what it is a number of, and which way is better is said under them: the same words, in two places */
    expect([figureOf("range", 63.2), unitOf("range"), betterIs("range", 63.2)]).toEqual(["63", "of every 100 words were new ones", "More is better."]);
    expect([unitOf("structure"), betterIs("structure", 74)]).toEqual(["out of 100", null]);
    expect(betterIs("pause", 0)).toBe("More is better.");
    expect(betterIs("fillers", 0)).toBe("Not one um or like last time.");
    /* fewer than none is nothing to ask of anybody */
    expect(says("fillers", 0)).toBe("Not one um or like last time.");
    expect(says("repairs", 0)).toBe("Last time you finished every sentence you started.");
  });
  it("places the five in words that say which way is better, and always with what that is against (#471)", () => {
    const p = placed("fillers", [rep()])!;
    expect(p).toMatch(/^Fewer ums than \d+ in 100 people$/);
    expect(p).not.toMatch(/percentile|\d+(st|nd|rd|th)\b/);
    expect(readFileSync("components/you/Five.tsx", "utf8")).toMatch(/\{where\}<\/p><p className="text-caption text-ink-2">\{PLACE_FROM\}<\/p>/);
    expect(placed("structure", [rep()])).toBeNull();
    expect(placed("pace", [])).toBeNull();
  });
  /* A first recording said "3.1 a minute, Work on this" and right under it "More than 80 in 100 people". */
  it("never beside the word that says there is work to do", () => {
    const scored = (score: number) => rep({ filler_count: 1, dimensions: { tier1: { fillers: score }, anchors: {}, tier2: null } } as never);
    expect(placed("fillers", [scored(90)])).toMatch(/^Fewer ums than/);
    expect(placed("fillers", [scored(20)])).toBeNull();
  });
  /* Somebody opened Pausing after one recording and read "More pauses between sentences than 4 in 100 speakers": the bottom four, said as praise. */
  it("only when it is good news, so nobody is told they are near the bottom", () => {
    const pauses = (n: number) => rep({ pauses: Array.from({ length: n }, (_, i) => ({ t: 3 + i * 5, len: 1.2, kind: "pre" as const })) });
    expect(placed("pause", [pauses(1)])).toBeNull();
    expect(placed("pause", [pauses(6)])).toMatch(/^More clean pauses than [5-9]\d in 100 people$/);
    const said = [...Array.from({ length: 12 }, (_, i) => pauses(i)), rep({ wpm: 60 }), rep({ wpm: 240 }), rep({ fillers: Array.from({ length: 9 }, (_, i) => ({ word: "um", t: i })) }), rep({ dimensions: { tier1: { repairs: 0 }, anchors: {}, tier2: null } as never })];
    for (const r of said) for (const key of FIVE) { const line = placed(key, [r]); if (line) expect(Number(line.match(/than (\d+) in 100/)![1])).toBeGreaterThanOrEqual(50); }
  });
});

describe("practising it", () => {
  const filed = (...ids: string[]): Filed[] => ids.map((lesson_id, i) => ({ id: `f${i}`, created_at: new Date(Date.UTC(2026, 1, 1 + i)).toISOString(), lesson_id }));
  it("opens the recorder on that skill's next practice, and comes back here", () => {
    const life = lifeOf([]);
    const href = new URL(practiseHref("pause", life, [], "all"), "http://e");
    expect(href.pathname).toBe("/rep");
    expect(href.searchParams.get("lesson")).toBe("the-landing");
    expect(href.searchParams.get("q")).toBe("1");
    expect(href.searchParams.get("back")).toBe("/you");
  });
  it("goes on with one that is begun, passes one that is done, and starts the first again once all three are", () => {
    const at = (rows: Filed[]) => { const u = new URL(practiseHref("pause", lifeOf(rows), rows, "all"), "http://e"); return `${u.searchParams.get("lesson")}:${u.searchParams.get("q")}`; };
    expect(at(filed("lesson:the-landing:1"))).toBe("the-landing:2");
    expect(at(filed("lesson:the-landing:1", "lesson:the-landing:2", "lesson:the-landing:3"))).toBe("inside-or-after:1");
    expect(at(filed("lesson:inside-or-after:2"))).toBe("inside-or-after:1");
    const every = LESSONS.filter((l) => l.trait === "pause").flatMap((l) => [1, 2, 3].map((n) => `lesson:${l.id}:${n}`));
    expect(at(filed(...every))).toBe("the-landing:1");
    /* another skill's lessons never move it */
    expect(at(filed("lesson:room-to-land:1"))).toBe("the-landing:1");
    expect(lessonNext("pace", lifeOf([])).trait).toBe("pace");
  });
  it("says it as he would, and never as practising the fault", () => {
    expect(FIVE.map(practiseLabel)).toEqual(["Practise saying fewer", "Practise pausing", "Practise finishing sentences", "Practise your pace", "Practise new words"]);
    for (const key of FIVE) expect(practiseLabel(key).split(" ").length).toBeLessThanOrEqual(4);
  });
  it("goes on with the record from one of the coach's four, which any recording is read for", () => {
    const life = lifeOf([]);
    for (const key of JUDGED) {
      expect(practiseLabel(key)).toBe("Talk for a minute");
      expect(practiseHref(key, life, [], "all")).toBe(practiseHref(life.next.skill, life, [], "all"));
    }
  });
});
