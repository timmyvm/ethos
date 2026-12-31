import { describe, expect, it } from "vitest";
import { daysOf, monthGrid, shiftMonth } from "./log-calendar";

describe("the Log's month", () => {
  it("puts each practised day on its own cell, with the best score of that day", () => {
    const rows = [
      { created_at: new Date(2026, 11, 2, 9).toISOString(), ethos_index: 610 },
      { created_at: new Date(2026, 11, 2, 18).toISOString(), ethos_index: 640 },
      { created_at: new Date(2026, 11, 4, 8).toISOString(), ethos_index: null },
    ];
    const days = daysOf(rows);
    expect(days.get("2026-12-02")).toEqual({ score: 640, takes: 2 });
    expect(days.get("2026-12-04")).toEqual({ score: null, takes: 1 });
    const grid = monthGrid(2026, 11, new Date(2026, 11, 30), days);
    expect(grid).toHaveLength(42);
    expect(grid.find((c) => c.key === "2026-12-02")).toMatchObject({ score: 640, spoken: true, inMonth: true });
    expect(grid.find((c) => c.key === "2026-12-30")?.today).toBe(true);
  });

  it("moves a month without leaving the calendar", () => {
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
  });
});
