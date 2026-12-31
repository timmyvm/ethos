import type { CSSProperties, ReactNode } from "react";
import type { DemosPose } from "@/components/demos/Demos";
import { Line } from "@/components/press/Line";
import { StandsOn } from "@/components/ui/StandsOn";

/** The places a line has before anything is on it (lib/log.ts `placesFor`). */
const PLACES = 7;
const NOTHING: readonly number[] = [];

/**
 * A side of the Log with nothing on it yet: what will be there, and Demos on the one key
 * that starts it, in all the room that is left. The title and the two halves over it stay
 * where they are on every page of the Log, so turning from one half to the other moves
 * nothing but this.
 *
 * With `line` the instrument is there as well, with nothing on it yet: the words stand in the
 * Log's booth, where the score will, over a floor with a dot for each recording nobody has made.
 * So a new person meets the one thing this tab is, and the page is not two lines of words over a
 * band of nothing. On a short phone the picture gives way first (DESIGN.md, section 2): there the
 * words stand on the ground, and he has the room (app/look/log.css).
 */
export function LogEmpty({ title, body, pose, line = false, children }: { title: string; /** a line, or the one recording there is, which waits */ body: ReactNode; pose: DemosPose; /** the Log's booth, and its line with nothing on it yet */ line?: boolean; /** the key */ children: ReactNode }) {
  const words = <><h2 className="text-title">{title}</h2>{typeof body === "string" ? <p className="mt-1 text-body text-ink-2">{body}</p> : body}</>;
  return (
    <div className="log-empty" data-look="log-empty">
      {line ? (
        <div className="log-yet booth" data-dark="">
          {words}
          <div className="log-plot" aria-hidden="true">
            <div className="log-line" aria-hidden="true" style={{ "--places": PLACES, "--n": 0 } as CSSProperties}><Line stands bars={NOTHING} to={0} slots={PLACES} dot="var(--bar-wide)" height="100%" /></div>
          </div>
        </div>
      ) : words}
      <StandsOn pose={pose} room={!line}>{children}</StandsOn>
    </div>
  );
}
