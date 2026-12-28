import { describe, expect, it } from "vitest";
import type { StoredRep as RepRow } from "./client-data";
import { firstOf, plateauLine, PLATEAU_TACTIC, type TakeNow } from "./firsts";

const SAID =
  "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";

let n = 0;
function rep(over: Partial<RepRow> = {}): RepRow {
  n += 1;
  return {
    id: `r${n}`,
    lesson_id: "f1",
    created_at: new Date(2026, 10, 1 + n, 9).toISOString(),
    duration_s: 45,
    transcript: SAID,
    wpm: 145,
    filler_count: 6,
    fillers: [{ word: "like", t: 3 }],
    pauses: [],
    stars: 2,
    focus: null,
    strength: null,
    supply: null,
    ethos_index: 600,
    audio_path: null,
    dimensions: null,
    mode: "daily",
    mods: [],
    xp_multiplier: 1,
    boss_topic_id: null,
    accuracy: null,
    capture_mode: "voice",
    delivery_metrics: null,
    presence_score: null,
    delivery_moments: null,
    ...over,
  };
}

const take = (over: Partial<TakeNow> = {}): TakeNow => ({
  durationS: 45,
  fillerCount: 6,
  repairCount: 0,
  fillersPerMin: 8,
  fillers: [{ word: "like", t: 3 }],
  pauses: [],
  ethosIndex: 600,
  scorable: true,
  ...over,
});

describe("firsts (#538)", () => {
  it("waits for the second recording: the first is Day 0's", () => {
    expect(firstOf([], take({ durationS: 64 }))).toBeNull();
  });

  it("names the first full minute with its length", () => {
    expect(firstOf([rep()], take({ durationS: 64 }))).toEqual({ id: "minute", text: "First full minute: 1:04" });
    expect(firstOf([rep({ duration_s: 61 })], take({ durationS: 64 }))).toBeNull();
  });

  it("names the first take under 3 slips with its count, restarts counted", () => {
    expect(firstOf([rep()], take({ fillerCount: 1, repairCount: 1 }))?.text).toBe("First time under 3 ums, likes and restarts: 2");
    expect(firstOf([rep()], take({ fillerCount: 1, repairCount: 2 }))).toBeNull();
    expect(firstOf([rep({ filler_count: 2 })], take({ fillerCount: 1 }))).toBeNull();
  });

  it("names the first pause that landed with its moment, withheld when a stored one may have", () => {
    const landed = take({ pauses: [{ t: 41.2, kind: "pre", verdict: "landing" }] });
    expect(firstOf([rep()], landed)?.text).toBe("First clean pause, at 0:41");
    expect(firstOf([rep({ pauses: [{ t: 9, len: 1.1, kind: "pre" }] })], landed)).toBeNull();
  });

  it("names the first recording with no “like”", () => {
    expect(firstOf([rep()], take({ fillers: [{ word: "um", t: 2 }] }))?.id).toBe("nolike");
    expect(firstOf([rep({ fillers: [] })], take({ fillers: [] }))).toBeNull();
  });

  it("says nothing on a take too short to measure", () => {
    expect(firstOf([rep()], take({ durationS: 64, scorable: false }))).toBeNull();
  });
});

describe("the plateau line (#538)", () => {
  const run = (indexes: number[], over: (i: number) => Partial<RepRow> = () => ({})) =>
    indexes.map((ethos_index, i) => rep({ ethos_index, ...over(i) }));

  it("is nothing until five takes in a row sit under the line", () => {
    const prior = run([700, 700, 700, 690, 690, 690, 690]);
    expect(plateauLine(prior, take({ ethosIndex: 720 }))).toBeNull();
    expect(plateauLine(run([700, 700]), take({ ethosIndex: 650 }))).toBeNull();
  });

  it("names the fillers when they moved", () => {
    /* A line of 700, then four under it at 10 fillers a minute, and this one at 7. */
    const prior = run([700, 700, 700, 680, 682, 684, 686], (i) => ({ filler_count: i >= 3 ? 10 : 6, duration_s: 60 }));
    expect(plateauLine(prior, take({ ethosIndex: 684, fillersPerMin: 7 }))).toEqual({
      sentence: "Ums and likes, down 3 a minute over your last 5.",
      cue: null,
    });
  });

  it("says the flat thing and the next tactic when nothing moved", () => {
    const prior = run([700, 700, 700, 690, 684, 686, 688], () => ({ filler_count: 8, duration_s: 60 }));
    const line = plateauLine(prior, take({ ethosIndex: 682, fillersPerMin: 8 }));
    expect(line?.sentence).toMatch(/^Your last 5 are all within \d+ of \d+\.$/);
    expect(line?.cue).toBe(PLATEAU_TACTIC);
    expect(JSON.stringify(line)).not.toMatch(/keep going|got this/i);
  });

  it("leaves the weekly boss out, as the line does", () => {
    const prior = run([700, 700, 700, 690, 684, 686], () => ({ filler_count: 8, duration_s: 60 }));
    prior.push(rep({ ethos_index: 500, mode: "boss" }));
    expect(plateauLine(prior, take({ ethosIndex: 682, fillersPerMin: 8 }))).toBeNull();
  });
});
