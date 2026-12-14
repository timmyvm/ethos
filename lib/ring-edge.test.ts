import { describe, expect, it } from "vitest";
import { ringEdge } from "./ring-edge";

/** Walk a ring through its values; the edges it plays, by index. */
function walk(values: (number | null)[]): number[] {
  let seen: boolean | null = null;
  const edges: number[] = [];
  values.forEach((v, i) => {
    const step = ringEdge(seen, v);
    seen = step.seen;
    if (step.edge) edges.push(i);
  });
  return edges;
}

describe("a ring closes on the edge, never on arrival", () => {
  it("does not close for a ring that was already full when it loaded", () => {
    /* The trait page's stage: null while the readings load, then a last take with 0 fillers (fraction 1). */
    expect(walk([null, 1])).toEqual([]);
    expect(walk([null, null, 1, 1])).toEqual([]);
    expect(walk([1])).toEqual([]);
  });

  it("closes once when an open reading fills", () => {
    expect(walk([0.4, 1])).toEqual([1]);
    expect(walk([null, 0.4, 1, 1])).toEqual([2]);
    expect(walk([0, 1])).toEqual([1]);
    expect(walk([0.4, 1, 0.5, 1])).toEqual([1, 3]);
  });

  it("an unknown value between readings moves nothing", () => {
    expect(walk([1, null, 1])).toEqual([]);
    expect(walk([0.4, null, 1])).toEqual([2]);
  });
});
