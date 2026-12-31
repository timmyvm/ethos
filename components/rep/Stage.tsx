"use client";

/**
 * The line across the page. It is the whole picture of the recorder.
 *
 * Before anybody has talked it is a row of dots, as long as the time they have, with a few
 * round times over it as its scale, and over its left end stands that time, big (`asks`): never
 * a clock at nothing. As the microphone opens the figures count up from nothing, what was asked
 * for stands small beside them, the scale goes, and the first dot stands up. So nobody has to be
 * told whether it is on.
 *
 * It stands in the booth (components/rep/Room.tsx `Booth`), or on the front of a game's room
 * (`bare`), and Demos is not on it: in a room he is where that room's set has him. Where he cut
 * in, the line keeps the print of his paw.
 *
 * The line never moves, and all the rest happens over it. How big each thing is is a share of
 * the room between the words and the key (app/globals.css, `.stage`; in the booth,
 * app/look/recorder.css), so a long topic on a small phone makes it smaller and never pushes
 * the key.
 */

import type { CSSProperties, ReactNode, Ref, RefObject } from "react";
import { Line, SLOTS } from "@/components/press/Line";
import { Over } from "@/components/rep/Minute";
import { clock } from "@/lib/rep-screen";

export function Stage({ line, live = false, seconds, end, asks = null, over, kind, mark = null, late = false, cuts = [], self, selfShown = false, says = null, short = false, shape = null, said, bare = false, think = null, className = "", ref, children }: {
  line: RefObject<HTMLDivElement | null>;
  live?: boolean;
  seconds: number;
  /** what the row of dots comes to, in seconds */
  end: number;
  /** how long they are asked to talk, in seconds, where the stage says so: before anybody talks it is what the clock stands at, and while they do it stands small beside the count */
  asks?: number | null;
  /** What they should know before they press, under the clock: in the booth. In a room it stands over the key (components/rep/Minute.tsx `RecordKey`), and here there is none. */
  over?: ReactNode;
  /** which of the lines it is (lib/rep-screen.ts `overRecord`). Where it is one, the row has no scale: they would stand in one place. */
  kind?: string;
  /** the second from which to finish, where that is asked for: the dots after it say so */
  mark?: number | null;
  /** the last of the time there is */
  late?: boolean;
  /** the seconds he has cut in at */
  cuts?: readonly number[];
  /** them, over the line, while the camera is on. It is always given where a recording can start, and drawn only when it is `selfShown`. */
  self?: ReactNode;
  selfShown?: boolean;
  /** over their picture, for as long as something about how they stand has slipped */
  says?: string | null;
  /** nothing is said about how long it is */
  short?: boolean;
  /** something to say that nobody has said yet (the sentence before the topic, components/rep/Warmup.tsx): its shape on the line, unlit, and its pause in the colour a quiet has. It lies down into the dots as soon as it is not that any more. */
  shape?: { bars: readonly number[]; quiets: ReadonlySet<number> } | null;
  /** a line that has stopped growing: it is one they have made */
  said?: { bars: readonly number[]; to: number; gold?: number; label: string };
  /** nobody is talking yet and the mic is off: they have asked for half a minute first. How much of it is left, in seconds, on the clock and in the dots; with none left the clock is what they are asked for again, as it was before, and never one that stands at nothing, which looks as if it were waiting for them. */
  think?: { left: number; of: number } | null;
  /** the line is in a room of its own (components/rep/Room.tsx), with its own clock and its own Demos: here there is only the line, and them if the camera is on */
  bare?: boolean;
  className?: string;
  ref?: Ref<HTMLDivElement>;
  /** in the line's place, or over it */
  children?: ReactNode;
}) {
  /* the time they are asked for, as the clock says it before they talk */
  const rests = !live && !think?.left && !bare && !said && !short ? asks : null;
  return (
    <div ref={ref} className={`minute stage ${className}`} data-bare={bare ? "" : undefined} data-stage="" data-gap-stage="" data-on={live ? "" : undefined} data-self={selfShown ? "" : undefined} data-thinks={think ? "" : undefined} data-shape={shape ? "" : undefined}>
      {/* In a room the clock is something that stands in it, and this one is only heard. It is one clock whatever it says, so nothing comes or goes when they press Talk: the time they have, then the time they have had. Only the count has `data-clock`: whoever reads the page for how long they have talked reads nothing before they have. */}
      {live ? <p key="clock" className={bare ? "sr-only" : "clock"} data-clock="" data-on="" data-late={late ? "" : undefined} data-goal={!bare && asks ? clock(asks) : undefined} role="timer">{clock(seconds)}</p>
        : think?.left ? <p key="clock" className="clock" data-on="" role="timer" aria-label={`${think.left} seconds to think`}>{clock(think.left)}</p>
        : rests ? <p key="clock" className="clock" aria-hidden="true">{clock(rests)}</p> : null}
      {over === undefined ? null : <Over kind={kind}>{over}</Over>}
      {children && !said ? children : (
        <div className="stage-line">
          {said ? <Line key="said" ref={line} bars={said.bars} to={said.to} gold={said.gold} label={said.label} height="100%" /> : <Line key="line" ref={line} bars={shape?.bars ?? []} to={shape ? SLOTS : think ? Math.ceil((think.left / think.of) * SLOTS) : 0} tone={shape ? "var(--unlit)" : undefined} hues={shape ? new Map([...shape.quiets].map((i) => [i, "var(--quiet)"])) : undefined} live={live} mark={mark && end > 0 ? mark / end : undefined} height="100%" />}
          {rests && (!kind || kind === "none") ? <span className="stage-scale" aria-hidden="true">{timesOn(rests).map((t) => <b key={t} style={{ "--at": t / rests } as CSSProperties}>{clock(t)}</b>)}</span> : null}
          {cuts.map((t) => <Print key={t} at={t / Math.max(1, end)} />)}
          {said ? children : null}
        </div>
      )}
      {self ? <div className="stage-self" data-shown={selfShown ? "" : undefined}>{self}{says ? <b key={says} className="stage-says land"><span>{says}</span></b> : null}</div> : null}
    </div>
  );
}

/** The round times on the way to one: every 15 seconds of a minute, every 10 of half a one, every 30 of a minute and a half. Never more than three. */
export function timesOn(seconds: number): number[] {
  const step = [5, 10, 15, 30].find((s) => seconds / s <= 4) ?? 60;
  return Array.from({ length: Math.max(0, Math.ceil(seconds / step) - 1) }, (_, i) => (i + 1) * step);
}

/** how many of the line's places it has to itself. Whole ones, so that no bar beside it is cut through. */
const PARTS = 4;
/**
 * Where he cut in: the print of his paw, in the line itself. The line parts for it, and it
 * stays there through the wait and on what became of the round.
 */
export const Print = ({ at }: { /** how far along the line, 0 to 1 */ at: number }) => (
  <span className="cut-print" aria-hidden="true" style={{ "--from": Math.min(SLOTS - PARTS, Math.max(0, Math.round(at * SLOTS - PARTS / 2))) } as CSSProperties}>
    <svg viewBox="0 0 24 24">
      <path d="M12 11.2c3.3 0 6.4 3.4 6.4 6.5 0 2.5-1.9 3.7-3.9 3.7-1 0-1.6-.4-2.5-.4s-1.5.4-2.5.4c-2 0-3.9-1.2-3.9-3.7 0-3.1 3.1-6.5 6.4-6.5z" />
      {TOES.map(([x, y, rx, ry, turn]) => <ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${turn} ${x} ${y})`} />)}
    </svg>
  </span>
);

const TOES = [[3.9, 10.8, 2.1, 2.9, -24], [8.7, 5.6, 2.3, 3.2, -8], [15.3, 5.6, 2.3, 3.2, 8], [20.1, 10.8, 2.1, 2.9, 24]] as const;
