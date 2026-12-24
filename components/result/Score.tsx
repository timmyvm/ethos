"use client";

/**
 * The score.
 *
 * He is reading their recording when they get here. The line is the one they have
 * just made and he is on the end of it, where the recorder left him, and their words
 * are still over him, where the wait had them. He goes through it once, first word to
 * last, and every filler is caught as he gets to it, in the sentence and on the line,
 * in silence, because a slip never has a sound. This is the one place they are counted
 * out. Then the words lift away and it is what it came to: the stars, caught over his
 * paws one at a time, each on its own note and saying what it was for; then the number,
 * what it is held against once it has stopped, and what was counted. A tap brings all
 * of it at once, and the way on comes last.
 *
 * After words the support line came up for (`plain`) there is no show: the number is
 * there, and what it is.
 *
 * What it says for every kind of recording is lib/score-view.ts, and when is
 * lib/score-show.ts.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { art } from "@/components/press/art";
import { useShow } from "@/components/press/beats";
import { comeFrom, titleWas } from "@/components/press/carry";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Line, SLOTS } from "@/components/press/Line";
import { Reel } from "@/components/press/Reel";
import { still } from "@/components/press/still";
import { TheirWords, type Spoken } from "@/components/rep/TheirWords";
import { clock } from "@/lib/glance";
import { preloadHaptics } from "@/lib/haptics";
import { HIS_FEET, numbered } from "@/lib/result-line";
import { LOOK_UP_MS, READ_MS, WORDS_GO_MS, lateCues, scoreShow } from "@/lib/score-show";
import type { GlanceWin } from "@/lib/sound-recipes";
import type { ScoreView } from "@/lib/score-view";
import { curly } from "@/lib/typeset";
import { INK } from "./ink";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";
import { hapticsForCues } from "@/lib/haptic-cues";

/** where a star comes from: over his left paw, over his head, over his right paw, as parts of his own size */
const FROM: readonly [number, number][] = [[0.1, 0.14], [0.46, -0.16], [0.74, 0.02]];
const Rays = () => <span className="burst" aria-hidden="true"><svg viewBox="0 0 100 100">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M50 6v9" stroke="currentColor" strokeWidth="6" strokeLinecap="round" transform={`rotate(${a + 30} 50 50)`} />)}</svg></span>;

/** A star is caught over his paws, full size, and then goes to its seat. One that a tap brought is in its seat already. */
function Star({ i, him, quick }: { i: number; him: RefObject<HTMLDivElement | null>; quick: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const seat = el.current?.getBoundingClientRect();
    const his = him.current?.getBoundingClientRect();
    if (!el.current || !seat || !his || quick || still()) return;
    /* a phone may be drawn smaller than it is laid out */
    const k = seat.width / (el.current.offsetWidth || 1) || 1;
    const x = (his.left + his.width * FROM[i][0] - seat.left - seat.width / 2) / k;
    const y = (his.top + his.height * FROM[i][1] - seat.top - seat.height / 2) / k;
    const there = `translate(${x}px, ${y}px)`;
    const go = el.current.animate(
      [{ transform: `${there} scale(0.8)` }, { transform: `${there} scale(1.9)`, offset: 0.12 }, { transform: `${there} scale(1.6)`, offset: 0.24 }, { transform: `${there} scale(1.6)`, offset: 0.42, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }, { transform: "none" }],
      { duration: 860, fill: "backwards" },
    );
    return () => go.cancel();
  }, [i, him, quick]);
  return <span ref={el} className={quick ? "lit land" : "lit"} data-star={i + 1}><Rays />{art.star}</span>;
}

export function Score({ view, bars, ums, said, gold, seconds, reads, plain = false, win, pose, name, door = null, busy = false, go, under }: {
  view: ScoreView;
  /** the line they made, and the place of each filler on it, in the order they were said */
  bars: readonly number[];
  ums: readonly number[];
  /** what they said, for him to go through */
  said: Spoken;
  /** how much of the line is the minute they reached: it is still gold while he goes through it */
  gold?: number;
  seconds: number;
  /** he goes through it first: not on one with too little in it to go through */
  reads: boolean;
  plain?: boolean;
  /** what the number lands on beyond the stars, as far as it is known: a best is read after the recording is stored */
  win: GlanceWin;
  /** how he stands once it is all there */
  pose: DemosPose;
  /** what was practised, for somebody who cannot see where they are */
  name: string;
  /** one more thing that can be opened from here: what Premium does about a day whose scores are used */
  door?: ReactNode;
  /** the next screen is on its way */
  busy?: boolean;
  go: { label: string; onClick: () => void };
  /** the quiet one under it */
  under: ReactNode;
}) {
  const him = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { comeFrom("line", row.current); comeFrom("him", (him.current?.querySelector(".demos") as HTMLElement | null) ?? null); }, []);
  useEffect(() => { head.current?.focus({ preventScroll: true }); preloadHaptics(["starLand", "threeStars", "ding", "newBest", "bossBeaten", "roundWon"]); }, []);

  const [over] = useState(titleWas);

  /* once through it */
  const [pass] = useState(() => reads && !still());
  /* the last of a row is always the way on, and this one has none, so its end is there twice */
  const [readAt] = useState(() => (pass ? [...ums.map((s) => Math.round(((s + 1) / SLOTS) * READ_MS)).sort((a, b) => a - b), WORDS_GO_MS, READ_MS + LOOK_UP_MS, READ_MS + LOOK_UP_MS] : null));
  const read = useShow(readAt);
  const done = !pass || read.hurried || read.n > ums.length + 1;
  const them = done ? ums.length : Math.min(read.n, ums.length);

  /* and then what it came to: its times are fixed as it starts, from what is known by then */
  const digits = view.big.kind === "none" ? 0 : String(view.big.value).length;
  const [show, setShow] = useState(() => (pass ? null : scoreShow(win, digits)));
  if (done && !show) setShow(scoreShow(win, digits));
  const { n, hurried } = useShow(show ? (read.hurried || plain ? show.beats.map((_, i) => (i === show.beats.length - 1 ? 340 : 0)) : show.beats) : null);
  const quick = plain || hurried || read.hurried;
  const starsIn = show?.at.stars.length ?? 0;
  const at = starsIn + (show?.at.three == null ? 0 : 1);
  const [numberIn, underIn, factsIn, ready] = [n > at, n > at + 1, n > at + 2, n > at + 3];
  const cues = show ? lateCues(show, win, quick) : null;
  useSoundCues(cues);
  useHapticCues(cues ? hapticsForCues(cues) : null);

  const line = useMemo(() => ums.slice(0, them), [ums, them]);
  const pins = useMemo(() => numbered(ums, them), [ums, them]);
  const caption = factsIn || !starsIn ? view.rest : n ? { text: view.goals[Math.min(n, starsIn) - 1], met: true } : null;
  const words = view.big.kind === "words";
  return (
    <>
      {/* `--q` is a hundredth of the height, as cqh is, less the strips at the top and the foot of the phone where its text is turned up (app/globals.css) */}
      <div data-glance="" className="flex flex-1 flex-col" style={{ padding: `${TOP} var(--gutter) 0`, minHeight: 0 }}>
        <h1 ref={head} tabIndex={-1} className="sr-only">{name}</h1>
        <p className="sr-only" role="status">{numberIn ? view.told : ""}</p>
        {/* What is over him: the words he is going through, and then what it came to. */}
        <div className="relative flex flex-col" style={{ flex: "1 0 auto" }}>
          {view.stars || view.rest ? (
            <div data-star-goals="" style={{ visibility: done ? undefined : "hidden" }}>
              <div className="stars" role="img" aria-label={`${view.stars} of 3 stars`} style={{ marginTop: "min(14px, var(--q) * 1.4)" }}>
                {view.goals.map((goal, i) => <span key={goal} data-star-goal={i < view.stars ? "met" : ""}>{art.slot}{i < view.stars && n > i ? <Star i={i} him={him} quick={quick} /> : null}</span>)}
              </div>
              <p key={caption?.met ? "met" : "next"} className={`score-goal ${caption && !caption.met ? "rise" : ""}`} data-met={caption?.met ? "" : undefined}>{caption?.text ?? "\u00a0"}</p>
            </div>
          ) : null}
          <div key={numberIn ? "in" : "out"} data-glance-score="" className={numberIn && !quick ? "land" : ""} style={{ transformOrigin: "0 50%", marginTop: "min(18px, var(--q) * 1.9)", visibility: numberIn ? undefined : "hidden" }}>
            {view.big.kind === "none"
              ? <p className="topic" style={{ marginBottom: 6 }}>{view.big.title}</p>
              : <p aria-hidden="true" className="huge" style={{ "--big": digits > 3 ? "min(120px, var(--q) * 15, 31cqw)" : view.more || door ? "min(118px, var(--q) * 14.4, 31cqw)" : "min(158px, var(--q) * 19.5, 41cqw)", color: words ? "var(--ink)" : "var(--go)", "--hue-ink": words ? "var(--ink)" : undefined } as CSSProperties}>{plain ? view.big.value : <Reel to={view.big.value} />}</p>}
            {/* never read before the number it is about */}
            <div key={underIn ? "said" : "rolling"} className={underIn && digits && !quick ? (view.won ? "land" : "rise") : ""} style={{ visibility: underIn ? undefined : "hidden", transformOrigin: "0 0" }}>
              <p className={view.won ? "score-under won" : "score-under"} data-up={view.up ? "" : undefined}>{curly(view.under)}</p>
              {view.more ? <p className="score-more" data-glance-more="">{curly(view.more)}</p> : null}
              {door}
            </div>
          </div>
          {done ? null : (
            <div className="once-more" data-gone={read.n > ums.length ? "" : undefined} aria-hidden="true">
              <p className="topic" data-size="m">{over}</p>
              <TheirWords said={said} caught={them} pass={{ ms: READ_MS, seconds }} />
            </div>
          )}
        </div>
        <div ref={him} className="perch"><Demos pose={!done ? "listen" : factsIn || !starsIn ? pose : "celebrate"} size="min(138px, var(--q) * 17)" /></div>
        <div style={{ position: "relative" }}>
          <Line ref={row} bars={bars} ums={line} counted={pins} hang={HIS_FEET} height="min(96px, var(--q) * 11)" gold={!done ? gold : view.won && underIn ? SLOTS : 0} className={view.won ? "gilds" : ""} tone={done ? "var(--go-edge)" : undefined} label={`Your recording, ${clock(seconds)}`} />
          {done ? null : <span className="reads" aria-hidden="true" style={{ "--ms": `${READ_MS}ms` } as CSSProperties} />}
        </div>
        <div className="ends" aria-hidden="true"><span>0:00</span><span>{clock(seconds)}</span></div>
        <div className="flex" style={{ minHeight: "min(62px, var(--q) * 8)", margin: "min(14px, var(--q) * 1.6) 0 4px" }}>
          {done ? (
            <div className={`flex flex-1 ${factsIn && !quick ? "rise" : ""}`} style={{ visibility: factsIn ? undefined : "hidden" }}>
              {view.facts.map((f) => <p key={f.label} className="fact"><b style={{ color: INK[f.ink] }}>{f.value}</b>{f.label}</p>)}
            </div>
          ) : <p className="tip" style={{ textWrap: "balance" }}>Once more, for the ums.</p>}
        </div>
      </div>
      <Foot hidden={!done}>{busy ? <Key busy>{go.label}</Key> : <Go after={0} ready={ready} onClick={go.onClick}>{go.label}</Go>}{under}</Foot>
    </>
  );
}
