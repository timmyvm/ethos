import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { UNSURE, WRONG_TAKES, beatenBosses, beatenThisWeek, bossBeaten, bossUnder, brief, checkedLine, fightOf, goldNote, lastBossIndex, pointsHead, spanOf, wrongSay, type Checked } from "./boss-fight";
import { fightCues, fightShow } from "./fight-show";
import { glanceFindings, hapticsForCues } from "./haptic-cues";
import type { Word } from "./metrics";
import { READ_MS } from "./score-show";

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

describe("his going through it", () => {
  const point = (covered: boolean, from?: number) => ({ truth: "x", covered, said: null, at: from === undefined ? null : { from, until: from + 2 } });
  const fightWith = (points: ReturnType<typeof point>[]) => ({ points, covered: points.filter((p) => p.covered).length, of: points.length });
  const every = [
    fightWith([point(true, 5), point(true, 20), point(true, 12), point(true, 40)]),
    fightWith([point(true, 40), point(false), point(true, 5), point(true), point(false)]),
    fightWith([point(false), point(false), point(false), point(false), point(false)]),
    fightWith([point(true), point(true), point(true), point(true), point(true)]),
  ];

  it("stands them up in the order they were said, one at a time, and what has no second after those", () => {
    expect(fightShow(every[0], 60).order).toEqual([0, 2, 1, 3]);
    expect(fightShow(every[1], 60).order).toEqual([2, 0, 3]);
    const { at } = fightShow(every[0], 60);
    at.points.slice(1).forEach((t, i) => expect(t - at.points[i]).toBeGreaterThanOrEqual(460));
  });

  it("is in order, names what was missed once he is through, and is never long", () => {
    for (const f of every) {
      const show = fightShow(f, 60);
      expect([...show.beats].sort((a, b) => a - b)).toEqual(show.beats);
      expect(show.at.missed === null).toBe(f.covered === f.of);
      if (show.at.missed !== null) expect(show.at.missed).toBeGreaterThan(show.at.end);
      expect(show.at.key).toBeLessThan(5600);
      expect(show.beats.at(-1)).toBe(show.at.key);
    }
    /* with nothing covered he still reads all of it, as he does for the score */
    expect(fightShow(every[2], 60).at.end).toBeGreaterThanOrEqual(READ_MS);
  });

  it("goes along the recording and never back, and is where a point was said as it stands", () => {
    for (const f of every) for (const seconds of [60, 0]) {
      const { path, order, at } = fightShow(f, seconds);
      expect(path[0].to).toBe(0);
      expect(path.at(-1)).toEqual({ ms: at.end, to: 1 });
      path.slice(1).forEach((p, i) => { expect(p.ms).toBeGreaterThanOrEqual(path[i].ms); expect(p.to).toBeGreaterThanOrEqual(path[i].to); });
      if (seconds) order.forEach((i, k) => { const said = f.points[i].at; if (said) expect(path.find((p) => p.ms === at.points[k])!.to).toBeCloseTo(said.until / 60); });
    }
  });

  it("sounds and is felt as a star is, keeps the haptic budget, and is silent where nothing was covered", () => {
    for (const f of every) {
      const show = fightShow(f, 60);
      for (const c of show.cues.filter((c) => c.slot.startsWith("point"))) expect(c.sound).toMatch(/^star-/);
      expect(show.cues.some((c) => c.sound === "star-3")).toBe(f.covered === f.of);
      expect(show.cues.some((c) => c.slot === "head")).toBe(f.covered === f.of);
      expect(glanceFindings(hapticsForCues(show.cues), "head")).toEqual([]);
      expect(fightCues(show, false)).toBe(show.cues);
      expect(fightCues(show, true)).toHaveLength(f.covered ? 1 : 0);
    }
  });
});

describe("what is said of it", () => {
  it("is how many points, in the fewest words that are true", () => {
    expect([5, 3, 1, 0].map((covered) => pointsHead({ covered, of: 5 }))).toEqual(["All 5 points", "3 of 5 points", "1 of 5 points", "None of the 5 points"]);
    /* and while he goes: what the first screen called them, then how many are standing */
    expect([0, 1, 5].map((up) => pointsHead({ covered: 5, of: 5 }, up))).toEqual(["5 points to cover", "1 of 5 points", "5 of 5 points"]);
  });

  it("is how many things were wrong, in a line he can say", () => {
    expect([1, 2, 5].map(wrongSay)).toEqual(["**One thing** you said was wrong.", "**2 things** you said were wrong.", "**5 things** you said were wrong."]);
  });

  it("never says nothing was wrong over something that was", () => {
    const line = (...hedged: boolean[]) => checkedLine({ covered: 3, of: 4, wrong: hedged.map((h) => ({ hedged: h })) });
    expect(line()).toBe("3 of 4 points covered. Nothing you said was wrong");
    expect(line(true)).toBe("3 of 4 points covered. One thing wrong, and you said you weren’t sure");
    expect(line(false)).toBe("3 of 4 points covered. One thing wrong");
    expect(line(false, true)).toBe("3 of 4 points covered. 2 things wrong, and you said you weren’t sure of one");
    for (const all of [[true], [false], [true, true], [false, true]]) expect(line(...all)).not.toMatch(/nothing/i);
  });

  it("is beaten, or by how much it was not, against the one number", () => {
    const under = (o: Partial<Parameters<typeof bossUnder>[0]>) => { const x = bossUnder({ index: 648, last: 621, beaten: false, ...o }); return [x.under, x.more]; };
    expect(under({ beaten: true })).toEqual(["Boss beaten", "27 over your last"]);
    expect(under({ beaten: true, all: true })).toEqual(["Boss beaten", "Every point, and 27 over your last"]);
    expect(under({ beaten: true, all: true, last: 700 })).toEqual(["Boss beaten", "Every point covered"]);
    expect(under({ beaten: true, all: true, last: null })).toEqual(["Boss beaten", "Every point covered"]);
    expect(under({ beaten: true, best: { past: 640 } })).toEqual(["Boss beaten", "Your best yet, past 640"]);
    expect(under({ last: 661 })).toEqual(["13 short of your last boss", null]);
    expect(under({ last: 648 })).toEqual(["Right on your last boss", null]);
    expect(under({ last: null })).toEqual(["Your first weekly boss", "The next one has 648 to beat"]);
    expect(under({ last: undefined })).toEqual([null, null]);
    expect(under({ last: null, best: { past: null } })).toEqual(["Your best yet", null]);
  });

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
it("says what a wrong fact takes, in the figures it takes", () => {
  expect(UNSURE).toBe("You said you weren’t sure, so it took 6 off your accuracy, not 18.");
  expect(WRONG_TAKES).toEqual({ sure: 18, unsure: 6 });
  expect(readFileSync("lib/accuracy.ts", "utf8")).toMatch(/confidentlyWrong \* WRONG_TAKES\.sure \+ hedgedWrong \* WRONG_TAKES\.unsure/);
});
