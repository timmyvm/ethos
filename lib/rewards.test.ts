import { describe, expect, it } from "vitest";
import type { RepRow } from "./client-data";
import { computeMetrics, substance, type RepMetrics } from "./metrics";
import {
  landedHeard,
  personalBests,
  repairCue,
  MOST_PAUSES,
} from "./rewards";

/** Enough words to score (`isScorable`): these are real takes. */
const SAID =
  "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";

const metrics = (over: Partial<RepMetrics> = {}): RepMetrics => ({
  ...computeMetrics([], 60),
  substance: substance(SAID),
  durationS: 60,
  wpm: 145,
  fillerCount: 3,
  fillersPerMin: 3,
  heldPauses: 2,
  composedPauses: 0,
  midSentencePauses: 2,
  stars: 2,
  ...over,
});

const rep = (over: Partial<RepRow> = {}): RepRow =>
  ({
    id: Math.random().toString(36),
    duration_s: 60,
    transcript: SAID,
    filler_count: 6,
    ethos_index: 600,
    pauses: [],
    created_at: new Date().toISOString(),
    ...over,
  }) as RepRow;

describe("repairCue", () => {
  /* The day after a missed one, while two recordings of 20+ words can keep
     it (lib/streak.ts repairState, closure.md row 14): said over Record. */
  it("says what keeps the run, before the first and before the second", () => {
    const first = repairCue({ run: 5, counted: 0 });
    const second = repairCue({ run: 5, counted: 1 });
    expect(first).toBe("Two recordings of 20+ words keep your 5 days in a row");
    expect(second).toBe("One more of 20+ words keeps your 5 days in a row");
    for (const line of [first, second]) {
      expect(line).not.toMatch(/[\u2014\u2013]|lose|lost|before midnight|hours? left/i);
      // Both name the condition: a take under 20 words is stored unscorable
      // and keeps nothing (lib/streak.ts repairAfterTake), so neither line
      // promises a keep that take would not give (the psych review).
      expect(line).toMatch(/20\+ words/);
    }
  });
});

describe("personalBests", () => {
  it("stays quiet on the very first rep", () => {
    expect(personalBests([], metrics(), 700)).toEqual([]);
  });

  it("compares against every prior rep, including the most recent", () => {
    // The regression: treating the argument as "history minus the new
    // recording" dropped the 640 and claimed the record was 600.
    const out = personalBests(
      [rep({ ethos_index: 600 }), rep({ ethos_index: 640 })],
      metrics(),
      700
    );
    expect(out[0].headline).toBe("Best Ethos yet");
    expect(out[0].detail).toBe("700, past your 640");
  });

  it("counts a single prior rep as a record to beat", () => {
    const out = personalBests([rep({ ethos_index: 600 })], metrics(), 700);
    expect(out[0].detail).toBe("700, past your 600");
  });

  it("says nothing when the rep did not beat anything", () => {
    const out = personalBests(
      [
        rep({ ethos_index: 800, filler_count: 0 }),
        rep({ ethos_index: 810, filler_count: 0 }),
      ],
      metrics({ fillersPerMin: 9, heldPauses: 0 }),
      600
    );
    expect(out).toEqual([]);
  });

  /* A two-word take read "Cleanest recording yet, 0/min, under your 3". */
  it("holds and breaks no record with a take too short to score", () => {
    const prior = [rep({ filler_count: 5 }), rep({ filler_count: 3 })];
    const short = metrics({ substance: substance("Okay then."), fillersPerMin: 0, heldPauses: 9 });
    expect(personalBests(prior, short, null)).toEqual([]);
    // A stored short take at 0 fillers a minute is no best to beat.
    const out = personalBests(
      [...prior, rep({ transcript: "Hi.", filler_count: 0, duration_s: 3 })],
      metrics({ fillersPerMin: 1 }),
      null
    );
    expect(out.map((b) => b.detail)).toContain("1 filler a minute, under your 3");
    // Nothing measured before it: nothing to beat, and no "past -Infinity".
    expect(personalBests([rep({ transcript: "Hi." })], metrics({ heldPauses: 4 }), null)).toEqual([]);
  });

  /* The review of #490: the record is a count, never an amount of
     silence ("Most silence you've held"). Since the reel's honest wins
     (build 6) it counts pauses between sentences only, #495's rule on the
     Log: a pause mid-sentence is the fault Demos names, so more of them
     never breaks a record. */
  const pause = (t: number, kind: "pre" | "mid" | "beat") => ({ t, len: kind === "beat" ? 0.4 : 1.1, kind });
  const pauses = (pre: number, mid: number) => [
    ...Array.from({ length: pre }, (_, i) => pause(2 + i * 5, "pre")),
    ...Array.from({ length: mid }, (_, i) => pause(3 + i * 5, "mid")),
    pause(40, "beat"),
  ];

  it("breaks no pause record with more pauses mid-sentence", () => {
    const out = personalBests(
      [rep({ pauses: pauses(3, 0) })],
      metrics({ heldPauses: 8, composedPauses: 2, midSentencePauses: 6, pauses: pauses(2, 6) }),
      null
    );
    expect(out.map((b) => b.headline)).not.toContain(MOST_PAUSES);
  });

  it("counts pauses between sentences against the most in any earlier recording", () => {
    const out = personalBests(
      [rep({ pauses: pauses(3, 0) }), rep({ pauses: pauses(1, 7) }), { ...rep(), pauses: null } as unknown as RepRow],
      metrics({ heldPauses: 4, composedPauses: 4, midSentencePauses: 0, pauses: pauses(4, 0) }),
      null
    );
    expect(out.find((b) => b.headline === MOST_PAUSES)).toEqual({
      headline: "Most pauses yet",
      detail: "4 pauses between sentences, past your 3",
    });
    expect(out.map((b) => b.headline)).not.toContain("Most silence you've held");
  });

  /* The review of build 6: a pause before a sentence that ran past 3.5
     seconds (dead) or had an um next to it (filled) is the fault the same
     sheet names, so the record counts the pauses that landed
     (landedHeard), never every pause of kind "pre". */
  const judgedPre = (t: number, verdict: "landing" | "opening" | "dead" | "filled", len = 1.2) => ({
    t,
    len,
    kind: "pre" as const,
    verdict,
    note: "",
  });
  const judged = (ps: ReturnType<typeof judgedPre>[]) => ps as unknown as RepMetrics["pauses"];

  it("breaks no pause record with dead air or an um between sentences", () => {
    const prior = [rep({ pauses: judged([judgedPre(5, "landing"), judgedPre(15, "landing"), judgedPre(25, "landing")]) })];
    const current = metrics({
      heldPauses: 4,
      composedPauses: 4,
      midSentencePauses: 0,
      pauses: judged([judgedPre(5, "landing"), judgedPre(15, "dead", 4.5), judgedPre(25, "dead", 5), judgedPre(40, "filled", 1)]),
    });
    expect(personalBests(prior, current, null).map((b) => b.headline)).not.toContain(MOST_PAUSES);
    expect(landedHeard(current)).toBe(1);
  });

  /* An earlier recording's best is every pause it stored before a
     sentence, read by kind and never by its verdicts (#422: no path that
     reads a stored recording moves with them, lib/stored-scores.test.ts).
     It is never below what landed on it, so it can only withhold a record. */
  it("says the pauses that landed, against every pause an earlier recording stored between sentences", () => {
    // 5 pauses before a sentence earlier, 2 of them landed: its best is 5.
    const prior = [
      rep({
        pauses: judged([
          judgedPre(5, "landing"),
          judgedPre(15, "opening"),
          judgedPre(25, "dead", 4),
          judgedPre(35, "filled"),
          judgedPre(45, "filled"),
        ]),
      }),
    ];
    const landed = (n: number) =>
      metrics({
        heldPauses: n + 1,
        composedPauses: n + 1,
        midSentencePauses: 0,
        pauses: judged([...Array.from({ length: n }, (_, i) => judgedPre(5 + i * 8, "landing")), judgedPre(70, "dead", 4)]),
      });
    expect(personalBests(prior, landed(3), null).map((b) => b.headline)).not.toContain(MOST_PAUSES);
    // Judged again, the same rows read the same best.
    const rejudged = prior.map((r) => ({ ...r, pauses: judged(r.pauses.map((p) => ({ ...(p as ReturnType<typeof judgedPre>), verdict: "landing" as const }))) }));
    expect(personalBests(rejudged, landed(3), null)).toEqual(personalBests(prior, landed(3), null));
    const record = personalBests(prior, landed(6), null).find((b) => b.headline === MOST_PAUSES);
    expect(record?.detail).toBe("6 pauses between sentences, past your 5");
    expect(landedHeard(landed(6))).toBe(6);
  });

  /* DESIGN rule 8: unknown is never zero. A recording with no pause list
     measured no pauses, so it holds no best of 0 to be "past". */
  it("holds no pause best on a recording with no pause list", () => {
    const unknown = { ...rep(), pauses: null } as unknown as RepRow;
    const current = metrics({ heldPauses: 2, composedPauses: 2, midSentencePauses: 0, pauses: pauses(2, 0) });
    expect(personalBests([unknown, unknown], current, null).map((b) => b.headline)).not.toContain(MOST_PAUSES);
    const out = personalBests([unknown, rep({ pauses: pauses(1, 0) })], current, null);
    expect(out.find((b) => b.headline === MOST_PAUSES)?.detail).toBe("2 pauses between sentences, past your 1");
  });

  it("says one pause in the singular", () => {
    const out = personalBests(
      [rep({ pauses: pauses(0, 5) })],
      metrics({ heldPauses: 1, composedPauses: 1, midSentencePauses: 0, pauses: pauses(1, 0) }),
      null
    );
    expect(out.find((b) => b.headline === MOST_PAUSES)?.detail).toBe("1 pause between sentences, past your 0");
  });

  it("names the number it beat, every time", () => {
    const out = personalBests(
      [rep({ ethos_index: 500, filler_count: 12 }), rep({ ethos_index: 520 })],
      metrics({ fillersPerMin: 1, heldPauses: 5 }),
      900
    );
    expect(out.length).toBeGreaterThan(0);
    for (const b of out) expect(b.detail).toMatch(/\d/);
  });
});
