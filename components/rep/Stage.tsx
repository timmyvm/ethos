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
 * On the recorder it stands in the booth (components/rep/Room.tsx `Booth`) and he is not on it
 * (`showHim`). Where he is, he stands in the middle of it,
 * walks to its right end as the microphone opens, and what stands up under his feet lifts him,
 * so nothing they have said is ever hidden behind him; where he cut in the line keeps the
 * print of his paw.
 *
 * The line never moves: it is the floor, and all the rest happens on it. How big each thing is
 * is a share of the room between the words and the key (app/globals.css, `.stage`; in the
 * booth, app/look/recorder.css), so a long topic on a small phone makes it smaller and never
 * pushes the key.
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref, type RefObject } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { Goes } from "@/components/hostile/moves";
import { boxOf, type Box } from "@/components/press/carry";
import { Line, SLOTS } from "@/components/press/Line";
import { Over } from "@/components/rep/Minute";
import { clock } from "@/lib/rep-screen";

/** Where he is on it: in the middle, at its right end, where the clock is (their own picture has his place), or not here at all. */
export type OnLine = "middle" | "end" | "clock" | "off";

const WALK_MS = 420;
const GOES = "cubic-bezier(0.42, 0, 0.3, 1)";
/** where his feet are in the box he is drawn in (components/demos/rig.ts) */
const FEET = { x: 208 / 420, y: 430 / 450 };
/** From a place on the line to another: his feet go along it, and he is the size he is there once he is there. */
function along(el: HTMLElement, from: Box, ms: number, frames: Keyframe[]) {
  const to = boxOf(el);
  if (!to.width || !from.width) return;
  const feet = (b: Box) => ({ x: b.left + b.width * FEET.x, y: b.top + b.height * FEET.y });
  const [a, b] = [feet(from), feet(to)];
  el.style.transformOrigin = `${FEET.x * 100}% ${FEET.y * 100}%`;
  el.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${from.width / to.width})` }, { transform: "none" }], { duration: ms, easing: GOES });
  (el.firstElementChild as HTMLElement | null)?.animate(frames, { duration: ms, easing: "ease-in-out" });
}
/** Three steps, leaning into them, with his weight in the first of them and in the last. */
export const STEPS: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(1.05, 0.93)", offset: 0.1 },
  { transform: "translateY(-7%) rotate(6deg) scale(0.98, 1.03)", offset: 0.28 },
  { transform: "translateY(0) rotate(3deg) scale(1.03, 0.97)", offset: 0.42 },
  { transform: "translateY(-6%) rotate(6deg) scale(0.99, 1.02)", offset: 0.58 },
  { transform: "translateY(0) rotate(1deg) scale(1.05, 0.94)", offset: 0.78 },
  { transform: "scale(0.985, 1.02)", offset: 0.9 },
  { transform: "none" },
];
/** He has something to say: up from his feet, and a little over. */
const POPS: Keyframe[] = [{ transform: "none" }, { transform: "scale(1.05, 0.9)", offset: 0.14 }, { transform: "scale(0.95, 1.1)", offset: 0.5 }, { transform: "scale(1.03, 0.97)", offset: 0.76 }, { transform: "none" }];
const POP_MS = 260;
/** `was` and `at` are where he is and whether he is big there. */
const moves = (at: string) => (el: HTMLElement, from: Box, was: string) => (was.split(" ")[0] !== at.split(" ")[0] ? along(el, from, WALK_MS, STEPS) : along(el, from, POP_MS, at.endsWith("big") ? POPS : [{ transform: "none" }, { transform: "none" }]));
/** The line, where the room it is in has changed: it goes there under his feet. */
const goesToo = (el: HTMLElement, from: Box) => { const to = boxOf(el); if (to.height) el.animate([{ transformOrigin: "0 0", transform: `translateY(${from.top - to.top}px) scaleY(${from.height / to.height})` }, { transformOrigin: "0 0", transform: "none" }], { duration: POP_MS, easing: GOES }); };

export function Stage({ at, big = false, pose, talking = false, him, line, live = false, seconds, end, asks = null, over, kind, mark = null, late = false, cuts = [], self, selfShown = false, says = null, short = false, shape = null, said, lift, room = "", bare = false, showHim = true, think = null, className = "", ref, children }: {
  at: OnLine;
  /** he has something to say, and is as big as he was before they began */
  big?: boolean;
  pose: DemosPose;
  talking?: boolean;
  him?: Ref<DemosHandle>;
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
  /** them, where he would stand, while the camera is on. It is always given where a recording can start, and drawn only when it is `selfShown`. */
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
  /** how much stands up under his feet, 0 to 1, where a player has the line's place (`children`) */
  lift?: number;
  /** nobody is talking yet and the mic is off: they have asked for half a minute first. How much of it is left, in seconds, on the clock and in the dots; with none left the clock is what they are asked for again, as it was before, and never one that stands at nothing, which looks as if it were waiting for them. */
  think?: { left: number; of: number } | null;
  /** which room the stage is in, where it has more than one: when that changes the line goes there, and he goes with it */
  room?: string;
  /** the line is in a room of its own (components/rep/Room.tsx), with its own clock and its own Demos: here there is only the line, and them if the camera is on */
  bare?: boolean;
  /** false on the recorder and the wait: the prompt, the waveform and the clock own the stage */
  showHim?: boolean;
  className?: string;
  ref?: Ref<HTMLDivElement>;
  /** in the line's place, or over it */
  children?: ReactNode;
}) {
  const here = at === "off" || !showHim ? null : at;
  /* he goes down behind the line again before he is gone from it */
  const last = useLast(here, 180);
  const place = bare || !showHim ? null : here ?? last;
  /* the time they are asked for, as the clock says it before they talk */
  const rests = !live && !think?.left && !bare && !said && !short ? asks : null;
  return (
    <div ref={ref} className={`minute stage ${className}`} data-bare={bare ? "" : undefined} data-stage="" data-gap-stage="" data-at={place ?? "off"} data-big={big ? "" : undefined} data-on={live ? "" : undefined} data-self={selfShown ? "" : undefined} data-plays={lift === undefined ? undefined : ""} data-thinks={think ? "" : undefined} data-shape={shape ? "" : undefined}>
      {/* In a room the clock is something that stands in it, and this one is only heard. It is one clock whatever it says, so nothing comes or goes when they press Talk: the time they have, then the time they have had. Only the count has `data-clock`: whoever reads the page for how long they have talked reads nothing before they have. */}
      {live ? <p key="clock" className={bare ? "sr-only" : "clock"} data-clock="" data-on="" data-late={late ? "" : undefined} data-away={place === "clock" ? "" : undefined} data-goal={!bare && asks ? clock(asks) : undefined} role="timer">{clock(seconds)}</p>
        : think?.left ? <p key="clock" className="clock" data-on="" role="timer" aria-label={`${think.left} seconds to think`}>{clock(think.left)}</p>
        : rests ? <p key="clock" className="clock" aria-hidden="true">{clock(rests)}</p> : null}
      {over === undefined ? null : <Over kind={kind}>{over}</Over>}
      {children && !said ? children : (
        <Goes at={room} className="stage-line" how={goesToo}>
          {said ? <Line key="said" ref={line} bars={said.bars} to={said.to} gold={said.gold} label={said.label} height="100%" /> : <Line key="line" ref={line} bars={shape?.bars ?? []} to={shape ? SLOTS : think ? Math.ceil((think.left / think.of) * SLOTS) : 0} tone={shape ? "var(--unlit)" : undefined} hues={shape ? new Map([...shape.quiets].map((i) => [i, "var(--quiet)"])) : undefined} live={live} mark={mark && end > 0 ? mark / end : undefined} height="100%" />}
          {rests && (!kind || kind === "none") ? <span className="stage-scale" aria-hidden="true">{timesOn(rests).map((t) => <b key={t} style={{ "--at": t / rests } as CSSProperties}>{clock(t)}</b>)}</span> : null}
          {cuts.map((t) => <Print key={t} at={t / Math.max(1, end)} />)}
          {said ? children : null}
        </Goes>
      )}
      {place ? <Him key={place === "clock" ? "clock" : "him"} at={place} room={room} big={big} pose={pose} talking={talking} him={him} line={line} live={live} said={said?.bars} lift={lift} out={!here} /> : null}
      {self ? <div className="stage-self" data-shown={selfShown ? "" : undefined}>{self}{says ? <b key={says} className="stage-says land"><span>{says}</span></b> : null}</div> : null}
    </div>
  );
}

/** The round times on the way to one: every 15 seconds of a minute, every 10 of half a one, every 30 of a minute and a half. Never more than three. */
export function timesOn(seconds: number): number[] {
  const step = [5, 10, 15, 30].find((s) => seconds / s <= 4) ?? 60;
  return Array.from({ length: Math.max(0, Math.ceil(seconds / step) - 1) }, (_, i) => (i + 1) * step);
}

/** Where a thing begins on the stage, whatever it is in the middle of doing: a move is a transform, and is not in it. */
function leftOf(el: HTMLElement): number {
  let left = 0;
  for (let e: HTMLElement | null = el; e && !e.classList.contains("stage"); e = e.offsetParent as HTMLElement | null) left += e.offsetLeft;
  return left;
}

function Him({ at, room, big, pose, talking, him, line, live, said, lift, out }: { at: Exclude<OnLine, "off">; room: string; big: boolean; pose: DemosPose; talking: boolean; him?: Ref<DemosHandle>; line: RefObject<HTMLDivElement | null>; live: boolean; said?: readonly number[]; lift?: number; out: boolean }) {
  const body = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    if (lift !== undefined) return el.style.setProperty("--lift", lift.toFixed(2));
    /* what stands up in the line under his feet lifts him: as wide as they are, wherever that is and however big he is */
    const his = el.closest<HTMLElement>(".stage-him"), row = line.current;
    if (!his || !row) return;
    const feet = leftOf(his) + his.offsetWidth * FEET.x - leftOf(row);
    const [from, to] = [-0.19, 0.19].map((w) => Math.min(SLOTS - 1, Math.max(0, Math.floor(((feet + his.offsetWidth * w) / row.offsetWidth) * SLOTS))));
    const look = () => {
      let most = 0;
      for (let i = from; i <= to; i++) {
        const bar = line.current?.children[i] as HTMLElement | undefined;
        if (bar?.dataset.up !== undefined) most = Math.max(most, Number(bar.style.getPropertyValue("--h")) || 0);
      }
      el.style.setProperty("--lift", most.toFixed(2));
    };
    look();
    if (!live) return;
    /* the mic writes the line straight to the page, so it is read from there */
    const id = window.setInterval(look, 90);
    return () => window.clearInterval(id);
  }, [at, room, big, line, live, said, lift]);
  const place = [at, room, big ? "big" : ""].filter(Boolean).join(" ");
  return (
    <Goes at={place} className="stage-him" how={moves(place)}>
      <span className="stage-body" data-out={out ? "" : undefined} data-comes={at === "clock" ? "" : undefined}><span ref={body} className="stage-lift"><Demos ref={him} pose={pose} talking={talking} size="100%" /></span></span>
    </Goes>
  );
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

/** What this was a moment ago, for as long as that takes to go. */
function useLast<T>(now: T | null, ms: number): T | null {
  const [was, setWas] = useState<T | null>(now);
  useEffect(() => {
    if (now !== null) return setWas(now);
    const id = window.setTimeout(() => setWas(null), ms);
    return () => window.clearTimeout(id);
  }, [now, ms]);
  return now ?? was;
}
