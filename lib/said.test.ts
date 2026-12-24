import { describe, expect, it } from "vitest";
import { detectPauses, type FillerHit, type Pause, type Word } from "./metrics";
import { excerpt, onlyFillers, said, saidKey, type SaidPiece } from "./said";

const timed = (text: string, step = 0.5): Word[] => text.replace(/[.,?!“”]/g, "").split(/\s+/).map((word, i) => ({ word, start: i * step, end: i * step + 0.4 })) as Word[];
const show = (x: readonly SaidPiece[]) => x.map((p) => (p.kind === "cut" ? "…" : p.kind === "pause" ? `[${p.len}]` : p.text)).join("");
const isUm = (p: SaidPiece) => p.kind === "word" && p.mark === "filler";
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

describe("the part of it he is talking about", () => {
  const long = `${"I will say something plain here now. ".repeat(3)}And um that was the point. ${"Then I kept going for a while longer. ".repeat(6)}That is the end.`;
  const pieces = said({ transcript: long, words: timed(long), fillers: [{ word: "um", t: 11 }] });
  it("is the sentences with something in them, with a mark where words were left out", () => {
    const some = excerpt(pieces, isUm);
    const text = show(some);
    expect(text.startsWith("…")).toBe(true);
    expect(text.trimEnd().endsWith("…")).toBe(true);
    expect(text).toContain("And um that was the point.");
    expect(some.filter((p) => p.kind === "word").length).toBeLessThanOrEqual(40);
  });
  it("is all of it when all of it is short, and how they began when nothing is marked", () => {
    const short = said({ transcript: "One two three.", words: timed("One two three."), fillers: [] });
    expect(show(excerpt(short, isUm))).toBe("One two three.");
    expect(show(excerpt(pieces, () => false)).startsWith("I will say something plain")).toBe(true);
  });
  it("cuts a sentence nobody would read to the words round what is in it", () => {
    const run = `${"word ".repeat(40)}um ${"more ".repeat(40)}end.`;
    const p = said({ transcript: run, words: timed(run), fillers: [{ word: "um", t: 20 }] });
    const some = excerpt(p, isUm);
    expect(some.filter((x) => x.kind === "word").length).toBeLessThanOrEqual(20);
    expect(show(some)).toMatch(/^….*um.*…$/);
  });
  it("has what came after a pause as well as what came before it", () => {
    const talk = "First I walked to the station on my own. Second there was nobody at the desk that day. Third the train had already gone without me. Fourth I sat on a cold bench for an hour. Fifth somebody came and told me about the bus.";
    const spoken = timed(talk);
    /** a pause after the last word of the nth sentence */
    const after = (...ns: number[]) => {
      const ends = talk.split(" ").flatMap((w, k) => (w.endsWith(".") ? [k] : []));
      return show(excerpt(said({ transcript: talk, words: spoken, fillers: [], pauses: ns.map((n) => pause(spoken[ends[n - 1]].end + 0.02, 1.2)) }), (p) => p.kind === "pause"));
    };
    expect(after(2)).toBe("…Second there was nobody at the desk that day. [1.2]Third the train…");
    /* where that runs into the next thing they are one piece, with nothing said twice */
    expect(after(2, 3)).toBe("…Second there was nobody at the desk that day. [1.2]Third the train had already gone without me. [1.2]Fourth I sat…");
    expect(after(1, 3)).toBe("First I walked to the station on my own. [1.2]Second there was…Third the train had already gone without me. [1.2]Fourth I sat…");
  });
  it("can be read with only its fillers marked", () => {
    const p = said({ transcript: "The plan is a plan, um, a really good plan.", words: null, fillers: [] });
    expect(p.some((x) => x.kind === "word" && (x.mark === "repeat" || x.mark === "vague"))).toBe(true);
    const only = onlyFillers(p);
    expect(new Set(only.flatMap((x) => (x.kind === "word" ? [x.mark] : [])))).toEqual(new Set([null, "filler"]));
    expect(show(only)).toBe(show(p));
  });
});

describe("what can be done with the words", () => {
  const text = "So I went back home. Then I slept for a week and a half.";
  const at = (t: number): Pause => ({ t, len: 1.2, kind: "pre" }) as Pause;
  const key = (spoken: string, pauses: Pause[] = [], sound = true) => saidKey(said({ transcript: spoken, words: timed(spoken), fillers: [], pauses }), sound);
  it("says what plays, only where there is some of it", () => {
    expect(key(text)).toBe("Press a word for a better one.");
    expect(key(`Um, ${text}`)).toBe("Press a filler to hear it, or any word for a better one.");
    expect(key(text, [at(2.4)])).toBe("Press a pause to hear it, or any word for a better one.");
    expect(key(`Um, ${text}`, [at(2.4)])).toBe("Press a filler or a pause to hear it, or any word for a better one.");
  });
  it("never offers to play what nothing can play", () => {
    expect(key(`Um, ${text}`, [at(2.4)], false)).toBe("Press a word for a better one.");
  });
  it("points at the underlined words, where there are any", () => {
    expect(key("The thing is a plan. Then the plan was a plan.")).toBe("Press a word for a better one, the underlined ones first.");
  });
});
