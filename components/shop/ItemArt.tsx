"use client";

import { PictureCoin } from "@/components/picture/PictureCoin";
import { art } from "@/components/press/art";
import { POSE_STAGE } from "@/lib/shop";

/**
 * What a thing in the Shop looks like. A pose is sold as what it becomes once
 * worn (#488): the very coin You, Settings and the chooser draw, alive in it.
 * The freeze is a thing you hold, not a picture of you, so it stands bare in
 * the same space (#496), and it is the one the streak hands out.
 */
export function ItemArt({ id, size = 56 }: { id: string; /** px */ size?: number }) {
  const pose = POSE_STAGE[id];
  if (pose) return <PictureCoin picture={{ kind: "pose", id, pose }} size={size} />;
  return <span aria-hidden data-art="freeze" className="block shrink-0" style={{ width: size, height: size }}>{art.pillow}</span>;
}
