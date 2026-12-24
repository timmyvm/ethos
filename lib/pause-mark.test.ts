import { describe, expect, it } from "vitest";
import type { Pause } from "./metrics";
import { filledWords, heldPauseMarks, landedPause, pauseWhy, sharedMiss, type MarkedPause } from "./pause-mark";
import { reportJudged, type JudgedPause, type PauseVerdict } from "./pause-quality";

/*
 * The house's plain words for a pause (#490), read off the stored verdict
 * and kind: what a pause is called is never a word the app made up.
 */
describe("a pause in plain words (#490)", () => {
  const MIC = "0:15 · 1.0s with a sound in it. The mic heard it, the transcript didn't.";
  it("names each held pause by where it fell, never judged again", () => {
    expect(pauseWhy({ kind: "pre", verdict: "landing" })).toBe("between");
    expect(pauseWhy({ kind: "pre", verdict: "opening" })).toBe("between");
    expect(pauseWhy({ kind: "pre" })).toBe("between");
    expect(pauseWhy({ kind: "mid", verdict: "hesitation" })).toBe("mid");
    expect(pauseWhy({ kind: "mid" })).toBe("mid");
    expect(pauseWhy({ kind: "pre", verdict: "hesitation" })).toBe("short");
    expect(pauseWhy({ kind: "pre", verdict: "dead" })).toBe("long");
    expect(pauseWhy({ kind: "pre", verdict: "filled", note: "0:15 · silence with a filler leaning on it." })).toBe("um");
    expect(pauseWhy({ kind: "pre", verdict: "filled", note: MIC })).toBe("sound");
  });

  it("says the one reason every miss shares, or that they differ", () => {
    expect(sharedMiss([{ kind: "pre", verdict: "landing" }, { kind: "mid", verdict: "hesitation" }])).toBe("mid");
    expect(sharedMiss([{ kind: "pre", verdict: "hesitation" }])).toBe("short");
    expect(sharedMiss([{ kind: "pre", verdict: "filled", note: MIC }])).toBe("sound");
    expect(sharedMiss([{ kind: "mid", verdict: "hesitation" }, { kind: "pre", verdict: "dead" }])).toBeNull();
    expect(sharedMiss([{ kind: "pre", verdict: "landing" }, { kind: "beat", verdict: "beat" }])).toBeNull();
  });

  it("says an um where the transcript found one and a sound where only the phone heard it", () => {
    expect(filledWords([{ kind: "pre", verdict: "filled" }], 1)).toBe("had an um next to it");
    expect(filledWords([{ kind: "pre", verdict: "filled", note: MIC }], 1)).toBe("had a sound in it");
    expect(filledWords([{ kind: "pre", verdict: "filled", note: MIC }, { kind: "mid", verdict: "filled" }], 2)).toBe("had an um or a sound in them");
  });

  it("never calls a pause after a short sentence mid-sentence (the headline)", () => {
    const P = (t: number, kind: Pause["kind"], verdict: PauseVerdict): JudgedPause => ({ t, len: 1.1, kind, verdict, note: "" });
    expect(reportJudged([P(2, "mid", "hesitation"), P(9, "mid", "hesitation"), P(20, "pre", "landing")], 62).headline).toBe(
      "You paused mid-sentence twice and between sentences once. Pause where a full sentence ends."
    );
    expect(reportJudged([P(2, "pre", "hesitation"), P(9, "pre", "hesitation"), P(20, "pre", "landing")], 62).headline).toBe(
      "You paused after only a few words twice and between sentences once. Pause where a full sentence ends."
    );
    expect(reportJudged([P(2, "pre", "hesitation"), P(9, "mid", "hesitation")], 62).headline).toBe(
      "You paused mid-sentence or after only a few words twice and never between sentences. Pause where a full sentence ends."
    );
  });
});

/*
 * One rule for whether a pause did its job (DECISIONS #424): the chips between
 * their words, the score's count, his line and the row in Every number all follow
 * the verdict the recording was stored with, so a pause before a sentence with an
 * um in it is never drawn or counted as a clean one. A row from before verdicts
 * keeps the check by where it fell. Nothing here judges a pause.
 */
const VERDICTS: PauseVerdict[] = ["landing", "opening", "hesitation", "filled", "dead", "beat"];

describe("a clean pause", () => {
  it("is told by its verdict, whatever its kind", () => {
    for (const kind of ["pre", "mid"] as const) for (const verdict of VERDICTS) expect(landedPause({ kind, verdict }), `${kind} ${verdict}`).toBe(verdict === "landing" || verdict === "opening");
  });

  it("is told by its kind on one recorded before verdicts", () => {
    expect(landedPause({ kind: "pre" })).toBe(true);
    expect(landedPause({ kind: "mid" })).toBe(false);
  });

  it("is counted with the others that were held, leaving beats out", () => {
    const pauses: MarkedPause[] = [
      { kind: "pre", verdict: "opening" },
      { kind: "pre", verdict: "filled" },
      { kind: "mid", verdict: "hesitation" },
      { kind: "mid", verdict: "filled" },
      { kind: "pre", verdict: "landing" },
      { kind: "beat", verdict: "beat" },
      { kind: "beat" },
    ];
    expect(heldPauseMarks(pauses)).toEqual({ held: 5, landed: 2, searching: 3 });
    expect(heldPauseMarks([{ kind: "pre" }, { kind: "mid" }, { kind: "beat" }])).toEqual({ held: 2, landed: 1, searching: 1 });
    expect(heldPauseMarks([])).toEqual({ held: 0, landed: 0, searching: 0 });
  });
});
