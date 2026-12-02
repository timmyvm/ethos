import { describe, expect, it } from "vitest";
import {
  COMEBACK_BONUS,
  COMEBACK_COINS,
  COMEBACK_LINE,
  comebackDays,
  isComebackTake,
  unpaidComebacks,
  type CoinRow,
} from "./coins";

/* Local noon on a December day, so no zone moves it across midnight. */
const at = (day: number, month = 11, hour = 12) => new Date(2026, month, day, hour);
const row = (created: Date) => ({ created_at: created.toISOString() });
const paid = (earned_on: string): CoinRow => ({
  id: earned_on,
  kind: "earned",
  amount: COMEBACK_BONUS,
  reason: "comeback",
  earned_on,
  created_at: earned_on,
});

describe("comeback pays most (#535)", () => {
  it("pays 3 coins in all, the day's 1 and 2 beside it, and says so", () => {
    expect(COMEBACK_COINS).toBe(3);
    expect(COMEBACK_LINE).toBe("3 coins for coming back");
  });

  it("is the first day spoken after a day that wasn't", () => {
    expect(comebackDays([at(2), at(3), at(5), at(6), at(9)])).toEqual(["2026-12-05", "2026-12-09"]);
  });

  it("never pays a first day ever: that is a start", () => {
    expect(comebackDays([at(10)])).toEqual([]);
    expect(isComebackTake([], at(10))).toBe(false);
  });

  it("is never backfilled before the day it shipped", () => {
    expect(comebackDays([at(20, 10), at(25, 10), at(3)])).toEqual(["2026-12-03"]);
  });

  it("asks for each day once", () => {
    const days = [at(2), at(5)];
    expect(unpaidComebacks(days, [])).toEqual(["2026-12-05"]);
    expect(unpaidComebacks(days, [paid("2026-12-05")])).toEqual([]);
  });

  it("is the day's first recording only: the second on that day is not one", () => {
    expect(isComebackTake([row(at(2))], at(5, 11, 9))).toBe(true);
    expect(isComebackTake([row(at(2)), row(at(5, 11, 9))], at(5, 11, 10))).toBe(false);
  });

  it("is not a day after one spoken, late or early", () => {
    expect(isComebackTake([row(at(4, 11, 23))], at(5, 11, 0))).toBe(false);
  });
});
