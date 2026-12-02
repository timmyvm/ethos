import { describe, expect, it } from "vitest";
import { northStar } from "./north-star";

const ZONE = "Australia/Melbourne";
/* Noon in Melbourne on a November or December day. */
const at = (month: number, day: number) => new Date(Date.UTC(2026, month - 1, day, 1)).toISOString();
const days = (user: string, month: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ user_id: user, created_at: at(month, from + i) }));
/* Wednesday 2 Dec 2026, evening in Melbourne. */
const now = new Date("2026-12-02T09:00:00Z");

describe("the north star: day-14 retention (#550)", () => {
  it("groups accounts by the week of their first recording, newest week first", () => {
    const rows = northStar([...days("a", 11, 2, 2), ...days("b", 11, 30, 30)], now, ZONE);
    expect(rows).toHaveLength(8);
    expect(rows[0].week).toBe("2026-11-30");
    expect(rows[0].started).toBe(1);
    expect(rows.find((r) => r.week === "2026-11-02")?.started).toBe(1);
  });

  it("counts day 14 and a 14-day streak only once day 14 is over", () => {
    const rows = northStar(
      [
        ...days("streaker", 11, 2, 16), // every day 2 to 16: day 14 is 16 Nov
        ...days("back", 11, 3, 3), { user_id: "back", created_at: at(11, 17) }, // day 0 and day 14 only
        ...days("gone", 11, 4, 6), // three days, then nothing
        ...days("young", 11, 25, 25), // day 14 is 9 Dec: not yet due
      ],
      now,
      ZONE
    );
    const nov2 = rows.find((r) => r.week === "2026-11-02")!;
    expect(nov2).toEqual({ week: "2026-11-02", started: 3, due: 3, back: 2, streak: 1 });
    const nov23 = rows.find((r) => r.week === "2026-11-23")!;
    expect(nov23).toEqual({ week: "2026-11-23", started: 1, due: 0, back: 0, streak: 0 });
  });

  it("leaves the founder out", () => {
    const rows = northStar(days("me", 11, 2, 20), now, ZONE, { viewerId: "me" });
    expect(rows.every((r) => r.started === 0)).toBe(true);
  });
});
