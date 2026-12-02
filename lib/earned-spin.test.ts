import { describe, expect, it } from "vitest";
import { earnedSpin, spinReason } from "./earned-spin";

/* Wednesday 9 Dec 2026; its week runs Monday 7 to Sunday 13. */
const now = new Date(2026, 11, 9, 19);
const at = (day: number, stars = 2, mode = "daily") => ({ created_at: new Date(2026, 11, day, 9).toISOString(), stars, mode });

describe("earned spin (#539)", () => {
  it("is earned by three stars on a take this week", () => {
    expect(earnedSpin([at(3), at(7, 3)], now)).toBe("stars");
  });

  it("is not earned by three stars last week, or on the boss itself", () => {
    expect(earnedSpin([at(4, 3), at(6), at(7)], now)).toBeNull();
    expect(earnedSpin([at(6), at(7, 3, "boss")], now)).toBeNull();
  });

  it("is earned by a comeback day this week", () => {
    expect(earnedSpin([at(3), at(8)], now)).toBe("comeback");
    expect(earnedSpin([at(7), at(8)], now)).toBeNull();
  });

  it("says its reason in a few words", () => {
    expect(spinReason("stars")).toBe("one for three stars");
    expect(spinReason("comeback")).toBe("one for coming back");
  });
});
