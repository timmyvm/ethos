import { describe, expect, it } from "vitest";
import { SKILLS } from "./life";
import { BAND, PER_RECORD } from "./record";
import { CUT, aRecord } from "./welcome-record";

/* The record in the first run is a picture of one, and not a promise about anybody. */
describe("the record he shows them", () => {
  it("has the skills in the app's own order and colours", () => {
    expect(CUT).toEqual(SKILLS.map((s) => ({ id: s.id, hue: s.hue })));
  });
  it("is full, and starts in the colour of the skill they named, nine of each", () => {
    for (const k of CUT) {
      const on = aRecord(k.id);
      expect(on).toHaveLength(PER_RECORD);
      expect(on.slice(0, BAND).every((g) => g.hue === k.hue)).toBe(true);
      for (const c of CUT) expect(on.filter((g) => g.hue === c.hue)).toHaveLength(BAND);
    }
  });
  it("says nothing about getting better: no fewer ums at the end than at the start", () => {
    const on = aRecord("pause");
    const ums = (from: number, to: number) => on.slice(from, to).reduce((n, g) => n + g.nicks.length, 0) / (to - from);
    expect(Math.abs(ums(0, 15) - ums(30, 45))).toBeLessThan(1);
    expect(ums(30, 45)).toBeGreaterThan(0.4);
  });
});
