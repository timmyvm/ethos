import { describe, expect, it } from "vitest";
import { COILED, FOUR_WEEKS, WEAVES, at, coils, comeOut, endOf, lengthOf, longOf, moveTail, newest, side, tailMarkup, weave, weaving, wound, type Shape } from "@/components/demos/tail";
import { PATTERN_COUNT, patterned } from "@/components/demos/weave";

const GOLD = "#FFC21A";
const BUFF = "#FBCFA2";
const THREAD = "#D18F00";
/** the piece of it that is painted so, in the light */
const piece = (svg: string, paint: string) => new RegExp(` d="([^"]*)" (?:fill="none"[^>]* stroke|fill)="${paint}"`).exec(svg)![1];
/** how many shapes there are in one */
const count = (svg: string, paint: string) => (piece(svg, paint).match(/Z/g) ?? []).length;
const inside = (days: number, w = 393, floor = 460) => wound(days, w, floor, floor - 14);
const beside = (days: number) => side(393, 560, 1, 105, 0, weave(days));
const shapes = { side: beside, wound: (days: number) => inside(days).shape };

describe("his tail is the days in a row", () => {
  for (const [name, shape] of Object.entries(shapes)) {
    it(`has one gold stripe a day until there are four weeks of them, after four of his own (${name})`, () => {
      for (const days of [1, 2, 6, 7, 11, 12, 24, 27]) {
        const svg = tailMarkup(shape(days), days, "t");
        expect(count(svg, GOLD), `${days} days`).toBe(days);
        expect(count(svg, BUFF), `${days} days`).toBe(4);
        expect(piece(svg, THREAD), `${days} days`).toBe("");
      }
    });

    it(`is his own tail, whole, when a run is over (${name})`, () => {
      const svg = tailMarkup(shape(0), 0, "t");
      expect(count(svg, BUFF)).toBe(4);
      expect(count(svg, GOLD)).toBe(0);
    });

    it(`never comes apart while a stripe comes out, nor past where it will end (${name})`, () => {
      // It overshoots on the way: at 1.06 days the new stripe is still the first one, and it is still there.
      for (let p = 0.02; p <= 1; p += 0.02) {
        const far = Math.max(0.03, comeOut(p));
        expect(far).toBeLessThan(1.35);
        for (const days of [1, 29]) expect(moved(shape(days), days, { out: at(shape(days), days - 1) + far * shape(days).pitch }).join()).not.toMatch(/NaN|undefined/);
      }
    });
  }

  it("comes out past its place and then settles there", () => {
    expect(comeOut(1)).toBe(1);
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => comeOut(i / 50)))).toBeGreaterThan(1.04);
  });
});

/** what a tail on the page is given, piece by piece */
function moved(s: Shape, days: number, now: Parameters<typeof moveTail>[3]): string[] {
  const parts = [...tailMarkup(s, days, "t").matchAll(/data-t="(\w+)"/g)].map((m) => ({ dataset: { t: m[1] }, d: "", setAttribute(_: string, d: string) { this.d = d; } }));
  moveTail({ querySelectorAll: () => parts } as unknown as ParentNode, s, days, now);
  return parts.map((p) => `${p.dataset.t}:${p.d}`);
}

/* At 71 days it was a ribbed yellow drainpipe and at 314 a slab with cracks: the people who had stayed the longest had the worst picture. */
describe("four weeks of days are woven into one band", () => {
  it("as soon as they are full: 71 days are two bands and 15 stripes, and 314 are eleven and 6", () => {
    expect([27, 28, 56, 71, 314, 365].map((d) => weave(d).length)).toEqual([0, 1, 2, 2, 11, 13]);
    for (const [days, bands, stripes] of [[28, 1, 0], [71, 2, 15], [314, 11, 6], [365, 13, 1]]) {
      const svg = tailMarkup(inside(days).shape, days, "t");
      expect(count(svg, GOLD), `${days}`).toBe(bands + stripes);
      expect(piece(svg, THREAD).length + (/data-t="thread" d="([^"]*)"/.exec(svg)?.[1].length ?? 0), `${days}`).toBeGreaterThan(20);
    }
  });
  it("counted in days somebody spoke: one that something else covered adds nothing, and is woven in with the rest", () => {
    expect(weave(28, [4])).toEqual([]);
    expect(weave(29, [4])).toEqual([29]);
    /* one that comes after the band is still a stripe with nothing in it */
    const hollow = [4, 30];
    const days = 33;
    const { shape } = wound(days, 393, 460, 446, hollow);
    const svg = tailMarkup(shape, days, "t", hollow);
    expect(count(svg, GOLD)).toBe(1 + 4);
    expect(/data-t="inside" d="([^"]*)" fill="var\(--ground\)"/.exec(svg)![1].match(/Z/g)).toHaveLength(1);
  });
  it("with thirteen patterns, one for each four weeks of a year and no two alike, and then they begin again", () => {
    expect(PATTERN_COUNT).toBe(13);
    const flat = (n: number, long: number) => { const { fill, thread } = patterned(n, long, 56, (u, v) => [u, v * 28]); return `${fill}|${thread}`; };
    for (const long of [18, 24, 41, 64]) {
      const all = Array.from({ length: 13 }, (_, n) => flat(n, long));
      expect(new Set(all).size, `${long} long`).toBe(13);
      expect(flat(13, long)).toBe(all[0]);
      for (const [n, d] of all.entries()) {
        expect(d, `${n}`).not.toMatch(/NaN|undefined/);
        /* nothing of it past either end of its band, but the thickness of a thread */
        for (const [, x] of d.matchAll(/[ML](-?[\d.]+) /g)) { expect(Number(x), `${n} at ${long}`).toBeGreaterThan(-3); expect(Number(x), `${n} at ${long}`).toBeLessThan(long + 3); }
      }
    }
  });
  it("and every day in one still has a place on it, one after another, for as long as it is", () => {
    for (const days of [28, 71, 314, 730]) {
      const { shape } = inside(days);
      for (let d = 1; d < days; d++) expect(at(shape, d), `${days}, ${d}`).toBeGreaterThanOrEqual(at(shape, d - 1));
      expect(at(shape, 27) + longOf(shape, 27), `${days}`).toBeLessThanOrEqual(at(shape, 28) + 0.01);
    }
  });
  it("draws them together on the day itself, from where they lay to where they will, and the pattern comes through last", () => {
    for (const days of [28, 56, 364]) {
      const { shape } = inside(days);
      expect(shape.was, `${days}`).toBeTruthy();
      const first = weaving(shape, 0).shape;
      expect(first.cuts).toHaveLength(days / 28 - 1);
      expect(count(tailMarkup(first, days, "t"), GOLD), `${days}`).toBe(days / 28 - 1 + FOUR_WEEKS);
      const ends = Array.from({ length: 21 }, (_, i) => lengthOf(weaving(shape, i / 20).shape, days));
      for (let i = 1; i < ends.length; i++) expect(ends[i], `${days}, ${i}`).toBeLessThanOrEqual(ends[i - 1] + 0.01);
      /* it is one band before there is anything on it, with no jump from the last of the stripes to it */
      const [before, after] = [weaving(shape, 0.6199), weaving(shape, 0.6201)];
      expect(Math.abs(lengthOf(before.shape, days) - lengthOf(after.shape, days)), `${days}`).toBeLessThan(1.5);
      expect(weaving(shape, 0.5).woven).toBe(0);
      expect(weaving(shape, 1)).toEqual({ shape, woven: 1 });
    }
    expect(inside(29).shape.was).toBeUndefined();
    expect(WEAVES.ms).toBe(700);
  });
  it("is light enough, a year of it and three", () => {
    for (const days of [71, 365, 1100]) expect(tailMarkup(inside(days).shape, days, "t").length, `${days}`).toBeLessThan(40_000);
  });
});

describe("round him, on the floor he stands on", () => {
  const days = [13, 20, 27, 28, 29, 40, 55, 71, 99, 100, 200, 365, 730, 1100];
  const PHONES = [[393, 460], [320, 215], [430, 540], [278, 170]] as const;
  const edges = (d: number, w: number, floor: number) => {
    const { shape: s } = inside(d, w, floor);
    const end = lengthOf(s, d) + s.tip;
    while (s.way.s[s.way.s.length - 1] < end) s.way.on!(s.way);
    const on = s.way.pts.filter((_, i) => s.way.s[i] > s.root && s.way.s[i] < end - s.wide / 2);
    const h = s.wide / 2;
    return { l: Math.min(...on.map(([x]) => x)) - h, r: Math.max(...on.map(([x]) => x)) + h, t: Math.min(...on.map(([, y]) => y)) - h, b: Math.max(...on.map(([, y]) => y)) + h };
  };

  it("is all on the page on every phone, however long it is, and stands on the floor", () => {
    for (const [w, floor] of PHONES) for (const d of days) {
      const e = edges(d, w, floor);
      const say = `${d} days, ${w}x${floor}`;
      expect(e.l, say).toBeGreaterThan(2); expect(e.r, say).toBeLessThan(w - 2);
      expect(e.t, say).toBeGreaterThan(6);
      expect(Math.abs(e.b - floor), say).toBeLessThan(30);
    }
  });

  it("has him in it, 200 tall where the phone has room for that, and is clear of him over his head", () => {
    expect(Math.round(inside(100).him)).toBe(200);
    for (const [w, floor] of PHONES) for (const d of days) {
      if (lengthOf(inside(d, w, floor).shape, d) < inside(20, w, floor).shape.way.s.at(-1)! * 0.8) continue;
      const { shape: s, cx, him } = inside(d, w, floor);
      const e = edges(d, w, floor);
      const say = `${d} days, ${w}x${floor}`;
      expect(cx - him * 0.4, say).toBeGreaterThan(e.l); expect(cx + him * 0.4, say).toBeLessThan(e.r);
      expect(floor - him, say).toBeGreaterThan(e.t + s.wide * 0.8);
    }
  });

  it("comes further round him as the days go by, never quite all the way, and begins again when they are woven", () => {
    const long = (d: number) => lengthOf(inside(d).shape, d);
    const turn = inside(27).shape.way.s.at(-1)!;
    for (let d = COILED + 2; d <= 730; d++) {
      if (weave(d).at(-1) === d) expect(long(d), `${d}`).toBeLessThan(long(d - 1) + 0.01);
      /* it is laid out afresh each day, so by a hair it may be a few pixels less, and never by anything anybody could see */
      else expect(long(d), `${d}`).toBeGreaterThan(long(d - 1) * 0.975);
      expect(long(d), `${d}`).toBeLessThanOrEqual(turn + 1);
    }
  });

  it("never has its newest stripe behind his feet, where nobody would see it come out", () => {
    for (const d of days.filter((n) => n !== 28)) {
      const { shape, cx, him } = inside(d);
      const [x, y] = newest(shape, d);
      expect(Math.abs(x - cx) > him * 0.28 || y < 460 - him, `${d} days`).toBe(true);
    }
  });

  it("is where he is in the middle of it, and beside him while there is not a dozen days' worth", () => {
    expect([12, 13, 27, 28, 29, 38, 39, 57, 365].map((d) => coils(d))).toEqual([false, true, true, true, false, false, true, false, true]);
  });

  it("comes out of him with only what is out on it, its tip at the end of that", () => {
    const { shape } = inside(70);
    const gold = (out: number) => (moved(shape, 70, { out }).find((p) => p.startsWith("gold:"))!.match(/Z/g) ?? []).length;
    expect(gold(shape.root)).toBe(0);
    expect(gold(at(shape, 28) + 2)).toBe(2);
    expect(gold(at(shape, 70))).toBe(2 + 14);
    for (const out of [0, 5, 90, 400, at(shape, 70)]) expect(moved(shape, 70, { out }).join()).not.toMatch(/NaN|undefined/);
    const [x, y] = endOf(shape, at(shape, 70));
    expect(Number.isFinite(x + y)).toBe(true);
  });
});

describe("beside him, and up the side of the phone", () => {
  it("grows out of him on every phone, never beside him", () => {
    for (const [w, k] of [[320, 0.7], [375, 0.82], [393, 1], [430, 1]] as const) {
      const cx = (186 * k) / 2 + 12;
      const svg = tailMarkup(side(w, 480, k, cx), 6, "t");
      // the first thing drawn is the shade of its root, which starts behind the middle of him
      const [x] = /data-t="coat" d="M(-?[\d.]+) /.exec(svg)!.slice(1).map(Number);
      expect(Math.abs(x - cx), `${w} wide`).toBeLessThan(24 * k);
    }
  });

  it("goes up, and by the twelfth day it is near the top; and with a band on it it is there again a month later", () => {
    for (const from of [0, 28]) {
      const y = (d: number) => newest(beside(d), d)[1];
      expect(y(from + 1)).toBeGreaterThan(y(from + 6));
      expect(y(from + 6)).toBeGreaterThan(y(from + 10));
      expect(y(from + 10)).toBeLessThan(230);
    }
  });
});
