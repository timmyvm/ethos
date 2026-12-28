import { describe, expect, it } from "vitest";
import { closeGoals, isCloseGoal } from "./metrics";

describe("a close finish under the next star (#533)", () => {
  it("says the slips away when the third star was missed by one or two", () => {
    // 60s: the third star wants under 3 slips, so 3 slips is 1 away and 4 is 2 away.
    expect(closeGoals({ slips: 3, durationS: 60, stars: 2 })[2]).toBe("1 slip away");
    expect(closeGoals({ slips: 4, durationS: 60, stars: 2 })[2]).toBe("2 slips away");
  });

  it("never softens a bigger gap", () => {
    expect(closeGoals({ slips: 5, durationS: 60, stars: 2 })[2]).toBe("Under 3 ums, likes and restarts");
  });

  it("speaks for the second star the same way", () => {
    // 60s: the second star wants under 11.
    expect(closeGoals({ slips: 11, durationS: 60, stars: 1 })[1]).toBe("1 slip away");
    expect(closeGoals({ slips: 11, durationS: 60, stars: 1 })[2]).toBe("Under 3 ums, likes and restarts");
  });

  it("leaves three stars, and a take with none, as they were", () => {
    expect(closeGoals({ slips: 0, durationS: 60, stars: 3 }).some(isCloseGoal)).toBe(false);
    expect(closeGoals({ slips: 0, durationS: 60, stars: 0 }).some(isCloseGoal)).toBe(false);
  });
});

describe("Run it back's stopping cue (#533)", () => {
  it("counts today's recordings on the phone's own calendar", async () => {
    const { takenToday, RUN_BACK_TAKES } = await import("./run-back");
    const now = new Date(2026, 11, 1, 18, 0);
    const at = (d: number, h: number) => ({ created_at: new Date(2026, 11, d, h, 0).toISOString() });
    expect(takenToday([at(1, 9), at(1, 17), at(30, 23)], now)).toBe(2);
    expect(RUN_BACK_TAKES).toBe(3);
  });
});
