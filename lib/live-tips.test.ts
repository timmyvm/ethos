import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/lessons";
import { DRILLS } from "./drills";
import { TIP_HOLD_S, liveTipAt, liveTipsFor, yieldsToCutIn } from "./live-tips";

const OWN = LESSONS[0].practices[0].tips;
const tips = liveTipsFor({ tips: OWN });
/** Everything anybody practises, for the rules that hold for all of it. */
const EVERY = [...LESSONS.flatMap((l) => l.practices.map((p) => p.tips)), ...DRILLS.map((d) => d.tips)];

describe("what comes while they talk", () => {
  it("is the other two of the practice's three, a third of the way in and past the middle, then the last line", () => {
    expect(tips.filter((t) => !t.video)).toHaveLength(3);
    const at = (s: number) => liveTipAt(s, 60, false, tips);
    /* the first is under the topic from the start: nothing says it again, or anything else */
    for (const s of [0, 2, 10, 17]) expect(at(s), `${s}s`).toBeNull();
    expect(at(19)).toBe(tips[0].text);
    expect(at(32)).toBe(tips[1].text);
    expect(at(52)).toBe("The last line is the one they keep.");
    expect(new Set(tips.map((t) => t.text)).size).toBe(tips.length);
  });

  it("holds each for as long as one reading takes, then goes quiet", () => {
    const at = 0.3 * 90;
    expect(liveTipAt(at + TIP_HOLD_S - 0.1, 90, false, tips)).toBe(tips[0].text);
    expect(liveTipAt(at + TIP_HOLD_S + 0.1, 90, false, tips)).toBeNull();
  });

  it("is the latest one due, not the first, and the same arc in half a minute", () => {
    expect(liveTipAt(0.85 * 90 + 1, 90, false, tips)).toBe("The last line is the one they keep.");
    expect(liveTipAt(26, 30, false, tips)).toBe("The last line is the one they keep.");
  });

  it("has one about their hands only where there is a camera to see them", () => {
    const at = 0.7 * 60 + 1;
    expect(liveTipAt(at, 60, false, tips)).toBeNull();
    expect(liveTipAt(at, 60, true, tips)).toBe("Let your hands finish the sentence.");
  });

  it("says nothing before it starts, with no length, or for a practice with one thing to do", () => {
    expect(liveTipAt(-1, 90, false, tips)).toBeNull();
    expect(liveTipAt(5, 0, false, tips)).toBeNull();
    const one = liveTipsFor({ tips: OWN.slice(0, 1) });
    expect(liveTipAt(19, 60, false, one)).toBeNull();
    expect(liveTipAt(52, 60, false, one)).toBe("The last line is the one they keep.");
  });

  it("keeps every one of them, for every practice there is, short enough to read while talking", () => {
    for (const own of EVERY) for (const tip of liveTipsFor({ tips: own })) expect(tip.text.length, tip.text).toBeLessThanOrEqual(42);
  });

  it("never has two due in the same breath", () => {
    for (const video of [true, false]) {
      const due = liveTipsFor({ tips: OWN }).filter((t) => t.video === undefined || t.video === video).map((t) => t.at * 60).sort((a, b) => a - b);
      for (let i = 1; i < due.length; i++) expect(due[i] - due[i - 1], `${due[i - 1]} and ${due[i]}`).toBeGreaterThan(TIP_HOLD_S);
    }
  });
});

describe("the games' tips (the games plan, items 1 and 9)", () => {
  it("leaves Speed rush only the closing line, near the end", () => {
    const rush = liveTipsFor({ game: "rush", tips: OWN });
    expect(rush.map((t) => t.text)).toEqual(["The last line is the one they keep."]);
    expect(liveTipAt(2, 30, false, rush)).toBeNull();
    expect(liveTipAt(26, 30, false, rush)).toBe("The last line is the one they keep.");
    expect(liveTipAt(18, 20, false, rush)).toBe("The last line is the one they keep.");
  });

  it("yields from one second before the aim to 3.5 seconds after he cut in", () => {
    const waiting = [{ aim: 14, forceBy: 20, at: null }];
    expect(yieldsToCutIn(12.9, waiting)).toBe(false);
    expect(yieldsToCutIn(13, waiting)).toBe(true);
    expect(yieldsToCutIn(19, waiting)).toBe(true);
    const fired = [{ aim: 14, forceBy: 20, at: 15.2 }];
    expect(yieldsToCutIn(14.1, fired)).toBe(false);
    expect(yieldsToCutIn(14.2, fired)).toBe(true);
    expect(yieldsToCutIn(18.6, fired)).toBe(true);
    expect(yieldsToCutIn(18.7, fired)).toBe(false);
    expect(yieldsToCutIn(30, [])).toBe(false);
  });
});
