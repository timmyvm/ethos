"use client";

/**
 * The ledge the two of them argue across: everything in a round but the verdict on it.
 *
 *   lean     a claim, and two keys on the front of the ledge. He leans on it between them, under the lamp
 *   hopped   they have taken one, so he has got up on the other end with his arms folded, and says whose side that puts him on
 *   mic      the keys have gone, and the microphone is where they were
 *   live     they are talking: the clock is on the wall in their light, and he stands where he stood
 *   thinks   it is his turn, and he goes through it, first word to last
 *   asks     he comes at them, and what he asks is the page
 *   asked    he has asked it: he is back at his end, and it is theirs
 *   again    too few words, or none: what they said, to hear, and the microphone
 *
 * It is one screen that never leaves, in a room that never does (Room.tsx). The front of the ledge
 * is as tall as what is on it: two keys, and then it comes up once, with the line and the
 * microphone on it, and stays there until the last answer. There is one of him, one line and one
 * claim, and they go from place to place (moves.tsx): nothing is drawn twice and nothing
 * teleports. His turn is in the middle, across the ledge, as big as there is room for. In theirs
 * he is at one end of it with his arms folded and they are at the other. A long question on a
 * small phone makes him smaller and never moves the key.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type Ref, type RefObject } from "react";
import { Reel, useReel } from "@/components/Reel";
import { Demos, type DemosHandle } from "@/components/demos/Demos";
import { Bubble, plainLine } from "@/components/press/Bubble";
import { FlowBar } from "@/components/press/Flow";
import { Line, SLOTS } from "@/components/press/Line";
import { PAIR_GOES_MS, Pair } from "@/components/press/Pair";
import { Player, useRecording } from "@/components/press/Player";
import { SwapKey } from "@/components/press/SwapKey";
import { still } from "@/components/press/still";
import { RecordKey, UnderKey } from "@/components/rep/Minute";
import { hapticAt } from "@/lib/haptics";
import { HOSTILE_PROMPTS, type HostilePrompt } from "@/lib/hostile";
import { SWITCH, TAKE_A_SIDE, takesOther, type Side } from "@/lib/hostile-view";
import { clock } from "@/lib/rep-screen";
import { curly } from "@/lib/typeset";
import { comesAt, Fades, glide, Goes, HOP_MS, Resets, Words, hop, leans, letGo, walk } from "./moves";
import { setOn, usePaper, type Paper } from "./use-set";

export type At = "lean" | "hopped" | "mic" | "asks" | "asked" | "live" | "again" | "thinks";

/** From the press until the key goes and the microphone is there: he has landed and has said whose side he is on, and the lamp hangs still. */
export const TOOK_MS = 1000;
/** Which end of the ledge is theirs. */
export const endOf = (side: Side | null): "left" | "right" => (side === "against" ? "right" : "left");
/** his first word, once he is on his feet */
const SAYS_MS = HOP_MS + 40;

/** Another claim than this one. */
export const another = (not: string | null): HostilePrompt => {
  const pool = HOSTILE_PROMPTS.filter((p) => p.id !== not);
  return pool[Math.floor(Math.random() * pool.length)];
};

export interface FloorProps {
  at: At;
  /** what they argue about, which is not known until the phone has said what day it is */
  claim: HostilePrompt | null;
  onClaim: (claim: HostilePrompt) => void;
  side: Side | null;
  onSide: (side: Side) => void;
  /** the two keys back */
  onSwitch: () => void;
  /** the one thing this screen says, where that is not the claim or a question of his */
  title?: string;
  /** his question; `from` is when he starts on it, and `said` that he has asked it already */
  question?: { say: string; from: number; said: boolean } | null;
  /** he has said all of it */
  onAsked?: () => void;
  /** one line under it */
  under?: ReactNode;
  /** and at the very foot, small: which of his questions it is, and whose words it is in */
  whose?: string;
  /** the voice on the line, how much of it is standing, and whether it is standing there already */
  voice?: readonly number[];
  stands?: number;
  stood?: boolean;
  /** one that was not enough, to hear */
  last?: { url: string; seconds: number; bars: readonly number[] } | null;
  /** nothing was heard in it at all */
  silent?: boolean;
  seconds: number;
  late: boolean;
  mic: { state: "ready" | "opening" | "live"; over: string; kind?: string; stops: string; onRecord: () => void; onStop: () => void; onOver: () => void; key: Ref<HTMLButtonElement> };
  row: RefObject<HTMLDivElement | null>;
  him: RefObject<DemosHandle | null>;
  /** nothing on him of what they have bought (Demos.tsx) */
  bare?: boolean;
  heading: RefObject<HTMLHeadingElement | null>;
  onLeave: () => void;
  leaveLabel: string;
}

export function Floor(p: FloorProps) {
  const { at, side, claim, bare } = p;
  const big = at === "lean" || at === "hopped";
  const [talking, setTalking] = useState(false);
  const theirs = endOf(side);
  const claimed = big || ((at === "mic" || at === "live") && !p.question);

  useEffect(() => {
    if (at !== "hopped") return;
    /* both his feet, and the ledge under them */
    const off = hapticAt("detent", still() ? 0 : HOP_MS);
    /* he looks at what they took until he is in the air, and then at them */
    const id = window.setTimeout(() => p.him.current?.look(null), HOP_MS * 0.4);
    return () => { off(); window.clearTimeout(id); };
    // Once, as he goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  const foot = big ? "pair" : "mic";
  const [was, before] = useLast(foot, PAIR_GOES_MS);
  /* across the ledge in the middle, or on it at his own end; and that comes up with him on it, once there is a microphone on the front of it */
  const place = at === "lean" || at === "thinks" || at === "asks" ? at : `stands-${theirs}`;
  const pose = place.startsWith("stands") ? "smug" : "leaning";
  /* He changes drawing while he ducks, on his way. With less motion asked for he is there at once, and so is the drawing: for a tenth of a second it was the last one, and there is nothing under the paws of somebody who leans. */
  const [calm, setCalm] = useState(false);
  useEffect(() => setCalm(still()), []);
  const words = useRef<HTMLDivElement>(null);
  const paper = usePaper(words);
  /* what they said stands up under him as he gets to it, and his eyes go along it */
  const reads = at === "thinks" ? p.stands ?? 0 : null;
  const { row, him } = p;
  useEffect(() => {
    if (reads === null || still()) return;
    const bar = row.current?.children[Math.min(SLOTS - 1, reads)]?.getBoundingClientRect();
    if (bar) him.current?.look(bar.left, bar.top + bar.height / 2);
  }, [reads, row, him]);
  const reading = reads !== null;
  useEffect(() => (reading ? () => him.current?.look(null) : undefined), [reading, him]);
  const { onAsked } = p;
  const said = (on: boolean) => { setTalking(on); if (!on) onAsked?.(); };
  return (
    <>
      <FlowBar onClose={p.onLeave} label={p.leaveLabel} />
      <div ref={words} className="hq-head">
        <h1 ref={p.heading} tabIndex={-1} className="sr-only">{p.question ? plainLine(p.question.say) : p.title ?? (claim ? curly(claim.claim) : "")}</h1>
        <Fades at={claimed ? "claim" : p.question ? p.question.say : p.title ?? ""}>{claimed ? (
          <Resets at={big ? "big" : "small"}>
            {!claim ? <div className="hq-claim" /> : big ? <Claim claim={claim} onClaim={p.onClaim} taken={at === "hopped"} him={p.him} paper={paper} /> : (
              <>
                <p className="hq-title" aria-hidden="true"><Words>{curly(claim.claim)}</Words></p>
                <p className="hq-under rise" data-after="">{p.under}{" "}<button type="button" className="text-link" style={at === "live" || p.mic.state === "opening" ? { visibility: "hidden" } : undefined} onClick={p.onSwitch}>{SWITCH}</button></p>
              </>
            )}
          </Resets>
        ) : p.question ? <Question {...p.question} under={p.under} paper={paper} onTalk={said} /> : (
          <div key={p.title} className="rise">
            <p className="hq-title" aria-hidden="true">{p.title}</p>
            {p.under ? <p className="hq-under">{p.under}</p> : null}
          </div>
        )}</Fades>
      </div>

      {/* from under the words to the top of the ledge */}
      <div className="hq" data-at={at} data-theirs={theirs}>
        <Goes at={at === "hopped" ? `${place} low` : place} className="hq-him" how={(el, from, last) => (last === "lean" && at === "hopped" ? hop : last.endsWith("low") ? glide : place.startsWith("stands") ? walk : at === "asks" ? comesAt(p.question?.from ?? 0) : leans)(el, from)}>
          <span className="hq-body"><Demos key={calm ? pose : "him"} ref={p.him} pose={pose} size="100%" talking={talking && (at === "hopped" || at === "asks")} bare={bare} /></span>
        </Goes>
      </div>

      {/* and the front of it */}
      <div className="hq-foot" data-ledge="" data-foot={foot} data-theirs={theirs}>
        {at === "live" ? <p className="clock hq-clock" data-clock="" data-on="" data-late={p.late ? "" : undefined} role="timer">{clock(p.seconds)}</p> : null}
        {at === "hopped" && side ? <div ref={leaves} className="hq-says"><Bubble told say={takesOther(side).replace("m ", "m\n")} tail={theirs === "left" ? "right" : "left"} from={still() ? 0 : SAYS_MS} onTalk={setTalking} /></div> : null}
        {big ? null : <div className="hq-line" data-rides="">
          {at === "again" && p.last ? <Last key={p.last.url} {...p.last} /> : <Line ref={p.row} bars={p.voice ?? NOTHING} to={p.stands ?? 0} live={at === "live"} height="100%" label={at === "thinks" ? "What you said" : undefined} />}
        </div>}
        <div className="hq-keys">
          {big || was === "pair" ? <div className="hq-pair" data-out={big ? undefined : ""} data-comes={big && before === "mic" ? "" : undefined} {...watched(p.him)}><Pair tall label="Your side" a="For" b="Against" chosen={side === null ? null : side === "for" ? "a" : "b"} onChoose={(which) => p.onSide(which === "a" ? "for" : "against")} gone={!big} /></div> : null}
          {foot === "mic" || was === "mic" ? (
            <div key="mic" className="hq-mic" data-rides="" data-no={at === "thinks" ? "" : undefined} data-out={foot === "mic" ? undefined : ""} inert={foot !== "mic" || undefined}>
              {/* while he reads it is not their turn, and it is down; it comes up with his first word, and does not wait for his last */}
              <RecordKey keyRef={p.mic.key} stops={p.mic.stops} state={at === "thinks" ? "off" : p.mic.state} kind={p.mic.kind} over={at === "thinks" ? "" : p.mic.over} onRecord={p.mic.onRecord} onStop={p.mic.onStop} />
              {p.mic.state === "live" ? <UnderKey name="over" onClick={p.mic.onOver}>Start over</UnderKey> : <UnderKey />}
            </div>
          ) : null}
          {/* whose words the question is in, and which of the two it is: there for as long as the question is, and out of the way of it */}
          {p.question && p.whose ? <p className="hq-whose hq-last-line">{p.whose}</p> : null}
        </div>
      </div>
    </>
  );
}
const NOTHING: readonly number[] = [];
/** Seen, and then let go of. React in development puts a thing down once and picks it up again as it arrives, and nothing has been seen of it by then. */
const leaves = (el: HTMLElement | null) => {
  const since = performance.now();
  return el ? () => { if (performance.now() - since > 300) letGo(el); } : undefined;
};

/** A thumb on one of the two keys: he sees which before it has let go, and lets go himself if it changes its mind. */
const watched = (him: RefObject<DemosHandle | null>) => ({
  onPointerDown: (e: PointerEvent) => him.current?.look(e.clientX, e.clientY),
  onPointerUp: (e: PointerEvent) => { if (!(e.target as Element).closest("[data-pair]")) him.current?.look(null); },
  onPointerCancel: () => him.current?.look(null),
});

/** What this was until just now, for as long as that takes to go; and what it was before it was this. */
function useLast<T>(now: T, ms: number): [T | null, T | null] {
  const [seen, setSeen] = useState<{ now: T; was: T | null; going: boolean }>({ now, was: null, going: false });
  if (seen.now !== now) setSeen({ now, was: seen.now, going: true });
  useEffect(() => {
    if (!seen.going) return;
    const id = window.setTimeout(() => setSeen((s) => ({ ...s, going: false })), ms);
    return () => window.clearTimeout(id);
  }, [seen, ms]);
  const last = seen.now === now ? seen : { was: seen.now, going: true };
  return [last.going ? last.was : null, last.was];
}

/* -------------------------------------------------------------- the claim, big */
const LEADING = 1.1;
/** its box is as wide as the page less the key beside it, and as tall as `.hq-claim` */
const boxOf = ({ w, tall }: Paper) => ({ w: w - 68, h: Math.min(190, tall * 0.224), most: 56, least: 26, leading: LEADING, tidy: 0.95 });
/** A claim as big as its box will hold it, and the key that rolls to another. What stands under it goes with it: no claim is as tall as another. */
function Claim({ claim, onClaim, taken, him, paper }: { claim: HostilePrompt; onClaim: (claim: HostilePrompt) => void; /** they have chosen, so this is the one */ taken: boolean; him: RefObject<DemosHandle | null>; paper: Paper | null }) {
  const box = useRef<HTMLDivElement>(null);
  const sizes = useMemo(() => new Map(paper ? HOSTILE_PROMPTS.map((c) => [c.id, setOn(paper, curly(c.claim), boxOf(paper))] as const) : []), [paper]);
  const reel = useReel<HostilePrompt>({ quick: true, current: claim, draw: another, onLand: onClaim });
  /* his eyes are on them for as long as they go by, and what stands under them keeps clear until they stop */
  const { rolling } = reel;
  const shown = rolling ? null : sizes.get(claim.id);
  useEffect(() => {
    const at = rolling ? box.current?.getBoundingClientRect() : null;
    if (!at) return;
    const eyes = him.current;
    eyes?.look(at.left + at.width * 0.4, at.top + at.height / 2);
    return () => eyes?.look(null);
  }, [rolling, him]);
  return (
    <div style={shown ? { "--under": `${shown.height}px` } as CSSProperties : undefined}>
      <div className="hq-top">
        <div ref={box} className="hq-claim" aria-hidden="true">
          {paper ? <Reel state={reel} current={claim} render={(c) => <p className="hq-big" style={{ fontSize: sizes.get(c.id)?.size, lineHeight: LEADING }}><Words>{curly(c.claim)}</Words></p>} /> : null}
        </div>
        <div className="hq-swap" inert={taken || undefined}><SwapKey label="Another claim" onClick={reel.spin} /><span aria-hidden="true">Another</span></div>
      </div>
      <p className="hq-under hq-take" data-done={taken ? "" : undefined}>{TAKE_A_SIDE}</p>
    </div>
  );
}

/* --------------------------------------------------------------- his question */
/** What he asks is the page: up to six lines, as big as that lets them be. He says it a word at a time. */
function Question({ say, from, said, under, paper, onTalk }: { say: string; from: number; said: boolean; under?: ReactNode; paper: Paper | null; onTalk: (on: boolean) => void }) {
  const tall = paper?.tall ?? 0;
  const set = paper ? setOn(paper, plainLine(say), { w: paper.w, h: tall * 0.31, most: tall < 600 ? 23 : tall < 700 ? 27 : 30, least: 17, leading: 1.2, lines: 6, tidy: 0.86 }) : null;
  return (
    <div>
      <div className="hq-asks" aria-hidden="true" style={{ fontSize: set?.size, visibility: set ? undefined : "hidden" }}><Bubble key={say} say={say} bare told said={said} from={from} onTalk={onTalk} style={{ font: "inherit", letterSpacing: "inherit" }} /></div>
      {/* with his first word, and not before he has opened his mouth */}
      <div key={say} className={said ? "" : "rise"} style={{ animationDelay: `${from}ms` }}>
        {/* on a short phone a long question has the room, and says enough by itself */}
        {under && !(tall < 640 && (set?.lines ?? 0) > 3) ? <p className="hq-under">{under}</p> : null}
      </div>
    </div>
  );
}

/** What they said, when it was not enough: all there is of it, to hear. */
function Last({ url, seconds, bars }: { url: string; seconds: number; bars: readonly number[] }) {
  const sound = useRecording(url, seconds);
  return <div className="hq-last rise" data-plays=""><Player sound={sound} name="what you said" bars={bars} /></div>;
}
export { SLOTS };
