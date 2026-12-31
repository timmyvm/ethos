import { describe, expect, it } from "vitest";
import { asRead, BOSS_RULE, beatsHim, noCheck, spinsSay, takenLine } from "./boss-page";
import { COLD_TOPICS } from "./cold-topics";

describe("what the boss says before anybody has taken him", () => {
  it("is the order of things, and no clock (#486)", () => {
    expect(BOSS_RULE).toBe("Read it. Then say all of it from memory.");
    expect(BOSS_RULE).not.toMatch(/\d|second|minute/);
  });

  it("is that there is one go, to whoever has one, and what beats him: all of his points, or a score over their last one's where there was one", () => {
    expect(beatsHim(5, { last: null, once: true })).toEqual(["One go a week.", "Say all 5 points from memory."]);
    expect(beatsHim(5, { last: undefined, once: false })).toEqual(["Say all 5 points from memory."]);
    expect(beatsHim(4, { last: 602, once: true })).toEqual(["One go a week.", "Say all 4 points from memory.", "So does a score over 602."]);
  });

  /* Somebody learnt five facts and was told then that nobody was marking them. */
  it("says before anybody reads that nobody can check his points, once the day's scores are had, and how long he is there", () => {
    expect(noCheck(new Date(2026, 11, 25)).join(" ")).toBe("You’ve had today’s 3 scores, so I can’t check your points. It’s here till Sunday.");
    expect(noCheck(new Date(2026, 11, 27)).join(" ")).toBe("You’ve had today’s 3 scores, so I can’t check your points. It closes at midnight.");
  });

  /* "2 left" was taken for two goes at him. */
  it("counts the topics that are left under the arrows, and says where more are only where there are any", () => {
    expect([3, 2, 1, 0].map((n) => spinsSay(n, false))).toEqual(["3 more topics", "2 more topics", "1 more topic", ""]);
    expect([2, 0].map((n) => spinsSay(n, true))).toEqual(["2 more topics", "Premium"]);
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
});

it("never parts a number in a fact from what it is a number of, and changes nothing else in it", () => {
  expect(asRead("The satellites carry atomic clocks; a nanosecond of error is about 30 cm on the ground")).toContain("30\u00a0cm");
  for (const t of COLD_TOPICS) for (const fact of t.told) {
    expect(asRead(fact).replace(/\u00a0/g, " ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"')).toBe(fact.replace(/[‘’]/g, "'").replace(/[“”]/g, '"'));
  }
});
