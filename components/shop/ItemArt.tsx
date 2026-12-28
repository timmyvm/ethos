"use client";

import type { CSSProperties } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { RECORD, WEAR, isWear, type WearId } from "@/components/demos/wear";
import { DAY_OFF, DRAWN } from "@/lib/picture";
import { POSE_STAGE } from "@/lib/shop";

/** How he stands to see himself in each of them. The big headphones are on his ears in it, and a record is held up. */
const STANDS: Partial<Record<WearId, DemosPose>> = { wear_moustache: "smug", wear_glasses: "think", wear_bowtie: "proud", wear_phones: "waiting", wear_hat: "pleased", wear_vinyl: "holds" };

/**
 * What a thing looks like, in the mirror and on its tile: him in a pose, and the ground behind
 * it. A picture has the ground of the coin it becomes (components/picture/PictureCoin.tsx), so
 * what is tried on is what is worn, and a day off has its night. Everything to wear has one
 * light, the glass of the mirror itself: dark things are seen on it, in both themes. So has he
 * by himself, before anything is chosen.
 */
export function looksOf(id: string | undefined): { pose: DemosPose; ground: string } {
  if (id === undefined || isWear(id)) return { pose: (id && STANDS[id]) || "neutral", ground: DRAWN.hello.ground };
  return POSE_STAGE[id] ? DRAWN[POSE_STAGE[id]] : DAY_OFF;
}

/** What `--vinyl` and `--ghost` are for a thing that is a record, whatever is on everywhere else. */
export const pressedIn = (id: string | undefined): CSSProperties | undefined => {
  const vinyl = id && isWear(id) ? WEAR[id].vinyl : undefined;
  return vinyl ? ({ "--vinyl": vinyl[0], "--ghost": vinyl[1] } as CSSProperties) : undefined;
};

/** Taller than a tile is, and better big and cut off at the foot of it than whole and small: the end of a long scarf, and a record coming up over the edge. */
const LONG: ReadonlySet<WearId> = new Set(["wear_scarf", "wear_vinyl"]);
/** A thing to wear by itself, as it is on him: the same drawing, and what of it he is usually in the way of. */
function Thing({ id }: { id: WearId }) {
  const { on, box, behind = "", vinyl } = WEAR[id];
  return <svg viewBox={box} data-long={LONG.has(id) ? "" : undefined} style={pressedIn(id)} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: vinyl ? RECORD : behind + on }} />;
}

/**
 * The picture on a tile. Something to wear is the thing by itself, so that twelve tiles are
 * twelve things and not one panda twelve times; only the pictures of him are him, and a day off
 * is him asleep.
 */
export function ItemArt({ id }: { id: string }) {
  const { pose, ground } = looksOf(id);
  return <span aria-hidden className="tile-art" data-ground="colour" style={{ background: ground }}>{isWear(id) ? <Thing id={id} /> : <Demos pose={pose} crop="bust" size="100%" idle={false} />}</span>;
}
