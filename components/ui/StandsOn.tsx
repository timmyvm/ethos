"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";

/** He has come up with the key, and it can be seen that it is him who is saying no. */
const NO_MS = 160;

/**
 * Demos on the one key of a page that has nothing else on it, in all the room the words above leave
 * him: 326 from his ears to his feet at the most, and nowhere at all where there is not a hundred. He
 * goes down with the key and comes up with it. It is what holds a page that failed, that is not there,
 * or that waits, and it goes last in a column that has the height of the phone.
 *
 *   <StandsOn pose="unplugged" says={<Key tone="quiet">Write to me</Key>}><Key onClick={again}>Try again</Key></StandsOn>
 *
 * The room the words leave him is a room: a booth with its rings, 16 under the words and 16 over the
 * key, and he stands on the key in front of it, his feet over its foot. Without it these pages were a
 * drawing alone on an empty page (DECISIONS #995). `room={false}` where the page has a booth of its own
 * over him, and a page that is a room already (a game) has none of it (app/globals.css `.stands-booth`).
 *
 * What comes under the key later (`says`, with `open`) makes its own room there, and he and the key
 * ride up on it.
 */
export function StandsOn({ pose, no = 0, room = true, children, says, open = true }: {
  pose: DemosPose;
  /** Each time this goes up he shakes his head, once: no, still not. */
  no?: number;
  /** A booth behind him. */
  room?: boolean;
  /** The key. */
  children: ReactNode;
  /** One thing in quiet words under it. */
  says?: ReactNode;
  /** Whether that is there yet. */
  open?: boolean;
}) {
  const him = useRef<DemosHandle>(null);
  useEffect(() => {
    if (!no) return;
    const id = window.setTimeout(() => him.current?.beat("no"), NO_MS);
    return () => window.clearTimeout(id);
  }, [no]);
  return (
    <>
      <div className="stands-room" data-gap-stage="">
        {room ? <span className="stands-booth booth" data-dark="" aria-hidden="true"><span className="booth-rings" /></span> : null}
        <span className="stands-him" data-dark={room ? "" : undefined}><Demos ref={him} pose={pose} size="100%" /></span>
      </div>
      {children}
      {says ? <div className="stands-says" data-open={open ? "" : undefined} inert={!open}><div>{says}</div></div> : null}
    </>
  );
}
