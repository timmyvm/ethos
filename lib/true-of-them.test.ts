import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { weekStrip } from "./home";
import { logCaption, logLine, logList, logSum, scoredFrom, shortDay, upSaid } from "./log";
import { bossWent, type GameTake } from "./log-games";
import { sinceOf, type SinceRow } from "./since-day-one";
import { streakCheer } from "./streak-moment";

/**
 * Sentences and figures that were each right most days and wrong on one (31 Dec, the last reading of the
 * branch). Every one of them was said to somebody about themselves, so each is held on the day it was wrong.
 */
const day = (n: number, h = 10) => new Date(2026, 11, n, h);
let ids = 0;
const rec = (at: Date, score: number | null, over: object = {}) => ({ id: `t${++ids}`, created_at: at.toISOString(), lesson_id: "topic:t1", ethos_index: score, scorable: true, stars: score === null ? 0 : 2, mode: "daily", ...over });

describe("what the free plan opens", () => {
  const rows = [rec(day(1, 9), 560), rec(day(1, 9.5), 610), rec(day(1, 20), 580), rec(day(4), 600), rec(day(20), 640), rec(day(28), 650)];
  it("is all of day 1, because it says day 1: its best stood on a day that opened one of three", () => {
    const { rows: open, first, hidden, back } = logList(rows, [], day(21, 0).getTime());
    expect([...open, first].map((r) => r!.ethos_index)).toEqual([650, 580, 610, 560]);
    expect(hidden).toBe(2);
    /* and the oldest that is kept back is the first after it */
    expect(back).toBe(rows[3].created_at);
  });
});

describe("the best and what it is counted from, on the Log", () => {
  const now = day(31, 12);
  it("an old best is one from before: a game they played since is not one", () => {
    const first = [rec(day(31, 9), 700), rec(day(31, 9.5), 650, { lesson_id: "game:qa:q1", mode: "game" })];
    expect(logLine(first)!.last).toBe(700);
    expect(logSum(first, now)!.best).toBeNull();
    const later = [rec(day(20), 600), rec(day(28), 640), rec(day(31, 9), 700), rec(day(31, 9.5), 690, { lesson_id: "game:qa:q1", mode: "game" })];
    expect(logSum(later, now)!.best).toMatchObject({ score: 640, old: true });
  });
  it("is counted from the day of the first score, where that was not day 1", () => {
    const capped = [rec(day(26), null), rec(day(28), 600), rec(day(30), 700)];
    /* as this phone writes a date, and in one piece */
    const that = shortDay(capped[1].created_at, now).replace(/ /g, "\u00a0");
    expect(scoredFrom(capped, now)).toBe(that);
    expect(logCaption(logLine(capped)!, false, scoredFrom(capped, now))).toMatchObject({ up: 100, since: that });
    expect(upSaid(100, "28 Dec")).toBe("up 100 since 28 Dec");
    const whole = [rec(day(26, 9), null), rec(day(26, 20), 600), rec(day(30), 700)];
    expect(scoredFrom(whole, now)).toBeNull();
    expect(logCaption(logLine(whole)!, false, null)).not.toHaveProperty("since");
  });
  it("a boss with no score is only too short where it was: with a star on it nobody scored it", () => {
    const boss = (stars: number) => bossWent({ id: "b", created_at: day(20).toISOString(), lesson_id: "boss:gps", ethos_index: null, stars } as GameTake, false);
    expect(boss(2)).toEqual({ verdict: "Not scored", number: null, much: 0, won: false });
    expect(boss(0).verdict).toBe("Too short to count");
    /* and what stands over the line for it is a dash, never a nought */
    expect(readFileSync("components/log/LogSides.tsx", "utf8")).toContain('const NONE = "—";');
  });
  it("a best is one over every score there is, and not over the newest ninety", () => {
    const flow = readFileSync("components/result/ResultFlow.tsx", "utf8");
    expect(flow).toContain("const best = claimed && (bestBefore === null || (result.ethosIndex ?? 0) > bestBefore) ? claimed : null;");
    expect(flow).toContain("past: bestBefore ?? (beaten ? Number(beaten) : null)");
  });
});

describe("the days", () => {
  it("a stripe is any day they recorded on, as many as the number over them says", () => {
    const short = [rec(day(29), 600), rec(day(30), 610), rec(day(31, 9), null, { scorable: false })];
    expect(weekStrip(short, day(31, 12)).map((d) => d.spoken)).toEqual([false, false, false, false, true, true, true]);
  });
  it("a line about how far off a week is, is said on the day it is that far off", () => {
    for (let d = 15; d <= 28; d++) {
      const says = streakCheer(d);
      if (/three weeks/i.test(says)) expect([20, 21], says).toContain(d);
      if (/four weeks/i.test(says)) expect([26], says).toContain(d);
    }
    expect([20, 21, 26].map((d) => streakCheer(d).replace("\n", " "))).toEqual(["Twenty days. One short of three weeks.", "Three weeks of talking on purpose.", "Twenty-six days. Two short of four weeks."]);
  });
});

describe("one of a thing", () => {
  it("is not said as many of them", () => {
    const pause = (b: string) => sinceOf({ key: "pause", label: "Pauses between sentences", b } as SinceRow);
    expect([pause("1"), pause("0"), pause("3")]).toEqual(["pause between sentences", "pauses between sentences", "pauses between sentences"]);
    const src = readFileSync("lib/result-won.ts", "utf8");
    expect(src).toContain('n === 1 ? "um, like or restart" : "ums, likes and restarts"');
    expect(src).toContain('n1(n) === "1" ? "um or like a minute" : "ums and likes a minute"');
  });
});
