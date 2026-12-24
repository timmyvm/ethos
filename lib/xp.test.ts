import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { levelFromXp, xpForLevel } from "./level";
import { computeMetrics, type Word } from "./metrics";
import { XP_PER_RECORDING as ROUND_XP } from "./round-copy";
import { XP_PER_RECORDING, levelBars, levelLine, xpForTake, xpPaid, xpStanding, xpToday } from "./xp";

/*
 * The line under the name on You (#485). Timothy, 16 Nov, on "40 of 50 to level 2":
 * "level should be 10xp from level 2". The line says the distance, in XP.
 */
describe("the distance to the next level", () => {
  it("says Timothy's 40 XP as 10 XP to level 2", () => {
    expect(levelLine(40)).toBe("10 XP to level 2");
    expect(xpStanding(40)).toEqual({ level: 1, toNext: 10, next: 2 });
  });

  it("is the whole next span on the first XP of a level, and never zero", () => {
    expect(levelLine(0)).toBe("50 XP to level 2");
    expect(levelLine(50)).toBe("100 XP to level 3");
    expect(levelLine(149)).toBe("1 XP to level 3");
    for (let xp = 0; xp < 3000; xp += 7) expect(xpStanding(xp).toNext).toBeGreaterThan(0);
  });

  it("agrees with the level curve everywhere", () => {
    for (const xp of [0, 1, 49, 50, 51, 299, 300, 1195, 9620]) {
      const { level, intoLevel, forNext } = levelFromXp(xp);
      const s = xpStanding(xp);
      expect(s.level).toBe(level);
      expect(s.toNext).toBe(forNext - intoLevel);
      expect(xp + s.toNext).toBe(xpForLevel(level + 1));
    }
  });

  it("reads a high level's numbers whole", () => {
    // The fixtures' long road: 9620 XP is level 20, 880 short of 21.
    expect(levelLine(9620)).toBe("880 XP to level 21");
    expect(xpStanding(9620).level).toBe(20);
  });

  it("treats a missing, negative or broken total as none", () => {
    for (const bad of [NaN, -5, Number.POSITIVE_INFINITY]) expect(levelLine(bad)).toBe("50 XP to level 2");
  });

  it("is the same way as a line: a place for the first XP, never all of them, and it only goes up", () => {
    expect([0, 1, 10, 25, 49, 50].map((xp) => levelBars(xp, 48))).toEqual([0, 1, 10, 24, 47, 0]);
    let was = 0;
    for (let xp = 9500; xp < 10500; xp++) {
      const n = levelBars(xp, 48);
      expect(n).toBeLessThan(48);
      expect(n === 0 || n >= was).toBe(true);
      was = n;
    }
    for (const bad of [NaN, -5, Number.POSITIVE_INFINITY]) expect(levelBars(bad, 48)).toBe(0);
  });
});

describe("what a recording pays", () => {
  it("promises the figure the server pays, from one number", () => {
    expect(XP_PER_RECORDING).toBe(10);
    expect(ROUND_XP).toBe(XP_PER_RECORDING);
    expect(xpPaid()).toBe(XP_PER_RECORDING);
    expect(xpPaid(1.5)).toBe(15);
    expect(xpPaid(0)).toBe(XP_PER_RECORDING);
    // The save pays through it, on the measured stars; no second copy of the figure is left in it.
    const db = readFileSync("lib/db.ts", "utf8");
    expect(db).toMatch(/xpForTake\(metrics\.stars, params\.xpMultiplier \?\? 1\)/);
    expect(db).toMatch(/amount: xp,/);
    expect(db).not.toMatch(/XP_PER_REP\b/);
  });
});

/*
 * #510, Timothy 18 Nov, on "a recording with no stars still earns 10
 * XP": "drop it". A take that earned no star pays nothing, at any
 * multiplier; one that earned a star pays what it always did.
 */
describe("what one take pays (#510)", () => {
  it("pays nothing for no star, at any multiplier", () => {
    for (const m of [1, 1.5, 2, 3, 0, NaN]) expect(xpForTake(0, m)).toBe(0);
    expect(xpForTake(NaN)).toBe(0);
    expect(xpForTake(-1)).toBe(0);
  });

  it("pays every star count what a recording always paid", () => {
    for (const stars of [1, 2, 3]) {
      expect(xpForTake(stars)).toBe(XP_PER_RECORDING);
      expect(xpForTake(stars, 1.5)).toBe(15);
      expect(xpForTake(stars, 2)).toBe(20);
    }
  });

  it("agrees with the star rule: a take too thin to score pays nothing", () => {
    const thin = computeMetrics(words("so um yes I think that is it"), 9);
    expect(thin.stars).toBe(0);
    expect(xpForTake(thin.stars)).toBe(0);
    const real = computeMetrics(
      words(
        "I moved here for the work and stayed for the people because the city is small enough that you see the same faces every morning on the train"
      ),
      30
    );
    expect(real.stars).toBeGreaterThan(0);
    expect(xpForTake(real.stars)).toBe(XP_PER_RECORDING);
  });
});

/** Words a second apart, as Whisper times them. */
function words(text: string): Word[] {
  return text.split(" ").map((word, i) => ({ word, start: i, end: i + 0.8 }));
}

describe("XP today", () => {
  const now = new Date(2026, 10, 16, 18, 0);
  it("adds what was paid since this morning's midnight, on the phone's calendar", () => {
    const rows = [
      { amount: 10, created_at: new Date(2026, 10, 16, 0, 5).toISOString() },
      { amount: 15, created_at: new Date(2026, 10, 16, 9, 0).toISOString() },
      { amount: 40, created_at: new Date(2026, 10, 15, 23, 59).toISOString() },
    ];
    expect(xpToday(rows, now)).toBe(25);
    expect(xpToday([], now)).toBe(0);
  });
});
