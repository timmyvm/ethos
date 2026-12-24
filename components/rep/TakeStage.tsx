"use client";

/**
 * A recording on its own: the line it made, how long it was, and Demos on the
 * end of it. It is what a recording is while it is sent and read, and what it
 * still is when it did not come back: the same thing in the same place, never a
 * new screen. The score takes it over where it stands (components/press/carry.ts).
 */

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { Face } from "@/components/press/art";
import { Line, SLOTS } from "@/components/press/Line";
import { still } from "@/components/press/still";
import { HIS_FEET } from "@/lib/result-line";
import { takeClock } from "@/lib/take-outcome";
import { lineOf } from "@/lib/voice-line";

/** once through the recording, first word to last, and a breath before he goes again */
const READ_MS = 3400;

export function TakeStage({ levels, seconds, pose = "listen", reading = false, from = null, gold, cuts = [], him = true, hues, row, perch, children }: {
  /** how loud it was, twenty a second (lib/envelope.ts); none for one sent from another screen */
  levels: number[];
  seconds: number;
  pose?: DemosPose;
  /** he is reading it: a hair goes along it, and again */
  reading?: boolean;
  /** the line as it stood when they stopped: from there it spreads out over the whole row */
  from?: { bars: number[]; to: number } | null;
  /** how much of the line is the minute they reached (components/press/Line.tsx) */
  gold?: number;
  /** the seconds he cut in at: his face, where he did it */
  cuts?: readonly number[];
  him?: boolean;
  /** places on the line with a colour of their own (components/press/Line.tsx) */
  hues?: ReadonlyMap<number, string>;
  row?: Ref<HTMLDivElement>;
  perch?: Ref<HTMLDivElement>;
  /** under it: what is happening to it, or the keys that are its own */
  children?: ReactNode;
}) {
  const whole = useMemo(() => ({ bars: lineOf(levels), to: levels.length ? SLOTS : 0 }), [levels]);
  const [settled, setSettled] = useState(!from);
  useEffect(() => {
    if (settled) return;
    const id = window.setTimeout(() => setSettled(true), still() ? 0 : 160);
    return () => window.clearTimeout(id);
  }, [settled]);
  const { bars, to } = settled || !from ? whole : from;
  return (
    <div className="flex flex-none flex-col">
      {him ? <div ref={perch} className="perch"><Demos pose={pose} size="min(138px, 17cqh)" /></div> : null}
      <div style={{ position: "relative" }}>
        <Line ref={row} bars={bars} to={to} gold={gold} hues={hues} height="min(96px, 11cqh)" label={`Your recording, ${takeClock(seconds)}`} />
        {cuts.map((t) => {
          const at = seconds > 0 ? t / seconds : 0;
          return at > 0 && at < 1 ? <span key={t} className="cut-here" data-under={at > HIS_FEET ? "" : undefined} style={{ left: `${at * 100}%` }} aria-hidden="true"><Face size={26} /></span> : null;
        })}
        {reading ? <span className="reads" data-again="" aria-hidden="true" style={{ "--ms": `${READ_MS}ms` } as CSSProperties} /> : null}
      </div>
      <div className="ends" aria-hidden="true"><span>0:00</span><span>{takeClock(seconds)}</span></div>
      {children}
    </div>
  );
}
