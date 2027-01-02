import { describe, expect, it } from "vitest";
import { daysOf, daysUp, firstDays, gridName, monthDay, monthDrawn, monthGrid, shiftMonth, type DayCell } from "./log-calendar";

/** Which weeks there are, each as its first day. */
const weeks = (grid: DayCell[]) => grid.filter((_, i) => i % 7 === 0).map((c) => c.key);
const NO_DAYS: ReturnType<typeof daysOf> = new Map();

describe("the Log's month", () => {
  it("puts each practised day on its own cell, with the best score of that day", () => {
    const rows = [
      { created_at: new Date(2026, 11, 2, 9).toISOString(), ethos_index: 610 },
      { created_at: new Date(2026, 11, 2, 18).toISOString(), ethos_index: 640 },
      { created_at: new Date(2026, 11, 4, 8).toISOString(), ethos_index: null },
    ];
    const days = daysOf(rows);
    expect(days.get("2026-12-02")).toEqual({ score: 640, takes: 2, short: 0 });
    expect(days.get("2026-12-04")).toEqual({ score: null, takes: 1, short: 0 });
    const grid = monthGrid(2026, 11, new Date(2026, 11, 30), days);
    expect(grid).toHaveLength(42);
    expect(grid.find((c) => c.key === "2026-12-02")).toMatchObject({ score: 640, spoken: true, inMonth: true });
    expect(grid.find((c) => c.key === "2026-12-30")?.today).toBe(true);
  });

  /* Two recordings somebody made could not be found on the Log: a day whose recordings were all too short had no key (31 Dec, #989). */
  it("keeps a day on which everything was too short to score, as one that is not practised and can still be opened", () => {
    const at = (d: number, h: number, over = {}) => ({ created_at: new Date(2026, 11, d, h).toISOString(), ethos_index: null, scorable: false, ...over });
    const days = daysOf([at(2, 9), at(2, 18), at(3, 9), at(3, 18, { ethos_index: 640, scorable: true })]);
    expect(days.get("2026-12-02")).toEqual({ score: null, takes: 0, short: 2 });
    expect(days.get("2026-12-03")).toEqual({ score: 640, takes: 1, short: 1 });
    const grid = monthGrid(2026, 11, new Date(2026, 11, 30), days), cell = (key: string) => grid.find((c) => c.key === key);
    /* not a practised day: today's key is still today's, and it goes green for nobody */
    expect(cell("2026-12-02")).toMatchObject({ spoken: false, short: 2, takes: 0, score: null });
    /* where something counts, what was too short beside it is not what the day is */
    expect(cell("2026-12-03")).toMatchObject({ spoken: true, short: 0, takes: 1, score: 640 });
    expect(cell("2026-12-04")).toMatchObject({ spoken: false, short: 0 });
    expect(daysUp(days).size).toBe(0);
  });

  /* A date is read: only a day that has not come yet is in the grey of what is not there. */
  it("says which days have not come yet", () => {
    const grid = monthGrid(2026, 11, new Date(2026, 11, 30, 23, 59), new Map());
    expect(grid.filter((c) => c.inMonth && c.ahead).map((c) => c.day)).toEqual([31]);
    expect(grid.find((c) => c.key === "2026-12-30")).toMatchObject({ today: true, ahead: false });
    expect(grid.find((c) => c.key === "2026-12-01")?.ahead).toBe(false);
  });

  /* A day of another month was a pale tile, and a sixth week of them a row of nothing (31 Dec, #989). */
  it("draws only the weeks that have a day of the month in them", () => {
    const all = (year: number, month: number) => monthDrawn({ year, month, now: new Date(2027, 5, 30), byDay: NO_DAYS, since: null });
    /* December 2026 begins on a Tuesday: five weeks. August 2026 begins on a Saturday: six. February 2027 begins on a Monday: four. */
    expect([all(2026, 11), all(2026, 7), all(2027, 1)].map((w) => w.length / 7)).toEqual([5, 6, 4]);
    for (const w of [all(2026, 11), all(2026, 7), all(2027, 1)]) {
      expect(w.filter((c) => c.inMonth).map((c) => c.day)).toEqual(Array.from({ length: w.filter((c) => c.inMonth).length }, (_, i) => i + 1));
      for (let i = 0; i < w.length; i += 7) expect(w.slice(i, i + 7).some((c) => c.inMonth)).toBe(true);
      expect(w.some((c) => c.of)).toBe(false);
    }
  });

  /* Grey dates over the three days somebody has, and grey dates under today, are the sheet of grey cells Timothy called bland (31 Dec). */
  it("draws on a phone from the week they began in to the week they are in, and all of the month in half a window", () => {
    const now = new Date(2027, 0, 20, 9), drawn = (year: number, month: number, since: string, half = false) => weeks(monthDrawn({ year, month, now, byDay: NO_DAYS, since, half }));
    expect(drawn(2027, 0, "2027-01-12")).toEqual(["2027-01-11", "2027-01-18"]);
    expect(drawn(2027, 0, "2027-01-12", true)).toEqual(["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]);
    /* a month that is over is drawn from the week they began in as well, and one from before that whole: there is nothing to see in it, and it is not blank */
    expect(drawn(2026, 11, "2026-12-29")).toEqual(["2026-12-28"]);
    expect(drawn(2026, 11, "2026-12-29", true)).toHaveLength(5);
    expect(drawn(2026, 10, "2026-12-29")).toHaveLength(6);
  });

  /*
   * On the first of a month somebody with sixty days in a row opened the Log on a sheet of grey dates: a month of
   * scores had gone overnight, and four days of this very week with it (31 Dec, the last review). So until it has two
   * weeks of its own, this month begins two weeks earlier.
   */
  describe("in the first two weeks of a month", () => {
    const at = (y: number, m: number, d: number) => new Date(y, m, d, 9);
    const sixty = (now: Date) => daysOf(Array.from({ length: 60 }, (_, i) => ({ created_at: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1 - i, 18).toISOString(), ethos_index: 600 + i })));
    const drawn = (now: Date, since: string | null, half = false, byDay = NO_DAYS) => monthDrawn({ year: now.getFullYear(), month: now.getMonth(), now, byDay, since, half });

    it("begins two weeks earlier and ends with the week they are in", () => {
      for (const [now, are] of [
        [at(2027, 0, 1), ["2026-12-14", "2026-12-21", "2026-12-28"]],
        [at(2027, 0, 2), ["2026-12-14", "2026-12-21", "2026-12-28"]],
        [at(2027, 0, 5), ["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04"]],
        [at(2027, 0, 9), ["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04"]],
        [at(2027, 0, 14), ["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11"]],
        /* a month that begins on a Monday has none of the one before in its own weeks */
        [at(2027, 2, 1), ["2027-02-15", "2027-02-22", "2027-03-01"]],
        /* and from the fifteenth it has two weeks behind it, and is a month like any other */
        [at(2027, 0, 15), ["2026-12-28", "2027-01-04", "2027-01-11"]],
      ] as const) expect(weeks(drawn(now, "2026-10-01", false, sixty(now)))).toEqual(are);
      expect([1, 14, 15].map((d) => firstDays(2027, 0, at(2027, 0, d)))).toEqual([true, true, false]);
      expect(firstDays(2026, 11, at(2027, 0, 1))).toBe(false);
    });

    it("has every one of those days as it is in its own month, with its score", () => {
      const now = at(2027, 0, 1), grid = drawn(now, "2026-11-02", false, sixty(now));
      expect(grid.filter((c) => c.spoken)).toHaveLength(18);
      const own = monthGrid(2026, 11, now, sixty(now)).find((c) => c.key === "2026-12-30")!;
      expect(grid.find((c) => c.key === "2026-12-30")).toMatchObject({ score: own.score, takes: own.takes, spoken: true, ahead: false });
      expect(grid.filter((c) => c.today).map((c) => c.key)).toEqual(["2027-01-01"]);
      expect(grid.filter((c) => c.ahead).map((c) => c.key)).toEqual(["2027-01-02", "2027-01-03"]);
    });

    it("says which month a day is of where the heading does not: on the first there is of the one before, and where this one begins", () => {
      const named = (now: Date, since: string, half = false) => drawn(now, since, half, sixty(now)).filter((c) => c.of).map((c) => `${c.day} ${c.of}`);
      expect(named(at(2027, 0, 1), "2026-12-29")).toEqual(["28 Dec", "1 Jan"]);
      expect(named(at(2027, 0, 1), "2026-10-01")).toEqual(["14 Dec", "1 Jan"]);
      expect(named(at(2027, 0, 1), "2026-10-01", true)).toEqual(["30 Nov", "1 Dec", "1 Jan"]);
      /* with nothing of another month over it, the heading has said it: only the next one's first days are left to say */
      expect(named(at(2027, 2, 1), "2027-03-01")).toEqual([]);
      expect(named(at(2027, 2, 1), "2027-03-01", true)).toEqual(["1 Apr"]);
      /* and to somebody who hears it, its whole name */
      expect(monthDay("2026-12-31")).toBe("31 December");
    });

    it("is called by both months while the days of both are in it, and by its own where there is nothing of the other", () => {
      const called = (now: Date, since: string | null, half = false, byDay = sixty(now)) => gridName(drawn(now, since, half, byDay), now.getFullYear(), now.getMonth(), now);
      expect(called(at(2027, 0, 2), "2026-10-01")).toBe("December and January");
      expect(called(at(2027, 0, 14), "2026-10-01")).toBe("December and January");
      /* five weeks of it in half a window go back into November, and it is still the two */
      expect(called(at(2027, 0, 2), "2026-10-01", true)).toBe("December and January");
      /* before anything has been read it is drawn with the two weeks most people have, and says what they will */
      expect(called(at(2027, 0, 2), null, false, NO_DAYS)).toBe("December and January");
      /* said in the last days of the one before */
      expect(called(at(2027, 0, 2), "2026-12-30", false, daysOf([{ created_at: at(2026, 11, 30).toISOString(), ethos_index: 611 }]))).toBe("December and January");
      /* a Monday the 1st has none of those, and nor has somebody who began this month: three empty days are not December */
      expect(called(at(2027, 1, 1), "2027-02-01", false, daysOf([{ created_at: at(2027, 1, 1).toISOString(), ethos_index: 611 }]))).toBe("February");
      expect(called(at(2027, 0, 2), "2027-01-01", false, daysOf([{ created_at: at(2027, 0, 1).toISOString(), ethos_index: 611 }]))).toBe("January");
      /* from the fifteenth it is a month like any other, and so is one they have turned back to */
      expect(called(at(2027, 0, 15), "2026-10-01")).toBe("January");
      const now = at(2027, 0, 2); expect(gridName(monthDrawn({ year: 2026, month: 11, now, byDay: sixty(now), since: "2026-10-01" }), 2026, 11, now)).toBe("December 2026");
    });

    /* Two rows of days before they had ever opened the app is the empty sheet again, over the three days they have. */
    it("draws no week that was over before they had said anything", () => {
      expect(weeks(drawn(at(2027, 0, 1), "2026-12-29"))).toEqual(["2026-12-28"]);
      expect(weeks(drawn(at(2027, 0, 5), "2027-01-02"))).toEqual(["2026-12-28", "2027-01-04"]);
      expect(weeks(drawn(at(2027, 0, 5), "2026-12-25", false, sixty(at(2027, 0, 5))))).toEqual(["2026-12-21", "2026-12-28", "2027-01-04"]);
      expect(weeks(drawn(at(2027, 0, 14), "2027-01-11"))).toEqual(["2027-01-11"]);
    });

    /* Two weeks of dots over today are the empty sheet again, and the weeks somebody was away are not what they came back to see. */
    it("goes back for what they said and not for the weeks they were away", () => {
      const now = at(2027, 0, 1), days = (...of: [number, number][]) => daysOf(of.map(([m, d]) => ({ created_at: at(2026, m, d).toISOString(), ethos_index: 640 })));
      const away = (byDay: ReturnType<typeof daysOf>, half = false) => weeks(drawn(now, "2026-10-01", half, byDay));
      expect(away(days([9, 1], [9, 20]))).toEqual(["2026-12-28"]);
      expect(away(days([9, 1], [11, 22]))).toEqual(["2026-12-21", "2026-12-28"]);
      /* a week off between two they were there for is drawn: that is how it went */
      expect(away(days([9, 1], [11, 15]))).toEqual(["2026-12-14", "2026-12-21", "2026-12-28"]);
      /* and half a window is filled with what is still to come */
      expect(away(days([9, 1], [9, 20]), true)).toEqual(["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]);
    });

    it("is five weeks in half a window whoever they are, and is read on a phone as for anybody with two weeks behind them", () => {
      for (const since of [null, "2026-10-01", "2026-12-29", "2027-01-01", "2027-01-11"]) for (const day of [1, 5, 9, 14]) {
        if (since !== null && since > `2027-01-${String(day).padStart(2, "0")}`) continue;
        const keys = drawn(at(2027, 0, day), since, true, sixty(at(2027, 0, day))).map((c) => c.key);
        expect(keys, `${since} on ${day} January`).toHaveLength(35);
        /* one run of days, none of them missing and none twice */
        expect(keys).toEqual([...new Set(keys)].sort());
      }
      expect(weeks(drawn(at(2027, 0, 9), null))).toEqual(weeks(drawn(at(2027, 0, 9), "2026-11-10", false, sixty(at(2027, 0, 9)))));
      /* more of theirs first, and for somebody new what is still to come */
      expect(weeks(drawn(at(2027, 0, 1), "2026-10-01", true, sixty(at(2027, 0, 1))))).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
      expect(weeks(drawn(at(2027, 0, 1), "2026-12-29", true))).toEqual(["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]);
      expect(weeks(drawn(at(2027, 0, 14), "2027-01-11", true))).toEqual(["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]);
    });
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
