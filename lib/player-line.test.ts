import { describe, expect, it } from "vitest";
import type { Pause } from "./metrics";
import { partOf, playedLine, wordAt, type PlayedWord } from "./player-line";
import { said } from "./said";
import { tell } from "./telling";

describe("the line a Player draws", () => {
  const told = tell("I'd ask for the raise. … Then I'd stop talking.", { quiet: 1.4 });
  it("is as many places as the line has, each a bar or a dot, for a second and for ninety", () => {
    for (const seconds of [0.4, 1, 5, 90]) {
      const l = playedLine({ seconds });
      expect(l.bars).toHaveLength(48);
      expect(l.bars.every((b) => b >= 0 && b <= 1)).toBe(true);
      expect(l.bars.some((b) => b > 0.2)).toBe(true);
    }
  });
  it("is drawn from the words where nobody knows how loud it was: a quiet is dots, and only a quiet", () => {
    const l = playedLine({ seconds: told.seconds, words: told.words });
    expect(l.quiets.size).toBeGreaterThan(8);
    l.bars.forEach((b, i) => expect(b === 0, `place ${i}`).toBe(l.quiets.has(i)));
  });
  it("marks an um with one place however long it was, and never two of them with the same one", () => {
    const l = playedLine({ seconds: 4, words: [{ text: "so", at: 0, len: 0.4 }, { text: "um", at: 0.4, len: 0.6, kind: "um" }, { text: "uh", at: 1, len: 0.02, kind: "um" }, { text: "yes", at: 1.1, len: 0.5 }] });
    expect(l.ums).toHaveLength(2);
    expect(new Set(l.ums).size).toBe(2);
    for (const i of l.ums) expect(l.bars[i]).toBeGreaterThanOrEqual(0.5);
  });
  it("knows which of its bars are what the sentence turns on, and there are none where nothing is", () => {
    const at = (slow?: number) => { const w = tell("Nobody noticed, and *it saved ten thousand dollars.*", { slow }); return { w, l: playedLine({ seconds: w.seconds, over: 6, words: w.words }) }; };
    const [quick, slow] = [at(), at(2)];
    for (const { w, l } of [quick, slow]) {
      const from = w.words.find((x) => x.kind === "point")!.at, each = 6 / 48;
      for (const i of l.points) { expect(l.bars[i], `place ${i}`).toBeGreaterThan(0); expect((i + 1) * each, `place ${i}`).toBeGreaterThan(from); }
    }
    /* said twice as slowly it takes twice the line, or a place either way */
    expect(Math.abs(slow.l.points.size - 2 * quick.l.points.size)).toBeLessThanOrEqual(2);
    expect(playedLine({ seconds: told.seconds, words: told.words }).points.size).toBe(0);
    expect(playedLine({ seconds: 9, ums: [2], quiets: [{ at: 4, len: 1 }] }).points.size).toBe(0);
  });
  it("is a dot between two words with air between them, and not between two that run on", () => {
    const words = (gap: number): PlayedWord[] => [{ text: "one", at: 0, len: 0.5 }, { text: "two", at: 0.5 + gap, len: 0.5 }];
    expect(playedLine({ seconds: 2, words: words(0.2) }).bars.slice(0, 28).filter((b) => b === 0)).toHaveLength(0);
    expect(playedLine({ seconds: 2, words: words(0.8) }).bars.slice(0, 40).filter((b) => b === 0).length).toBeGreaterThan(10);
  });
  it("stops where it stops, on a line as long as the longer one beside it", () => {
    const l = playedLine({ seconds: 3, over: 6 });
    expect(l.bars.slice(24)).toEqual(Array(24).fill(0));
    expect(l.quiets.size).toBe(0);
  });
  it("takes how loud it was as it comes, however many places that has", () => {
    expect(playedLine({ seconds: 10, bars: [1, 0, 1] }).bars).toEqual([...Array(16).fill(1), ...Array(16).fill(0), ...Array(16).fill(1)]);
  });
});

describe("a stretch of a recording", () => {
  const list = [["So", 10], ["um", 10.4], ["I", 11], ["went", 11.2], ["home", 11.5], ["Then", 14], ["I", 14.2], ["slept", 14.4]] as const;
  const words = list.map(([word, start]) => ({ word, start, end: start + 0.2 }));
  const fillers = [{ word: "um", t: 10.4 }], pauses = [{ t: 11.8, len: 2.1, kind: "stop" } as unknown as Pause];
  const pieces = said({ transcript: "So, um, I went home. Then I slept.", words, fillers, pauses });
  it("counts everything from where it starts, and leaves out what is outside it", () => {
    const p = partOf({ from: 10, until: 14.1, pieces, fillers, pauses });
    expect(p.seconds).toBeCloseTo(4.1);
    expect(p.words.map((w) => [w.text, w.kind ?? "word", Number(w.at.toFixed(1))])).toEqual([["So,", "word", 0], ["um,", "um", 0.4], ["I", "word", 1], ["went", "word", 1.2], ["home.", "word", 1.5], ["", "quiet", 1.8], ["Then", "word", 4]]);
    expect(p.ums.map((t) => Number(t.toFixed(1)))).toEqual([0.4]);
    expect(p.quiets).toHaveLength(1);
  });
  it("shows only the pauses it is asked to, and still knows of the others", () => {
    const p = partOf({ from: 10, until: 15, pieces, pauses, chips: () => false });
    expect(p.words.some((w) => w.kind === "quiet")).toBe(false);
    expect(p.quiets).toHaveLength(1);
  });
  it("starts in the middle without the end of what came before", () => {
    expect(partOf({ from: 11.4, until: 15, pieces }).words.map((w) => w.text)).toEqual(["home.", "", "Then", "I", "slept."]);
  });
});

it("which word has been said, at any second of it", () => {
  const words = [{ text: "a", at: 0 }, { text: "b", at: 1 }, { text: "c", at: 2 }];
  expect([-0.5, 0, 0.9, 1, 5].map((t) => wordAt(words, t))).toEqual([-1, 0, 0, 1, 2]);
});
