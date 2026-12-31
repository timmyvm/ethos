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

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { comeFrom, isComing } from "@/components/press/carry";
import { still } from "@/components/press/still";
import { GameSet, type StageSet } from "@/components/rep/sets";
import { CARRIED } from "@/lib/entrances";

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

/** Where the last booth stood and where its clock did, and when it went: the next one's come from there. And whose it was, with where everything in it was laid out: one of the same kind takes its place whole (the page as it wakes). */
let left: { at: DOMRect; clock: DOMRect | null; of: string; stood: Map<string, Laid> | null; when: number } | null = null;
/** Longer ago than this and it was another page's. */
const LEFT_MS = 500;
/** as long as the line takes to get to its place in it (components/press/carry.ts `ride`), on the same spring: so the line is never outside it on the way */
const TRAVELS_MS = 400;
const apart = (a: DOMRect, b: DOMRect) => Math.max(Math.abs(a.top - b.top), Math.abs(a.right - b.right), Math.abs(a.bottom - b.bottom), Math.abs(a.left - b.left));
/** On the one spring (app/globals.css, --move), or the nearest curve on a phone that has not got it: as everything that goes from one screen to the next does. */
function travel(el: Element, from: Keyframe, to: Keyframe) {
  const move = { id: CARRIED, duration: TRAVELS_MS, easing: getComputedStyle(document.documentElement).getPropertyValue("--move").trim() };
  try { el.animate([from, to], move); }
  catch { el.animate([from, to], { ...move, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); }
}

/** What hangs from its top edge, by name: what goes with that edge when it moves. The key does not, and nor does the ring round it: they stand on its foot. */
const HANGS = { clock: ".stage > .clock", over: ".stage > .over", line: ".stage > :is(.stage-line, .stage-player)", cam: ".key.cam" };
interface Laid { left: number; top: number; height: number; /** how big its figures are */ type: number }
/** Where the panel and each of those is laid out on the screen, whatever it is in the middle of doing: a move is a transform, and is not in it. */
function laidOut(booth: HTMLElement): Map<string, Laid> {
  const flow = booth.closest(".flow"), all = new Map<string, Laid>();
  const add = (name: string, el: HTMLElement | null) => {
    if (!el?.offsetHeight) return;
    let left = 0, top = 0;
    for (let e: HTMLElement | null = el; e && e !== flow; e = e.offsetParent as HTMLElement | null) { left += e.offsetLeft; top += e.offsetTop; }
    all.set(name, { left, top, height: el.offsetHeight, type: parseFloat(getComputedStyle(el).fontSize) });
  };
  add("booth", booth);
  for (const [name, at] of Object.entries(HANGS)) add(name, booth.querySelector<HTMLElement>(at));
  return all;
}
/** What stands in it goes from where it was to where it is. One that is still on its way goes on from there. */
function takesAlong(booth: HTMLElement, was: Map<string, Laid>, is: Map<string, Laid>) {
  for (const [name, at] of Object.entries(HANGS)) {
    const el = booth.querySelector<HTMLElement>(at), [a, b] = [was.get(name), is.get(name)];
    if (!el || !a || !b) continue;
    /* a row of dots is where its middle is, however tall the bars may be that stand up in it */
    const x = a.left - b.left, y = a.top - b.top + (name === "line" ? (a.height - b.height) / 2 : 0), k = name === "clock" ? a.type / b.type : 1;
    if (Math.abs(x) < 1 && Math.abs(y) < 1 && Math.abs(k - 1) < 0.01) continue;
    const now = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    travel(el, { transformOrigin: "0 0", transform: `translate(${x + now.m41}px, ${y + now.m42}px) scale(${k})` }, { transformOrigin: "0 0", transform: "none" });
  }
}

/**
 * What every other recording is made in (DESIGN.md, section 5 `.booth`): the one ink panel on
 * the page, from under the words down to just over whatever stands under the key. What is
 * measured stands in it and reads the dark tokens: the clock, the line, and the key with the
 * minute round it. It is the same booth before they talk and while they do, and as tall: so
 * nothing moves on Talk (components/rep/Minute.tsx `Topic`, `stands`).
 *
 * Where the words over it do take another room (half a minute to think, the topic after the
 * sentence that was said first, news that has only just come) its top edge goes there on the
 * spring, and what hangs from that edge goes with it. It never snaps.
 *
 * It is one room from Talk to the score. The wait has a booth of its own, round the line they
 * made (components/rep/Wait.tsx), and that one's edges set out from where this one's stood:
 * its foot stays and its top comes down to the line, as a sheet's does, with the clock in its
 * corner the whole way. So its fill is a layer of its own and not the panel's. That layer is
 * also what the page hands to `leaveCopy`, so the copy of this screen that goes from over the
 * wait has no booth in it, and there is never one fading over another; nor a clock, which the
 * copy leaves out by itself (app/look/recorder.css). In a game there is none (`on`): a game
 * has its room.
 */
export function Booth({ on = true, rings = false, className = "", ref, children }: {
  /** false in a game: what is in it stands on the page, in that game's room */
  on?: boolean;
  /** the three flat rings of `.booth-rings`, round the key at its foot */
  rings?: boolean;
  className?: string;
  /** its fill: the layer that travels, and the one thing of this screen that is not in a copy of it */
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  const fill = useRef<HTMLDivElement | null>(null);
  const here = useRef<{ at: DOMRect; clock: DOMRect | null } | null>(null);
  const kind = useRef(className);
  const clockOf = (el: HTMLElement) => el.parentElement?.querySelector<HTMLElement>(".clock") ?? null;
  /* from where the one before it stood, before it is painted */
  useLayoutEffect(() => {
    const el = fill.current, was = left;
    left = null;
    if (!el || !was || performance.now() - was.when > LEFT_MS || still()) return;
    const to = el.getBoundingClientRect(), k = to.width / (el.offsetWidth || 1) || 1;
    /* nothing to travel, or it is its own place it was told of: React draws a new part twice while it is being written, and the second time the last booth is this one */
    if (!to.width || !to.height || apart(was.at, to) < 0.5) return;
    /* each edge by its own name: an old phone moves the four it knows and would not move the one word for them all */
    travel(el, { top: `${(was.at.top - to.top) / k}px`, right: `${(to.right - was.at.right) / k}px`, bottom: `${(to.bottom - was.at.bottom) / k}px`, left: `${(was.at.left - to.left) / k}px` }, { top: "0px", right: "0px", bottom: "0px", left: "0px" });
    /* and the clock from where that one's was, as big as it was there: it is the same clock, stopped */
    const clock = clockOf(el), is = clock?.getBoundingClientRect(), booth = el.parentElement;
    if (booth && was.stood && was.of === kind.current) takesAlong(booth, was.stood, laidOut(booth));
    else if (clock && is?.height && was.clock?.height) travel(clock, { transformOrigin: "0 0", transform: `translate(${(was.clock.left - is.left) / k}px, ${(was.clock.top - is.top) / k}px) scale(${was.clock.height / is.height})` }, { transformOrigin: "0 0", transform: "none" });
  }, [on]);
  /* and from where it stood itself, where the words over it are another length than they were the last time it was drawn */
  const stood = useRef<Map<string, Laid> | null>(null);
  useLayoutEffect(() => {
    const el = fill.current, booth = el?.parentElement, was = stood.current;
    if (!el || !booth) return;
    const is = laidOut(booth), [from, to] = [was?.get("booth"), is.get("booth")];
    stood.current = is;
    if (!was || !from || !to || still()) return;
    const [top, bottom] = [from.top - to.top, to.top + to.height - from.top - from.height], now = getComputedStyle(el);
    if (Math.abs(top) >= 1 || Math.abs(bottom) >= 1) travel(el, { top: `${top + (parseFloat(now.top) || 0)}px`, bottom: `${bottom + (parseFloat(now.bottom) || 0)}px` }, { top: "0px", bottom: "0px" });
    /* and with its edges where they were, what is in it may still have made room: for their own picture, or where the clock was */
    takesAlong(booth, was, is);
  });
  /* A window that is another size, or letters that come late, are not a move: from there it is where it is. */
  useEffect(() => {
    const booth = fill.current?.parentElement;
    if (!booth) return;
    const watch = new ResizeObserver(() => { stood.current = laidOut(booth); });
    watch.observe(booth);
    return () => watch.disconnect();
  }, [on]);
  /* Where it is, as of the last time it was drawn: by the time it is taken away the words over it have gone, and it is not there any more. */
  useLayoutEffect(() => { const el = fill.current; if (el) here.current = { at: el.getBoundingClientRect(), clock: clockOf(el)?.getBoundingClientRect() ?? null }; });
  useLayoutEffect(() => () => { left = here.current ? { ...here.current, of: kind.current, stood: stood.current, when: performance.now() } : null; }, []);
  if (!on) return <>{children}</>;
  return (
    <div className={`booth ${className}`} data-dark="">
      <div ref={(node) => { fill.current = node; if (typeof ref === "function") ref(node); else if (ref) ref.current = node; }} className={rings ? "booth-fill booth-rings" : "booth-fill"} aria-hidden="true" />
      {children}
    </div>
  );
}

/**
 * What a phrase said out loud is made on (app/say/test): a desk of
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
