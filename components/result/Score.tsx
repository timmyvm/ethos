"use client";

/**
 * The score.
 *
 * He is reading their recording when they get here. The line is the one they have
 * just made and he is on the end of it, where the recorder left him, and their words
 * are still over him, where the wait had them. He goes through it once, first word to
 * last, and every um is caught as he gets to it, in the sentence and on the line,
 * in silence, because a slip never has a sound. This is the one place they are counted
 * out. Then the words lift away and it is what it came to: the stars, caught over his
 * paws one at a time, each on its own note and saying what it was for; then the score,
 * what it is held against once it has stopped, and what was counted. Where there is no
 * score the stars are the big thing. A tap brings all of it at once, and the way on comes last.
 *
 * With the way on everything is there and at rest (`data-done`), whatever became of the show
 * that brought it: on a phone that is busy, or being filmed, a piece can stay at the first
 * frame of its arrival, which is nothing at all. scripts/check-score.mjs holds it.
 *
 * And then it can be heard. A finger on an um plays that um; the key with how many there
 * were plays every one of them, one after another, while he counts them; anywhere else
 * on the line plays from there (TakeLine.tsx). A star that is pressed says what it is for.
 *
 * After words the support line came up for (`plain`) there is no show: the score is
 * there, and what it is.
 *
 * What it says for every kind of recording is lib/score-view.ts, and when is
 * lib/score-show.ts.
 */

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { art } from "@/components/press/art";
import { useShow } from "@/components/press/beats";
import { comeFrom, titleWas } from "@/components/press/carry";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { SLOTS } from "@/components/press/Line";
import { Reel } from "@/components/press/Reel";
import { still } from "@/components/press/still";
import { TheirWords, type Spoken } from "@/components/rep/TheirWords";
import type { TakeAudio } from "@/components/TakeAudio";
import { TapTick } from "@/components/ui/TapTick";
import { clock } from "@/lib/glance";
import { preloadHaptics } from "@/lib/haptics";
import { hapticsForCues } from "@/lib/haptic-cues";
import { HIS_FEET } from "@/lib/result-line";
import { roomForNumbers, type UmClip } from "@/lib/result-ums";
import { LOOK_UP_MS, READ_MS, WORDS_GO_MS, lateCues, scoreShow } from "@/lib/score-show";
import type { Fact, ScoreView } from "@/lib/score-view";
import type { GlanceWin } from "@/lib/sound-recipes";
import { curly } from "@/lib/typeset";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";
import { INK } from "./ink";
import { TakeLine } from "./TakeLine";
import { UmsKey } from "./UmsKey";
import { useRoom } from "./use-room";
import type { Ums } from "./use-ums";

/** where a star comes from: over his left paw, over his head, over his right paw, as parts of his own size */
const FROM: readonly [number, number][] = [[0.1, 0.14], [0.46, -0.16], [0.74, 0.02]];
const Rays = () => <span className="burst" aria-hidden="true"><svg viewBox="0 0 100 100">{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M50 6v9" stroke="currentColor" strokeWidth="6" strokeLinecap="round" transform={`rotate(${a + 30} 50 50)`} />)}</svg></span>;
/** how long the line under the stars says what the one that was pressed is for */
const SAYS_MS = 2600;

/** how wide a seat is where the stars stand over a score: one that is going to a bigger seat is no bigger in his paws */
const SEAT_PX = 46;
/** A star is caught over his paws, full size, and then goes to its seat. One that a tap brought is in its seat already, and so is every one of them once the page is `done`. */
function Star({ i, him, quick, done }: { i: number; him: RefObject<HTMLDivElement | null>; quick: boolean; done: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const seat = el.current?.getBoundingClientRect();
    const his = him.current?.getBoundingClientRect();
    if (!el.current || !seat || !his || quick || done || still()) return;
    /* a phone may be drawn smaller than it is laid out */
    const k = seat.width / (el.current.offsetWidth || 1) || 1;
    const x = (his.left + his.width * FROM[i][0] - seat.left - seat.width / 2) / k;
    const y = (his.top + his.height * FROM[i][1] - seat.top - seat.height / 2) / k;
    const there = `translate(${x}px, ${y}px)`, big = (by: number) => `scale(${by * Math.min(1, SEAT_PX / (el.current!.offsetWidth || SEAT_PX))})`;
    const go = el.current.animate(
      [{ transform: `${there} ${big(0.8)}` }, { transform: `${there} ${big(1.9)}`, offset: 0.12 }, { transform: `${there} ${big(1.6)}`, offset: 0.24 }, { transform: `${there} ${big(1.6)}`, offset: 0.42, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }, { transform: "none" }],
      { duration: 860, fill: "backwards" },
    );
    return () => go.cancel();
  }, [i, him, quick, done]);
  return <span ref={el} className={quick ? "lit land" : "lit"} data-star={i + 1}><Rays />{art.star}</span>;
}

export function Score({ view, bars, places, quiets, clips, take, ums, said, gold, seconds, reads, plain = false, win, pose, name, busy = false, go, under }: {
  view: ScoreView;
  /** the line they made, the place of each um on it in the order they were said, and where they went quiet */
  bars: readonly number[];
  places: readonly number[];
  quiets: ReadonlyMap<number, string>;
  clips: readonly UmClip[];
  take: TakeAudio;
  /** the ones that can be heard, one or all of them (./use-ums.ts) */
  ums: Ums;
  /** what they said, for him to go through */
  said: Spoken;
  /** how much of the line is the minute they reached: it is still gold while he goes through it */
  gold?: number;
  seconds: number;
  /** he goes through it first: not on one with too little in it to go through */
  reads: boolean;
  plain?: boolean;
  /** what the score lands on beyond the stars, as far as it is known: a best is read after the recording is stored */
  win: GlanceWin;
  /** how he stands once it is all there */
  pose: DemosPose;
  /** what was practised, for somebody who cannot see where they are */
  name: string;
  /** the next screen is on its way */
  busy?: boolean;
  go: { label: string; onClick: () => void };
  /** what stands under it (./Under.tsx) */
  under: ReactNode;
}) {
  const page = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const him = useRef<HTMLDivElement>(null);
  const demos = useRef<DemosHandle>(null);
  const words = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const [wide, setWide] = useState(361);
  /* with no score, or nothing made of it, there is more room for him, and nothing else to look at */
  useRoom(stage, words, row, { most: plain || view.big.kind !== "score" ? 250 : 176 });
  useLayoutEffect(() => { setWide(row.current?.offsetWidth || 361); comeFrom("line", row.current); comeFrom("him", (him.current?.querySelector(".demos") as HTMLElement | null) ?? null); }, []);
  useEffect(() => { head.current?.focus({ preventScroll: true }); preloadHaptics(["starLand", "threeStars", "ding", "newBest", "bossBeaten", "roundWon"]); }, []);

  const [over] = useState(titleWas);

  /* once through it */
  const [pass] = useState(() => reads && !still());
  /* the last of a row is always the way on, and this one has none, so its end is there twice */
  const [readAt] = useState(() => (pass ? [...places.map((s) => Math.round(((s + 1) / SLOTS) * READ_MS)).sort((a, b) => a - b), WORDS_GO_MS, READ_MS + LOOK_UP_MS, READ_MS + LOOK_UP_MS] : null));
  const read = useShow(readAt);
  const done = !pass || read.hurried || read.n > places.length + 1;
  const them = done ? places.length : Math.min(read.n, places.length);

  /* and then what it came to: its times are fixed as it starts, from what is known by then */
  const digits = view.big.kind === "score" ? String(view.big.value).length : 0;
  const [show, setShow] = useState(() => (pass ? null : scoreShow(win, digits)));
  if (done && !show) setShow(scoreShow(win, digits));
  const { n, hurried } = useShow(show ? (read.hurried || plain ? show.beats.map((_, i) => (i === show.beats.length - 1 ? 340 : 0)) : show.beats) : null);
  const quick = plain || hurried || read.hurried;
  const starsIn = show?.at.stars.length ?? 0;
  const at = starsIn + (show?.at.three == null ? 0 : 1);
  const [numberIn, underIn, factsIn, ready] = [n > at, n > at + 1, n > at + 2, n > at + 3];
  const comes = (is: boolean, how: string) => (is && !quick ? how : "");
  /* Once the way on is up all of it is there, at its end, by css and with nothing moving it (app/globals.css `[data-done]`); what a script set moving is put down where it was going. */
  useLayoutEffect(() => {
    if (!ready) return;
    for (const a of page.current?.getAnimations?.({ subtree: true }) ?? []) {
      const on = (a.effect as KeyframeEffect | null)?.target;
      /* he goes on breathing */
      if (a.effect?.getComputedTiming().iterations !== Infinity && !(on instanceof Element && on.parentElement?.closest(".demos"))) a.cancel();
    }
  }, [ready]);
  /* what stands there as the counts come is what stays: the recordings before this one may only be read after that, and nothing on the page is swapped for something else */
  const [says, setSays] = useState<Pick<ScoreView, "better" | "fact"> | null>(null);
  if (factsIn && !says) setSays({ better: view.better, fact: view.fact });
  const { better, fact } = says ?? view;
  const cues = show ? lateCues(show, win, quick) : null;
  useSoundCues(cues);
  useHapticCues(cues ? hapticsForCues(cues) : null);

  /* a star that is pressed says what it is for, and then the line says its own thing again */
  const [asked, setAsked] = useState<{ i: number; n: number } | null>(null);
  useEffect(() => { if (!asked) return; const id = window.setTimeout(() => setAsked(null), SAYS_MS); return () => window.clearTimeout(id); }, [asked]);

  /* he counts them as they go by: his thumb goes down on each, once he has the counter in his paw */
  const { run } = ums;
  const [last, setLast] = useState(0);
  if (run !== null && run !== last) setLast(run);
  useEffect(() => {
    if (run === null) return;
    const id = window.setTimeout(() => demos.current?.beat("click"), run === 1 ? 300 : 0);
    return () => window.clearTimeout(id);
  }, [run]);

  const pins = useMemo(() => (roomForNumbers(places, wide) ? new Map(places.map((p) => [p, 0] as const)) : false), [places, wide]);
  const goal = asked ? { text: view.goals[asked.i], met: asked.i < view.stars } : factsIn || !starsIn ? view.rest : n ? { text: view.goals[Math.min(n, starsIn) - 1], met: true } : null;
  const { big } = view;
  const counts = run !== null;
  return (
    <>
      {/* `--q` is a hundredth of the height, as cqh is, less the strips at the top and the foot of the phone where its text is turned up (app/globals.css) */}
      <div ref={page} data-glance="" data-done={ready ? "" : undefined} className="score" style={{ paddingTop: TOP }}>
        <h1 ref={head} tabIndex={-1} className="sr-only">{name}</h1>
        <p className="sr-only" role="status">{numberIn ? view.told : ""}</p>
        {/* What is over him: the words he is going through, and then what it came to. */}
        <div ref={stage} className="score-stage">
          <div ref={words} className="score-words">
            {view.stars || view.rest ? (
              <div data-star-goals="" style={{ visibility: done ? undefined : "hidden" }}>
                <div className="stars" data-big={big.kind === "stars" ? "" : undefined} role="group" aria-label={`${view.stars} of 3 stars`}>
                  {view.goals.map((what, i) => (
                    <button key={what} type="button" className="star-seat" data-press="" data-star-goal={i < view.stars ? "met" : ""} aria-label={`Star ${i + 1}, ${i < view.stars ? "yours" : "not yet"}. ${what}`} onClick={() => setAsked((was) => ({ i, n: (was?.n ?? 0) + 1 }))}>
                      {art.slot}{i < view.stars && n > i ? <Star i={i} him={him} quick={quick} done={ready} /> : null}<TapTick moment="tap" />
                    </button>
                  ))}
                </div>
                {/* it says one of four things, and has the room of the longest of them from the start: nothing under it moves when it changes */}
                <div className="score-goals">
                  {[view.rest?.text ?? "\u00a0", ...view.goals].map((t, i) => <p key={i} className="score-goal" aria-hidden="true" style={{ visibility: "hidden" }}><Parts of={t} /></p>)}
                  <p key={asked ? `asked${asked.n}` : goal?.met ? "met" : "next"} className={`score-goal ${asked ? "rise" : comes(!!goal && !goal.met, "rise")}`} data-asked={asked ? "" : undefined} data-met={goal?.met ? "" : undefined}><Parts of={goal?.text ?? "\u00a0"} /></p>
                </div>
              </div>
            ) : null}
            <div key={numberIn ? "in" : "out"} data-glance-score="" className={comes(numberIn, "land")} style={{ transformOrigin: "0 50%", visibility: numberIn ? undefined : "hidden" }}>
              {big.kind === "none"
                ? <p className="score-title">{big.title}</p>
                : big.kind === "score" ? <p aria-hidden="true" className="huge" data-long={digits > 3 ? "" : undefined}>{plain ? big.value : <Reel to={big.value} />}</p> : null}
              {/* never read before the score it is about */}
              <div key={underIn ? "said" : "rolling"} className={comes(underIn && digits > 0, view.tone === "won" ? "land" : "rise")} style={{ visibility: underIn ? undefined : "hidden", transformOrigin: "0 0" }}>
                {view.under ? <p className="score-under" data-tone={view.tone ?? undefined}><Parts of={curly(view.under)} /></p> : null}
                {view.more ? <p className="score-more" data-glance-more=""><Parts of={curly(view.more)} /></p> : null}
              </div>
            </div>
          </div>
          {done ? null : (
            <div className="once-more" data-gone={read.n > places.length ? "" : undefined} aria-hidden="true">
              <p className="topic" data-size="m">{over}</p>
              <TheirWords said={said} caught={them} pass={{ ms: READ_MS, seconds }} />
            </div>
          )}
          <div ref={him} className="score-him"><Demos ref={demos} bare={plain} pose={!done ? "listen" : counts ? "count" : factsIn || !starsIn ? pose : "celebrate"} count={last} size="var(--him)" /></div>
        </div>
        <div style={{ position: "relative" }}>
          <TakeLine ref={row} take={take} ums={ums} clips={clips} places={places} seconds={seconds} bars={bars} hues={done ? quiets : undefined} pins={pins} hang={HIS_FEET} shown={them} height="var(--tall-line)" gold={!done ? gold : view.tone === "won" && underIn ? SLOTS : 0} tone={done ? "var(--voice-2)" : undefined} className={view.tone === "won" ? "gilds" : ""} label={`Your recording, ${clock(seconds)}`} ready={done && !plain} />
          {done ? null : <span className="reads" aria-hidden="true" style={{ "--ms": `${READ_MS}ms` } as CSSProperties} />}
        </div>
        <div className="score-facts" data-none={!done || fact || better || view.ums ? undefined : ""}>
          {!done ? <p className="tip rise" style={{ textWrap: "balance", "--i": 4 } as CSSProperties}>Try it once more, and cut the ums.</p> : (
            <div className={comes(factsIn, "rise")} style={{ visibility: factsIn ? undefined : "hidden" }}>
              {view.ums ? <Counted ums={ums} {...view.ums} plays={take.playable && clips.length > 0} /> : null}
              {better ? <Got better={better} /> : fact ? <One fact={fact} /> : null}
            </div>
          )}
        </div>
      </div>
      <Foot hidden={!done}>{busy ? <Key busy>{go.label}</Key> : <Go after={0} ready={ready} wants={plain || big.kind === "none" ? undefined : "Adding it up"} onClick={go.onClick}>{go.label}</Go>}{under}</Foot>
    </>
  );
}

/** A line that is too long for its place breaks after a comma or a full stop, and inside one of its parts only where that alone is too long: “Your best score yet,” and then “past 660”. */
const Parts = ({ of }: { of: string }) => (of.trim() ? (of.match(/.+?(?:[,.](?= )|$)/g) ?? [of]).map((part, i) => <Fragment key={i}>{i ? " " : null}<span style={{ display: "inline-block" }}>{part.trim()}</span></Fragment>) : of);
/** How many ums, on the key that plays every one of them, and beside it which they were, and the restarts, which the stars count as well. */
function Counted({ ums, n, which, restarts, plays }: { ums: Ums; plays: boolean } & NonNullable<ScoreView["ums"]>) {
  const again = restarts ? <span className="score-again">{restarts}</span> : null;
  if (!n) return <p className="score-fact"><span>Not one um</span><small>{again ?? "None in this recording"}</small></p>;
  return (
    <div className="score-ums">
      {plays ? <UmsKey ums={ums} n={n} /> : <b className="ums-count">{n}</b>}
      <p>{which}{again ? <Fragment>, {again}</Fragment> : null}</p>
    </div>
  );
}
const One = ({ fact }: { fact: Fact }) => <p className="score-fact"><span><b style={{ color: INK[fact.ink] }}>{fact.value}</b> {fact.label}</span><small>{fact.means}</small></p>;
/** The one thing on the page that is praise, so it is only ever something that went up in this one. */
const Got = ({ better }: { better: NonNullable<ScoreView["better"]> }) => <p className="score-fact" data-better=""><span>{better.title}</span><small>{better.line}</small></p>;
