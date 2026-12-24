import { describe, expect, it } from "vitest";
import { yourLine } from "./your-line";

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
});
