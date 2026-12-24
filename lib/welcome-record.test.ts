import { describe, expect, it } from "vitest";
import { SKILLS } from "./life";
import { BAND, PER_RECORD } from "./record";
import { CUT, cutTimes, pretend } from "./welcome-record";
import { inThreeMonths } from "./welcome-steps";

/* The record in the first run is a picture of one, and not a promise about anybody. */
describe("the three months he shows", () => {
  it("has the skills in the app's own order and colours", () => {
    expect(CUT).toEqual(SKILLS.map((s) => ({ id: s.id, hue: s.hue })));
  });
  it("is as many grooves as he says, a whole record on and the full ones gold behind it", () => {
    for (const n of [90, 180, 270]) {
      const { on, golds } = pretend(n, "fillers");
      expect(on).toHaveLength(PER_RECORD);
      expect(golds).toHaveLength(n / PER_RECORD - 1);
      expect(golds.length * PER_RECORD + on.length).toBe(n);
    }
  });
  it("starts in the colour of the skill they named, nine of each", () => {
    for (const k of CUT) {
      const { on } = pretend(90, k.id);
      expect(on.slice(0, BAND).every((g) => g.hue === k.hue)).toBe(true);
      for (const c of CUT) expect(on.filter((g) => g.hue === c.hue)).toHaveLength(BAND);
    }
  });
  it("says nothing about getting better: no fewer ums at the end than at the start", () => {
    const { on } = pretend(180, "pause");
    const ums = (from: number, to: number) => on.slice(from, to).reduce((n, g) => n + g.nicks.length, 0) / (to - from);
    expect(Math.abs(ums(0, 15) - ums(30, 45))).toBeLessThan(1);
    expect(ums(30, 45)).toBeGreaterThan(0.4);
  });
});

describe("the record that makes itself", () => {
  it("is over in about two seconds, however many there are, none slower than the last one, and the last in its own time", () => {
    for (const m of [1, 2, 3] as const) {
      const { minutes } = inThreeMonths(m);
      const records = minutes / PER_RECORD;
      const gilds = 110, spent = 420 + gilds * (records - 1);
      const times = cutTimes(records, spent);
      expect(times).toHaveLength(records);
      const all = spent + times.reduce((a, b) => a + b, 0);
      expect(all).toBeGreaterThan(1300);
      expect(all).toBeLessThan(2400);
      for (let k = 1; k < records - 1; k++) expect(times[k]).toBeLessThanOrEqual(times[k - 1]);
      expect(times.at(-1)).toBe(times[0]);
      /* gold and dark again is a flash the width of the phone: never more than three in a second (WCAG 2.3.1) */
      expect(1000 / (Math.min(...times) + gilds)).toBeLessThan(3);
    }
  });
});
