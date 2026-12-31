"use client";

/**
 * A recording that is being listened to: the line of it in its booth at the foot of the page,
 * with how long it was where the clock stood, their words in all the room over that as they
 * are written down, and under it the one small line that says what he is doing. That is the
 * only thing on it that is said again and again, and it is the page's one live region. The way
 * out is the cross, as everywhere: a recording goes on by itself.
 *
 * The booth is the recorder's own, come down to the line (components/rep/Room.tsx `Booth`): its
 * foot is where it was, so from Stop to the score they are in one room.
 *
 * Nobody stands in it: the line is the picture. Only where a try did not go through (`safe`)
 * does he come, with the plug, and stand on the booth in the room their words would have had. It
 * is the page that comes if it never does (components/rep/Kept.tsx), so from the one to the other
 * he is where he was.
 *
 * It is one page from Stop to the score, and the same page for a file somebody has chosen
 * (app/upload/page.tsx). What it says, and when, is whose page it is (components/rep/Reading.tsx).
 *
 *   <Wait title="Got it" says="Listening to it" levels={levels} seconds={74} coming onLeave={leave} leaveLabel="Back to Games" />
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref, type RefObject } from "react";
import { Demos } from "@/components/demos/Demos";
import { FlowBar } from "@/components/press/Flow";
import { SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { Booth } from "@/components/rep/Room";
import { Stage } from "@/components/rep/Stage";
import { TheirWords, type Spoken } from "@/components/rep/TheirWords";
import { UNPLUGGED } from "@/components/ui/ErrorState";
import { takeClock } from "@/lib/take-outcome";
import { lineOf } from "@/lib/voice-line";

/** once through the recording, first word to last, and a breath before he goes again: `reads-again` in app/globals.css has the same */
const READ_MS = 3400;
/** it got through after all: he goes down behind the booth again, and then their words have the room */
const GOES_MS = 180;

export function Wait({ title, says, aloud, words = null, coming = false, levels, seconds, from = null, cuts = [], safe = false, under = false, onLeave, leaveLabel, look, row, perch }: {
  title: string;
  /** what he is doing, in a few words */
  says: ReactNode;
  /** the same for somebody who hears the page, where what is seen goes round and round */
  aloud?: string;
  words?: Spoken | null;
  /** and they are still on their way */
  coming?: boolean;
  /** how loud it was, twenty a second (lib/envelope.ts); none for one sent from another screen */
  levels: number[];
  seconds: number;
  /** the line as it stood when they stopped: from there it spreads out over the whole row */
  from?: { bars: number[]; to: number; gold?: number } | null;
  /** the seconds he cut in at */
  cuts?: readonly number[];
  /** a try did not go through: it is safe and nothing is happening to it, so no hair goes along the line */
  safe?: boolean;
  /** something is asked over the foot of the page: the line and his face go up to where they can be seen over it */
  under?: boolean;
  onLeave?: () => void;
  leaveLabel?: string;
  /** which of them it is, for a camera */
  look?: Record<string, string | undefined>;
  /** the bars, and what he stands in where he is there, for whoever moves them from one screen to the next */
  row?: RefObject<HTMLDivElement | null>;
  perch?: Ref<HTMLDivElement>;
}) {
  const whole = useMemo(() => ({ bars: lineOf(levels), to: levels.length ? SLOTS : 0 }), [levels]);
  const [spread, setSpread] = useState(!from);
  useEffect(() => {
    if (spread) return;
    const id = window.setTimeout(() => setSpread(true), still() ? 0 : 160);
    return () => window.clearTimeout(id);
  }, [spread]);
  const { bars, to } = spread || !from ? whole : from;
  const own = useRef<HTMLDivElement | null>(null);
  const line = row ?? own;
  /* what was here before goes first: two sentences in one place are neither of them */
  const [born] = useState({ title, says });
  const after = (same: boolean) => (same ? ({ "--i": 3 } as CSSProperties) : undefined);
  /* he has the room their words would have had; and with nothing to read, nothing on its way and nothing wrong, the line has all of it */
  const stands = safe && !words, alone = !words && !coming && !stands;
  const [here, setHere] = useState(stands);
  if (stands && !here) setHere(true);
  useEffect(() => {
    if (stands || !here) return;
    const id = window.setTimeout(() => setHere(false), still() ? 0 : GOES_MS);
    return () => window.clearTimeout(id);
  }, [stands, here]);
  return (
    <>
      <FlowBar onClose={onLeave} label={leaveLabel} />
      <div className="wait" data-under={under ? "" : undefined} data-alone={alone ? "" : undefined} data-safe={here ? "" : undefined} {...look}>
        <h1 key={title} className="topic rise" data-size="m" style={after(title === born.title)}>{title}</h1>
        {here ? <div className="safe-room" data-gone={stands ? undefined : ""} data-gap-stage=""><span ref={perch} className="safe-him"><Demos pose={UNPLUGGED} size="100%" /></span></div> : <TheirWords said={words} coming={coming && !under} />}
        <Booth className="wait-booth">
          {/* The clock, stopped: how long they talked, which the line's own name says to whoever cannot see it. One with no length (a file whose length nobody has read) has none, and where the title says how long it was ("Your 0:41 is safe") it is said once, there. */}
          {seconds >= 1 && !title.includes(takeClock(seconds)) ? <p className="clock" data-on="" aria-hidden="true">{takeClock(seconds)}</p> : null}
          <Stage
            className="wait-stage"
            at="off"
            pose="listen"
            showHim={false}
            line={line}
            seconds={seconds}
            end={seconds}
            cuts={cuts}
            said={{ bars, to, gold: from?.gold, label: `Your recording, ${takeClock(seconds)}` }}
            short
          >
            {!safe && !under ? <span className="reads" data-again="" aria-hidden="true" style={{ "--ms": `${READ_MS}ms` } as CSSProperties} /> : null}
          </Stage>
        </Booth>
        <div role="status" className="wait-says">
          {under ? null : aloud && aloud !== says ? <><span className="sr-only">{aloud}</span><p key={String(says)} aria-hidden="true" className="rise" style={after(says === born.says)}>{says}</p></> : <p key={typeof says === "string" ? says : "says"} className="rise" style={after(says === born.says)}>{says}</p>}
        </div>
      </div>
    </>
  );
}
