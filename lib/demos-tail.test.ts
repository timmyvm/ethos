import { describe, expect, it } from "vitest";
import { COILED, ROUND, comeOut, newest, reach, side, tailMarkup } from "@/components/demos/tail";

const GOLD = "#FFC21A";
const BUFF = "#FBCFA2";
const count = (svg: string, paint: string) => svg.split(`fill="${paint}"`).length - 1;
const shapes = { round: ROUND, side: side(393, 560, 1, 105) };

describe("his tail is the days in a row", () => {
  for (const [name, shape] of Object.entries(shapes)) {
    it(`has one gold stripe a day, after four of his own (${name})`, () => {
      for (const days of [1, 2, 6, 7, 11, 12, 24, 100]) {
        const svg = tailMarkup(shape, days, "t");
        expect(count(svg, GOLD), `${days} days`).toBe(days);
        expect(count(svg, BUFF), `${days} days`).toBe(4);
      }
    });

    it(`is his own tail, whole, when a run is over (${name})`, () => {
      const svg = tailMarkup(shape, 0, "t");
      expect(count(svg, BUFF)).toBe(4);
      const drawn = [...svg.matchAll(new RegExp(`d="([^"]*)" fill="${GOLD}"`, "g"))].filter((m) => m[1]);
      expect(drawn).toHaveLength(0);
    });

    it(`never comes apart while a stripe comes out, nor past where it will end (${name})`, () => {
      // It overshoots on the way: at 1.06 days the new stripe is still the first one, and it is still there.
      for (let p = 0.02; p <= 1; p += 0.02) {
        const at = Math.max(0.03, comeOut(p));
        expect(at).toBeLessThan(1.35);
        const svg = tailMarkup(shape, Math.min(1, at), "t");
        for (const d of [...svg.matchAll(/ d="([^"]*)"/g)].map((m) => m[1])) expect(d).not.toContain("NaN");
      }
    });
  }

  it("comes out past its place and then settles there", () => {
    expect(comeOut(1)).toBe(1);
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => comeOut(i / 50)))).toBeGreaterThan(1.04);
  });

  it("goes round him once it is too long to stand beside him, and further out every turn", () => {
    expect(tailMarkup(ROUND, COILED, "t")).not.toContain("d-coil");
    expect(tailMarkup(ROUND, COILED + 1, "t")).toContain("d-coil");
    expect(reach(100)).toBeGreaterThan(reach(30));
    expect(reach(365)).toBeGreaterThan(reach(100));
    // small enough to still see him in the middle of a year of it
    expect(reach(365)).toBeLessThan(900);
  });

  it("grows out of him on every phone, never beside him", () => {
    for (const [w, k] of [[320, 0.7], [375, 0.82], [393, 1], [430, 1]] as const) {
      const cx = (186 * k) / 2 + 12;
      const svg = tailMarkup(side(w, 480, k, cx), 6, "t");
      // the first thing drawn is the shade of its root, which starts behind the middle of him
      const [x] = /M(-?[\d.]+) /.exec(svg)!.slice(1).map(Number);
      expect(Math.abs(x - cx), `${w} wide`).toBeLessThan(24 * k);
    }
  });

  it("goes up the side of the phone, and by the twelfth day it is near the top of it", () => {
    const s = shapes.side;
    expect(newest(s, 1)[1]).toBeGreaterThan(newest(s, 6)[1]);
    expect(newest(s, 6)[1]).toBeGreaterThan(newest(s, 12)[1]);
    expect(newest(s, 12)[1]).toBeLessThan(120);
  });
});
