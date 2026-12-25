import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ONCE_KEY, bossIsNew, saidToday, sayToday } from "./once-a-day";

/* What Today says once: that the day is lit, and that there is a new boss. */
const disk = new Map<string, string>();
beforeEach(() => {
  disk.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) });
});
afterEach(() => vi.unstubAllGlobals());
const at = (d: number, h: number) => new Date(2026, 10, d, h);

describe("said once a day", () => {
  it("is said once, on its own, until the day turns where they are", () => {
    expect(saidToday("boss", at(9, 8))).toBe(false);
    sayToday("boss", at(9, 8));
    expect(saidToday("boss", at(9, 23))).toBe(true);
    expect(saidToday("lit", at(9, 23))).toBe(false);
    sayToday("lit", at(9, 23));
    sayToday("lit", at(9, 23));
    expect([saidToday("boss", at(9, 23)), saidToday("lit", at(9, 23))]).toEqual([true, true]);
    expect(saidToday("boss", at(10, 0))).toBe(false);
    /* nothing that is said late about yesterday takes the place of today's */
    sayToday("lit", at(10, 1));
    sayToday("boss", at(9, 12));
    expect(saidToday("lit", at(10, 2))).toBe(true);
    expect(saidToday("boss", at(10, 2))).toBe(false);
    /* yesterday's goes when today's is written */
    sayToday("lit", at(10, 0));
    expect(JSON.parse(disk.get(ONCE_KEY)!)).toEqual({ day: "2026-11-10", said: ["lit"] });
  });
  it("says it again where the phone will not keep it, or kept something else", () => {
    for (const raw of ["", "{", "7", "null", '{"day":"2026-11-09"}', '{"day":"2026-11-09","said":[7,null]}']) {
      disk.set(ONCE_KEY, raw);
      expect(saidToday("boss", at(9, 8)), raw).toBe(false);
    }
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } });
    expect(saidToday("boss", at(9, 8))).toBe(false);
    expect(() => sayToday("boss", at(9, 8))).not.toThrow();
  });
});

/** As components/home/Today.tsx has it: an open that finds him new says so, lights the day, and he is met as they leave or press him. */
const open = (now: Date, met = true) => {
  const is = bossIsNew(now);
  if (is) sayToday("week", now);
  sayToday("lit", now);
  if (is && met) sayToday("boss", now);
  return is;
};
describe("the week's boss, who is new until they have met him", () => {
  it("stands there the first time they open Today in his week, whichever day that is, and once", () => {
    /* the 9th of November 2026 is a Monday */
    expect([open(at(9, 8)), open(at(9, 20)), open(at(10, 8)), open(at(15, 23))]).toEqual([true, false, false, false]);
    /* they do not come back until the Wednesday after */
    expect([open(at(18, 8)), open(at(18, 9)), open(at(19, 8))]).toEqual([true, false, false]);
  });
  it("still stands there later that day if something else had the row", () => {
    expect([open(at(9, 8), false), open(at(9, 12), false), open(at(9, 20)), open(at(9, 21))]).toEqual([true, true, true, false]);
  });
  it("does not come back on the Tuesday for somebody who was here on the Monday", () => {
    open(at(9, 8), false);
    expect(open(at(10, 8))).toBe(false);
  });
});
