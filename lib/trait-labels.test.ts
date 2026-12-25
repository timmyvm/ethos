import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TRAITS } from "@/content/traits";
import { sinceDayOneCard } from "@/lib/since-day-one";
import { openingLine } from "./hostile-view";
import { computeMetrics, type RepMetrics } from "./metrics";
import { skillRows } from "./numbers";
import { cameraRows } from "./result-camera";
import {
  FILLERS_A_MINUTE,
  PAUSES_BETWEEN,
  WORDS_A_MINUTE,
  pausesBetween,
} from "./metric-labels";

/*
 * One skill, one unit (E32). A label that reads as a skill's name claims to be
 * that skill, so it prints what that skill is measured in everywhere else: on
 * You, and in what made a score (lib/numbers.ts). A lesson says what was counted (lib/trait-sheet.ts countIn).
 */

/** "Fillers / min" is "Fillers" a minute; a count in a recording has no rate. */
const RATE = / \/ min$| a minute$/;
/** The two that are ever said by the minute under a name of their own: two recordings, held against each other. */
const MEASURES: Partial<Record<string, string>> = { fillers: "ums and likes a minute", pace: "words a minute" };

function subject(label: string): string {
  return label.replace(RATE, "").trim().toLowerCase();
}

/** A rate is called by what it is of (MEASURES), and a skill's own label by its name. */
function traitNamed(label: string) {
  return TRAITS.find((t) => t.name.toLowerCase() === subject(label) || MEASURES[t.id] === label.toLowerCase());
}

/** Every label the results' Since day one stage draws (lib/since-day-one.ts, #526). */
function comparisonCardLabels(): string[] {
  const row = (id: string, day: number) => ({ id, created_at: `2026-10-0${day}T09:00:00Z`, duration_s: 60, wpm: 145, filler_count: 3, pauses: [], ethos_index: 600 + day, transcript: "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much." });
  return sinceDayOneCard([row("a", 1), row("b", 5)] as never)!.rows.map((r) => r.label);
}

/* The labels that say a measure in one line. The Log's What moved rows,
   which set each name over its unit (#495), went with #506. */
const labels = [
  FILLERS_A_MINUTE,
  PAUSES_BETWEEN,
  WORDS_A_MINUTE,
  ...comparisonCardLabels(),
];

describe("a label that names a trait prints that trait's unit", () => {
  it("finds the labels it holds to the rule", () => {
    // The three one-line labels and the card's rows. (You's Day 1 vs now
    // card and its shared picture went on 12 Nov, #458; the Log's What
    // moved rows with #506.)
    expect(labels.length).toBeGreaterThanOrEqual(4);
  });

  for (const label of labels) {
    it(`"${label}"`, () => {
      const trait = traitNamed(label);
      if (trait) expect(label.toLowerCase()).toBe(MEASURES[trait.id]);
    });
  }

  it("pace is said in the Pace trait's own unit, in its words (#495)", () => {
    expect(WORDS_A_MINUTE.toLowerCase()).toBe(MEASURES.pace);
  });

  it("calls the rate Ums and likes a minute, everywhere it is printed", () => {
    // Timothy, 31 October (E32): one label wherever the rate is printed. It was
    // "All fillers" while You's number was um and uh alone; every filler counts now.
    expect(FILLERS_A_MINUTE).toBe("Ums and likes a minute");
    expect(traitNamed(FILLERS_A_MINUTE)?.id).toBe("fillers");
    expect(readFileSync("lib/since-day-one.ts", "utf8").match(/fillers: FILLERS_A_MINUTE,/g)?.length).toBe(1);
    expect(comparisonCardLabels()).toContain(FILLERS_A_MINUTE);
  });
});

describe("a count under the name Fillers", () => {
  it("is how many there were in this recording and how often one came, never a bare rate", () => {
    const row = skillRows({ metrics: { ...computeMetrics([], 62), durationS: 62, fillerCount: 4, fillersPerMin: 3.9, fillers: [] } as RepMetrics, tier1: { pause: 72, fillers: 55, repairs: 66, pace: 93, range: 66 }, scored: true })[0];
    expect([row.name, row.value, row.why]).toEqual(["Fillers", "4", "About one every 15 seconds"]);
    expect(readFileSync("lib/numbers.ts", "utf8")).not.toMatch(/fillersPerMin/);
  });
});

describe("one recording's pauses between sentences (#495)", () => {
  const pauses = [
    { t: 3, len: 1.2, kind: "pre" as const },
    { t: 9, len: 1.4, kind: "mid" as const },
    { t: 14, len: 0.5, kind: "beat" as const },
    { t: 20, len: 1.1, kind: "pre" as const },
    { t: 31, len: 2.0, kind: "mid" as const },
  ];

  it("counts the pauses between sentences only, never one mid-sentence", () => {
    expect(pausesBetween(pauses)).toBe(2);
    expect(pausesBetween(null)).toBe(0);
    // Three mid-sentence pauses more is a worse take, and the count does not rise.
    const worse = [...pauses, ...pauses.filter((p) => p.kind === "mid")];
    expect(pausesBetween(worse)).toBe(2);
  });

  it("reads Pauses between sentences wherever two recordings are compared: a count, so it says no rate", () => {
    expect(PAUSES_BETWEEN).toBe("Pauses between sentences");
    const src = readFileSync("lib/since-day-one.ts", "utf8");
    expect(src).not.toMatch(/"Held pauses"|kind !== "beat"/);
    expect(src).toMatch(/PAUSES_BETWEEN,/);
    expect(src).toMatch(/pausesBetween\(/);
  });

  it("a Hostile opening is a row that says how long it was, and its numbers are on its own page (#541)", () => {
    expect(openingLine(44)).toBe("0:44, in your Log");
    for (const file of ["app/hostile/page.tsx", "components/hostile/Rows.tsx", "lib/hostile-view.ts"]) expect(readFileSync(file, "utf8"), file).not.toMatch(/"WPM"|"Held pauses"|\/min`|≥0\.8s/);
  });
});

describe("a unit is said in words (#495)", () => {
  it("no compared label prints a slash unit or wpm", () => {
    const shown = labels;
    for (const l of shown) expect(l, l).not.toMatch(/\/ ?min\b|\/ ?100|\bwpm\b|\/ recording/i);
  });

  /* The review of #495: Presence's gesture rate read "per minute" beside
     its own moments' "4 gestures a minute". One rate, one spelling. */
  it("Presence's gesture rate says a minute, as its moments do", () => {
    const rows = cameraRows({ presenceScore: 720, gestureRate: 6.4, postureDrift: 0.12, headStability: 0.9, eyeLinePct: 82, headLift: null, neckGap: null });
    expect(rows.find((r) => r.name === "Gestures")?.why).toMatch(/^6\.4 a minute\./);
    for (const r of rows) expect(r.why).not.toMatch(/per minute/i);
    expect(readFileSync("lib/presence.ts", "utf8")).toMatch(/gestures a minute/);
  });
});
