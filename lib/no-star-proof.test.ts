import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ethosIndex } from "./index-score";
import { heardOf } from "./heard";
import { computeMetrics, isScorable, starsFor, substance, type RepMetrics } from "./metrics";
import { coachSwap, proofIn, usesOf, type TakeText, type TimedWord } from "./say";
import { glanceCues, topMoment, type GlanceWin } from "./sound-recipes";
import { xpForTake } from "./xp";
import { repSource } from "./test-stubs/rep-source";

/*
 * #510 with #509 (the final pass of 19 Nov): a take with no star that says
 * a saved swap's better phrase. By the product's rules, feedback traces
 * to a timestamp and stars and XP are earned. A take with no star is a
 * take that was not scored (`starsFor`: 0 exactly when `isScorable` says
 * no, so it has no Ethos number), and it won nothing: it pays no XP
 * (#510), plays no sound and Demos does not cheer (#505), and the glance
 * proves only on a scored take with its number (#509). Say it better's
 * count follows the same rule (the #507 review's "only a stored take with
 * an Ethos number"), so the take is no use and never marks the swap heard
 * ahead of the scored take that earns the token.
 */

const SAVED = "2026-11-15T08:00:00.000Z";
const pair = coachSwap({ id: "p1", original: "the thing is", upgrade: "the point is", created_at: SAVED, rep_id: "src" });
const timed = (text: string): TimedWord[] => text.split(" ").map((word, i) => ({ word, start: i * 0.4, end: i * 0.4 + 0.3 }));

/** Twelve words, three different: under the 20-word floor, and repetitive. */
const SHORT = "the point is the point is the point is um um um";
/** A real answer that says it at 0:00. */
const REAL = `the point is ${Array.from({ length: 26 }, (_, i) => `word${i}`).join(" ")}`;

describe("a take with no star that says the better phrase (#510 with #509)", () => {
  it("has no star exactly when it was not scored, so it has no Ethos number", () => {
    const short = substance(SHORT);
    expect(isScorable(short)).toBe(false);
    expect(starsFor({ slips: 0, durationS: 8, substance: short })).toBe(0);
    const real = substance(REAL);
    expect(isScorable(real)).toBe(true);
    expect(starsFor({ slips: 0, durationS: 30, substance: real })).toBeGreaterThan(0);
  });

  it("pays no XP, plays nothing and Demos does not cheer, the proof or no proof", () => {
    expect(xpForTake(0)).toBe(0);
    expect(xpForTake(0, 2)).toBe(0);
    const win: GlanceWin = { stars: 0 };
    expect(glanceCues(win, { landAfter: 400, starStep: 300, starMs: 600 })).toEqual([]);
    expect(topMoment(win)).toBeNull();
    /* and the screen the saved phrase is said on, with its sound, is not shown for one (lib/heard.ts) */
    const metrics = { ...computeMetrics([], 8), substance: substance(SHORT) } as RepMetrics;
    expect(heardOf({ trait: "fillers", metrics, transcript: SHORT, scorable: false })).toBeNull();
  });

  it("is no use in Say it better's count, and a scored take that says it is", () => {
    const takes: TakeText[] = [
      { id: "nostar", created_at: "2026-11-16T08:00:00.000Z", transcript: SHORT, ethos_index: null, words: timed(SHORT) },
    ];
    expect(usesOf(pair, takes)).toEqual([]);
    const scored: TakeText = { id: "scored", created_at: "2026-11-17T08:00:00.000Z", transcript: REAL, ethos_index: 640, words: timed(REAL) };
    expect(usesOf(pair, [...takes, scored]).map((u) => u.repId)).toEqual(["scored"]);
    // A take whose number was not read (the proved take's own view) still counts.
    expect(usesOf(pair, [{ ...scored, ethos_index: undefined }]).map((u) => u.repId)).toEqual(["scored"]);
  });

  it("a scored take whose coach failed has stars and no Ethos number, and is no use either, as its glance shows no token", () => {
    // /api/analyze stores `ethosIndex(tier1, coach ? tier2 : null)`: a
    // coach that failed or ran out of time leaves a scored take with its
    // stars and a null number, and no mark of the meter. The glance proves
    // only beside a number or on a capped take (app/rep/page.tsx), so the
    // count, which must agree with it (#507 review), passes it by too:
    // null is not "no star" alone.
    const tier1 = { pause: 70, fillers: 70, repairs: 70, pace: 70, range: 70 };
    expect(ethosIndex(tier1, null)).toBeNull();
    expect(starsFor({ slips: 0, durationS: 30, substance: substance(REAL) })).toBeGreaterThan(0);
    const unjudged: TakeText = { id: "unjudged", created_at: "2026-11-16T09:00:00.000Z", transcript: REAL, ethos_index: null, words: timed(REAL) };
    expect(usesOf(pair, [unjudged])).toEqual([]);
    expect(usesOf(pair, [{ ...unjudged, capped: false }])).toEqual([]);
  });

  it("still holds the moment, so the first scored take to say it gets the token", () => {
    // The glance asks proofIn only of a scored take with its number
    // (app/rep/page.tsx); the swap was never marked heard by the no-star
    // take, so the scored one proves it, with where it was said.
    const proof = proofIn([pair], {}, { id: "scored", transcript: REAL, words: timed(REAL), startedAt: new Date("2026-11-17T07:59:00.000Z") });
    expect(proof).toMatchObject({ better: "the point is", at: 0 });
  });
});

/*
 * The reel's extra A (26 Nov): a free account's fourth recording of the
 * day (#514) is measured in full, its words timed, and stored with no
 * Ethos number because of the meter alone (`dimensions.capped`, lib/db.ts).
 * The phrase is in its words with its moment, and Say it better is free
 * and uncapped (#507): it counts toward "you now say on your own", and its
 * glance shows the token, so the two still agree. The guard the null
 * number was put there for (d8bfdf3, seam c of 18 Nov) stays: a take with
 * no star, and one whose coach failed, are still no use.
 */
describe("a capped take that says the better phrase (#514 with #507)", () => {
  const capped: TakeText = {
    id: "capped",
    created_at: "2026-11-16T09:00:00.000Z",
    transcript: REAL,
    ethos_index: null,
    capped: true,
    words: timed(REAL),
  };

  it("counts, with where it was said", () => {
    expect(usesOf(pair, [capped])).toEqual([{ repId: "capped", createdAt: capped.created_at, times: 1, at: 0 }]);
    // Its words not read (the list's view), it still counts, with no moment.
    expect(usesOf(pair, [{ ...capped, words: undefined }])).toEqual([{ repId: "capped", createdAt: capped.created_at, times: 1, at: null }]);
  });

  it("counts beside a scored take, newest first, and the no-star and unjudged takes stay out", () => {
    const takes: TakeText[] = [
      capped,
      { id: "nostar", created_at: "2026-11-16T10:00:00.000Z", transcript: SHORT, ethos_index: null, words: timed(SHORT) },
      { id: "unjudged", created_at: "2026-11-16T11:00:00.000Z", transcript: REAL, ethos_index: null, words: timed(REAL) },
      { id: "scored", created_at: "2026-11-17T08:00:00.000Z", transcript: REAL, ethos_index: 640, words: timed(REAL) },
    ];
    expect(usesOf(pair, takes).map((u) => u.repId)).toEqual(["scored", "capped"]);
  });

  it("keeps every rule the count holds a scored take to", () => {
    // Saved after it: not a use.
    expect(usesOf({ ...pair, savedAt: "2026-11-16T10:00:00.000Z" }, [capped])).toEqual([]);
    // The recording the swap came from: not a use.
    expect(usesOf(pair, [{ ...capped, id: "src" }])).toEqual([]);
    // The better phrase only inside the old one said again: not a use.
    const again = `the thing is ${Array.from({ length: 26 }, (_, i) => `word${i}`).join(" ")}`;
    expect(usesOf(pair, [{ ...capped, transcript: again, words: timed(again) }])).toEqual([]);
    // Its timed words read and without the phrase: not a use.
    expect(usesOf(pair, [{ ...capped, words: timed(SHORT.replace(/the point is/g, "a b c")) }])).toEqual([]);
  });

  it("proves on its own glance, so the swap is never marked heard without its token", () => {
    const proof = proofIn([pair], {}, { id: "capped", transcript: REAL, words: timed(REAL), startedAt: new Date("2026-11-16T08:59:00.000Z") });
    expect(proof).toMatchObject({ better: "the point is", said: "the thing is", at: 0 });
  });

  it("is asked for on a capped take too, and shown wherever it is proved", () => {
    const flow = repSource();
    expect(flow).toMatch(/scorable && \(result\.ethosIndex !== null \|\| capped\) && sayThen/);
    /* no other condition stands between what was proved and the screen it is said on */
    expect(flow).toMatch(/const \[heard\] = useState\(\(\) => heardOf\(\{[\s\S]*?\n    proof,\n/);
    expect(readFileSync("lib/heard.ts", "utf8")).toMatch(/if \(p\.proof\) \{[\s\S]*?\}\n  if \(p\.round\) return null;/);
    expect(flow).toMatch(/onSeen=\{showsProof\}/);
  });
});
