import { describe, expect, it } from "vitest";
import { detectPauses, type FillerHit, type Pause, type Word } from "./metrics";
import { said, type SaidPiece } from "./said";

const timed = (text: string, step = 0.5): Word[] => text.replace(/[.,?!“”]/g, "").split(/\s+/).map((word, i) => ({ word, start: i * step, end: i * step + 0.4 })) as Word[];
const show = (x: readonly SaidPiece[]) => x.map((p) => (p.kind === "cut" ? "…" : p.kind === "pause" ? `[${p.len}]` : p.text)).join("");
const pause = (t: number, len: number, kind: Pause["kind"] = "pre"): Pause => ({ t, len, kind }) as Pause;

describe("the words with their pauses", () => {
  const text = "So um I went home. Then I slept.";
  const words = timed(text);
  const fillers: FillerHit[] = [{ word: "um", t: 0.5 }];
  it("puts each pause between the two words it was between, after the full stop", () => {
    expect(show(said({ transcript: text, words, fillers, pauses: [pause(2.4, 1.1)] }))).toBe("So um I went home. [1.1]Then I slept.");
  });
  it("draws only the pauses the score counts, and none before the first word or after the last", () => {
    expect(show(said({ transcript: text, words, fillers, pauses: [pause(2.4, 0.5), pause(1, 2, "beat"), pause(-1, 1), pause(3.9, 2)] }))).toBe(text);
  });
  it("leaves none of them out of a long one, however many beats there are between (the review of #424)", () => {
    for (const o of [{ words: 60, heldEvery: 12 }, { words: 225, heldEvery: 9 }, { words: 700, heldEvery: 40 }]) {
      const spoken: Word[] = [];
      let t = 0.4;
      for (let i = 0; i < o.words; i++) {
        const ends = (i + 1) % o.heldEvery === 0;
        spoken.push({ word: `word${i}${ends ? "." : ""}`, start: t, end: t + 0.35 } as Word);
        t += 0.4 + (ends ? 1.2 : (i + 1) % 5 === 0 ? 0.45 : 0);
      }
      const pauses = detectPauses(spoken);
      const held = pauses.filter((p) => p.kind !== "beat");
      const drawn = said({ transcript: spoken.map((w) => w.word).join(" "), words: spoken, fillers: [], pauses }).flatMap((p) => (p.kind === "pause" ? [p.t] : []));
      expect(held.length).toBeGreaterThan(3);
      expect(drawn, `${o.words} words`).toEqual(held.map((p) => p.t));
    }
  });
  it("never guesses: with no timed words there are no pauses to place", () => {
    expect(show(said({ transcript: text, words: null, fillers: null, pauses: [pause(2.4, 1.1)] }))).toBe(text);
  });
});
