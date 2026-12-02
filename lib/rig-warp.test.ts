import { describe, expect, it } from "vitest";
import { EAR_BEND, EAR_PATHS, EAR_PIVOT } from "./demos-rig";
import { bendPoint, EAR_MAX, earPaths } from "./rig-warp";

describe("the ears' bend (#547)", () => {
  const l = EAR_PIVOT.l;
  it("moves nothing at rest", () => {
    expect(bendPoint(300, 200, "l", 0, l.pivot, l.seam, EAR_BEND)).toEqual([300, 200]);
  });

  it("never moves the seam or anything under it, so the ear never tears from him", () => {
    expect(bendPoint(320, l.seam, "l", EAR_MAX.lift, l.pivot, l.seam, EAR_BEND)).toEqual([320, l.seam]);
    expect(bendPoint(320, l.seam + 40, "l", EAR_MAX.lift, l.pivot, l.seam, EAR_BEND)).toEqual([320, l.seam + 40]);
  });

  it("lifts each ear's outer edge, as the raster frames did (clockwise on our left, the mirror on our right)", () => {
    const [, ly] = bendPoint(100, 350, "l", EAR_MAX.lift, l.pivot, l.seam, EAR_BEND);
    expect(ly).toBeLessThan(350 - 40);
    const r = EAR_PIVOT.r;
    const [, ry] = bendPoint(980, 330, "r", EAR_MAX.lift, r.pivot, r.seam, EAR_BEND);
    expect(ry).toBeLessThan(330 - 40);
  });

  it("draws every ear path at any lift, its commands kept", () => {
    for (const side of ["l", "r"] as const) {
      const at = earPaths(EAR_PATHS[side], side, 12.5, EAR_PIVOT[side].pivot, EAR_PIVOT[side].seam, EAR_BEND);
      expect(at.length).toBeGreaterThan(0);
      for (const p of at) {
        expect(p.d.startsWith("M")).toBe(true);
        expect(p.d).not.toMatch(/NaN/);
      }
    }
  });
});
