import { describe, expect, it } from "vitest";
import { daysOf, daysUp, monthGrid, monthWeeks, shiftMonth } from "./log-calendar";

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

  /* A day of another month was a pale tile, and a sixth week of them a row of nothing (31 Dec, #989). */
  it("draws only the weeks that have a day of the month in them", () => {
    const weeks = (year: number, month: number) => monthWeeks(monthGrid(year, month, new Date(2026, 11, 30), new Map()));
    /* December 2026 begins on a Tuesday: five weeks. August 2026 begins on a Saturday: six. February 2027 begins on a Monday: four. */
    expect([weeks(2026, 11), weeks(2026, 7), weeks(2027, 1)].map((w) => w.length / 7)).toEqual([5, 6, 4]);
    for (const w of [weeks(2026, 11), weeks(2026, 7), weeks(2027, 1)]) {
      expect(w.filter((c) => c.inMonth).map((c) => c.day)).toEqual(Array.from({ length: w.filter((c) => c.inMonth).length }, (_, i) => i + 1));
      for (let i = 0; i < w.length; i += 7) expect(w.slice(i, i + 7).some((c) => c.inMonth)).toBe(true);
    }
  });

  /* Green is what went up, and nothing else (DESIGN.md, section 3). */
  it("says which days beat the practised day before them, across a month's end, and never one with no score", () => {
    const day = (m: number, d: number, ethos_index: number | null) => ({ created_at: new Date(2026, m, d, 9).toISOString(), ethos_index });
    const days = daysOf([day(10, 28, 640), day(10, 30, 610), day(11, 1, 655), day(11, 2, null), day(11, 4, 660), day(11, 5, 660), day(11, 5, 612), day(11, 9, 600)]);
    expect([...daysUp(days)].sort()).toEqual(["2026-12-01", "2026-12-04"]);
    expect(daysUp(new Map([["2026-12-01", { score: 640 }]])).size).toBe(0);
    expect(daysUp(new Map()).size).toBe(0);
  });

  it("moves a month without leaving the calendar", () => {
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
  });
});
