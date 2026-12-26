"use client";

/**
 * The room a game is played in, behind everything else on the recorder. The whole phone is
 * it, in two flat colours: a wall from the very top down to a ledge, and under the ledge its
 * front, down to the very foot, where the line is written and the microphone sits. Between
 * them stands the set (components/rep/sets), on the ledge and behind its edge.
 *
 *   words            the page's own, over the wall
 *   .game-set        from under the words to the top of the ledge, as wide as the phone
 *   .game-front      the ledge and its front, over the feet of the set
 *   the line, the microphone                                over that
 *
 * It is the page's and not the stage's, because it is there for a moment longer than the
 * stage is: from Stop's first frame the lights come up, what stood in it drops behind the
 * ledge, and the wait is on the page already. Where the ledge is comes from the line, 24 over
 * its tallest bar, so whatever the words take the room and the line agree.
 *
 * Each thing the set gives back is a child of `.game-set`. It comes up from behind the ledge
 * and goes down behind it by itself. What has `data-over` stands in front of the ledge (two
 * paws on the edge of a table), and only fades.
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import { comeFrom, isComing } from "@/components/press/carry";
import { still } from "@/components/press/still";
import { GameSet, type StageSet } from "@/components/rep/sets";

/** What the page says of a round; how much wall is `free` is worked out here. */
export type RoomSet = Omit<Required<StageSet>, "free">;

/** How far the top of the ledge is over the tallest bar of the line. */
const OVER_BARS = 24;
/** Where a player has the line's place there is no line to go by: how far the top of one would be over the foot of the stage (app/globals.css, `.stage[data-bare]`). */
const NO_LINE = 58;
/** Stop: the lights come up in 200, and what stood in it is behind the ledge in 140. */
const GOES_MS = 220;

export function Room({ set, ref }: { /** null as soon as it is over; it goes by itself */ set: RoomSet | null; ref?: Ref<HTMLDivElement> }) {
  const last = useRef(set);
  if (set) last.current = set;
  const [here, setHere] = useState(!!set);
  if (set && !here) setHere(true);
  useEffect(() => {
    if (set || !here) return;
    const id = window.setTimeout(() => setHere(false), still() ? 0 : GOES_MS);
    return () => window.clearTimeout(id);
  }, [set, here]);
  const on = set ?? (here ? last.current : null);
  return on ? <Standing ref={ref} set={on} gone={!set} /> : null;
}

function Standing({ set, gone, ref }: { set: RoomSet; gone: boolean; ref?: Ref<HTMLDivElement> }) {
  const el = useRef<HTMLDivElement | null>(null);
  const wall = useRef<HTMLDivElement>(null);
  /* the card they pressed is the room's cover: it grows to be the wall, and the rest of the room is in it when it is there */
  const [covered] = useState(() => isComing("cover") && !still());
  useLayoutEffect(() => { if (covered) comeFrom("cover", wall.current); }, [covered]);
  /* The phone's own clock and battery stand on the wall as well. A browser is given its colour for the bar it draws there, and the app is told that it is dark (`data-wall`, lib/native-shell.ts), whatever theme they are in. */
  useEffect(() => {
    const room = el.current, root = document.documentElement, bar = document.querySelector('meta[name="theme-color"]');
    if (gone || !room) return;
    root.setAttribute("data-wall", "dark");
    bar?.setAttribute("content", getComputedStyle(room).getPropertyValue("--wall").trim());
    return () => {
      root.removeAttribute("data-wall");
      bar?.setAttribute("content", root.dataset.theme === "dark" ? "#121212" : "#ffffff");
    };
  }, [set.game, gone]);
  /* What he cuts in with stands where the question stood, and may be a line shorter than the longest thing he says. How much wall that leaves over the set, for somebody who is taller than his door. */
  const [free, setFree] = useState(0);
  useLayoutEffect(() => {
    const flow = el.current?.parentElement, says = flow?.querySelector(".cut-words"), stage = flow?.querySelector(":scope > .stage");
    if (set.cutIn && says && stage) setFree(Math.max(0, Math.floor(stage.getBoundingClientRect().top - says.getBoundingClientRect().bottom)));
  }, [set.cutIn]);
  /* where the line is, once the words have the room they need: before it is painted, and whenever that changes */
  useLayoutEffect(() => {
    const room = el.current, flow = room?.parentElement;
    if (!room || !flow || gone) return;
    const look = () => {
      const stage = flow.querySelector<HTMLElement>(":scope > .stage"), line = stage?.querySelector<HTMLElement>(".stage-line");
      if (!stage) return;
      const ledge = stage.offsetTop + (line ? line.offsetTop : stage.offsetHeight - NO_LINE) - OVER_BARS;
      room.style.setProperty("--set-top", `${stage.offsetTop}px`);
      room.style.setProperty("--ledge-top", `${ledge}px`);
      room.style.setProperty("--set-w", `${stage.offsetWidth}px`);
    };
    look();
    const watch = new ResizeObserver(look);
    for (const child of [flow, ...flow.querySelectorAll(":scope > .stage")]) watch.observe(child);
    return () => watch.disconnect();
  }, [gone]);
  return (
    <div ref={(node) => { el.current = node; if (typeof ref === "function") ref(node); else if (ref) ref.current = node; }} className="game-room" data-of={set.game} data-gone={gone ? "" : undefined} data-covered={covered ? "" : undefined} aria-hidden="true" style={{ "--set-top": "50%", "--ledge-top": "60%" } as CSSProperties}>
      <div ref={wall} className="game-wall" />
      <div className="game-set"><GameSet {...set} free={free} /></div>
      <div className="game-front" />
    </div>
  );
}

/**
 * What every other recording is made on, a phrase said out loud too (app/say/test): a desk of
 * paper, from the line down to the foot of the phone. The line is its edge, so he stands on something, and the microphone lies on it. It is
 * the rooms' own idea with nothing in it: the same two flat colours, its edge at the height of
 * their ledge, and the page over it stays the page's own ground, because nothing here may take
 * anybody's eye off what they are about to say. At Stop it goes as they do.
 */
export function Desk({ on, ref }: { /** false as soon as it is over; it goes by itself */ on: boolean; ref?: Ref<HTMLDivElement> }) {
  const el = useRef<HTMLDivElement | null>(null);
  const [here, setHere] = useState(on);
  if (on && !here) setHere(true);
  useEffect(() => {
    if (on || !here) return;
    const id = window.setTimeout(() => setHere(false), still() ? 0 : GOES_MS);
    return () => window.clearTimeout(id);
  }, [on, here]);
  useLayoutEffect(() => {
    const desk = el.current, flow = desk?.parentElement;
    if (!desk || !flow || !on) return;
    const look = () => {
      const stage = flow.querySelector<HTMLElement>(".stage");
      if (!stage) return;
      let top = 0;
      for (let e: HTMLElement | null = stage; e && e !== flow; e = e.offsetParent as HTMLElement | null) top += e.offsetTop;
      /* where the line has a player in its place, that stands where the line stood */
      desk.style.setProperty("--ledge-top", `${top + stage.offsetHeight - baseOf(stage)}px`);
    };
    look();
    const watch = new ResizeObserver(look);
    for (const child of [flow, ...flow.querySelectorAll(".stage")]) watch.observe(child);
    return () => watch.disconnect();
  }, [on, here]);
  return here ? <div ref={(node) => { el.current = node; if (typeof ref === "function") ref(node); else if (ref) ref.current = node; }} className="desk" data-gone={on ? undefined : ""} aria-hidden="true" /> : null;
}
/** How far up the stage the dots are: `--base`, which is worked out from the stage's own height, so it is asked of something that stands there. */
function baseOf(stage: HTMLElement): number {
  const line = stage.querySelector<HTMLElement>(".stage-line");
  if (line) return stage.offsetHeight - line.offsetTop - line.offsetHeight / 2;
  const him = stage.querySelector<HTMLElement>(".stage-player");
  return him ? stage.offsetHeight - him.offsetTop - him.offsetHeight + 22 : 72;
}

/** Where he is in the room, for the walk to his place on the line once it is over: the set's own Demos, which it has marked `data-him`. */
export function himIn(flow: Element | null | undefined): Element | null {
  const marked = flow?.querySelector(".game-room [data-him]");
  return marked?.matches(".demos") ? marked : (marked?.querySelector(".demos") ?? marked ?? null);
}
