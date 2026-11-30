import { describe, expect, it } from "vitest";
import { drain, GAP_MS, onReading, START, STEP, type ShakeState } from "./shake";

const still = { x: 0, y: 9.8, z: 0 };
const flick = { x: 20, y: 9.8, z: 0 };

describe("the shake that makes the pact", () => {
  it("counts a firm flick and ignores a phone at rest", () => {
    let s: ShakeState = onReading(START, still, 0).state;
    const rest = onReading(s, still, 200);
    expect(rest.jolt).toBe(false);
    s = rest.state;
    const hit = onReading(s, flick, 400);
    expect(hit.jolt).toBe(true);
    expect(hit.state.progress).toBeCloseTo(STEP);
  });

  it("takes two readings inside the gap as one shake", () => {
    let s = onReading(START, still, 0).state;
    s = onReading(s, flick, 300).state;
    const again = onReading(s, still, 300 + GAP_MS - 1);
    expect(again.jolt).toBe(false);
  });

  it("reaches the promise in about seven shakes and holds it", () => {
    let s = onReading(START, still, 0).state;
    let t = 0;
    for (let i = 0; i < 7; i++) {
      t += 200;
      s = onReading(s, i % 2 ? still : flick, t).state;
    }
    expect(s.progress).toBe(1);
    expect(drain(s.progress, 5000)).toBe(1);
  });

  it("drains while still, never below zero", () => {
    expect(drain(0.5, 1000)).toBeCloseTo(0.38);
    expect(drain(0.05, 5000)).toBe(0);
  });
});
