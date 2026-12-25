import { describe, expect, it } from "vitest";
import { HELD_MIN_S } from "./metrics";
import { BAND, BARS, LINE, PAUSE_S, PER_RECORD, R, bars, cutBy, grooveOf, lay, line, marks, onRecord, ringDots, seeded, swing, type Spoken } from "./record";

const take = (over: Partial<Spoken> = {}): Spoken => ({ seconds: 60, pauses: [{ t: 30, len: 3 }], ums: [], ...over });
const strokes = (d: string) => d.split("M").length - 1;

describe("the record", () => {
  it("is the same record every time it is drawn, and no two grooves are alike", () => {
    expect(grooveOf(take(), 7, "pink").bars).toEqual(grooveOf(take(), 7, "pink").bars);
    expect(grooveOf(take(), 7, "pink").bars).not.toEqual(grooveOf(take(), 8, "pink").bars);
    const r = seeded(3);
    for (let i = 0; i < 200; i++) { const v = r(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });

  it("breaks where they paused, and nowhere else", () => {
    const g = grooveOf(take(), 7, "pink");
    g.bars.forEach((b, i) => {
      const s = ((i + 0.5) / BARS) * 60;
      if (s > 30 && s < 33) expect(b, `${s}s`).toBe(0);
      else expect(b, `${s}s`).toBeGreaterThan(0);
    });
    expect(strokes(line(grooveOf(take({ pauses: [] }), 7, "pink"), 100, 0))).toBe(1);
    expect(strokes(line(g, 100, 0))).toBe(2);
    expect(strokes(line(grooveOf(take({ pauses: [{ t: 10, len: 3 }, { t: 30, len: 3 }, { t: 48, len: 3 }] }), 7, "pink"), 100, 0))).toBe(4);
  });

  it("shows every pause the score counts, however long they talked and wherever it falls, and no shorter one", () => {
    expect(PAUSE_S).toBe(HELD_MIN_S);
    const r = seeded(11);
    for (const seconds of [20, 60, 90, 180]) {
      for (let k = 0; k < 200; k++) {
        const t = 1 + r() * (seconds - 3);
        const gaps = (len: number) => grooveOf(take({ seconds, pauses: [{ t, len }] }), 7, "pink").bars.filter((b) => !b).length;
        expect(gaps(PAUSE_S), `${t}s of ${seconds}`).toBeGreaterThan(0);
        expect(gaps(0.5), `${t}s of ${seconds}`).toBe(0);
      }
    }
  });

  it("lies round the middle of the record all the way, whether they paused or not", () => {
    /* what a browser makes of an arc: the circle of that radius through both ends, on the side the flags ask for, and how far each part of it is from the middle */
    const radii = (d: string) => {
      const out: number[] = [];
      let at = [0, 0];
      for (const [, c, args] of d.matchAll(/([MA])([^MAZ]+)/g)) {
        const v = args.trim().split(/\s+/).map(Number);
        if (c === "M") { at = v; continue; }
        const [rx, , , large, sweep, x, y] = v;
        const [hx, hy] = [(at[0] - x) / 2, (at[1] - y) / 2];
        const half = Math.hypot(hx, hy);
        const r = Math.max(rx, half);
        const k = ((large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, r * r - half * half))) / half;
        const [cx, cy] = [k * hy + (at[0] + x) / 2, -k * hx + (at[1] + y) / 2];
        const [a0, a1] = [Math.atan2(at[1] - cy, at[0] - cx), Math.atan2(y - cy, x - cx)];
        const all = (a1 - a0 + 4 * Math.PI) % (2 * Math.PI);
        for (let s = 0; s <= 8; s++) out.push(Math.hypot(cx + r * Math.cos(a0 + (all * s) / 8) - 200, cy + r * Math.sin(a0 + (all * s) / 8) - 200));
        at = [x, y];
      }
      return out;
    };
    for (const pauses of [[], [{ t: 30, len: 1 }], [{ t: 0, len: 2 }], [{ t: 58, len: 2 }], [{ t: 10, len: 2 }, { t: 40, len: 2 }]]) {
      const g = grooveOf(take({ pauses }), 7, "pink");
      for (const [i, { r }] of lay(38).at.entries()) {
        for (const x of radii(line(g, r, swing(r).at))) expect(Math.abs(x - r), `ring ${i}, ${pauses.length} pauses`).toBeLessThan(0.25);
      }
    }
  });

  it("has one mark for every um, so they can be counted, even two in the same breath", () => {
    for (const ums of [[], [0.1], [0.1, 0.2, 0.3], [5, 5, 5, 59.9, 60]]) {
      const g = grooveOf(take({ ums }), 7, "pink");
      expect(g.nicks).toHaveLength(ums.length);
      expect(new Set(g.nicks).size).toBe(ums.length);
      expect(strokes(marks(g, 100, 0))).toBe(ums.length);
      expect(strokes(bars(g, 150, 17, 0).ums)).toBe(ums.length);
    }
  });

  it("uses how loud they were where that was kept", () => {
    const loud = Array.from({ length: 48 }, (_, i) => (i < 24 ? 0.9 : 0.2));
    const g = grooveOf(take({ pauses: [], loud }), 7, "pink");
    expect(Math.min(...g.bars.slice(0, 40))).toBeGreaterThan(Math.max(...g.bars.slice(56)));
  });

  it("goes from the rim in, five bands of nine, and never runs into the label, however many are on it", () => {
    for (let n = 1; n <= PER_RECORD; n++) {
      const { at, next } = lay(n);
      expect(at).toHaveLength(n);
      let edge: number = R.vinyl;
      at.forEach(({ r, wide }, i) => {
        expect(r + wide / 2, `${i} of ${n} overlaps the one outside it`).toBeLessThan(edge);
        edge = r - wide / 2;
      });
      expect(edge, `${n} on it`).toBeGreaterThan(R.label);
      expect(next).toBeLessThan(edge);
      expect(next).toBeGreaterThan(R.label);
    }
    const { at } = lay(PER_RECORD);
    expect(at[BAND - 1].r - at[BAND].r).toBeGreaterThan(at[0].r - at[1].r);
  });

  it("shows one more, whichever one it is: every recording takes more of the record, and the newest is the widest", () => {
    let taken = 0;
    for (let n = 1; n <= PER_RECORD; n++) {
      const { at } = lay(n);
      const now = R.first - (at[n - 1].r - at[n - 1].wide / 2);
      expect(now, `${n} on it`).toBeGreaterThan(taken);
      taken = now;
      expect(at[n - 1].wide).toBe(Math.max(...at.map((p) => p.wide)));
      expect(at[n - 1].wide, `the newest of ${n}`).toBeGreaterThan(5 * LINE);
    }
    /* the first week is a ring for every recording */
    for (const n of [2, 3]) expect(Math.min(...lay(n).at.map((p) => p.wide))).toBeGreaterThan(3 * LINE);
  });

  it("goes gold at forty five, and stays on until they next speak", () => {
    expect(onRecord(1)).toEqual({ gold: 0, cut: 1 });
    expect(onRecord(45)).toEqual({ gold: 0, cut: 45 });
    expect(onRecord(46)).toEqual({ gold: 1, cut: 1 });
    expect(onRecord(311)).toEqual({ gold: 6, cut: 41 });
    expect(onRecord(0)).toEqual({ gold: 0, cut: 0 });
  });

  it("puts the needle on every groove", () => {
    let last = 0;
    for (const r of [175, 150, 120, 90, 68]) {
      const { turn } = swing(r);
      expect(turn).toBeGreaterThan(last);
      last = turn;
      expect(turn).toBeLessThan(180);
    }
  });

  it("is the line from the score when it is flat, one bar a slot, and a whole ring when it has closed", () => {
    const g = grooveOf(take({ pauses: [] }), 7, "pink");
    const at = (d: string) => [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)/g)].map((m) => m.slice(1).map(Number)).map(([a, b, c, e]) => [(a + c) / 2, (b + e) / 2]);
    const line0 = bars(g, 170, 17, 90, 0, { long: 380, tall: 60, lift: 120, dot: 5 });
    const flat = at(line0.talk);
    expect(new Set(flat.map(([, y]) => y))).toEqual(new Set([200 - 170 - 120]));
    expect(new Set(flat.map(([x]) => x)).size).toBe(BARS / 2);
    expect(flat.at(-1)![0] - flat[0][0]).toBeGreaterThan(365);
    expect(flat[0][0]).toBeLessThan(flat.at(-1)![0]);
    expect(line0.fat).toBe(5);
    const ring = at(bars(g, 170, 17, 12).talk);
    for (const [x, y] of ring) expect(Math.hypot(x - 200, y - 200)).toBeCloseTo(170, 0);
    /* its first word is where the needle is */
    expect((Math.atan2(ring[0][1] - 200, ring[0][0] - 200) * 180) / Math.PI).toBeCloseTo(12 + 180 / BARS, 0);
  });

  it("never leaves the phone on its way round", () => {
    const g = grooveOf(take(), 7, "pink");
    for (let p = 0; p <= 1.001; p += 0.02) {
      const b = bars(g, lay(1).at[0].r, lay(1).at[0].wide, 90, Math.min(1, p), { long: 376, tall: 60, lift: 160, dot: 5 });
      const xs = [...(b.talk + b.quiet).matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[1]));
      expect(Math.min(...xs), `left at ${p.toFixed(2)}`).toBeGreaterThan(-9);
      expect(Math.max(...xs), `right at ${p.toFixed(2)}`).toBeLessThan(409);
    }
  });
});

describe("the ring where the next one goes", () => {
  it("has as many dots as keep one distance apart all the way in, and a whole number of them", () => {
    for (let n = 0; n < PER_RECORD; n++) {
      const { next } = lay(n), dots = ringDots(next);
      expect(Number.isInteger(dots), `after ${n}`).toBe(true);
      const apart = (2 * Math.PI * next) / dots;
      expect(apart, `after ${n}`).toBeGreaterThan(15.5);
      expect(apart, `after ${n}`).toBeLessThan(17);
    }
  });
});

describe("the newest one as the needle cuts it", () => {
  const g = grooveOf(take({ ums: [12, 41], pauses: [{ t: 30, len: 3 }] }), 7, "blue"), { at: places } = lay(14), { r, wide } = places[13], { at } = swing(r);
  const said = (gone: number) => { const c = cutBy(g, r, wide, at, gone); return { on: strokes(c.talk) + strokes(c.bright) + strokes(c.ums) + strokes(c.quiet), waits: strokes(c.waits), bright: strokes(c.bright), ums: strokes(c.ums) }; };

  it("is all dots before it, and has a bar for everything that has been under the needle", () => {
    expect(said(0)).toEqual({ on: 0, waits: BARS / 2, bright: 0, ums: 0 });
    let last = 0;
    for (let gone = 0.05; gone < 1; gone += 0.05) {
      const now = said(gone);
      expect(now.on, `${gone}`).toBeGreaterThanOrEqual(last);
      expect(Math.abs(now.on - gone * BARS), `${gone}`).toBeLessThanOrEqual(1);
      expect(Math.abs(now.waits - (1 - gone) * (BARS / 2)), `${gone}`).toBeLessThanOrEqual(1);
      expect(now.bright).toBeGreaterThan(0);
      last = now.on;
    }
  });

  it("and is the very ring that stays on the record once it has gone round, with every um on it", () => {
    const [cut, stays] = [cutBy(g, r, wide, at, 1), bars(g, r, wide, at)];
    expect([strokes(cut.bright), strokes(cut.waits)]).toEqual([0, 0]);
    expect([cut.fat, cut.dot]).toEqual([stays.fat, stays.dot]);
    const points = (d: string) => [...d.matchAll(/-?[\d.]+/g)].map(Number);
    for (const kind of ["talk", "ums"] as const) {
      expect(strokes(cut[kind]), kind).toBe(strokes(stays[kind]));
      points(cut[kind]).forEach((v, i) => expect(Math.abs(v - points(stays[kind])[i]), kind).toBeLessThanOrEqual(0.2));
    }
    expect(strokes(cut.ums)).toBe(2);
  });
});
