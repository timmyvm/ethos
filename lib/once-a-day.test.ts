import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ONCE_KEY, saidToday, sayToday } from "./once-a-day";

/* The week's boss has the row under the record once on the day it opens (lib/home.ts
   ROW_ORDER). The rest of the day the row is the door to the lessons again. */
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
    expect(saidToday("other", at(9, 23))).toBe(false);
    sayToday("other", at(9, 23));
    sayToday("other", at(9, 23));
    expect([saidToday("boss", at(9, 23)), saidToday("other", at(9, 23))]).toEqual([true, true]);
    expect(saidToday("boss", at(10, 0))).toBe(false);
    /* yesterday's goes when today's is written */
    sayToday("other", at(10, 0));
    expect(JSON.parse(disk.get(ONCE_KEY)!)).toEqual({ day: "2026-11-10", said: ["other"] });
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
