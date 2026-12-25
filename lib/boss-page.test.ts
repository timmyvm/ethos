import { describe, expect, it } from "vitest";
import { asRead, BOSS_RULE, beatsHim, spinsSay, stoodUp, takenLine } from "./boss-page";
import { COLD_TOPICS } from "./cold-topics";

describe("what the boss says before anybody has taken him", () => {
  it("is the order of things, and no clock (#486)", () => {
    expect(BOSS_RULE).toBe("Read it. Then tell me all of it from memory.");
    expect(BOSS_RULE).not.toMatch(/\d|second|minute/);
  });

  it("is what beats him: all of his points, and more than their last one's number where there was one", () => {
    expect(beatsHim(5, null)).toEqual(["All 5 beats him."]);
    expect(beatsHim(5, undefined)).toEqual(["All 5 beats him."]);
    expect(beatsHim(4, 602)).toEqual(["All 4 beats him.", "So does more than 602."]);
  });

  it("counts the spins under the key that spends one, and says where more are only where there are any", () => {
    expect([2, 1, 0].map((n) => spinsSay(n, false))).toEqual(["2 left", "1 left", "0 left"]);
    expect([2, 0].map((n) => spinsSay(n, true))).toEqual(["2 left", "Premium"]);
  });
});

describe("and once he is taken", () => {
  const said = (p: Parameters<typeof takenLine>[0]) => takenLine(p).join(" ").replace(/\u00a0/g, " ");
  it("is which one it was, how much of him, and when there is another: never how many days that is", () => {
    expect(said({ title: "El Niño", covered: 4, of: 5 })).toBe("El Niño, 4 of 5 points. A new one on Monday.");
    expect(said({ title: "El Niño", covered: 0, of: 5 })).toBe("El Niño, 0 of 5 points. A new one on Monday.");
  });
  it("says what stands where nobody could check his points", () => {
    expect(said({ title: "El Niño", covered: null, of: 5, counts: 602 })).toBe("El Niño. Your 602 counts. A new one on Monday.");
    expect(said({ title: "El Niño", covered: null, of: 5 })).toBe("El Niño. A new one on Monday.");
  });

  it("has the points that stood up standing, once the recording has said which they were", () => {
    expect(stoodUp({ covered: [0, 3], share: 0.5, of: 4 })).toEqual([0, 3]);
    /* only how many is known: none is drawn as the one it was not */
    expect(stoodUp({ covered: null, share: 0.5, of: 4 })).toEqual([]);
    /* and it will not say: as many as there were */
    expect(stoodUp({ covered: null, share: 0.5, of: 4, gaveUp: true })).toEqual([0, 1]);
    expect(stoodUp({ covered: [9, -1, 1], share: 1, of: 4 })).toEqual([1]);
    expect(stoodUp({ covered: null, share: null, of: 4, gaveUp: true })).toEqual([]);
  });
});

it("never parts a number in a fact from what it is a number of, and changes nothing else in it", () => {
  expect(asRead("The satellites carry atomic clocks; a nanosecond of error is about 30 cm on the ground")).toContain("30\u00a0cm");
  for (const t of COLD_TOPICS) for (const fact of t.truth) {
    expect(asRead(fact).replace(/\u00a0/g, " ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"')).toBe(fact.replace(/[‘’]/g, "'").replace(/[“”]/g, '"'));
  }
});
