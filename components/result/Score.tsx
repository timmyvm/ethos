"use client";

/**
 * The score.
 *
 * It stands in a booth (DESIGN.md, section 5): one ink panel with the stars in its corner, a dial
 * of ticks with the score in the middle of it, and across its foot the line they have just made.
 * Under the booth is what the score is held against, and then what was counted, each held in its
 * own skill's colour: the ums first and widest, with which they were and the key that plays every
 * one of them; how fast they talked, and the clean pauses; and one thing more. Each number once.
 *
 * The booth is the recorder's own (components/rep/Room.tsx `Booth`): its fill comes up from where
 * the wait's stood, so from Talk to the score they are in one room. Their recording is being read
 * when they get here: their words are in the booth, over the line, and the booth has the page. It
 * is gone through once, first word to last, and every um is caught as it is reached, in the
 * sentence and on the line, in silence, because a slip never has a sound. This is the one place
 * they are counted out. Then the words lift away, the booth's foot comes up to leave what was
 * counted its room, and it is what it came to:
 * the stars, landing in their seats one at a time, each on its own note and saying what it was
 * for; then the score, and the dial's ticks light as it rolls; what it is held against once it has
 * stopped; and what was counted. Where there is no score the stars are the big thing, in the middle
 * of a dial with nothing lit. Where nothing is scored at all the words say so over the booth, and
 * the booth is the wait's, stopped: how long they talked, and the line. A tap brings all of it at
 * once, and the way on comes last.
 *
 * He is not here. It is an instrument, and what there is to be glad of is on it: past their best the
 * ticks are gold, as far as the score goes past it. He has the page of the day's stripe.
 *
 * With the way on everything is there and at rest (`data-done`), whatever became of the show
 * that brought it: on a phone that is busy, or being filmed, a piece can stay at the first
 * frame of its arrival, which is nothing at all. scripts/check-score.mjs holds it.
 *
 * And then it can be heard. A finger on an um plays that um; the key beside how many there
 * were plays every one of them, one after another, and that figure counts them as they go by;
 * anywhere else on the line plays from there (TakeLine.tsx). A star that is pressed says what
 * it is for.
 *
 * After words the support line came up for (`plain`) there is no show: the score is
 * there, and what it is. Nothing is lit.
 *
 * What it says for every kind of recording is lib/score-view.ts, and when is
 * lib/score-show.ts. How it looks is app/look/result.css.
 */

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { art } from "@/components/press/art";
import { useShow } from "@/components/press/beats";
import { comeFrom, titleWas, wordsGoUnder } from "@/components/press/carry";
import { Foot, Go, TOP } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { SLOTS } from "@/components/press/Line";
import { Reel } from "@/components/press/Reel";
import { still } from "@/components/press/still";
import { Booth } from "@/components/rep/Room";
import { TheirWords, type Spoken } from "@/components/rep/TheirWords";
import type { TakeAudio } from "@/components/TakeAudio";
import { Dial } from "@/components/ui/Dial";
import { TapTick } from "@/components/ui/TapTick";
import { clock } from "@/lib/glance";
import { preloadHaptics } from "@/lib/haptics";
import { SKILLS, skillOf } from "@/lib/life";
import { hapticsForCues } from "@/lib/haptic-cues";
import { roomForNumbers, type UmClip } from "@/lib/result-ums";
import { LOOK_UP_MS, READ_MS, WORDS_GO_MS, lateCues, scoreShow } from "@/lib/score-show";
import type { Fact, Held, ScoreView } from "@/lib/score-view";
import type { GlanceWin } from "@/lib/sound-recipes";
import { curly } from "@/lib/typeset";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { useSoundCues } from "@/lib/use-sound-cues";
import { TakeLine } from "./TakeLine";
import { UmsKey } from "./UmsKey";
import type { Ums } from "./use-ums";

/** how long the line under the stars says what the one that was pressed is for */
const SAYS_MS = 2600;
/** how wide the dial is drawn at its biggest: the page makes it smaller where there is less room (app/look/result.css, `--d`) */
const DIAL = 220;

/** A star lands in its seat. One that a tap brought is in its seat already, and so is every one of them once the page is `done`. */
function Star({ i }: { i: number }) {
  return <span className="lit land" data-star={i + 1}>{art.star}</span>;
}

export function Score({ view, bars, places, quiets, clips, take, ums, said, gold, seconds, reads, plain = false, win, usual = null, best = null, settled = true, name, busy = false, go, under }: {
  view: ScoreView;
  /** the line they made, the place of each um on it in the order they were said, and where they went quiet */
  bars: readonly number[];
  places: readonly number[];
  quiets: ReadonlyMap<number, string>;
  clips: readonly UmClip[];
  take: TakeAudio;
  /** the ones that can be heard, one or all of them (./use-ums.ts) */
  ums: Ums;
  /** what they said, to be gone through */
  said: Spoken;
  /** how much of the line is the minute they reached: it is still gold while it is gone through */
  gold?: number;
  seconds: number;
  /** it is gone through first: not one with too little in it to go through */
  reads: boolean;
  plain?: boolean;
  /** what the score lands on beyond the stars, as far as it is known: a best is read after the recording is stored */
  win: GlanceWin;
  /** what the dial holds the score against: their usual, as a dot, and the best there was before this one, as a gold tick. Null where it is not known, and then it is not drawn. */
  usual?: number | null;
  best?: number | null;
  /** the recordings before this one have been read, or nobody is waiting for them any more: what got better and what the score is held against is known by now, and stays as it is */
  settled?: boolean;
  /** what was practised, for somebody who cannot see where they are */
  name: string;
  /** the next screen is on its way */
  busy?: boolean;
  go: { label: string; onClick: () => void };
  /** what stands under it (./Under.tsx) */
  under: ReactNode;
}) {
  const page = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const [wide, setWide] = useState(337);
  const more = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { setWide(row.current?.offsetWidth || 337); comeFrom("line", row.current); wordsGoUnder(more.current); }, []);
  useEffect(() => { head.current?.focus({ preventScroll: true }); preloadHaptics(["starLand", "threeStars", "ding", "newBest", "bossBeaten", "roundWon"]); }, []);

  const [over] = useState(titleWas);
  /* once through it */
  const [pass] = useState(() => reads && !still());
  /* the last of a row is always the way on, and this one has none, so its end is there twice */
  const [readAt] = useState(() => (pass ? [...places.map((s) => Math.round(((s + 1) / SLOTS) * READ_MS)).sort((a, b) => a - b), WORDS_GO_MS, READ_MS + LOOK_UP_MS, READ_MS + LOOK_UP_MS] : null));
  const read = useShow(readAt);
  const done = !pass || read.hurried || read.n > places.length + 1;
  const them = done ? places.length : Math.min(read.n, places.length);
  /* the words are lifting away: the foot of the booth comes up with them, and by the time the stars land it is where it stays */
  const open = done || read.n > places.length;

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
      if (a.effect?.getComputedTiming().iterations !== Infinity) a.cancel();
    }
  }, [ready]);
  /* What stands there as the counts come is what stays, and nothing on the page is swapped for something else. But it is only settled once the recordings before this one have been read: with less motion the counts are there before that, and the one line of praise and what the score is held against were never seen. */
  const [says, setSays] = useState<Pick<ScoreView, "better" | "apart"> | null>(null);
  if (factsIn && settled && !says) setSays({ better: view.better, apart: view.apart });
  const { better, apart } = says ?? view;
  /* and what the dial holds it against is what was known as the score landed on it */
  const [marks, setMarks] = useState<{ usual: number | null; best: number | null } | null>(null);
  if (numberIn && settled && !marks) setMarks({ usual, best });
  const against = plain || view.big.kind !== "score" ? { usual: null, best: null } : (marks ?? { usual, best });
  const cues = show ? lateCues(show, win, quick) : null;
  useSoundCues(cues);
  useHapticCues(cues ? hapticsForCues(cues) : null);

  /* a star that is pressed says what it is for, and then the line says its own thing again */
  const [asked, setAsked] = useState<{ i: number; n: number } | null>(null);
  useEffect(() => { if (!asked) return; const id = window.setTimeout(() => setAsked(null), SAYS_MS); return () => window.clearTimeout(id); }, [asked]);

  const pins = useMemo(() => (roomForNumbers(places, wide) ? new Map(places.map((p) => [p, 0] as const)) : false), [places, wide]);
  const goal = asked ? { text: view.goals[asked.i], met: asked.i < view.stars } : factsIn || !starsIn ? view.rest : n ? { text: view.goals[Math.min(n, starsIn) - 1], met: true } : null;
  const { big } = view;
  /* with no score the three seats are there whatever is in them: they are what the page is about */
  const starred = !plain && (!!(view.stars || view.rest) || big.kind === "stars");
  const stars = starred ? (
    <div className="stars" data-big={big.kind === "stars" ? "" : undefined} role="group" aria-label={`${view.stars} of 3 stars`}>
      {view.goals.map((what, i) => (
        <button key={what} type="button" className="star-seat" data-press="" data-star-goal={i < view.stars ? "met" : ""} aria-label={`Star ${i + 1}, ${i < view.stars ? "yours" : "not yet"}. ${what}`} onClick={() => setAsked((was) => ({ i, n: (was?.n ?? 0) + 1 }))}>
          {art.slot}{i < view.stars && n > i ? <Star i={i} /> : null}<TapTick moment="tap" />
        </button>
      ))}
    </div>
  ) : null;
  return (
    <>
      <div ref={page} data-glance="" data-done={ready ? "" : undefined} data-kind={big.kind} data-plain={plain ? "" : undefined} className="score" style={{ paddingTop: TOP }}>
        <h1 ref={head} tabIndex={-1} className="sr-only">{name}</h1>
        <p className="sr-only" role="status">{numberIn ? view.told : ""}</p>
        <div className="score-top" data-star-goals={starred ? "" : undefined}>
          {/* The score in its booth and what is said of it under that are one thing, for whoever asks when each of them came (scripts/check-motion.mjs): it has no box of its own. */}
          <div data-glance-score="" className={`score-all ${comes(numberIn, "land")}`}>
            {big.kind === "none" ? <p key={numberIn ? "in" : "out"} className={`score-title ${comes(numberIn, "land")}`} style={{ transformOrigin: "0 50%", visibility: numberIn ? undefined : "hidden" }}>{big.title}</p> : null}
            {/* The recorder's own booth (components/rep/Room.tsx): its fill sets out from where the wait's stood, round the line they made, and the line rides up in it. So from Talk to the score they are in one room. */}
            <Booth className="score-booth" holds>
              {/* With nothing scored the booth is the wait's own, stopped: how long they talked, in the corner the clock stood in, and the line. The line's own name says it to whoever cannot see it. After words the support line came up for there is the line and nothing else. */}
              {big.kind === "none" ? (seconds >= 1 && !plain ? <p className="clock score-clock" data-on="" aria-hidden="true">{clock(seconds)}</p> : null) : (
                <>
                  {starred ? (
                    <div className="score-head" style={{ visibility: done ? undefined : "hidden" }}>
                      {big.kind === "score" ? stars : null}
                      {/* it says one of four things, and has the room of the longest of them from the start: nothing under it moves when it changes */}
                      <div className="score-goals">
                        {[view.rest?.text ?? "\u00a0", ...view.goals].map((t, i) => <p key={i} className="score-goal" aria-hidden="true" style={{ visibility: "hidden" }}><Parts of={t} /></p>)}
                        <p key={asked ? `asked${asked.n}` : goal?.met ? "met" : "next"} className={`score-goal ${asked ? "rise" : comes(!!goal && !goal.met, "rise")}`} data-asked={asked ? "" : undefined} data-met={goal?.met ? "" : undefined}><Parts of={goal?.text ?? "\u00a0"} /></p>
                      </div>
                    </div>
                  ) : null}
                  {/* The dial: its ticks light up to the score as the number rolls, their usual is the dot outside it and the best there was the gold tick. With no score nothing is lit, and the stars are in the middle of it. */}
                  <div className="score-dial" style={{ visibility: done ? undefined : "hidden" }}>
                    <Dial value={!plain && numberIn && big.kind === "score" ? big.value : null} usual={against.usual} best={against.best} size={DIAL} arrives={numberIn && !quick}>
                      {big.kind === "score" ? (
                        <span key={numberIn ? "in" : "out"} aria-hidden="true" className={`score-num ${comes(numberIn, "land")}`} style={{ visibility: numberIn ? undefined : "hidden" }}>
                          <b className="huge" data-long={digits > 3 ? "" : undefined}>{plain ? big.value : <Reel to={big.value} />}</b>
                          {/* the word stands by it (COPY-RULES.md), and what it is out of, where the plate has room for that; after words like those the line under the booth says what it is, and nothing else does */}
                          {plain ? null : <span className="cap score-of"><span>score</span><span>, out of 1000</span></span>}
                        </span>
                      ) : stars}
                    </Dial>
                  </div>
                </>
              )}
              {/* What is gone through: their words, where the stars and the dial will be, and then what it came to. */}
              {done ? null : (
                <div ref={more} className="once-more" data-gone={read.n > places.length ? "" : undefined} aria-hidden="true">
                  <p className="topic" data-size="m">{over}</p>
                  <TheirWords said={said} caught={them} pass={{ ms: READ_MS, seconds }} />
                </div>
              )}
              <div className="score-line">
                <TakeLine ref={row} take={take} ums={ums} clips={clips} places={places} seconds={seconds} bars={bars} hues={done ? quiets : undefined} pins={pins} shown={them} height="var(--tall-line)" gold={!done ? gold : view.tone === "won" && underIn ? SLOTS : 0} tone="var(--voice)" className={view.tone === "won" ? "gilds" : ""} label={`Your recording, ${clock(seconds)}`} ready={done && !plain} />
                {done ? null : <span className="reads" aria-hidden="true" style={{ "--ms": `${READ_MS}ms` } as CSSProperties} />}
              </div>
            </Booth>
            {/* never read before the score it is about */}
            <div key={underIn ? "said" : "rolling"} className={`score-says ${comes(underIn && digits > 0, view.tone === "won" ? "land" : "rise")}`} style={{ visibility: underIn ? undefined : "hidden", transformOrigin: "0 0" }}>
              {view.under ? <p className="score-under" data-tone={view.tone ?? undefined}><Parts of={curly(view.under)} /></p> : null}
              {view.more ? <p className="score-more" data-glance-more=""><Parts of={curly(view.more)} /></p> : null}
            </div>
            {/* what is said while it is gone through, where the line under the score will be */}
            {!done ? <p className="tip rise score-first" style={{ textWrap: "balance", "--i": 4 } as CSSProperties}>Counting the ums</p> : null}
          </div>
        </div>
        {/* While it is gone through the booth has the page, as the wait's words had. Then its foot comes up and what was counted has its room under it (`data-open`): the room is there before anything is in it, so nothing moves when the counts come. On a computer that room is beside the booth all along, and what is counted is there by its name until its figure is (`data-counted`, app/look/result.css). */}
        <div className="score-facts" data-none={!done || view.cards.length ? undefined : ""} data-open={open ? "" : undefined} data-counted={factsIn ? "" : undefined}>
          <div>
            <div className={comes(factsIn, "rise")} style={{ visibility: factsIn ? undefined : "hidden" }}>
              {/* What was counted, held: each in the tint of its own skill, the same colour as everywhere (lib/score-view.ts). What the two under the ums mean is said where there is nothing under them. */}
              {view.ums ? (
                <div className="score-panes bento">
                  <Counted ums={ums} {...view.ums} restarts={apart?.ink === "amber" ? null : view.ums.restarts} plays={take.playable && clips.length > 0} />
                  {view.cards.map((c) => <Count key={c.name} {...c} means={better || apart ? null : c.means} />)}
                </div>
              ) : null}
              {better ? <Got better={better} /> : apart ? <One fact={apart} /> : null}
            </div>
          </div>
        </div>
      </div>
      <Foot hidden={!done}>{busy ? <Key busy>{go.label}</Key> : <Go after={0} ready={ready} wants={plain || big.kind === "none" ? undefined : "Adding it up"} onClick={go.onClick}>{go.label}</Go>}{under}</Foot>
    </>
  );
}

/** A line that is too long for its place breaks after a comma or a full stop, and inside one of its parts only where that alone is too long: “Your best score yet,” and then “past 660”. */
const Parts = ({ of }: { of: string }) => (of.trim() ? (of.match(/.+?(?:[,.](?= )|$)/g) ?? [of]).map((part, i) => <Fragment key={i}>{i ? " " : null}<span style={{ display: "inline-block" }}>{part.trim()}</span></Fragment>) : of);
/** The figures in a line of words, each set as a figure: "after a full sentence, 1.8 to 2.9 a minute". */
const Figures = ({ of }: { of: string }) => of.split(/(\d+(?:\.\d+)?%?)/).map((part, i) => (i % 2 ? <b key={i} className="fig" data-size="s">{part}</b> : part));
/** How many ums, which they were, and the restarts, which the stars count as well: the widest pane, because it is the one that can be heard. The key plays every one of them, and while they go by the figure says how many have. Where there was none that is what it says. */
function Counted({ ums, n, which, restarts, plays }: { ums: Ums; plays: boolean } & NonNullable<ScoreView["ums"]>) {
  const again = restarts ? <span className="score-again">{restarts}</span> : null;
  return (
    <div className="score-ums pane" data-hue="pink">
      <span className="cap">{skillOf("fillers").name}</span>
      {n ? <><b className="fig" data-size="m">{ums.run ?? n}</b><p>{which}{again ? <Fragment>, {again}</Fragment> : null}</p></> : <><b className="score-none">Not one um</b>{again ? <p>{again}</p> : null}</>}
      {n && plays ? <UmsKey ums={ums} n={n} mark /> : null}
    </div>
  );
}
/** One of the two beside it: the skill, its figure and what the figure is of, and, where the page has room to say it, what that means. */
const Count = ({ hue, name, value, unit, means }: Omit<Held, "means"> & { means: string | null }) => <div className="pane" data-hue={hue}><span className="cap">{name}</span><b className="fig" data-size="m">{value}</b><p>{unit}</p>{means ? <span className="cap" data-means="">{means}</span> : null}</div>;
/** Nothing went up: what the recording was for, where none of those is about it, in its skill's own colour. No green. */
const One = ({ fact }: { fact: Fact }) => <p className="score-fact pane" data-hue={fact.ink}><span className="cap">{SKILLS.find((k) => k.hue === fact.ink)?.name}</span><span><b className="fig" data-size="m">{fact.value}</b> {fact.label}</span><small>{fact.means}</small></p>;
/** "after a full sentence, 1.8 to 2.9 a minute" (lib/result-better.ts): what stands before the two numbers, what it was, what it is, and what they are of. Null where it is not said that way. */
const wasAndIs = (line: string) => /^(.*?)(\d[\d.]*%?) to (\d[\d.]*%?)(.*)$/.exec(line);
/** The one thing on the page that is praise, so it is only ever something that went up in this one: held in green, with the number it was and the number it is. The words are the ones it always had, in the order they are said. */
function Got({ better }: { better: NonNullable<ScoreView["better"]> }) {
  const two = wasAndIs(better.line);
  /* what is said before the numbers stands at the left by itself, so the comma it ends on is said, straight after its word, and not drawn: a line does not end on one */
  const lead = two ? /^(.*?)(,\s*)$/.exec(two[1]) : null;
  return (
    <p className="score-fact pane" data-hue="good" data-better="" data-two={two ? "" : undefined} data-alone={two && !two[1].trim() ? "" : undefined}>
      <span><Figures of={better.title} /></span>
      {two ? <small>{two[1].trim() ? <i data-lead="">{lead ? <>{lead[1]}<span style={{ clipPath: "inset(100%)" }}>{lead[2]}</span></> : two[1]}</i> : null}<em><b className="fig">{two[2]}</b> to <b className="fig">{two[3]}</b></em>{two[4].trim() ? <i data-unit="">{two[4]}</i> : null}</small> : <small><Figures of={better.line} /></small>}
    </p>
  );
}
