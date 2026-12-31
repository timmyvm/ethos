import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BossRound } from "@/components/games/BossRound";
import { asRead, BOSS_RULE, noCheck, spinsSay, takenLine, wentLine } from "./boss-page";
import { COLD_TOPICS } from "./cold-topics";

describe("what the boss says before anybody has taken him", () => {
  it("is the order of things, and no clock (#486)", () => {
    expect(BOSS_RULE).toBe("Read it. Then say all of it from memory.");
    expect(BOSS_RULE).not.toMatch(/\d|second|minute/);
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

/* The line under who won, on the result (components/games/BossRound.tsx). */
describe("under the verdict", () => {
  const went = (p: Partial<Parameters<typeof wentLine>[0]>) => wentLine({ covered: 5, of: 5, index: 640, last: 621, beaten: true, ...p });
  it("is how many of his points, and where the score won it, that", () => {
    expect(went({})).toBe("All 5 points");
    expect(went({ covered: 4, index: 648 })).toBe("4 of 5 points, and 648 beats last time’s 621");
    expect(went({ covered: 2, index: 602, beaten: false })).toBe("2 of 5 points");
    expect(went({ covered: 0, index: 480, beaten: false })).toBe("None of the 5 points");
  });
  /* "every point was there" stood under "I couldn’t check your points this time" (31 Dec, #989) */
  it("says nothing of points that nobody could check: only that the score counts, and what it beat", () => {
    expect(went({ covered: null, index: 648 })).toBe("Your 648 counts, and beats last time’s 621.");
    expect(went({ covered: null, index: 602, beaten: false })).toBe("Your 602 counts.");
    expect(went({ covered: null, index: null, beaten: false })).toBe("What you said is kept.");
  });
});

/* His room was gold only when they came back to it: the moment he was taken stood in ink, with green pills in it (31 Dec). */
describe("the page that says so", () => {
  const page = (beaten: boolean, checked = true) => renderToStaticMarkup(createElement(BossRound, { topic: "El Niño", fight: checked ? { points: [true, true, true, false, true].map((covered) => ({ covered, at: null })), covered: 4 } : null, of: 5, listed: null, index: 648, last: 621, beaten, repId: null, go: { label: "Continue", onClick: () => {} } }));
  const css = readFileSync("app/look/result.css", "utf8");
  it("has the gold of his own room under him where they beat him, checked or not, and nowhere else", () => {
    for (const checked of [true, false]) { expect(page(true, checked)).toContain('class="bout-gold"'); expect(page(false, checked)).not.toContain("bout-gold"); }
    /* after words the support line came up for nobody has beaten anybody (components/result/ResultFlow.tsx) */
    expect(readFileSync("components/result/ResultFlow.tsx", "utf8")).toMatch(/const bossWon = boss && scorable && !heavy && bossBeaten\(/);
  });
  it("shows none of it before the verdict is said, so the count gives nothing away", () => {
    expect(page(true)).toMatch(/<span class="figures-fixed">0<\/span> of 5 points/);
    expect(page(true)).not.toContain("data-taken");
    expect(readFileSync("components/games/BossRound.tsx", "utf8")).toMatch(/const taken = beaten && told;/);
    expect(css).toMatch(/\n\.bout-gold \{[^}]*clip-path: circle\(0px at /);
    expect(css).toMatch(/\n\.bout\[data-taken\] \.bout-gold \{ clip-path: circle\(130% at /);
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
