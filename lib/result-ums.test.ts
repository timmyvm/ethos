import { describe, expect, it } from "vitest";
import { roomForNumbers, umClips, umNear, umsWord, whichUms } from "./result-ums";

const f = (word: string, t: number) => ({ word, t });
const w = (word: string, start: number, end: number) => ({ word, start, end });

describe("an um as something to play", () => {
  it("is a breath before it, the word, and a breath after", () => {
    expect(umClips([f("um", 10)], [w("so", 9, 9.4), w("um", 10, 10.4), w("yes", 10.9, 11.2)], 60)).toEqual([{ word: "um", t: 10, from: 9.65, until: 10.65 }]);
  });
  it("is over at the end of its last word, where it is two", () => {
    expect(umClips([f("you know", 5)], [w("you", 5, 5.2), w("know,", 5.2, 5.6), w("it", 5.7, 5.8)], 60)[0].until).toBeCloseTo(5.85);
  });
  it("never starts before the recording or runs on past it, and is long enough to hear", () => {
    const [first, last] = umClips([f("um", 0.1), f("um", 59.9)], [w("um", 0.1, 0.12), w("um", 59.9, 60)], 60);
    expect(first.from).toBe(0);
    expect(first.until - first.from).toBeGreaterThanOrEqual(0.6);
    expect(last.until).toBeLessThanOrEqual(60);
  });
  it("comes in the order they were said, words or no words", () => {
    expect(umClips([f("like", 9), f("um", 2)], null, 60).map((c) => c.word)).toEqual(["um", "like"]);
    expect(umClips(null, null, 60)).toEqual([]);
  });
});

describe("what they were", () => {
  it("is ums where every one was, and each by its name where they were not", () => {
    expect(whichUms([f("um", 1), f("uh", 2)], 2)).toBe("ums");
    expect(whichUms([f("um", 1)], 1)).toBe("um");
    expect(whichUms([f("like", 1), f("um", 2), f("um", 3), f("basically", 4)], 4)).toBe("2\u00a0um, 1\u00a0like, 1\u00a0basically");
    expect(whichUms([f("like", 1), f("like", 2)], 2)).toBe("“like”");
  });
  it("names three of them at the most, and counts the rest", () => {
    const many = ["um", "um", "um", "like", "like", "basically", "actually", "literally"].map((x, i) => f(x, i));
    expect(whichUms(many, 8)).toBe("3\u00a0um, 2\u00a0like, 1\u00a0basically and 2\u00a0more");
    /* one more than three is named: it takes no more room than counting it */
    expect(whichUms(many.slice(0, 7), 7)).toBe("3\u00a0um, 2\u00a0like, 1\u00a0basically, 1\u00a0actually");
  });
  it("says both where a row kept how many and not which", () => {
    expect(whichUms([], 3)).toBe("ums and likes");
    expect(umsWord([f("um", 1), f("like", 2)], 2)).toBe("ums and likes");
    expect(umsWord([f("um", 1)], 1)).toBe("um");
    expect(umsWord([f("um", 1), f("basically", 2)], 2)).toBe("filler words");
  });
});

describe("on the line", () => {
  it("numbers them all or none of them", () => {
    expect(roomForNumbers([2, 5, 8], 361)).toBe(true);
    expect(roomForNumbers([2, 4, 8], 361)).toBe(false);
    expect(roomForNumbers([2, 5, 8], 288)).toBe(false);
    expect(roomForNumbers([], 361)).toBe(true);
  });
  it("finds the one a finger is on, and none where it is between them", () => {
    expect(umNear(20, [2, 10], 361)).toBe(0);
    expect(umNear(70, [2, 10], 361)).toBe(1);
    expect(umNear(200, [2, 10], 361)).toBeNull();
  });
});
