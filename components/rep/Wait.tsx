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
 * It is one page from Stop to the score, and the same page for a file somebody has chosen
 * (app/upload/page.tsx). What it says, and when, is whose page it is (components/rep/Reading.tsx).
 *
 *   <Wait title="Got it" says="Listening to it" levels={levels} seconds={74} coming onLeave={leave} leaveLabel="Back to Games" />
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref, type RefObject } from "react";
import type { DemosHandle, DemosPose } from "@/components/demos/Demos";
import { FlowBar } from "@/components/press/Flow";
import { SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { Booth } from "@/components/rep/Room";
import { Stage } from "@/components/rep/Stage";
import { TheirWords, type Spoken } from "@/components/rep/TheirWords";
import { takeClock } from "@/lib/take-outcome";
import { lineOf } from "@/lib/voice-line";

/** once through the recording, first word to last, and a breath before he goes again: `reads-again` in app/globals.css has the same */
const READ_MS = 3400;
const THERE = 0.74;

export function Wait({ title, says, aloud, words = null, coming = false, levels, seconds, from = null, cuts = [], pose = "listen", listens = true, under = false, onLeave, leaveLabel, look, row, perch }: {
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
  pose?: DemosPose;
  /** he is going along it: a hair goes with him, and again */
  listens?: boolean;
  /** something is asked over the foot of the page: the line and his face go up to where they can be seen over it */
  under?: boolean;
  onLeave?: () => void;
  leaveLabel?: string;
  /** which of them it is, for a camera */
  look?: Record<string, string | undefined>;
  /** the bars, and what he stands in, for whoever moves them from one screen to the next */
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
  const him = useRef<DemosHandle | null>(null);
  /* He hears it again as the hair goes by: his ears stand up to it, as they did the first time. */
  useEffect(() => {
    if (!listens || under || still()) return;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const at = (((performance.now() - t0 - 700) % READ_MS) + READ_MS) % READ_MS / (READ_MS * THERE);
      him.current?.level(at < 1 ? (whole.bars[Math.floor(at * SLOTS)] ?? 0) : 0);
    }, 90);
    return () => { window.clearInterval(id); him.current?.level(0); };
  }, [listens, under, whole]);
  /* what was here before goes first: two sentences in one place are neither of them */
  const [born] = useState({ title, says });
  const after = (same: boolean) => (same ? ({ "--i": 3 } as CSSProperties) : undefined);
  /* nothing to read, and nothing on its way: he has the room */
  const alone = !words && !coming;
  return (
    <>
      <FlowBar onClose={onLeave} label={leaveLabel} />
      <div className="wait" data-under={under ? "" : undefined} data-alone={alone ? "" : undefined} {...look}>
        <h1 key={title} className="topic rise" data-size="m" style={after(title === born.title)}>{title}</h1>
        <TheirWords said={words} coming={coming && !under} />
        <Booth className="wait-booth">
          {/* The clock, stopped: how long they talked, which the line's own name says to whoever cannot see it. One with no length (a file whose length nobody has read) has none, and where the title says how long it was ("Your 0:41 is safe") it is said once, there. */}
          {seconds >= 1 && !title.includes(takeClock(seconds)) ? <p className="clock" data-on="" aria-hidden="true">{takeClock(seconds)}</p> : null}
          <Stage
            ref={perch}
            className="wait-stage"
            at="off"
            room={under ? "under" : alone ? "alone" : ""}
            pose={pose}
            him={him}
            showHim={false}
            line={line}
            seconds={seconds}
            end={seconds}
            cuts={cuts}
            said={{ bars, to, gold: from?.gold, label: `Your recording, ${takeClock(seconds)}` }}
            short
          >
            {listens && !under ? <span className="reads" data-again="" aria-hidden="true" style={{ "--ms": `${READ_MS}ms` } as CSSProperties} /> : null}
          </Stage>
        </Booth>
        <div role="status" className="wait-says">
          {under ? null : aloud && aloud !== says ? <><span className="sr-only">{aloud}</span><p key={String(says)} aria-hidden="true" className="rise" style={after(says === born.says)}>{says}</p></> : <p key={typeof says === "string" ? says : "says"} className="rise" style={after(says === born.says)}>{says}</p>}
        </div>
      </div>
    </>
  );
}
