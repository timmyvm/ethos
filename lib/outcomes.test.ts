import { describe, expect, it } from "vitest";
import { outcomeOf, outcomeReturns, OUTCOMES, type OutcomeTake } from "./outcomes";

const dayOf = (iso: string) => iso.slice(0, 10);
const t = (day: number, ethos_index: number | null, over: Partial<OutcomeTake> = {}): OutcomeTake => ({
  created_at: `2026-11-${String(day).padStart(2, "0")}T09:00:00Z`,
  ethos_index,
  stars: 2,
  mode: "daily",
  duration_s: 70,
  filler_count: 8,
  fillers: [{ word: "like", t: 3 }],
  pauses: [{ t: 9, len: 1.1, kind: "pre" }],
  anchors: { restartCount: 1 },
  ...over,
});
/* A history that has had every first already: a minute, under 3 slips, a pause, no "like". */
const seen = [t(1, 700), t(2, 690, { filler_count: 1, anchors: { restartCount: 0 }, fillers: [] })];

describe("outcome classes (#540)", () => {
  it("gives a first recording, an unscored take and the boss no class", () => {
    expect(outcomeOf([], t(3, 650), dayOf)).toBeNull();
    expect(outcomeOf(seen, t(3, null), dayOf)).toBeNull();
    expect(outcomeOf(seen, t(3, 900, { mode: "boss" }), dayOf)).toBeNull();
  });

  it("ranks a best over a comeback, as the glance does", () => {
    expect(outcomeOf(seen, t(9, 720), dayOf)).toBe("record");
    expect(outcomeOf(seen, t(9, 650), dayOf)).toBe("comeback");
  });

  it("names a first when a stored row can say it", () => {
    expect(outcomeOf([t(1, 700, { duration_s: 40 })], t(2, 650), dayOf)).toBe("first");
  });

  it("splits the rest by your line: over, close, under", () => {
    expect(outcomeOf(seen, t(3, 696), dayOf)).toBe("over");
    expect(outcomeOf(seen, t(3, 690), dayOf)).toBe("close");
    expect(outcomeOf(seen, t(3, 600), dayOf)).toBe("under");
  });
});

describe("next-day return by class (#540)", () => {
  it("counts a take as back when its person recorded the next day, once that day is over", () => {
    const takes = [...seen, t(3, 600), t(4, 696), t(6, 600)];
    const rows = outcomeReturns([{ takes, dayOf, today: "2026-11-07" }]);
    expect(rows.map((r) => r.outcome)).toEqual(OUTCOMES);
    const by = Object.fromEntries(rows.map((r) => [r.outcome, r]));
    expect(by.under).toEqual({ outcome: "under", takes: 1, back: 1 });
    expect(by.over).toEqual({ outcome: "over", takes: 1, back: 0 });
    /* The 6th's next day is the 7th, today: not yet a no. */
    expect(by.comeback.takes).toBe(0);
  });
});
