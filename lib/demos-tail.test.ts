import { describe, expect, it } from "vitest";
import { COILED, ROUND, comeOut, endOf, lengthOf, newest, runTail, side, tailMarkup, wound } from "@/components/demos/tail";

const GOLD = "#FFC21A";
const BUFF = "#FBCFA2";
const count = (svg: string, paint: string) => svg.split(`fill="${paint}"`).length - 1;
const inside = (days: number, w = 393, floor = 460) => wound(days, w, floor, floor - 14);
const shapes = { round: ROUND, side: side(393, 560, 1, 105), wound: inside(100).shape };

describe("his tail is the days in a row", () => {
  for (const [name, shape] of Object.entries(shapes)) {
    it(`has one gold stripe a day, after four of his own (${name})`, () => {
      for (const days of [1, 2, 6, 7, 11, 12, 24, 60]) {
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

  /* a shape a stripe is a year of shapes in each of two layers. Past two months the gold is one line with a dash in it, and there is still one a day. */
  it("has one a day past two months too, as one dashed line and the newest by itself", () => {
    for (const days of [61, 100, 365]) {
      const { shape } = inside(days);
      const svg = tailMarkup(shape, days, "t");
      const [, d, stripe, gap] = new RegExp(`data-t="gold" d="([^"]+)" fill="none" stroke="${GOLD}" stroke-width="[\\d.]+" stroke-dasharray="([\\d.]+) ([\\d.]+)"`).exec(svg)!;
      const pts = d.slice(1).split("L").map((p) => p.split(" ").map(Number));
      const long = pts.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - pts[i][0], y - pts[i][1]), 0);
      expect(Math.round((long + Number(gap) / 2) / (Number(stripe) + Number(gap))), `${days}`).toBe(days - 1);
      expect(count(svg, GOLD)).toBe(1);
      expect(svg.length, `${days}`).toBeLessThan(120_000);
    }
  });

  describe("round him, on the floor he stands on", () => {
    const days = [13, 20, 30, 31, 50, 75, 99, 100, 200, 365, 730];
    const PHONES = [[393, 460], [320, 215], [430, 540], [278, 170]] as const;
    const edges = (d: number, w: number, floor: number) => {
      const { shape: s } = inside(d, w, floor);
      const [end] = [lengthOf(s, d) + s.tip];
      while (s.way.s[s.way.s.length - 1] < end) s.way.on!(s.way);
      const on = s.way.pts.filter((_, i) => s.way.s[i] > s.root && s.way.s[i] < end - s.wide / 2);
      const h = s.wide / 2;
      return { l: Math.min(...on.map(([x]) => x)) - h, r: Math.max(...on.map(([x]) => x)) + h, t: Math.min(...on.map(([, y]) => y)) - h, b: Math.max(...on.map(([, y]) => y)) + h };
    };

    it("is all on the page on every phone, however long it is, and stands on the floor", () => {
      for (const [w, floor] of PHONES) for (const d of days) {
        const at = edges(d, w, floor);
        const say = `${d} days, ${w}x${floor}`;
        expect(at.l, say).toBeGreaterThan(2); expect(at.r, say).toBeLessThan(w - 2);
        expect(at.t, say).toBeGreaterThan(6);
        expect(Math.abs(at.b - floor), say).toBeLessThan(d < 20 ? 30 : 6);
      }
    });

    it("has him in it, 200 tall where the phone has room for that, and clear of it over his head", () => {
      expect(Math.round(inside(100).him)).toBe(200);
      for (const [w, floor] of PHONES) for (const d of days) {
        const { shape: s, cx, him } = inside(d, w, floor);
        const at = edges(d, w, floor);
        const say = `${d} days, ${w}x${floor}`;
        expect(cx - him * 0.4, say).toBeGreaterThan(at.l); expect(cx + him * 0.4, say).toBeLessThan(at.r);
        expect(floor - him, say).toBeGreaterThan(at.t + s.wide * (d > 30 ? 1.2 : 0.8));
      }
    });

    it("comes further round him as the days go by: nearly once by a month, and twice by a hundred", () => {
      expect(inside(30).turns).toHaveLength(0);
      expect(inside(31).turns).toHaveLength(1);
      expect(inside(99).turns).toHaveLength(1);
      expect(inside(100).turns).toHaveLength(2);
      const long = (d: number) => lengthOf(inside(d).shape, d);
      /* it is laid out afresh each day, so by a hair it may be a pixel or two less, and never by anything anybody could see */
      for (let d = COILED + 2; d <= 365; d++) expect(long(d), `${d}`).toBeGreaterThan(long(d - 1) * 0.985);
    });

    it("never has its newest stripe behind his feet, where nobody would see it come out", () => {
      for (const d of days) {
        const { shape, cx, him } = inside(d);
        const [x, y] = newest(shape, d);
        expect(Math.abs(x - cx) > him * 0.28 || y < 460 - him, `${d} days`).toBe(true);
      }
    });

    it("comes out of him with only what is out on it, its tip at the end of that", () => {
      const { shape } = inside(70);
      const parts = new Map(["root", "s0", "s1", "s2", "s3", "gold", "coat", "new", "tip", "out"].map((k) => [k, { dataset: { t: k }, style: { display: "" }, d: "", setAttribute(_: string, d: string) { this.d = d; } }]));
      const root = { querySelectorAll: (q: string) => { const one = /data-t="(\w+)"/.exec(q)?.[1]; return one ? [parts.get(one)].filter(Boolean) : [...parts.values()]; } } as unknown as ParentNode;
      runTail(root, shape, -2, 70);
      expect(["s0", "s1", "s2", "s3"].map((k) => parts.get(k)!.style.display)).toEqual(["", "", "none", "none"]);
      expect(parts.get("gold")!.d).toBe("");
      expect(parts.get("new")!.d).toBe("");
      runTail(root, shape, 70, 70);
      expect(["s0", "s3"].map((k) => parts.get(k)!.style.display)).toEqual(["", ""]);
      expect(parts.get("gold")!.d).toMatch(/^M/);
      expect(parts.get("new")!.d).toMatch(/^M/);
      for (const p of parts.values()) expect(p.d).not.toContain("NaN");
      const [x, y] = endOf(shape, 70);
      expect(Number.isFinite(x + y)).toBe(true);
    });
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
