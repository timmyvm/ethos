"use client";

import type { CSSProperties } from "react";
import { Demos } from "@/components/demos/Demos";
import { PictureCoin } from "@/components/picture/PictureCoin";
import { DAY_OFF } from "@/lib/picture";
import { POSE_STAGE } from "@/lib/shop";

/**
 * What a thing in the Shop looks like. A pose is sold as what it becomes once worn (#488):
 * the very coin You, Settings and the chooser draw, alive in it. A day off is him asleep on
 * a night of its own (`DAY_OFF`), in a coin like the rest, and the same picture small is
 * `art.dayoff`, on Today's row and in the strip. `still`, beside a bigger one of him that is
 * alive already.
 */
export function ItemArt({ id, size = 56, still = false }: { id: string; /** px */ size?: number; still?: boolean }) {
  const pose = POSE_STAGE[id];
  if (pose) return <PictureCoin picture={{ kind: "pose", id, pose }} size={size} still={still} />;
  return (
    <span aria-hidden data-art="freeze" className="picture-coin" style={{ "--coin": `${size}px`, background: DAY_OFF.ground } as CSSProperties}>
      <span><Demos pose={DAY_OFF.pose} crop="bust" size="100%" idle={false} /></span>
    </span>
  );
}
