/**
 * The ears' bend (#547), in vector: the same turn and fan
 * scripts/place-elephant.py drew six frames of (#531, #534), now at any
 * angle, every frame. Each point turns about its ear's pivot and widens
 * away from it by an amount that grows from nothing at the seam to all of
 * it `bend` pixels above, so the seam with the shoulder and the trunk's
 * tip never moves and the ear never tears from him.
 */

import type { RigPath } from "./demos-rig";

/** The fully listening pose: a 24 degree lift, 30% wider, 11% longer (EAR_POSES' last). */
export const EAR_MAX = { lift: 24, wide: 0.3, long: 0.11 } as const;

export interface EarFrame {
  /** Degrees at the ear's top, 0 at rest to EAR_MAX.lift. */
  lift: number;
}

/** One point of one ear, bent: forward is spread, then turn, outward and up. */
export function bendPoint(
  x: number,
  y: number,
  side: "l" | "r",
  lift: number,
  pivot: readonly [number, number],
  seam: number,
  bend: number
): [number, number] {
  const w = Math.min(1, Math.max(0, (seam - y) / bend));
  if (w === 0 || lift === 0) return [x, y];
  const t = lift / EAR_MAX.lift;
  const phi = ((lift * Math.PI) / 180) * w * (side === "l" ? 1 : -1);
  const gx = 1 + EAR_MAX.wide * t * w;
  const gy = 1 + EAR_MAX.long * t * w;
  const dx = (x - pivot[0]) * gx;
  const dy = (y - pivot[1]) * gy;
  return [pivot[0] + dx * Math.cos(phi) - dy * Math.sin(phi), pivot[1] + dx * Math.sin(phi) + dy * Math.cos(phi)];
}

/** An ear's paths at a lift, as `d` strings in drawing order. */
export function earPaths(
  paths: readonly RigPath[],
  side: "l" | "r",
  lift: number,
  pivot: readonly [number, number],
  seam: number,
  bend: number
): { fill: string; d: string }[] {
  return paths.map(({ fill, path }) => ({
    fill,
    d: path
      .map(([cmd, nums]) => {
        if (nums.length === 0) return cmd;
        const out: string[] = [];
        for (let k = 0; k < nums.length; k += 2) {
          const [x, y] = bendPoint(nums[k], nums[k + 1], side, lift, pivot, seam, bend);
          out.push(`${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`);
        }
        return `${cmd}${out.join(" ")}`;
      })
      .join(""),
  }));
}
