import { describe, expect, it } from "vitest";
import { anticipation } from "./rewards";
import type { StreakState } from "./streak";
import { lineWords, yourLine } from "./your-line";

const take = (ethos_index: number | null, day: number, mode = "daily") => ({
  ethos_index,
  created_at: new Date(Date.UTC(2026, 10, day, 9)).toISOString(),
  mode,
});

describe("your line (#532)", () => {
  it("is nothing before a first score, and the first score after it", () => {
    expect(yourLine([])).toBeNull();
    expect(yourLine([take(null, 1)])).toBeNull();
    expect(yourLine([take(640, 1)])).toBe(640);
  });

  it("is the median of the last seven scored recordings, the newest first", () => {
    const reps = [take(100, 1), take(900, 2), ...[600, 610, 620, 630, 640, 650, 660].map((s, i) => take(s, 10 + i))];
    expect(yourLine(reps)).toBe(630);
  });

  it("takes the mean of the two middles for an even count", () => {
    expect(yourLine([take(600, 1), take(700, 2)])).toBe(650);
  });

  it("leaves out a capped take and the weekly boss", () => {
    expect(yourLine([take(600, 1), take(null, 2), take(900, 3, "boss")])).toBe(600);
  });

  it("names which side of it a score landed", () => {
    expect(lineWords(22)).toBe("over your line");
    expect(lineWords(-9)).toBe("under your line");
  });
});

describe("your line under Record (#532)", () => {
  const streak = (didToday: boolean): StreakState => ({ current: 6, longest: 6, atRisk: !didToday, didToday, frozenInRun: 0 });

  it("says the score to beat once today is kept", () => {
    expect(anticipation([], streak(true), null, 662)?.headline).toBe("Your line: 662");
  });

  it("leaves the first take of the day to the streak it keeps", () => {
    expect(anticipation([], streak(false), null, 662)?.headline).toBe("This one keeps a 6-day streak alive");
  });

  it("says nothing of a line before a first score", () => {
    expect(anticipation([], streak(true), null, null)).toBeNull();
  });
});
