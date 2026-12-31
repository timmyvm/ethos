"use client";

import type { CSSProperties } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { RECORD, WEAR, isWear, type WearId } from "@/components/demos/wear";
import { DAY_OFF, DRAWN } from "@/lib/picture";
import { POSE_STAGE } from "@/lib/shop";

/** How he stands to see himself in each of them: pleased with it, because the room is for wanting things. The big headphones are on his ears in it, and a record is held up. Never arms folded: that is how he stands when somebody did not beat him (components/demos/rig.ts). */
const STANDS: Partial<Record<WearId, DemosPose>> = { wear_moustache: "proud", wear_glasses: "think", wear_bowtie: "proud", wear_phones: "waiting", wear_hat: "pleased", wear_vinyl: "holds" };

/**
 * How he is with a thing chosen, in the booth and on the tile of a picture of him: a pose. A
 * picture is him as the coin it becomes has him (components/picture/PictureCoin.tsx), so what
 * is tried on is what is worn, and for a day off he is asleep. `ground` is what that coin stands
 * on wherever it is a coin: the booth and a tile have a ground of their own, so neither draws it.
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

/** A day off, as it is counted: the moon that stands over him in the booth for each one they hold (components/shop/Mirror.tsx). */
export const MOON = "M9.7 4.1A9 9 0 1 0 19.7 15.3 7.6 7.6 0 0 1 9.7 4.1Z";
/** The same moon's far side, for where it is drawn big: the round of it once more, a step up and to the right, leaves this much of its edge. */
const MOON_SHADE = "M5.26 6.06A9 9 0 1 0 17.94 18.74 9 9 0 0 1 5.26 6.06Z";

/** A thing to wear by itself, as it is on him: the same drawing, and what of it he is usually in the way of. It is whole in its square, whatever its shape (app/look/shop.css). */
function Thing({ id }: { id: WearId }) {
  const { on, box, behind = "", vinyl } = WEAR[id];
  return <span className="tile-thing" data-thing={id}><svg viewBox={box} style={pressedIn(id)} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: vinyl ? RECORD : behind + on }} /></span>;
}

/**
 * The picture on a tile, on the tile's own paper and nothing behind it. Something to wear is
 * the thing by itself, and a day off is the moon it is counted in, so that twelve tiles are
 * twelve things and not one panda twelve times. Only the pictures of him are him, and each is
 * in the round of the coin it becomes, as the booth shows it: nothing but that round cuts him.
 */
export function ItemArt({ id }: { id: string }) {
  const { pose } = looksOf(id);
  return (
    <span aria-hidden className="tile-art">
      {isWear(id) ? <Thing id={id} /> : POSE_STAGE[id] ? <span className="tile-coin"><Demos pose={pose} crop="bust" size="100%" idle={false} /></span> : <span className="tile-thing" data-thing="moon"><svg viewBox="1.5 3.5 19 19" aria-hidden="true" focusable="false"><path d={MOON} /><path d={MOON_SHADE} /></svg></span>}
    </span>
  );
}
