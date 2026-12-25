import { describe, expect, it } from "vitest";
import { TRAITS } from "@/content/traits";
import {
  BAND_WORD,
  band,
  bandOf,
  DIMENSION_NAME,
  dimensionRows,
  everyLine,
  fillerTrend,
  OKAY_AT,
  STRONG_AT,
} from "./dimension-rows";
import * as dimensionRowsModule from "./dimension-rows";
import { PACE_ZONE as HEARD } from "./glance";
import { ethosIndex, INDEX_WEIGHTS } from "./index-score";
import { levelCost } from "./traits";

const tier1 = { pause: 72, fillers: 55, repairs: 66, pace: 93, range: 66 };
const tier2 = {
  structure: { score: 64 },
  credibility: { score: 58 },
  engagement: { score: 61 },
  confidence: { score: 66 },
};

describe("a row says how it went in one word (#471)", () => {
  it("bands by the row's share of its max: Strong from 70, Okay from 50, under that Work on this", () => {
    expect(STRONG_AT).toBe(70);
    expect(OKAY_AT).toBe(50);
    expect(band(1)).toBe("strong");
    expect(band(0.7)).toBe("strong");
    expect(band(0.69)).toBe("okay");
    expect(band(0.5)).toBe("okay");
    expect(band(0.49)).toBe("work");
    expect(band(0)).toBe("work");
    expect(band(Number.NaN)).toBe("work");
    expect(BAND_WORD).toEqual({ strong: "Strong", okay: "Okay", work: "Work on this" });
  });

  it("is the same band on any max: 132/150 is 88/100", () => {
    expect(bandOf(132, 150)).toBe(bandOf(88));
    expect(bandOf(45, 50)).toBe("strong");
    expect(bandOf(24, 50)).toBe("work");
  });

  it("calls Strong from 70, the XP a trait's first level costs (#498)", () => {
    expect(STRONG_AT).toBe(70);
    expect(bandOf(70)).toBe("strong");
    expect(bandOf(69)).not.toBe("strong");
    expect(levelCost(1)).toBe(STRONG_AT);
  });
});

describe("one scale for the rows, the same Index (#471)", () => {
  const rows = dimensionRows(tier1, tier2);

  it("lists every row out of 100 in the Index's order, named for the skill", () => {
    expect(rows.map((r) => r.name)).toEqual([
      "Pausing",
      "Fillers",
      "Restarts",
      "Pace",
      "Variety",
      "Structure",
      "Credibility",
      "Engagement",
      "Steadiness",
    ]);
    expect(rows.map((r) => r.score)).toEqual([72, 55, 66, 93, 66, 64, 58, 61, 66]);
    expect(rows.every((r) => r.score >= 0 && r.score <= 100)).toBe(true);
  });

  it("keeps the Index the same number: the rows' points still sum to it", () => {
    const index = ethosIndex(tier1, {
      structure: 64,
      credibility: 58,
      engagement: 61,
      confidence: 66,
    });
    expect(rows.reduce((s, r) => s + r.points, 0)).toBe(index);
    expect(rows.map((r) => r.weight)).toEqual(Object.values(INDEX_WEIGHTS));
  });

  it("draws no row a take never had: no judged four without the coach, no Restarts row before the split", () => {
    expect(dimensionRows(tier1, null)).toHaveLength(5);
    const { repairs: _, ...old } = tier1;
    expect(dimensionRows(old, null).map((r) => r.key)).toEqual(["pause", "fillers", "pace", "range"]);
  });

  it("clamps and rounds a score as the Index reads it", () => {
    const [p] = dimensionRows({ ...tier1, pause: 104.6 }, null);
    expect(p.score).toBe(100);
    expect(dimensionRows({ ...tier1, pause: 71.6 }, null)[0].score).toBe(72);
  });
});

describe("a row goes by the name the skill has everywhere", () => {
  /* "Fillers 88" read as 88 fillers to the testers (#471). The number beside the name is the count now, and the score has its word: "4", "Okay, 55". */
  it("is the five's own names, and Steadiness for the key that says confidence", () => {
    for (const t of TRAITS) expect(DIMENSION_NAME[t.id]).toBe(t.name);
    expect(DIMENSION_NAME.confidence).toBe("Steadiness");
  });
});

describe("no foot under the rows (#484): the Index is said once, at the top", () => {
  it("no longer words the weights: #471's line is gone with the foot", () => {
    expect("weightLine" in dimensionRowsModule).toBe(false);
  });

  it("and the weights the rows carry are still the Index's own, summing to 1000", () => {
    const rows = dimensionRows(tier1, tier2);
    expect(rows.reduce((s, r) => s + r.weight, 0)).toBe(1000);
  });
});

describe("a count as people feel it (#471, plan §7)", () => {
  it("says how often, not the rate", () => {
    expect(everyLine(4, 62)).toBe("about one every 15 seconds");
    expect(everyLine(3, 65)).toBe("about one every 20 seconds");
    expect(everyLine(9, 60)).toBe("about one every 7 seconds");
    expect(everyLine(2, 140)).toBe("about one a minute");
    expect(everyLine(2, 300)).toBe("about one every 3 minutes");
  });

  it("says nothing for one or none, where it would only repeat the length", () => {
    expect(everyLine(1, 62)).toBeNull();
    expect(everyLine(0, 62)).toBeNull();
    expect(everyLine(3, 0)).toBeNull();
  });
});

describe("the trend in words, with its numbers (#471, plan §7)", () => {
  const SAID =
    "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much at all.";
  const day = (n: number) => new Date(Date.UTC(2026, 10, 2 + n, 9)).toISOString();
  /** A first week of three takes at 8, 6 and 7 fillers a minute (a minute each). */
  const week = [
    { created_at: day(0), filler_count: 8, duration_s: 60, transcript: SAID },
    { created_at: day(2), filler_count: 6, duration_s: 60, transcript: SAID },
    { created_at: day(5), filler_count: 7, duration_s: 60, transcript: SAID },
  ];
  const at = new Date(Date.UTC(2026, 10, 15, 9));

  it("says a minute of this one beside a minute of the median one then, and lets them see which way that is", () => {
    const said = (fillerCount: number, durationS = 60) => fillerTrend({ reps: week, complete: true, now: { fillerCount, durationS }, at });
    expect(said(4, 62)).toBe("That’s 3.9 a minute. It was 7 in your first week.");
    expect(said(10)).toBe("That’s 10 a minute. It was 7 in your first week.");
    expect(said(0)).toBe("Not one. It was 7 a minute in your first week.");
    // A minute with a minute, whatever each one's length: 4 fillers in 30 seconds is 8.
    expect(said(4, 30)).toBe("That’s 8 a minute. It was 7 in your first week.");
  });

  it("says nothing where it would not be honest", () => {
    // The history read does not reach the first recording.
    expect(fillerTrend({ reps: week, complete: false, now: { fillerCount: 4, durationS: 62 }, at })).toBeNull();
    // Still inside the first week.
    expect(fillerTrend({ reps: week, complete: true, now: { fillerCount: 4, durationS: 62 }, at: new Date(day(6)) })).toBeNull();
    // A first week with no fillers to be a fraction of.
    const clean = week.map((r) => ({ ...r, filler_count: 0 }));
    expect(fillerTrend({ reps: clean, complete: true, now: { fillerCount: 2, durationS: 60 }, at })).toBeNull();
    // Takes too short to score are no reading.
    const short = week.map((r) => ({ ...r, transcript: "Hi there." }));
    expect(fillerTrend({ reps: short, complete: true, now: { fillerCount: 2, durationS: 60 }, at })).toBeNull();
    expect(fillerTrend({ reps: [], complete: true, now: { fillerCount: 2, durationS: 60 }, at })).toBeNull();
  });

  it("says nothing of a take too short to score, which measured nothing (#471 review)", () => {
    // 0 fillers in 9 seconds is no reading, so never "Not one".
    expect(fillerTrend({ reps: week, complete: true, now: { fillerCount: 0, durationS: 9, scorable: false }, at })).toBeNull();
    expect(fillerTrend({ reps: week, complete: true, now: { fillerCount: 4, durationS: 62, scorable: true }, at })).toMatch(/^That’s 3\.9 a minute/);
  });
});

it("there is one pace that is easy to follow: the numbers and what he heard are held to the same two", () => {
  expect(HEARD).toEqual([dimensionRowsModule.PACE_ZONE.lo, dimensionRowsModule.PACE_ZONE.hi]);
});
