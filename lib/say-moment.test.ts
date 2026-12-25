import { describe, expect, it } from "vitest";
import { momentOf, unheard } from "./say-moment";

/** Whisper's timed words for a transcript: 0.4 s a word, and a breath after each full stop. */
function timed(text: string) {
  let t = 1;
  return text.split(/\s+/).map((tok) => {
    const w = { word: tok.replace(/[^\p{L}\p{N}']/gu, ""), start: Math.round(t * 100) / 100, end: Math.round((t + 0.3) * 100) / 100 };
    t += 0.4 + (/[.?!]$/.test(tok) ? 1 : 0);
    return w;
  });
}
const take = (transcript: string) => ({ id: "r1", created_at: "2026-12-13T09:00:00Z", transcript });
const said = (m: ReturnType<typeof momentOf>) => m!.words.map((w) => (w.kind ? `[${w.kind} ${w.text}]` : w.text)).join(" ");
const TEXT = "The wedding was a lot of work. We had to make a decision about the venue before anything else. That took a month.";

describe("where a phrase was said", () => {
  it("is the sentence it was in, first word to last, and no more of the recording", () => {
    const m = momentOf(take(TEXT), timed(TEXT), { phrase: "make a decision about" })!;
    const words = timed(TEXT), we = words.find((w) => w.word === "We")!, last = words.find((w) => w.word === "else")!;
    expect(m.from).toBeCloseTo(we.start - 0.12, 5);
    expect(m.until).toBeCloseTo(last.end + 0.32, 5);
    expect(m.seconds).toBeCloseTo(m.until - m.from, 5);
    expect(said(m)).toBe("We had to [point make] [point a] [point decision] [point about] the venue before anything else.");
    /* every second of it is counted from where it starts */
    expect(m.words[0].at).toBeCloseTo(0.12, 5);
  });
  it("strikes what they said and has the better words after it, lit once the old ones have gone by", () => {
    const m = momentOf(take(TEXT), timed(TEXT), { phrase: "make a decision about", better: "decide on" })!;
    expect(said(m)).toBe("We had to [left make a decision about] [point decide on] the venue before anything else.");
    const about = timed(TEXT).find((w) => w.word === "about")!;
    expect(m.words.find((w) => w.text === "decide on")!.at).toBeCloseTo(about.end - m.from, 5);
  });
  it("leaves a comma standing, and does not strike it", () => {
    const text = "So the thing is, habits compound.";
    expect(said(momentOf(take(text), timed(text), { phrase: "the thing is", better: "the point is" }))).toBe("So [left the thing is] [point the point is,] habits compound.");
  });
  it("draws the line of what was said, and not of the words that were not", () => {
    const plain = momentOf(take(TEXT), timed(TEXT), { phrase: "make a decision about" })!, struck = momentOf(take(TEXT), timed(TEXT), { phrase: "make a decision about", better: "decide on" })!;
    expect(struck.bars).toEqual(plain.bars);
    expect(plain.bars.some((b) => b > 0)).toBe(true);
  });
  it("is what is round it, where people ran on", () => {
    const text = `And ${"so then we went and ".repeat(12)}it was very cold and ${"so then we went and ".repeat(12)}home.`;
    const m = momentOf(take(text), timed(text), { phrase: "very cold" })!;
    expect(m.seconds).toBeLessThan(9);
    expect(said(m)).toContain("[point very] [point cold]");
  });
  it("is about the phrase, so an um in it is there and is not marked", () => {
    const text = "Um, I had to decide on a date.";
    expect(said(momentOf(take(text), timed(text), { phrase: "decide on" }))).toBe("Um, I had to [point decide] [point on] a date.");
  });
  it("is nowhere where it was not said, or nobody knows when: never inside the words it replaces", () => {
    expect(momentOf(take(TEXT), timed(TEXT), { phrase: "decide on" })).toBeNull();
    expect(momentOf(take(TEXT), null, { phrase: "make a decision about" })).toBeNull();
    const text = "The plan was kind of unique.";
    expect(momentOf(take(text), timed(text), { phrase: "unique", not: "kind of unique" })).toBeNull();
  });
  it("is still there with no text to go with it, from the words alone", () => {
    const m = momentOf({ ...take(TEXT), transcript: null }, timed(TEXT), { phrase: "make a decision about" })!;
    expect(m.until).toBeGreaterThan(m.from);
  });
});

describe("the same sentence with no sound to go with it", () => {
  it("is marked in the same places", () => {
    const as = (p: Parameters<typeof unheard>[1]) => unheard("So the thing is, habits compound.", p).map((w) => (w.kind ? `[${w.kind} ${w.text}]` : w.text)).join(" ");
    expect(as({ phrase: "the thing is", better: "the point is" })).toBe("So [left the thing is] [point the point is,] habits compound.");
    expect(as({ phrase: "the thing is" })).toBe("So [point the] [point thing] [point is,] habits compound.");
    expect(as({ phrase: "nothing like it" })).toBe("So the thing is, habits compound.");
  });
});
