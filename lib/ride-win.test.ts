import { describe, expect, it } from "vitest";
import { rideOffer, rideTarget, won } from "./ride-win";

const now = new Date(2026, 11, 2, 19); // a Wednesday
const take = (lesson_id: string | null, daysAgo = 0, hours = 0) => ({
  lesson_id,
  created_at: new Date(now.getTime() - daysAgo * 86_400_000 - hours * 3_600_000).toISOString(),
  ethos_index: 640,
});

describe("ride the win (#536)", () => {
  it("stands on a take over your line, or three stars", () => {
    expect(won({ ethosIndex: 684, line: 662, stars: 2 })).toBe(true);
    expect(won({ ethosIndex: 650, line: 662, stars: 3 })).toBe(true);
    expect(won({ ethosIndex: 650, line: 662, stars: 2 })).toBe(false);
    expect(won({ ethosIndex: 662, line: 662, stars: 1 })).toBe(false);
    expect(won({ ethosIndex: 700, line: null, stars: 2 })).toBe(false);
  });

  it("points at the week's boss until it is taken", () => {
    expect(rideTarget([take(null, 1)], false, now)).toBe("boss");
  });

  /* P3: a boss take too short to score has no Ethos score and leaves the week open (lib/boss.ts takeThisWeek). */
  it("still points at the week's boss when its only take was too short to score", () => {
    expect(rideTarget([{ ...take("boss:habits", 1), ethos_index: null }], false, now)).toBe("boss");
    expect(rideTarget([take("boss:habits", 1)], false, now)).toBe("hostile");
  });

  it("then at Hostile Q&A while a round is left", () => {
    const bossDone = take("boss:habits", 1);
    expect(rideTarget([bossDone], false, now)).toBe("hostile");
    const spent = [bossDone, take("hostile-take", 0, 1), take("hostile-take", 0, 2), take("hostile-take", 0, 3)];
    expect(rideTarget(spent, false, now)).toBeNull();
    expect(rideTarget(spent, true, now)).toBe("hostile");
  });

  it("is made once a day, and never after a loss", () => {
    const win = { ethosIndex: 684, line: 662, stars: 2 };
    expect(rideOffer(win, "boss", null, now)).toEqual({ tap: "Take the weekly boss", href: "/boss?from=today" });
    expect(rideOffer(win, "boss", "2026-12-02", now)).toBeNull();
    expect(rideOffer(win, "boss", "2026-12-01", now)).not.toBeNull();
    expect(rideOffer({ ...win, ethosIndex: 640 }, "boss", null, now)).toBeNull();
    expect(rideOffer(win, null, null, now)).toBeNull();
  });
});
