"use client";

/**
 * The table the two of them argue across: everything in a round but the verdict on it.
 *
 *   lean     a claim, as big as it can be said, and two keys. He is behind them with a paw on each
 *   hopped   they have taken one, so he has jumped on the other, and says whose side that puts him on
 *   mic      the keys have gone, the claim is a line, and the microphone is where they were
 *   live     they are talking: he has stepped back to listen, and stands on what they say
 *   thinks   it is his turn, and he goes through it, first word to last
 *   asks     he comes at them, and what he asks is the page
 *   again    too few words, or none: what they said, to hear, and the microphone
 *
 * It is one screen that never leaves. There is one of him on it, one line and one claim, and
 * they go from place to place (moves.tsx): nothing is drawn twice and nothing teleports.
 * Where each of them stands is a share of the room there is (app/globals.css, `.hq`), so a
 * long question on a small phone makes him smaller and never pushes the key.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type Ref, type RefObject } from "react";
import { Reel, useReel } from "@/components/Reel";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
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
import { Fades, Goes, HOP_MS, Resets, Words, hop, lean, letGo, walk } from "./moves";
import { setOn, usePaper, type Paper } from "./use-set";

export type At = "lean" | "hopped" | "mic" | "asks" | "live" | "again" | "thinks";

/** From the press until the keys go: he has landed and has said whose side he is on. */
export const TOOK_MS = 1000;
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
  const { at, side, claim } = p;
  const big = at === "lean" || at === "hopped";
  const [talking, setTalking] = useState(false);
  /** he is on the one they left */
  const on = side === "for" ? "b" : "a";
  const claimed = big || ((at === "mic" || at === "live") && !p.question);

  useEffect(() => {
    if (at !== "hopped") return;
    /* both his feet, and the key under them */
    const off = hapticAt("detent", still() ? 0 : HOP_MS);
    /* he looks at what they took until he is in the air, and then at them */
    const id = window.setTimeout(() => p.him.current?.look(null), HOP_MS * 0.4);
    return () => { off(); window.clearTimeout(id); };
    // Once, as he goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  const foot = big ? "pair" : at === "thinks" ? null : "mic";
  const [was, before] = useLast(foot, PAIR_GOES_MS);
  const key = useRef(p.mic.state);
  if (foot === "mic") key.current = p.mic.state;
  const place = at === "hopped" ? `hopped-${on}` : at;
  const words = useRef<HTMLDivElement>(null);
  const paper = usePaper(words);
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
        ) : p.question ? <Question {...p.question} under={p.under} paper={paper} onTalk={setTalking} /> : (
          <div key={p.title} className="rise">
            <p className="hq-title" aria-hidden="true">{p.title}</p>
            {p.under ? <p className="hq-under">{p.under}</p> : null}
          </div>
        )}</Fades>
      </div>

      <div className="hq" data-at={at} data-on={at === "hopped" ? on : undefined}>
        {at === "live" ? <p className="clock hq-clock rise" data-clock="" data-on="" data-late={p.late ? "" : undefined} role="timer">{clock(p.seconds)}</p> : null}
        {big ? null : at === "again" && p.last ? <Last key={p.last.url} {...p.last} /> : (
          <Goes at={at} className="hq-line">
            <Line ref={p.row} bars={p.voice ?? NOTHING} to={p.stands ?? 0} live={at === "live"} height="100%" label={at === "thinks" ? "What you said" : undefined} />
          </Goes>
        )}
        <Him at={place} pose={at === "thinks" || (at === "again" && p.silent) ? "think" : at === "lean" ? "leaning" : "focused"} talking={talking && (at === "hopped" || at === "asks")} him={p.him} bare={p.bare} row={p.row} lifts={at === "live" || at === "thinks" ? at : at === "again" && p.last ? at : null} bars={at === "again" ? p.last?.bars : at === "thinks" ? p.voice?.slice(0, p.stands) : undefined} />
        {at === "hopped" && side ? <div ref={leaves} className="hq-says"><Bubble told say={takesOther(side).replace("m ", "m\n")} tail={on === "a" ? "left" : "right"} from={still() ? 0 : SAYS_MS} onTalk={setTalking} /></div> : null}
      </div>

      <div className="hq-foot">
        {big || was === "pair" ? <div className="hq-pair" data-out={big ? undefined : ""} data-comes={big && before === "mic" ? "" : undefined} {...watched(p.him)}><Pair tall label="Your side" a="For" b="Against" chosen={side === null ? null : side === "for" ? "a" : "b"} onChoose={(which) => p.onSide(which === "a" ? "for" : "against")} lands={still() ? 0 : HOP_MS} gone={!big} /></div> : null}
        {foot === "mic" || was === "mic" ? (
          <div key="mic" className="hq-mic" data-out={foot === "mic" ? undefined : ""} inert={foot !== "mic" || undefined}>
            <RecordKey keyRef={p.mic.key} stops={p.mic.stops} state={key.current} kind={p.mic.kind} over={p.mic.over} onRecord={p.mic.onRecord} onStop={p.mic.onStop} />
            {key.current === "live" ? <UnderKey name="over" onClick={p.mic.onOver}>Start over</UnderKey> : <UnderKey />}
          </div>
        ) : null}
        {/* whose words the question is in, and which of the two it is: there for as long as the question is, and out of the way of it */}
        {p.question && p.whose ? <p className="hq-whose hq-last-line">{p.whose}</p> : null}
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
const boxOf = ({ w, tall }: Paper) => ({ w: w - 64, h: Math.min(190, tall * 0.224), most: 56, least: 26, leading: LEADING, tidy: 0.95 });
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

/* ------------------------------------------------------------------------ him */
/** the places on the line that are under his feet: at the right end of it, in the middle, and at the end of a player's, which begins after its key */
const UNDER = { live: [36, 42], thinks: [19, 28], again: [32, 40] } as const;
type Lifts = keyof typeof UNDER;

/** Him, wherever he is. On the line he stands on it: what stands up under his feet lifts him. */
function Him({ at, pose, talking, him, bare, row, lifts, bars }: { at: string; pose: DemosPose; talking: boolean; him: Ref<DemosHandle>; bare?: boolean; row: RefObject<HTMLDivElement | null>; lifts: Lifts | null; /** the line, where the mic is not writing it */ bars?: readonly number[] }) {
  const body = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const look = () => {
      let most = 0;
      if (lifts) for (let i = UNDER[lifts][0]; i <= UNDER[lifts][1]; i++) {
        const bar = lifts === "live" ? (row.current?.children[i] as HTMLElement | undefined) : undefined;
        most = Math.max(most, bar?.dataset.up !== undefined ? Number(bar.style.getPropertyValue("--h")) || 0 : bars?.[i] ?? 0);
      }
      el.style.setProperty("--lift", most.toFixed(3));
    };
    look();
    if (lifts !== "live") return;
    /* the mic writes the line straight to the page, so it is read from there */
    const id = window.setInterval(look, 90);
    return () => window.clearInterval(id);
  }, [lifts, row, bars]);
  return (
    <Goes at={at} className="hq-him" how={(el, from, was) => (at === "lean" ? lean : was === "lean" && at.startsWith("hopped") ? hop : walk)(el, from)}>
      <span ref={body} className="hq-body"><Demos ref={him} pose={pose} size="100%" talking={talking} bare={bare} /></span>
    </Goes>
  );
}

/** What they said, when it was not enough: all there is of it, to hear. */
function Last({ url, seconds, bars }: { url: string; seconds: number; bars: readonly number[] }) {
  const sound = useRecording(url, seconds);
  return <div className="hq-last rise"><Player sound={sound} name="what you said" bars={bars} /></div>;
}
export { SLOTS };
