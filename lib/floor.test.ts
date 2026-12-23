import { describe, expect, it } from "vitest";
import { PTS, drawn, edgeAt, layerOf, lie, seeded, swell, type Spoken } from "./floor";

const take = (over: Partial<Spoken> = {}): Spoken => ({ seconds: 60, pauses: [{ t: 30, len: 2 }], ums: [], skill: 0, shade: 0, ...over });
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("the floor", () => {
  it("is the same floor every time it is drawn", () => {
    expect(layerOf(take(), 7).edge).toEqual(layerOf(take(), 7).edge);
    expect(layerOf(take(), 7).edge).not.toEqual(layerOf(take(), 8).edge);
    const r = seeded(3);
    for (let i = 0; i < 200; i++) { const v = r(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });

  it("dips where they paused, and deeper for a longer pause", () => {
    const at = 31 / 60;
    const none = edgeAt(layerOf(take({ pauses: [] }), 7), at);
    const short = edgeAt(layerOf(take({ pauses: [{ t: 30.7, len: 0.6 }] }), 7), at);
    const long = edgeAt(layerOf(take({ pauses: [{ t: 30, len: 2 }] }), 7), at);
    expect(short).toBeLessThan(none * 0.6);
    expect(long).toBeLessThan(short);
  });

  it("keeps its edge between nothing and full, all the way across", () => {
    for (const seed of [1, 2, 3, 40]) {
      const { edge } = layerOf(take({ pauses: [{ t: 0, len: 3 }, { t: 58, len: 2 }] }), seed);
      expect(edge).toHaveLength(PTS + 1);
      for (const v of edge) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1.05); }
    }
  });

  it("always shows one more: the newest layer is thick however many are under it", () => {
    for (const n of [2, 12, 45, 311, 2000]) {
      const { thick } = lie(n, 540);
      expect(thick[n - 1]).toBeGreaterThanOrEqual(23.9);
      expect(thick[n - 1]).toBeGreaterThan(thick[0]);
      for (let k = 1; k < n; k++) expect(thick[k]).toBeGreaterThanOrEqual(thick[k - 1]);
    }
  });

  it("grows with every recording for the first year, and leaves him room to stand", () => {
    let last = 0;
    for (const n of [1, 2, 3, 6, 12, 24, 38, 45, 90]) {
      const tall = sum(lie(n, 540).thick);
      expect(tall, `${n} recordings`).toBeGreaterThan(last);
      last = tall;
    }
    for (const n of [1, 45, 311, 400, 2000, 5000]) expect(sum(lie(n, 540).thick), `${n} recordings`).toBeLessThan(540 * 0.78);
  });

  it("lies in order, oldest at the foot", () => {
    const { y } = lie(45, 540);
    for (let k = 1; k < y.length; k++) expect(y[k]).toBeLessThan(y[k - 1]);
    expect(y[0]).toBeLessThan(540);
  });

  it("draws every layer while they can be told apart, and never more than the screen can show", () => {
    expect(drawn(lie(45, 540), 540)).toHaveLength(45);
    for (const n of [311, 2000, 5000]) {
      const ks = drawn(lie(n, 540), 540);
      expect(ks.length).toBeLessThan(480);
      expect(ks.at(-1)).toBe(n - 1);
      expect(ks.at(-2)).toBe(n - 2);
    }
  });

  it("swells from the first word to the last, and settles", () => {
    expect(swell(0, 0.5)).toEqual({ up: 0, crest: 0 });
    expect(swell(0.6, 0.5).up).toBeGreaterThan(0);
    expect(swell(0.6, 0.9).up).toBe(0);
    expect(swell(1.3, 1).up).toBe(1);
    expect(swell(1.3, 1).crest).toBeCloseTo(0);
  });
});
