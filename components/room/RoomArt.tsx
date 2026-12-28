"use client";

import { memo, type CSSProperties, type ReactNode } from "react";
import { DEPTH, PEN_ROLL } from "./art/geometry";
import { BUBBLE_AT, Front, Man, type Mood } from "./art/Man";
import { Desk, Door, Pen, Wall } from "./art/Scene";
import s from "./art/room.module.css";

/**
 * The room (#475): an office at the end of the day, first person, a man across the desk
 * with his feet up on it and one big pen between you. Drawn in Demos's own hand
 * (art/Man.tsx), so the two of them are from one place when he stands on that desk. The flow
 * owns everything that happens in it; this draws it, and nothing else: no text, no controls.
 *
 * It fills its parent (absolute, inset 0) and crops rather than squashes. It is a window into
 * a real room: each layer moves against the tilt by its own depth, the wall least and the pen
 * most. Transform only, so it runs on the compositor.
 */
export type RoomArtProps = {
  /** Each -1 to 1, already smoothed by the flow every frame. */
  tilt: { x: number; y: number };
  /** Who is speaking; his mouth moves while it is "interviewer". */
  who: "interviewer" | "you" | null;
  /** What he thinks of it. */
  mood: Mood;
  /** Holds every layer still and stops every loop. */
  reduceMotion: boolean;
  /**
   * What he says, drawn by the flow. RoomArt only places it: inside his
   * own layer, so it moves with him, its bottom-left corner just over his
   * head (draw its tail there, pointing down at him). The wrapper is
   * `[data-room-bubble]`, and it gives the flow two lengths:
   * `--room-bubble-max`, the widest a bubble should be, and
   * `--room-bubble-room`, how far it is from the anchor to the screen's
   * right gutter, so a wider bubble can slide back left over his head
   * with its tail still on the anchor. Both are at rest (no tilt), and
   * both follow the anchor as it glides between poses.
   */
  bubble?: ReactNode;
  /** Somebody standing on the desk, in the same light: Demos, 120 tall, his feet on the slab and clear of the hand that has the door. As wide as what holds him, so give him `size="100%"`. */
  guest?: ReactNode;
};

/* The still layers are drawn once per page, never per frame. */
const WallLayer = memo(Wall);
const DoorLayer = memo(Door);
const ManLayer = memo(Man);
const DeskLayer = memo(Desk);
const FrontLayer = memo(Front);
const PenLayer = memo(Pen);

function clamp(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return n < -1 ? -1 : n > 1 ? 1 : n;
}

export default function RoomArt({ tilt, who, mood, reduceMotion, bubble, guest }: RoomArtProps) {
  const x = reduceMotion ? 0 : clamp(tilt.x);
  const y = reduceMotion ? 0 : clamp(tilt.y);

  /* Against the tilt, by depth: looking past the glass. */
  const shift = (depth: number, more = "") => ({ transform: `translate3d(${(-x * depth).toFixed(2)}px, ${(-y * depth).toFixed(2)}px, 0)${more}` });

  return (
    <div className={reduceMotion ? `${s.root} ${s.still}` : s.root} aria-hidden={bubble || guest ? undefined : true} data-room-art="">
      <div className={s.stage} data-room-stage="">
        <div className={s.layer} style={shift(DEPTH.wall)}><WallLayer /></div>
        <div className={s.layer} style={shift(DEPTH.door)}><DoorLayer open={mood === "verdict"} /></div>
        <div className={s.layer} style={shift(DEPTH.man)}>
          <ManLayer mood={mood} talking={who === "interviewer" && !reduceMotion} calm={reduceMotion} />
          {bubble ? (
            <div className={s.bubble} data-room-bubble="" data-tail="bottom-left" style={{ "--room-ax": BUBBLE_AT[mood].x, "--room-ay": BUBBLE_AT[mood].y } as CSSProperties}>
              {bubble}
            </div>
          ) : null}
        </div>
        <div className={s.layer} style={shift(DEPTH.desk)}><DeskLayer />{guest ? <div className={s.guest} data-room-guest="">{guest}</div> : null}</div>
        <div className={s.layer} style={shift(DEPTH.front)}><FrontLayer mood={mood} /></div>
        <div className={`${s.layer} ${s.roll}`} style={shift(DEPTH.pen, ` rotate(${(-x * PEN_ROLL).toFixed(3)}deg)`)}><PenLayer /></div>
      </div>
    </div>
  );
}
