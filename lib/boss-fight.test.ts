import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WRONG_TAKES, beatenBosses, beatenThisWeek, bossBeaten, brief, fightOf, goldNote, lastBossIndex, spanOf, type Checked } from "./boss-fight";
import type { Word } from "./metrics";

const TRUTH = ["1944 conference in New Hampshire, 44 allied nations", "Set up fixed exchange rates pegged to the US dollar", "Created the IMF and what became the World Bank", "Collapsed in 1971 when Nixon suspended dollar-gold convertibility"];
/** half a second a word, as the transcriber hands them back: no stops, and a hyphen as it likes */
const timed = (text: string): Word[] => text.split(/\s+/).map((w, i) => ({ word: w.replace(/[^\w']/g, ""), start: i / 2, end: i / 2 + 0.4 }));
const claim = (quote: string, verdict: string, point: number | null | undefined, over = {}) => ({ quote, verdict, hedged: false, why: "Because.", point, ...over });
const check = (o: Partial<Checked> = {}): Checked => ({ covered: [], claims: [], ...o });

describe("a boss is beaten", () => {
  it("over the last one's number, by any of it, and never level with it", () => {
    expect(bossBeaten({ index: 700, stars: 3, last: 666 })).toBe(true);
    expect(bossBeaten({ index: 667, stars: 1, last: 666 })).toBe(true);
    expect(bossBeaten({ index: 666, stars: 3, last: 666 })).toBe(false);
    expect(bossBeaten({ index: 650, stars: 3, last: 666 })).toBe(false);
  });

  it("with every point covered, whatever the last one was, and on a first that is the only way", () => {
    for (const last of [666, null, undefined]) expect(bossBeaten({ index: 600, stars: 1, last, all: true })).toBe(true);
    for (const last of [null, undefined]) expect(bossBeaten({ index: 900, stars: 3, last })).toBe(false);
  });

  it("never with no number or no star: the week is still open, and Games says so", () => {
    expect(bossBeaten({ index: null, stars: 2, last: 500, all: true })).toBe(false);
    expect(bossBeaten({ index: 700, stars: 0, last: 500, all: true })).toBe(false);
  });
});

const row = (mode: string, index: number | null, daysAgo: number, o = {}) => ({ id: `r${daysAgo}`, mode, lesson_id: mode === "boss" ? "boss:crispr" : "topic:t4", stars: 2, ethos_index: index, created_at: new Date(Date.UTC(2026, 11, 24 - daysAgo, 9)).toISOString(), ...o });

describe("the number to beat", () => {
  it("is the last one's before this one, whenever it was", () => {
    expect(lastBossIndex([row("boss", 640, 30), row("daily", 700, 2), row("boss", 666, 12)])).toBe(666);
    expect(lastBossIndex([row("daily", 700, 2)])).toBeNull();
    expect(lastBossIndex([row("boss", null, 3), row("boss", 610, 20)])).toBe(610);
    expect(lastBossIndex([row("boss", 700, 0, { id: "live" }), row("boss", 666, 12)], "live")).toBe(666);
    expect(lastBossIndex([row("boss", 700, 0, { id: "live" })], "live")).toBeNull();
  });

  it("is not known where nobody read them, or where the ones there were never scored", () => {
    expect(lastBossIndex(null)).toBeUndefined();
    expect(lastBossIndex([row("boss", null, 7), row("daily", 640, 1)])).toBeUndefined();
  });

  it("is found past the newest ninety", () => {
    const spine = [row("boss", 720, 90), ...Array.from({ length: 95 }, (_, i) => row("daily", 600, 80, { id: `d${i}` }))];
    expect(lastBossIndex(spine.slice(-90))).toBeNull();
    expect(lastBossIndex(spine)).toBe(720);
  });
});

describe("the ones they have beaten", () => {
  it("are each held against the one before it, in whatever order they were read", () => {
    const rows = [row("boss", 600, 1), row("boss", 640, 8), row("boss", 610, 15), row("daily", 900, 20), row("boss", 580, 22)];
    expect([...beatenBosses(rows)].sort()).toEqual(["r15", "r8"]);
    /* the same answer as the score gave on the day */
    for (const r of rows.filter((x) => x.mode === "boss")) {
      const before = rows.filter((x) => x.created_at < r.created_at);
      expect(beatenBosses(rows).has(r.id)).toBe(bossBeaten({ index: r.ethos_index, stars: r.stars, last: lastBossIndex(before) }));
    }
  });

  it("have every point where they are under it, read either way the rows have it", () => {
    expect([...beatenBosses([row("boss", 700, 9), row("boss", 640, 2, { coverage: 1 })])]).toEqual(["r2"]);
    expect([...beatenBosses([row("boss", 700, 9), row("boss", 640, 2, { accuracy: { coverage: 1 } })])]).toEqual(["r2"]);
    expect([...beatenBosses([row("boss", 700, 9), row("boss", 640, 2, { coverage: 0.8 })])]).toEqual([]);
    expect([...beatenBosses([row("boss", 700, 9, { coverage: 1 })])]).toEqual(["r9"]);
  });

  it("are never one that was not scored, which is nothing to beat either", () => {
    expect([...beatenBosses([row("boss", 600, 9), row("boss", null, 5, { coverage: 1 }), row("boss", 601, 2)])]).toEqual(["r2"]);
  });

  it("are this week's until Monday, on the phone's own calendar", () => {
    /* the 24th is a Thursday, and its Monday the 21st */
    const now = new Date(2026, 11, 24, 12);
    const at = (d: number, h = 9) => new Date(2026, 11, d, h).toISOString();
    const last = row("boss", 600, 15);
    expect(beatenThisWeek([last, row("boss", 640, 2, { created_at: at(22) })], now)).toBe(true);
    expect(beatenThisWeek([last, row("boss", 640, 2, { created_at: at(22) })], new Date(2026, 11, 28, 0, 1))).toBe(false);
    expect(beatenThisWeek([last, row("boss", 640, 4, { created_at: at(20, 23) })], now)).toBe(false);
    expect(beatenThisWeek([last, row("boss", 590, 2, { created_at: at(22) })], now)).toBe(false);
  });
});

describe("when some of their words were said", () => {
  const words = timed("So, um, it was in 1944, in New Hampshire. It was dollar gold, that's the thing.");
  it("is from the first of them to the last, however they were stopped and spelt", () => {
    expect(spanOf("It was in 1944 in New Hampshire", words)).toEqual({ from: 1, until: 4.4 });
    expect(spanOf("dollar-gold, that’s the thing", words)).toEqual({ from: 5.5, until: 7.9 });
  });
  it("is never the middle of a word, a part of what was asked for, or a guess", () => {
    expect(spanOf("t was", timed("it was"))).toBeNull();
    expect(spanOf("in New Hampshire in 1944", words)).toBeNull();
    for (const none of [null, undefined, []]) expect(spanOf("in 1944", none)).toBeNull();
    expect(spanOf("...", words)).toBeNull();
  });
});

describe("the fight", () => {
  const words = timed("They set up the IMF. It was in 1944 in New Hampshire and every currency was pegged to gold.");
  const checked = check({ covered: [0, 2], claims: [
    claim("They set up the IMF", "supported", 2),
    claim("It was in 1944 in New Hampshire", "supported", 0),
    claim("every currency was pegged to gold", "contradicted", 1, { hedged: true, why: "They were pegged to the dollar." }),
  ] });
  const fight = fightOf({ checked, truth: TRUTH, words });

  it("is every point the reading had, in its order, with the words that covered it and when", () => {
    expect(fight.points.map((p) => p.truth)).toEqual(TRUTH);
    expect(fight.points.map((p) => p.covered)).toEqual([true, false, true, false]);
    expect(fight.points[0]).toMatchObject({ said: "It was in 1944 in New Hampshire", at: { from: 2.5, until: 5.9 } });
    expect(fight).toMatchObject({ covered: 2, of: 4, wrong: [{ quote: "every currency was pegged to gold", why: "They were pegged to the dollar.", hedged: true }] });
  });

  it("claims nothing the check did not say", () => {
    /* covered, and no claim tied to it: the point is there and nobody's words are put beside it */
    const older = fightOf({ checked: check({ covered: [0], claims: [claim("It was in 1944", "supported", undefined), claim("in New Hampshire", "supported", null)] }), truth: TRUTH, words });
    expect(older.points[0]).toEqual({ truth: TRUTH[0], covered: true, said: null, at: null });
    /* words tied to a point it does not count as covered, or that did not check out, are not proof of it */
    const mixed = fightOf({ checked: check({ covered: [1], claims: [claim("It was in 1944", "supported", 0), claim("pegged to gold", "contradicted", 1), claim("every currency", "unverifiable", 1)] }), truth: TRUTH, words });
    expect(mixed.points.map((p) => [p.covered, p.said])).toEqual([[false, null], [true, null], [false, null], [false, null]]);
    /* a place that is not a point is nothing */
    expect(fightOf({ checked: check({ covered: [9, -1] }), truth: TRUTH }).covered).toBe(0);
  });
});

describe("what is said of it", () => {
  it("says what gold is the first time, and how many there are after that", () => {
    expect(goldNote(1).line).toBe("A boss you beat is cut in gold. That’s your first.");
    expect(goldNote(2).line).toBe("2 bosses beaten, both of them gold.");
    expect(goldNote(3).line).toBe("3 bosses beaten, all of them gold.");
  });

  it("cuts a long quote between two words, and leaves a short one alone", () => {
    expect(brief("It was in 1944")).toBe("It was in 1944");
    const long = "and then what happens is that every single currency in the whole world gets pegged to the dollar, and the dollar to gold";
    expect(brief(long)).toMatch(/^and then .*…$/);
    expect(brief(long).length).toBeLessThanOrEqual(69);
    expect(long.startsWith(`${brief(long).slice(0, -1)}`)).toBe(true);
    expect(long[brief(long).length - 1]).toMatch(/[\s,]/);
  });
});

/* Today's record is drawn with these, so they may not bring fifty two topics with them. */
it("reads no topic", () => {
  expect(readFileSync("lib/boss-fight.ts", "utf8")).not.toMatch(/from "\.\/(cold-topics|boss|rep-config)"/);
});

/* "It cost less" was said beside a number that had not gone down. What it costs is Accuracy, and by how much is the check's own arithmetic. */
it("takes off for a wrong fact what the score takes, from one place", () => {
  expect(WRONG_TAKES).toEqual({ sure: 18, unsure: 6 });
  expect(readFileSync("lib/accuracy.ts", "utf8")).toMatch(/confidentlyWrong \* WRONG_TAKES\.sure \+ hedgedWrong \* WRONG_TAKES\.unsure/);
});
