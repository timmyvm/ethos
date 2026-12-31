import type { CSSProperties, ReactNode } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { Line } from "@/components/press/Line";
import { StandsOn } from "@/components/ui/StandsOn";

/**
 * With nothing else on the Log, the one recording that waits is the page: what it needs, the
 * recording itself, and Demos on the one key there is, in all the room that is left. The title and
 * the two halves over it stay where they are on every page of the Log, so turning from one half to
 * the other moves nothing but this.
 */
export function LogEmpty({ title, body, pose, children }: { title: string; /** the recording there is, which waits */ body: ReactNode; pose: DemosPose; /** the key */ children: ReactNode }) {
  return (
    <div className="log-empty" data-look="log-empty">
      <h2 className="text-title">{title}</h2>
      {body}
      <StandsOn pose={pose}>{children}</StandsOn>
    </div>
  );
}

/** The places a line has before anything is on it (lib/log.ts `placesFor`). */
const PLACES = 7;
const NOTHING: readonly number[] = [];
/** The rules it will be read against, the floor being the fifth, and what each of them is where it is scores that will stand there: all there is of a score, because nobody knows yet which part of it is theirs. */
const RULES = [1000, 750, 500, 250];

/**
 * A side of the Log with nothing on it yet is the instrument it will be, in the booth it always
 * stands in and down to the key: the words where the score will be, the rules it will be read
 * against, a dot on the floor for each recording nobody has made, and him asleep among the dots,
 * which is what nothing yet looks like (DESIGN.md, section 6). He was as wide as the phone under an
 * empty booth, a cartoon on a white page (31 Dec).
 *
 * The key is in the booth with him, as it is on You's first day. In half a window Daily has the month
 * at the other side with today's own key in it, and this has none; `wide` is a side that has nothing
 * to stand there, and has the whole of the window for itself.
 */
export function LogYet({ title, body, scored = false, wide = false, children }: { title: string; body: string; /** it is scores that will stand on it: a game's bar is how close it came, which has no figure */ scored?: boolean; wide?: boolean; /** the key */ children?: ReactNode }) {
  return (
    <section className="log-top log-yet booth" data-look="log-empty" data-dark="" data-scored={scored ? "" : undefined} data-wide={wide ? "" : undefined}>
      <h2>{title}</h2>
      <p className="mt-1 text-body text-ink-2">{body}</p>
      <div className="log-plot">
        <div className="log-scale" aria-hidden="true">{RULES.map((v) => <i key={v} style={{ "--at": v / 1000 } as CSSProperties}>{scored ? <b>{v}</b> : null}</i>)}</div>
        <div className="log-line" aria-hidden="true" style={{ "--places": PLACES, "--n": 0 } as CSSProperties}><Line stands bars={NOTHING} to={0} slots={PLACES} dot="var(--bar-wide)" height="100%" /></div>
        <span className="log-yet-him"><Demos pose="asleep" size="100%" /></span>
      </div>
      {children}
    </section>
  );
}
