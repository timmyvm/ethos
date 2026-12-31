import { describe, expect, it } from "vitest";
import { FOUR_WEEKS, WEAVES, at, coils, comeOut, endOf, lengthOf, longOf, moveTail, namesBeside, newest, tailMarkup, weave, weaving, type Shape } from "@/components/demos/tail";
import { whole } from "@/components/demos/tail-lies";
import { PATTERN_COUNT, patterned } from "@/components/demos/weave";
import { dayBand, dayLie, heroLies } from "@/components/you/tail-hero";

const GOLD = "#FFC21A";
const BUFF = "#FBCFA2";
const THREAD = "#D18F00";
/** the piece of it that is painted so, in the light */
const piece = (svg: string, paint: string) => new RegExp(` d="([^"]*)" (?:fill="none"[^>]* stroke|fill)="${paint}"`).exec(svg)![1];
/** how many shapes there are in one */
const count = (svg: string, paint: string) => (piece(svg, paint).match(/Z/g) ?? []).length;
/** as it lies on the day's own page (components/StreakMoment.tsx), with him at the root of it, in a booth as wide and as tall as a phone leaves it */
const lie = (d: number, w = 361, h = 584, hollow: number[] = []) => heroLies(d, w, h, dayBand(h), hollow, { ...dayLie(dayBand(h)), him: w * 0.26 });
const inside = (days: number) => lie(days);
const shapes = { day: (days: number) => inside(days).shape, you: (days: number) => heroLies(days, 361, 230, 66).shape, sheet: (days: number) => whole(days, 361, 420).shape };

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

const BOOTHS = [[361, 636], [361, 584], [288, 428], [288, 480], [343, 527], [398, 700]] as const;
/* The day's own page (components/StreakMoment.tsx) and the picture of it: a booth as tall as the phone leaves it, with him at the root of his tail. */
describe("round what is said, in the booth of the day itself", () => {
  const long = (d: number, w: number, h: number) => { const { shape } = lie(d, w, h); return lengthOf(shape, d); };

  it("is never shorter than it was the week before, from the first four weeks on", () => {
    for (const [w, h] of BOOTHS) for (let d = FOUR_WEEKS; d <= 730; d++) for (const was of [1, 7]) expect(long(d, w, h), `${d} days, ${w}x${h}`).toBeGreaterThan(long(d - was, w, h) - 1);
  });
  it("goes further round with every day until it is over the top of all of it, and stays in the booth but where it breaks its right edge", () => {
    for (const [w, h] of BOOTHS) {
      for (let d = 2; d < FOUR_WEEKS; d++) expect(long(d, w, h), `${d} days, ${w}x${h}`).toBeGreaterThan(long(d - 1, w, h) - 1);
      for (const d of [1, 7, 12, 28, 29, 100, 365, 800]) {
        const { shape: s } = lie(d, w, h), end = lengthOf(s, d) + s.tip - s.wide / 2, say = `${d} days, ${w}x${h}`;
        const on = s.way.pts.filter((_, i) => s.way.s[i] > s.root && s.way.s[i] < end);
        expect(Math.min(...on.map(([, y]) => y)) - s.wide / 2, say).toBeGreaterThan(2);
        expect(Math.max(...on.map(([, y]) => y)) + s.wide / 2, say).toBeLessThan(h);
        expect(Math.min(...on.map(([x]) => x)) - s.wide / 2, say).toBeGreaterThan(-1);
        /* past the booth's edge, which is 16 from the phone's, and hardly past that */
        expect(Math.max(...on.map(([x]) => x)) + s.wide / 2, say).toBeLessThan(w + 16 + 14);
      }
    }
  });
  it("has today's stripe where it can be seen on the first day, and every day after", () => {
    for (const [w, h] of BOOTHS) for (const d of [1, 2, 7, 12, 20, 27, 29, 100, 365]) { const { shape } = lie(d, w, h), [x, y] = newest(shape, d); expect(x, `${d} days, ${w}x${h}`).toBeGreaterThan(10); expect(x, `${d} days, ${w}x${h}`).toBeLessThan(w + 6); expect(y).toBeGreaterThan(20); expect(y).toBeLessThan(h - 20); }
  });
  /* Two of them were one on the other from the eighth day on, where the tail goes over the top. As many as can be held are three. */
  it("names the days that were saved beside it, clear of it and of one another, or as one where they would touch", () => {
    for (const [w, h] of BOOTHS) for (let d = 2; d <= 60; d++) for (const off of [["Wed"], ["Tue", "Wed"], ["Mon", "Tue", "Wed"]]) {
      const all = d + off.length, days = off.map((says, i) => ({ at: all - 1 - off.length + i, says }));
      const { shape } = lie(all, w, h, days.map((x) => x.at)), names = namesBeside(shape, days), say = `${d} days, ${off.length} saved, ${w}x${h}`;
      expect(names.length === 1 && off.length === 3 ? "Mon to Wed" : off.join(", "), say).toBe(names.map((n) => n.says).join(", "));
      names.forEach((n, i) => {
        /* a name is about 8 a letter, in a ground of its own that is 22 tall */
        const half = (6 + 8 * n.says.length) / 2;
        for (const m of names.slice(0, i)) expect(Math.abs(m.x - n.x) > 30 || Math.abs(m.y - n.y) >= 22, say).toBe(true);
        expect(n.x - half, say).toBeGreaterThan(0);
        expect(n.x + half, say).toBeLessThan(w);
        const far = Math.min(...shape.way.pts.map(([x, y]) => Math.hypot(Math.max(0, Math.abs(x - n.x) - half), Math.max(0, Math.abs(y - n.y) - 11))));
        expect(far, say).toBeGreaterThan(shape.wide / 2 - 3);
      });
    }
  });
  it("lay as twenty eight stripes before they were woven, as long as it is after", () => {
    for (const [w, h] of BOOTHS) { const { shape } = lie(28, w, h); expect(shape.was?.cuts).toEqual([]); expect(Math.abs(lengthOf(weaving(shape, 0).shape, 28) - lengthOf(shape, 28)), `${w}x${h}`).toBeLessThan(8); }
    expect(lie(29, 361, 584).shape.was).toBeUndefined();
  });
});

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
    const { shape } = lie(days, 361, 584, hollow);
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
      /* the last day of the first band that is out: of a tail with two years on it the oldest have gone in behind him */
      const last = FOUR_WEEKS * (shape.behind + 1) - 1;
      expect(at(shape, last) + longOf(shape, last), `${days}`).toBeLessThanOrEqual(at(shape, last + 1) + 0.01);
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

describe("while it comes out of him", () => {
  it("takes its time, and on a bigger day goes round first, from the thirteenth day on and every day after that", () => {
    expect([1, 12, 13, 27, 28, 29, 57, 365].map((d) => coils(d))).toEqual([false, false, true, true, true, true, true, true]);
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

describe("out from behind him, wherever he is at the root of it", () => {
  it("grows out of him on every phone, never beside him", () => {
    for (const [w, h] of BOOTHS) for (const him of [62, w * 0.26, 105]) {
      const svg = tailMarkup(heroLies(6, w, h, dayBand(h), [], { ...dayLie(dayBand(h)), him }).shape, 6, "t");
      /* the first thing drawn is the shade of its root, which starts behind the middle of him */
      const [x] = /data-t="coat" d="M(-?[\d.]+) /.exec(svg)!.slice(1).map(Number);
      expect(Math.abs(x - him), `${w} wide`).toBeLessThan(24);
    }
  });
  it("never lies shorter in the sheet either, once a band is woven, and its booth is taller by the day until then", () => {
    const [long, tall] = [(d: number) => { const { shape } = whole(d, 361, 420); return lengthOf(shape, d); }, (d: number) => whole(d, 361, 420).h];
    for (let d = 2; d <= FOUR_WEEKS; d++) expect(tall(d), `${d}`).toBeGreaterThanOrEqual(tall(d - 1));
    for (let d = FOUR_WEEKS; d <= 400; d++) { expect(long(d), `${d}`).toBeGreaterThan(long(d - 7) - 1); expect(tall(d), `${d}`).toBe(tall(FOUR_WEEKS)); }
  });
});
