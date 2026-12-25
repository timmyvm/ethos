import { describe, expect, it } from "vitest";
import { grooveOf } from "./record";
import { lineWithin, quietPlaces, resultLine, umPlaces } from "./result-line";
import { lineOf } from "./voice-line";

describe("the line on a result", () => {
  it("is the line they made, exactly as the recorder left it", () => {
    const levels = Array.from({ length: 1240 }, (_, i) => 0.1 + 0.4 * Math.abs(Math.sin(i / 7)));
    expect(resultLine(levels, { bars: [] })).toEqual(lineOf(levels));
  });
  it("without their loudness is the groove it will be cut as, two bars to a place", () => {
    const g = grooveOf({ seconds: 60, pauses: [{ t: 30, len: 3 }], ums: [10] }, 7, "pink");
    const line = resultLine([], g);
    expect(line).toHaveLength(48);
    line.forEach((h, i) => expect(h).toBe(Math.max(g.bars[2 * i], g.bars[2 * i + 1])));
    expect(line.some((h) => h === 0)).toBe(true);
  });
  it("gives every um a place of its own, so they can be counted", () => {
    const places = umPlaces([1, 1.1, 1.2, 1.3, 59.9, 60], 60);
    expect(new Set(places).size).toBe(6);
    expect(places.every((p) => p >= 0 && p < 48)).toBe(true);
    expect(umPlaces([], 60)).toEqual([]);
  });
  it("colours a quiet that is long enough to be a pause, and never a place where they were still talking", () => {
    const bars = Array.from({ length: 48 }, (_, i) => (i >= 20 && i < 24 ? 0 : 0.5));
    /* 48 places in 48 seconds: from 20 to 24 they said nothing */
    expect(quietPlaces([{ t: 20, len: 4 }], 48, bars, 0.8)).toEqual([20, 21, 22, 23]);
    expect(quietPlaces([{ t: 20, len: 0.4 }], 48, bars, 0.8)).toEqual([]);
    expect(quietPlaces([{ t: 20, len: 4, kind: "beat" }], 48, bars, 0.8)).toEqual([]);
    expect(quietPlaces([{ t: 2, len: 4 }], 48, bars, 0.8)).toEqual([]);
  });
  it("against a round's own clock is as much of it as they used, and the rest is what nobody said", () => {
    const bars = Array.from({ length: 48 }, () => 0.5);
    const line = lineWithin(bars, 30, 60);
    expect(line).toHaveLength(48);
    expect(line.filter(Boolean)).toHaveLength(24);
    expect(line.slice(24).every((h) => h === 0)).toBe(true);
    expect(lineWithin(bars, 60, 60)).toEqual(bars);
  });
});
