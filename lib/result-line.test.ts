import { describe, expect, it } from "vitest";
import { grooveOf } from "./record";
import { numbered, resultLine, umPlaces } from "./result-line";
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
  it("numbers every one where every one has room, and leans two that are close", () => {
    expect([...numbered([2, 20, 40])]).toEqual([[2, 0], [20, 0], [40, 0]]);
    expect([...numbered([6, 8])]).toEqual([[6, -2.5], [8, 2.5]]);
    expect(numbered([]).size).toBe(0);
  });
  /* Fourteen ums read 1, 3, 4, 7, 8, 9, 10, 12, 13, 14: a counting mistake, to look at. */
  it("where they come too thick for that, puts one number on the line and it is the total", () => {
    const many = umPlaces([2, 5, 6, 9, 13, 14, 15, 21, 28, 33, 40, 41, 50, 58], 62);
    expect([...numbered(many)]).toEqual([[many[13], 0]]);
    /* and on the way through them that one number goes along the line, counting: never a row that is taken away again */
    for (let n = 1; n <= many.length; n++) expect([...numbered(many, n)]).toEqual([[many[n - 1], 0]]);
    expect(numbered(many, 0).size).toBe(0);
  });
  it("decides that once, for all of them: where there is room, each one he gets to keeps its number", () => {
    const few = [2, 6, 8, 20];
    expect([0, 1, 2, 3, 4].map((n) => [...numbered(few, n).keys()])).toEqual([[], [2], [2, 6], [2, 6, 8], [2, 6, 8, 20]]);
  });
});
