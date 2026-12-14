"use client";

import { lineWords } from "@/lib/your-line";
import { COMEBACK_LINE } from "@/lib/coins";
import { Coin } from "@/components/Coin";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { SwapFrom, SwapTo, Trend } from "@/components/ui/TrendMark";
import { EthosScore } from "@/components/ui/EthosScore";
import { AccuracyCard } from "@/components/AccuracyCard";
import { DemosArt, preloadPose } from "@/components/DemosArt";
import { DimensionList } from "@/components/DimensionList";
import { InteractiveTranscript } from "@/components/InteractiveTranscript";
import { CAPPED_PAST, CAPPED_SHEET } from "@/lib/allowance-copy";
import { DURATION, EASE_OUT, TURN } from "@/lib/motion";
import { turnCross } from "@/lib/turn";
import { glanceCues, PAYOUT_LEAD_MS, type GlanceWin } from "@/lib/sound-recipes";
import { useSoundCues } from "@/lib/use-sound-cues";
import { glanceHaptics } from "@/lib/haptic-cues";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { MomentChip } from "@/components/rep/MomentChip";
import { Says, SAID_AFTER_MS } from "@/components/Says";
import { SpeechBubble } from "@/components/SpeechBubble";
import { StarGoals } from "@/components/StarGoals";
import { Stars } from "@/components/Stars";
import type { TakeAudio } from "@/components/TakeAudio";
import type { TraitId } from "@/content/traits";
import type { AccuracyResult } from "@/lib/accuracy";
import type { CoachOutput } from "@/lib/coach";
import type { ColdTopic } from "@/lib/cold-topics";
import type { Tier1Scores, Tier2Anchors } from "@/lib/index-score";
import { OUTSIDE_CEILING, type GlanceMoment, type GlancePart, type ProofToken, type SheetSection } from "@/lib/glance";
import type { LevelUpPiece } from "@/lib/traits";
import { isTraitKey } from "@/lib/dimension-rows";
import { closeGoals, MIN_WORDS_TO_SCORE, type FillerHit, type RepMetrics, type Word } from "@/lib/metrics";
import { scoreLine, splitTomorrow } from "@/lib/coach-line";
import { prefersReducedMotion } from "@/lib/prefs";
import { TapTick } from "@/components/ui/TapTick";
import { SupportSheet } from "@/components/SupportSheet";
import { needsSupport } from "@/lib/support-line";

/**
 * The label over the coach's `strength`, what the take measurably did
 * well (#484). It read "Kept", which a first-time reader cannot place.
 */
export const WENT_WELL = "What went well";

/**
 * The rows' head (#484): "Every dimension", and "The measured
 * dimensions" when the coach did not run, named the rows with a word a
 * first-time reader has to stop on. They are the take's scores, each out
 * of 100.
 */
export const SCORES_HEAD = "Your scores";

/**
 * Under the head when the coach did not run on a take that could be
 * scored (#484): the rows' old foot ("The coach didn't run this time.
 * These 5 measured rows count for up to 600 of the 1000; ...") went with
 * the foot Timothy struck, and it was the only line that said why the
 * top of the page shows fillers where the Ethos number stands. It names
 * what is missing by the sheet's own head, "Demos's read" ("didn't
 * judge" said Demos chose to skip it, and the house never says judged).
 */
export const NO_INDEX_LINE = "Demos's read is missing, so this one has no Ethos number.";

export interface ResultView {
  transcript: string;
  /**
   * Whisper's words with their times (#411), so the transcript knows
   * when each word was said. A stored row without its word list, or a
   * reply from before #411, has none; the transcript then reads the
   * text alone.
   */
  words?: Word[] | null;
  /** The stored recording, filed with a swap saved from its words. */
  repId?: string | null;
  metrics: RepMetrics;
  tier1: Tier1Scores;
  anchors: Tier2Anchors;
  coach: CoachOutput | null;
  ethosIndex: number | null;
  previousIndex: number | null;
  accuracy?: AccuracyResult | null;
  scorable?: boolean;
  /** A stored take past that day's scored recordings (#514, marked since #524): its line says so (#542). */
  capped?: boolean;
  /** The pause report's one line — what the silences actually did. */
  pauseHeadline?: string | null;
}

/**
 * Which slice of the feedback to render.
 *
 * A finished rep walks these in order across separate screens rather
 * than dumping all of it at once — the old single page put the score,
 * eight dimensions, every filler timestamp and the transcript in one
 * scroll, which meant most of it was never read. The log renders "all"
 * because a stored rep is reference, not a debrief.
 *
 * Since #427 the live results are one screen and one door: "glance" is
 * the screen (the score, Demos's one measured line, its moment and cue)
 * and "detail" is the door's sheet, "The whole recording". The walk's
 * "score", "numbers" and "words" are no longer used live; "all" (the
 * Log, an upload) renders exactly as it did.
 */
export type ResultSection = "score" | "numbers" | "words" | "all" | "glance" | "detail";

/**
 * What the glance says (DECISIONS #427, lib/glance.ts): Demos's one
 * measured line with its moment, the cue for next time, and the earned
 * line under the delta, already fitted to the glance's budget.
 */
export interface GlanceView {
  parts: GlancePart[];
  moment: GlanceMoment | null;
  cue: string | null;
  earned: {
    text: string;
    tone: "earned" | "plain";
    delta?: number | null;
    /**
     * The level-up moment (#498): the fitted line's words in pieces, a
     * trait's name apart, so each wears its colour beside its name (DESIGN
     * rule 6). Joined, they are `text`.
     */
    levelUp?: { pieces: LevelUpPiece[] };
  } | null;
  /**
   * The line answers yesterday's cue and it held (#477): its count is
   * drawn in sage, and a screen reader is told "Held." after it, since a
   * colour is never the whole message.
   */
  held?: boolean;
  /**
   * The first take under #476's pause rules beside one scored before
   * them (#491): one plain line under the delta saying how much of the
   * jump is the new scoring, traced to the Pause scores. Once per account.
   */
  rulesNote?: string | null;
  /**
   * Say it better's proof token (#509, lib/glance.ts proofToken): this
   * take said a saved swap's better phrase. Under the score, outside the
   * word ceiling: the check, "the point is" over "the thing is" struck,
   * and the moment's chip; `open` brings the swap's sheet up over the
   * results. On its glance it is the one chip that plays: Demos's moment
   * stands as its time.
   */
  proof?: (ProofToken & { open: () => void }) | null;
}

/** The sheet's body (section "detail"): its sections in order, and those Results draws. */
export interface SheetView {
  sections: SheetSection[];
  /** The practice's trait, whose dimension row starts open. */
  open?: TraitId;
  /** A row's trend in words against the first week (#471), by its key. */
  trend?: Partial<Record<TraitId, string>> | null;
  slots?: Partial<Record<SheetSection, ReactNode>>;
}

/** The count the Index runs before the stars may land (#225). */
const COUNT_MS = DURATION.celebrate;
/** One star's landing (globals.css `.star-land`, --duration-max). */
const STAR_MS = DURATION.max;
/** The gap between two stars landing (globals.css `.star-land`). */
const STAR_STEP_MS = 120;

/**
 * The results view, shared by a just-finished rep and any row in the
 * log. Leads with the Index delta and the ONE focus (mechanics.md
 * display rules) — never a wall of eight numbers.
 */
export function RepResult({
  result,
  line: lineScore = null,
  topic = null,
  section = "all",
  baseline = false,
  comeback = false,
  live = false,
  player,
  hasPlayer = player != null,
  onPlay,
  take = null,
  celebrate = false,
  spread = false,
  round = null,
  leadMs = 0,
  hold = false,
  lengthNote = "target 60 to 90s",
  starSize = 40,
  glance = null,
  cappedNote = null,
  ask = null,
  under = null,
  sheet = null,
  moment = false,
  rulesNote = null,
  sounds = null,
  sayDoor = null,
}: {
  result: ResultView;
  topic?: ColdTopic | null;
  section?: ResultSection;
  /**
   * A recording that just finished, as opposed to one opened from the
   * log (DECISIONS #225). Live, the values LAND: the Index counts up,
   * then the stars come in one at a time, then Demos says his line,
   * and on the numbers step the dimension bars fill. Reference renders
   * them already there.
   */
  live?: boolean;
  /**
   * Rep 1 only (DECISIONS #135): frame the first score as the floor
   * the graph grows from, in the slot the delta occupies from rep 2
   * on. Novices tune out on verdict-framed feedback; the number stays
   * exactly as measured, what changes is what it claims to be. The log
   * never sets this — a stored rep is reference, not a first meeting.
   */
  baseline?: boolean;
  /**
   * The first recording after a day without one (#535): the glance says
   * what it paid beside the number. The log never sets this.
   */
  comeback?: boolean;
  /**
   * The playback card (an AudioScrubber), placed on the words section
   * after "Say this instead" and before the transcript (recording-18),
   * so the evidence you can play sits above the words, which stay open
   * (#56). Rendered only where the words section shows.
   */
  player?: ReactNode;
  /**
   * A player exists for this recording somewhere on the screen
   * (recording-13): the static filler chips on the numbers section
   * would be a second, dead copy of the pills that play, so they go.
   * Defaults to whether `player` was passed.
   */
  hasPlayer?: boolean;
  /**
   * Plays the recording from a second (the player's own seek, #411):
   * the word sheet's "Said at 0:14". Absent where nothing can play it.
   */
  onPlay?: (t: number) => void;
  /**
   * The take's audio (components/TakeAudio.tsx, #424), for the Pause
   * row's moments: each filled pause's timestamp plays that stretch of
   * the recording. Absent where nothing can play it, and the moments
   * read as plain text.
   */
  take?: TakeAudio | null;
  /**
   * A star landed or the streak held (M08). With `live`, on the score
   * section: once the stars have landed, Demos swaps to the celebrate
   * pose with a burst in earned colours, and his line comes after it.
   * Under reduced motion it is the swap and a 200ms fade.
   */
  celebrate?: boolean;
  /**
   * The score step fills a flex column (the recording page's walk): the
   * score at the top, then Demos on the plain ground, sized to all the
   * free height (E55), then his line. The parent is a `flex flex-col`
   * the height of the room.
   */
  spread?: boolean;
  /**
   * A game's round card (components/rep/RoundCard.tsx, the games plan
   * item 4): on the score step, above the stars. The stars, the Index and
   * Demos's line then land `leadMs` later, once the round has had its
   * reveal (F3).
   */
  round?: ReactNode;
  leadMs?: number;
  /**
   * Live, hold the score step's reveal at its first frame (the streak
   * celebration is up over it, so it would play unseen); it starts when
   * this goes false.
   */
  hold?: boolean;
  /** The Length tile's note: the game's own clock (M5), else the daily target. */
  lengthNote?: string;
  /** The score step's stars, 40, or 32 where a round card needs the height for Demos. */
  starSize?: number;
  /** The glance's words (section "glance", #427). */
  glance?: GlanceView | null;
  /** On the glance of a capped take, under its hero: "Ethos score back tomorrow", or the plum door saying it (#514). */
  cappedNote?: ReactNode;
  /**
   * On the glance, in the slot of Demos's cue for next time: the reminder
   * ask (#430, components/rep/ReminderAsk.tsx), when there is one.
   */
  ask?: ReactNode;
  /**
   * On the glance, under Demos's line: a tester's match question. Demos
   * then stands beside his line at 112, as on the Log, to make the room.
   */
  under?: ReactNode;
  /** The sheet's body (section "detail", #427). */
  sheet?: SheetView | null;
  /**
   * On the glance: a moment (a best, the first recording, a lesson's
   * ending, a ladder rung), where Demos takes his share of the height
   * first. On an ordinary practice the bands take theirs (#427 review).
   */
  moment?: boolean;
  /**
   * Upload's results (#491): the first take under #476's pause rules,
   * the line under the delta saying how much of the jump is the new
   * scoring. The glance carries its own in `glance.rulesNote`; a stored
   * recording never sets this.
   */
  rulesNote?: string | null;
  /**
   * On the live glance: what the take won beyond its stars, for its
   * sounds (#505, lib/sound-recipes.ts `glanceCues`). A ding as each star
   * lands, the payout on three, then the take's biggest moment. A stored
   * recording never sets this: a sound is for the moment it was earned.
   */
  sounds?: Omit<GlanceWin, "stars"> | null;
  /**
   * Under "Say this instead": the door to where the pair now is (#507,
   * "Saved to Say it better"), when the recording was stored with it.
   */
  sayDoor?: ReactNode;
  /**
   * Your line before this take (#532, lib/your-line.ts): the delta is
   * against it, "▲ 22 over your line", in place of "since last time".
   * The live glance passes it; the Log and the weekly boss do not.
   */
  line?: number | null;
}) {
  const show = (s: ResultSection) => section === "all" || section === s;
  const debrief = section === "score";
  const { metrics: m, coach, tier1, anchors, ethosIndex, previousIndex } =
    result;
  const delta =
    ethosIndex !== null && lineScore !== null
      ? ethosIndex - lineScore
      : ethosIndex !== null && previousIndex !== null
        ? ethosIndex - previousIndex
        : null;

  /*
   * What Demos says, one line, about THIS take (E54, E34): tomorrow is
   * said once, on the last step. The coach's own line when it ran, its
   * closing "Tomorrow…" sentence trimmed; a stored row keeps no line
   * (app/rep/[id] passes ""), so it says the stored focus on its own
   * (log-9). The line computed from the metrics is only for a recording
   * the coach never read: it counts the fillers and names the one said
   * most, and never calls a take with fillers clean (lib/coach-line.ts).
   */
  const line = scoreLine(coach, {
    ...m,
    topFiller: m.topFiller ?? mostSaid(m.fillers),
    scorable: result.scorable,
  });
  /** The Log's bubble draws a stored line's read and its tomorrow apart (#458). */
  const parts = splitTomorrow(line);

  /*
   * No "Filler control leveled twice" (#160's line) here any more, on the
   * Log or live (#484, Timothy 16 Nov: underlined, remove). On its own the
   * line names no level a first-time reader has met and no number on the
   * page: a level lives on You, where its trait row counts it.
   */

  /*
   * The score step's clock (M07): the count, then the stars 120ms
   * apart, then his line arrives and lands word by word, then he nods.
   * With `celebrate`, the swap to the celebrate pose takes the nod's
   * place and comes before the line. Reduced motion keeps the order
   * but drops the waits: every entrance is one fade at once.
   */
  const [reduced] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.dataset.motion === "reduce"
  );
  const counts = ethosIndex !== null;
  const glancing = section === "glance";
  const timed = live && (debrief || glancing);
  /* A round card plays first (F3): everything after it moves back by its
     length. Reduced motion has no sequence to wait on. */
  const lead = timed && !reduced ? leadMs : 0;
  /* The glance's count is the turn (#537): from 0 over TURN.ms, past your line. */
  const countMs = glancing ? TURN.ms : COUNT_MS;
  const landAfter = (counts ? countMs : 0) + lead;
  const cross = glancing ? turnCross(ethosIndex, lineScore) : null;
  const starsDone =
    landAfter + Math.max(0, m.stars - 1) * STAR_STEP_MS + STAR_MS;
  /* Held (the streak celebration is over it): nothing lands until it
     has gone, and then the whole step runs from its first frame. Once
     started it never holds again. */
  const [go, setGo] = useState(!hold);
  useEffect(() => {
    if (!hold) setGo(true);
  }, [hold]);
  const waiting = timed && !go;
  /* The count starts when the round's reveal is done. */
  const [counting, setCounting] = useState(lead === 0 && !waiting);
  useEffect(() => {
    if (waiting || counting) return;
    const t = setTimeout(() => setCounting(true), lead);
    return () => clearTimeout(t);
  }, [waiting, counting, lead]);
  /* The glance's sounds (#505), on the stars' own clock, once they go. */
  const glanceGoes = glancing && timed && !waiting && !!sounds;
  const glanceWin = { ...sounds, stars: m.stars };
  const glanceClock = { landAfter, starStep: STAR_STEP_MS, starMs: STAR_MS, reduced, crossAt: cross === null ? null : lead + cross };
  useSoundCues(glanceGoes ? glanceCues(glanceWin, glanceClock) : null);
  /* And felt (#571, lib/haptic-cues.ts): each sound's moment at its ms,
     a star as its ding plays; Say it better's proof token (#509) lands
     on the take's top moment, felt as that moment. A starless take's
     count is felt as it stops, a count just under your line as the near
     miss it is (#49), and a comeback (#535) where nothing bigger plays. */
  useHapticCues(
    glanceGoes ? glanceHaptics(glanceWin, glanceClock, { score: ethosIndex, line: lineScore, comeback }) : null
  );
  /* When the take's own moment sounds (lib/sound-recipes.ts glanceCues):
     the stars done, after the payout on three. Say it better's proof
     token lands on it (#509). */
  const momentAt = reduced ? 0 : starsDone + (m.stars === 3 ? PAYOUT_LEAD_MS : 0);
  const bubbleAt = timed && !reduced ? starsDone + (celebrate ? 240 : 0) : 0;
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    if (!celebrate || !timed || waiting) return;
    preloadPose("celebrate");
    const t = setTimeout(() => setCelebrating(true), starsDone);
    return () => clearTimeout(t);
  }, [celebrate, timed, waiting, starsDone]);

  /* Balanced, not pretty: his line is one or two short sentences, and
     balance breaks "4 fillers in 62s. / Tomorrow: kill ‘um’." where
     pretty left the last two words alone on the second line. */
  const said = waiting ? (
    <p className="invisible text-balance">{line}</p>
  ) : timed ? (
    <Says text={line} lead={bubbleAt + 160} className="text-balance" />
  ) : (
    <p className="text-balance">{line}</p>
  );

  const spreads = spread && debrief;
  /* On a phone 700pt or taller his room has space for his line too:
     it hangs over his head with its tail down at his face, so the step
     reads as the score, then Demos saying it (R2F-02: at 390x844 the
     room was 359pt holding only him, about 139pt of bare ground over
     his ears, his line in a second card under it). On a shorter phone
     the room is about his height and the line hangs under it, tail up. */
  const tallRoom = useTallRoom();
  /* A round card above the score takes the height his line would hang
     in: his line goes under him, as on a short phone. */
  const lineInRoom = spreads && tallRoom && !round;
  const bubble = (tail: "up" | "down", className: string) => (
    <div
      className={`${className} ${waiting ? "invisible" : timed ? "arrive" : ""}`}
      style={timed && !waiting ? ({ animationDelay: `${bubbleAt}ms` } as CSSProperties) : undefined}
    >
      <SpeechBubble tail={tail} className="text-center">
        {said}
      </SpeechBubble>
    </div>
  );
  /* With his line in his room, up to 32pt of the spare height goes
     over the stars so the score breathes; Demos takes the rest. */
  const air = lineInRoom ? <div aria-hidden className="max-h-8 flex-1" /> : null;

  /* Under 600pt of height (320x568) the glance has no room for Demos:
     his line stays, as plain text where the bubble was. */
  const shortRoom = useShortRoom();

  /* The support line (#562): words that sound like someone thinking of
     harming themselves raise it over the results, live or from the Log,
     once per showing. Never over the detail sheet, which sits on the
     glance that already raised it. */
  const [supportOpen, setSupportOpen] = useState(true);
  const support =
    supportOpen && (glancing || section === "all") && needsSupport(result.transcript) ? (
      <SupportSheet onClose={() => setSupportOpen(false)} />
    ) : null;

  if (glancing) {
    return (
      <>
      {support}
      <Glance
        view={glance ?? { parts: [{ kind: "text", text: line }], moment: null, cue: null, earned: null }}
        metrics={m}
        ethosIndex={ethosIndex}
        scorable={result.scorable !== false}
        delta={delta}
          againstLine={lineScore !== null}
        lineScore={lineScore}
        baseline={baseline}
        comeback={comeback}
        boss={topic !== null}
        live={live}
        waiting={waiting}
        timed={timed}
        counting={counting}
        landAfter={landAfter}
        lead={lead}
        bubbleAt={bubbleAt}
        celebrate={celebrate}
        celebrating={celebrating}
        starSize={starSize}
        take={take}
        cappedNote={cappedNote}
        ask={ask}
        under={under}
        short={shortRoom}
        tall={tallRoom}
        moment={moment}
        landed={momentAt}
      />
      </>
    );
  }

  if (section === "detail") {
    const view = sheet ?? { sections: [] };
    const draw = (k: SheetSection): ReactNode => {
      if (view.slots?.[k] !== undefined) return view.slots[k];
      switch (k) {
        case "accuracy":
          return result.accuracy ? <AccuracyCard accuracy={result.accuracy} topic={topic} /> : null;
        case "hear":
          return player ?? null;
        case "fillers":
          return m.fillers.length > 0 ? (
            <section>
              <h2 className="section-head">
                Every filler
                <span className="section-head-count">{m.fillers.length}</span>
              </h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {m.fillers.map((f, i) => (
                  <span key={i} className="rounded-full bg-stone-100 px-2.5 py-1 text-caption text-ink">
                    {f.word} <span className="tabular-nums text-stone-500">{clock(f.t)}</span>
                  </span>
                ))}
              </div>
            </section>
          ) : null;
        case "coach":
          /* The coach's two under one head, the caption under the head so
             it covers both (M-2, the #427 review: "Kept:" was a headless
             line and the caption trailed under Say this instead alone):
             the only text on the screen a model wrote. What the take did
             well is headed in those words (#484: "Kept" failed the
             two-second test; it named what the coach kept, not what you
             did), beside "Say this instead". */
          return coach && (coach.strength || coach.supply) ? (
            <section>
              <h2 className="section-head">Demos&apos;s read</h2>
              <p className="mt-1 text-caption text-stone-400">AI-generated feedback</p>
              {coach.strength && (
                <div className="mt-3">
                  <h3 className="detail-head">{WENT_WELL}</h3>
                  <p data-coach-strength className="mt-1 text-body text-stone-600 text-pretty">
                    {coach.strength}
                  </p>
                </div>
              )}
              {coach.supply && (
                <div className={coach.strength ? "mt-4" : "mt-3"}>
                  <h3 className="detail-head">Say this instead</h3>
                  {/* The arrow travels with what it points at (#429): a
                      longer phrase of the speaker's wraps the pair, and the
                      second line reads "→ an impossible week", never an
                      arrow left at the end of the first. */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-body">
                    <span className="text-stone-500 line-through">
                      <SwapFrom />
                      {coach.supply.original}
                    </span>
                    <span className="flex min-w-0 items-center gap-x-3">
                      <svg
                        aria-hidden
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        className="shrink-0 text-stone-400"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M2.5 8h10M9 4.5 12.5 8 9 11.5" />
                      </svg>
                      <span className="font-semibold">
                        <SwapTo />
                        {coach.supply.upgrade}
                      </span>
                    </span>
                  </div>
                  {coach.supply.note && <p className="mt-1.5 text-caption text-stone-500">{coach.supply.note}</p>}
                  {sayDoor}
                </div>
              )}
            </section>
          ) : null;
        case "capped":
          /* A measured fact, both halves (the review: the streak line was
             gone everywhere on a capped take). */
          return (
            <p className="text-body text-stone-500">{CAPPED_SHEET}</p>
          );
        case "dimensions":
          return (
            <section>
              <h2 className="section-head">{SCORES_HEAD}</h2>
              {/* The take's length against its target (the review: the
                  three tiles went and took the length with them). It
                  stays live (#484): one plain fact with its target, not
                  the Log's line of three numbers Timothy struck. */}
              <p data-take-length className="mt-1 text-caption text-stone-500">
                Length {Math.round(m.durationS)}s{lengthNote.startsWith("of ") ? " " : ", "}
                {lengthNote}
              </p>
              {/* Why there is no Ethos number, where the coach did not run
                  (a capped take says so in its own section). */}
              {!coach && result.scorable !== false && !view.sections.includes("capped") && (
                <p data-no-index className="mt-1 text-caption text-stone-500">
                  {NO_INDEX_LINE}
                </p>
              )}
              <div className="mt-3">
                <DimensionList
                  tier1={tier1}
                  anchors={anchors}
                  metrics={m}
                  coach={coach}
                  scored={result.scorable !== false}
                  pauseDetail={result.pauseHeadline ?? undefined}
                  take={take}
                  fill={live}
                  open={view.open}
                  trend={view.trend}
                  brief
                />
              </div>
            </section>
          );
        case "words":
          return (
            <section>
              <h2 className="section-head">
                What you said
                {typeof m.substance?.wordCount === "number" && (
                  <span className="section-head-count">
                    {m.substance.wordCount} word{m.substance.wordCount === 1 ? "" : "s"}
                  </span>
                )}
              </h2>
              <InteractiveTranscript
                transcript={result.transcript}
                words={result.words}
                fillers={m.fillers}
                onPlay={hasPlayer ? onPlay : undefined}
                repId={result.repId ?? null}
                doorToWords={!live}
              />
            </section>
          );
        default:
          return null;
      }
    };
    const drawn = view.sections.map((k) => [k, draw(k)] as const).filter(([, n]) => n !== null && n !== false);
    return (
      <>
        {drawn.map(([k, node], i) => (
          <div key={k} data-sheet-section={k} className={i === 0 ? "" : "mt-7"}>
            {node}
          </div>
        ))}
      </>
    );
  }

  return (
    <>
      {support}
      {show("score") && air}
      {show("score") &&
        (debrief ? (
          /* The debrief's score step (recording-6, M07, D52, E55): one
             centred column, stars first, then the number, one delta,
             one caption, on the ground 24px under the step bar; then
             Demos and his line. Nothing floats off to one side. */
          <div
            className={`flex flex-col items-center text-center ${
              spreads ? (round ? "mt-4 [@media(max-height:600px)]:mt-3" : "mt-6 [@media(max-height:600px)]:mt-4") : ""
            }`}
          >
            {round && <div className="mb-4 w-full [@media(max-height:600px)]:mb-3">{round}</div>}
            {ethosIndex !== null ? (
              <>
                <span className={`[&>span]:gap-3! ${waiting ? "invisible" : ""}`}>
                  <Stars
                    key={waiting ? "wait" : "land"}
                    n={m.stars}
                    size={starSize}
                    arch
                    land={live && !waiting}
                    landAfterMs={landAfter}
                  />
                </span>
                <EthosScore
                  value={ethosIndex}
                  size="xl"
                  count={counting}
                  srLabel="Your Ethos"
                  className={`${round ? "mt-3" : "mt-6"} justify-center ${counting ? "" : "invisible"}`}
                />
                <Delta
                  delta={delta}
                  baseline={baseline}
                  boss={topic !== null}
                  line={lineScore !== null}
                  className={`mt-2 ${counting ? "" : "invisible"}`}
                />
              </>
            ) : result.scorable === false ? (
              <NotScored metrics={m} centred />
            ) : (
              <>
                <span className={`[&>span]:gap-3! ${waiting ? "invisible" : ""}`}>
                  <Stars
                    key={waiting ? "wait" : "land"}
                    n={m.stars}
                    size={starSize}
                    arch
                    land={live && !waiting}
                    landAfterMs={lead}
                  />
                </span>
                <div className="mt-6 flex items-baseline justify-center gap-1.5">
                  <span className="font-display text-num-xl tabular-nums">
                    {m.fillerCount}
                  </span>
                  <span className="text-body font-normal text-stone-500">
                    filler{m.fillerCount === 1 ? "" : "s"}
                  </span>
                </div>
                <p className="mt-2 font-display text-body font-bold text-stone-500">
                  {m.fillersPerMin} a minute
                </p>
              </>
            )}
          </div>
        ) : ethosIndex !== null ? (
          /* A stored recording (the Log) and an upload: "Your Ethos" over
             the number at the hero size, as the Log's stage draws it
             (#493: it read "616 your Ethos /1000"), the stars at the
             row's end and the change under it. */
          <>
            <p className="eyebrow mt-5">Your Ethos</p>
            <div className="mt-1 flex items-center gap-3">
              <EthosScore value={ethosIndex} size="hero" count />
              <span className="ml-auto">
                <Stars n={m.stars} size={22} land={live} landAfterMs={COUNT_MS} />
              </span>
            </div>
            <Delta delta={delta} baseline={baseline} boss={topic !== null} line={lineScore !== null} small className="mt-1" />
            {/* An upload that is the first take under #476 (#491): the
                glance's line, under the number and its delta, once. */}
            {rulesNote && delta !== null && (
              <p data-rules-note className="mt-2 text-caption text-balance text-stone-500">
                {rulesNote}
              </p>
            )}
          </>
        ) : result.scorable === false ? (
          <NotScored metrics={m} />
        ) : (
          <div className="mt-5 flex items-baseline gap-3.5">
            <span className="font-display text-num-hero tabular-nums">
              {m.fillerCount}
            </span>
            <div>
              <div className="text-body font-semibold">
                filler{m.fillerCount === 1 ? "" : "s"}
              </div>
              <div className="text-caption text-stone-500">
                {m.fillersPerMin} a minute
              </div>
            </div>
            <span className="ml-auto self-center">
              <Stars n={m.stars} size={22} land={live} />
            </span>
          </div>
        ))}

      {show("score") && debrief && (
        /*
         * E55, E58: the score step's free height is Demos's, not bare
         * ground. Under the score (which stays the loudest thing, 665 at
         * 72), he stands centred on the introduction's soft contact
         * shadow, scaled to every spare pixel, with his line over his
         * head on a tall phone and under him on a short one. No card
         * behind him: Timothy took the stage in the take's colour out
         * (T03 reverted, #400), so he stands on the screen's own ground
         * the way he does in the introduction, and the height the stage
         * filled is his: up to 270 on a tall phone, where 200 left 130pt
         * of bare ground over his line at 390x844. The celebrate
         * pose, with its sparkles and burst, is only for a new best
         * Index or three stars (lib/rewards `celebrates`).
         */
        <div className="flex w-full flex-1 flex-col items-center">
          {/* His room is an absolute inset-0 size container (as
              `.demos-fit-room`): a flex-grown box's own height is not one
              its container units can read. On a phone under 600px tall
              (320x568) there is no spare height to give: the score and
              the room close up 8px each, the room takes what is left
              over his line, so the line stays over the shelf, and he
              stands 8px over its foot from 64px up. A game's round card
              has already spent that height, so there the room keeps
              84px of its own and the step scrolls: with none, he stood
              on the Index and its delta. */}
          <div
            data-coach-room
            data-line-in-room={lineInRoom || undefined}
            className={`relative ${round ? "mt-3" : "mt-5"} w-full [@media(max-height:600px)]:mt-3 ${
              lineInRoom
                ? "min-h-[300px] flex-1"
                : spreads
                  ? `min-h-[140px] flex-1 ${round ? "[@media(max-height:600px)]:min-h-[84px]" : "[@media(max-height:600px)]:min-h-0"}`
                  : "h-[240px]"
            }`}
          >
            <div className="absolute inset-0 [container-type:size]">
            {/* With his line in his room, he gives it two lines of space
                (78) and 12px to his head: 88 to 270 from 100cqh less
                110. */}
            <div
              className={`absolute bottom-5 left-1/2 -translate-x-1/2 [container-type:size] ${
                lineInRoom
                  ? "size-[clamp(88px,calc(100cqh_-_110px),270px)]"
                  : "size-[clamp(88px,calc(100cqh_-_40px),200px)] [@media(max-height:600px)]:bottom-2 [@media(max-height:600px)]:size-[clamp(64px,calc(100cqh_-_12px),200px)]"
              }`}
            >
              {celebrating ? (
                /* The still, not the clip: the celebrate clip's alpha
                   leaves a white matte over his head on anything but
                   the plain light ground. */
                <DemosArt
                  key="celebrate"
                  pose="celebrate"
                  size={lineInRoom ? 270 : 200}
                  fit
                  grounded
                  idle={false}
                  greetAfterMs={0}
                  className="fade-in"
                />
              ) : (
                <DemosArt
                  key={waiting ? "speaking-wait" : "speaking"}
                  pose="speaking"
                  size={lineInRoom ? 270 : 200}
                  fit
                  grounded
                  greetAfterMs={timed && !celebrate && !waiting ? bubbleAt + SAID_AFTER_MS : undefined}
                />
              )}
              {celebrating && (
                <span aria-hidden className="earned-burst">
                  {Array.from({ length: 12 }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
              )}
            </div>
            {lineInRoom &&
              bubble(
                "down",
                "absolute inset-x-5 bottom-[calc(20px_+_clamp(88px,calc(100cqh_-_110px),270px)_+_12px)] text-left"
              )}
            </div>
          </div>
          {!lineInRoom && bubble("up", "mt-3 w-full text-left")}
          {coach && (
            <p
              className={`mt-2 text-center text-caption text-stone-400 ${waiting ? "invisible" : timed ? "arrive" : ""}`}
              style={timed && !waiting ? ({ animationDelay: `${bubbleAt}ms` } as CSSProperties) : undefined}
            >
              AI-generated feedback
            </p>
          )}
        </div>
      )}

      {show("score") && !debrief && (
        /*
         * Demos speaks from his bubble (M08, log-8): the full-body
         * speaking pose at 112, the bubble's tail at his face, and no
         * wash, because a filled thing reads as a tap and nothing here is one.
         * One line in it. The caption that says a model wrote it sits
         * under the bubble, outside it, and only when a coach ran: the
         * fallback line is computed from the metrics.
         */
        <div className="mt-7 flex w-full items-start gap-3 text-left">
          <div className="relative shrink-0">
            {celebrating ? (
              <DemosArt
                key="celebrate"
                pose="celebrate"
                size={112}
                greetAfterMs={0}
                idle={false}
                className="fade-in"
              />
            ) : (
              <DemosArt
                key="speaking"
                pose="speaking"
                size={112}
                greetAfterMs={timed && !celebrate ? bubbleAt + SAID_AFTER_MS : undefined}
                idle={false}
              />
            )}
            {celebrating && (
              <span aria-hidden className="earned-burst">
                {Array.from({ length: 12 }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            )}
          </div>
          <div
            className={`min-w-0 flex-1 ${timed ? "arrive" : ""}`}
            style={timed ? ({ animationDelay: `${bubbleAt}ms` } as CSSProperties) : undefined}
          >
            {/* Two statements, drawn as two (Timothy, 12 Nov: "Ethos
                dialouge feedback is drowned out ... a new line at
                something like tomorrow"; #458). The coach writes the
                read and the instruction as one run, and beside him at
                112 that run was five lines with the instruction fourth.
                The read stays his voice; tomorrow gets its own label
                and a step more weight, because it is the one line to
                carry out of the screen. Where he speaks word by word
                (a live take), the line plays whole as before. */}
            <SpeechBubble tail="left">
              {timed || !parts.tomorrow ? (
                said
              ) : (
                <>
                  {parts.read && <p className="text-balance">{parts.read}</p>}
                  <p className={parts.read ? "mt-2.5 border-t border-hairline pt-2.5" : undefined}>
                    <span className="eyebrow block">Tomorrow</span>
                    <span className="mt-0.5 block font-semibold text-balance">{parts.tomorrow}</span>
                  </p>
                </>
              )}
            </SpeechBubble>
            {coach && (
              <p className="mt-2 pl-1 text-caption text-stone-400">
                AI-generated feedback
              </p>
            )}
          </div>
        </div>
      )}

      {show("score") && result.accuracy && (
        <div className="mt-7 w-full text-left">
          <AccuracyCard accuracy={result.accuracy} topic={topic} />
        </div>
      )}

      {show("numbers") && (
        <section className="mt-7">
          {/* Counted, not asserted. The head read "The eight" on every
              rep, including ones where the coach layer never ran and
              only the measured half existed. The rows say they open
              with their own chevrons, so the head says nothing about
              tapping. Since #484 it names them for what they are, the
              take's scores, coached or not. */}
          <h2 className="section-head">{SCORES_HEAD}</h2>
          {/* Nothing under the head but the rows' own headline (#484,
              Timothy 16 Nov: "60 seconds at 115 words a minute, with 8
              held pauses." underlined, remove). The line had stood in
              for #458's pause map and three tiles, and said again what
              the Pace and Pausing rows under it score; Hear it back
              still marks every pause on its track. Where the coach did
              not run, one line says why the top shows no Ethos number. */}
          {!coach && result.scorable !== false && (
            <p data-no-index className="mt-1 text-caption text-stone-500">
              {/* A capped take says why it has no number, never that Demos skipped it (#542). */}
              {result.capped ? CAPPED_PAST : NO_INDEX_LINE}
            </p>
          )}
          <div className="mt-3">
            <DimensionList
              tier1={tier1}
              anchors={anchors}
              metrics={m}
              coach={coach}
              scored={result.scorable !== false}
              pauseDetail={result.pauseHeadline ?? undefined}
              take={take}
              fill={live}
            />
          </div>

        </section>
      )}

      {/* Every filler as a static chip, only where nothing on the screen
          can play them (recording-13): a lost local clip, an upload. */}
      {show("numbers") && !hasPlayer && m.fillers.length > 0 && (
        <section className="mt-7">
          <h2 className="section-head">
            Every filler
            <span className="section-head-count">{m.fillers.length}</span>
          </h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {m.fillers.map((f, i) => (
              <span
                key={i}
                className="rounded-full bg-stone-100 px-2.5 py-1 text-caption text-ink"
              >
                {f.word}{" "}
                <span className="tabular-nums text-stone-500">{clock(f.t)}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* What held, from the coach (M08): the words step opens on it,
          since it is a claim about the words below. Labelled for what it
          is (#484): "Kept:" failed the two-second test. */}
      {show("words") && coach?.strength && (
        <p data-coach-strength className="mt-7 text-body text-stone-600 text-pretty">
          <span className="font-semibold text-ink">{WENT_WELL}:</span> {coach.strength}
        </p>
      )}

      {show("words") && coach?.supply && (
        <section className="mt-7">
          <h2 className="section-head">Say this instead</h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-body">
            <span className="text-stone-500 line-through">
              <SwapFrom />
              {coach.supply.original}
            </span>
            {/* The arrow travels with what it points at (#429). */}
            <span className="flex min-w-0 items-center gap-x-3">
              <svg
                aria-hidden
                width="16"
                height="16"
                viewBox="0 0 16 16"
                className="shrink-0 text-stone-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2.5 8h10M9 4.5 12.5 8 9 11.5" />
              </svg>
              <span className="font-semibold">
                <SwapTo />
                {coach.supply.upgrade}
              </span>
            </span>
          </div>
          {coach.supply.note && (
            <p className="mt-1.5 text-caption text-stone-500">
              {coach.supply.note}
            </p>
          )}
          {sayDoor}
        </section>
      )}

      {show("words") && player && <div className="mt-7">{player}</div>}

      {/* Open, not hidden behind a disclosure (#56). Every score on this
          screen is a claim about these words, so you should be able to
          read them without going looking. */}
      {show("words") && (
        <section className="mt-7">
          <h2 className="section-head">
            What you said
            {typeof m.substance?.wordCount === "number" && (
              <span className="section-head-count">
                {m.substance.wordCount} word{m.substance.wordCount === 1 ? "" : "s"}
              </span>
            )}
          </h2>
          {/* Every word a tap (#411): the sheet says when it was said and
              what to say instead. */}
          <InteractiveTranscript
            transcript={result.transcript}
            words={result.words}
            fillers={m.fillers}
            onPlay={hasPlayer ? onPlay : undefined}
            repId={result.repId ?? null}
            doorToWords={!live}
          />
        </section>
      )}
    </>
  );
}

/**
 * "▲ 3 since last time", or the first recording's floor line. A boss
 * compares with last week's boss (the games plan, item 16): the server
 * sends that Index as `previousIndex`, and none on a first boss.
 */
function Delta({
  delta,
  baseline,
  boss = false,
  line = false,
  small = false,
  className = "",
}: {
  delta: number | null;
  baseline: boolean;
  boss?: boolean;
  /** Against your line (#532): over it in sage, under it in plain ink, never rust. */
  line?: boolean;
  small?: boolean;
  className?: string;
}) {
  /* Small is under a 56 hero, the Log stage's change line: 13/700. */
  const size = small ? "font-display text-link font-bold" : "font-display text-body font-bold";
  if (delta !== null && delta !== 0) {
    const tone = delta > 0 ? "text-sage-700" : line ? "text-ink" : "text-rust";
    return (
      <p className={`${size} tabular-nums ${tone} ${className}`}>
        <Trend delta={delta} against={line ? lineWords(delta) : boss ? "on last week's boss" : "since last time"} />
      </p>
    );
  }
  if (delta === null && baseline) {
    return (
      <p className={`${size} text-stone-500 ${className}`}>
        Day 0. Everything after this has a number to beat.
      </p>
    );
  }
  return null;
}

/**
 * Not a score of zero — no score. Saying "I don't know" over and over
 * has no fillers and a fine pace; reporting those numbers as an
 * achievement would be the app lying to you.
 *
 * The title is the glance's ("Not scored") and the line under it is the
 * cause, in the scorer's own number (#560, the ledger). What to do next
 * is Demos's, in his bubble under it: the two said the same sentence
 * ("Give it 60 to 90 seconds and a real answer.") one under the other.
 */
function NotScored({ metrics: m, centred = false }: { metrics: RepMetrics; centred?: boolean }) {
  return (
    <div className={centred ? "flex flex-col items-center" : "mt-5"}>
      {centred && (
        <span className="[&>span]:gap-3!">
          <Stars n={m.stars} size={40} arch />
        </span>
      )}
      <h2 className={`font-display text-title ${centred ? "mt-5" : ""}`}>
        Not scored
      </h2>
      <p className="mt-2 text-body text-stone-500 text-pretty">
        {m.substance.wordCount < MIN_WORDS_TO_SCORE
          ? `${m.substance.wordCount} word${m.substance.wordCount === 1 ? "" : "s"}. A score needs ${MIN_WORDS_TO_SCORE}.`
          : "Too few different words to score."}
      </p>
      {/* No star text (#504): "1 star, nothing measured" named the star
          handed for showing up, and a take with nothing to score earns
          none. The title says it. */}
    </div>
  );
}

/** m:ss for a filler's timestamp. */
function clock(t: number): string {
  return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
}

/**
 * The filler said most, for a row whose metrics were rebuilt from
 * storage and so carry no `topFiller`. Ties go to the earlier one.
 */
function mostSaid(fillers: FillerHit[]): string | null {
  const counts = new Map<string, number>();
  for (const f of fillers) counts.set(f.word, (counts.get(f.word) ?? 0) + 1);
  let best: string | null = null;
  let most = 0;
  for (const [word, n] of counts) {
    if (n > most) {
      best = word;
      most = n;
    }
  }
  return best;
}

/** A phone at least 700pt tall: the score step's stage holds his line. */
const TALL_ROOM = "(min-height: 700px)";

function useTallRoom(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(TALL_ROOM);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(TALL_ROOM).matches,
    () => false
  );
}

/** A phone under 600pt tall: the glance's Demos steps off (#427). */
const SHORT_ROOM = "(max-height: 599px)";

function useShortRoom(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(SHORT_ROOM);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(SHORT_ROOM).matches,
    () => false
  );
}

/* A hyphenated word ("mid-sentence") never splits at its hyphen in the
   bubble (#490: "mid-" alone on a line at 390): the word sits in a
   nowrap span, so the text a reader or a test gets is unchanged. */
function wholeWords(text: string): ReactNode {
  const pieces = text.split(/(\S+-\S+)/);
  if (pieces.length === 1) return text;
  return pieces.map((piece, i) =>
    i % 2 ? (
      <span key={i} className="whitespace-nowrap">
        {piece}
      </span>
    ) : (
      piece
    )
  );
}

/**
 * The glance (DECISIONS #427, its review): the results' one screen. The
 * score as one centred column (the stars, the 72px Index, its delta with
 * its words, the earned line when something was earned), then Demos with
 * his one measured line over his head at his introduction's 20px: the
 * moment that plays and the cue for next time, arriving whole once the
 * stars have landed. The spare height is two bands of at most 64 (score
 * to his line, his feet to the door) and Demos takes the rest, up to 220;
 * at a moment (a best, the first recording, a lesson's ending, a ladder
 * rung) he takes his share first. Nothing on it is the coach's text, so
 * nothing on it needs the caption.
 */
function Glance({
  view,
  metrics: m,
  ethosIndex,
  scorable,
  delta,
  againstLine,
  lineScore,
  baseline,
  comeback,
  boss,
  live,
  waiting,
  timed,
  counting,
  landAfter,
  lead,
  bubbleAt,
  celebrate,
  celebrating,
  starSize,
  take,
  cappedNote,
  ask,
  under,
  short,
  tall,
  moment,
  landed = 0,
}: {
  view: GlanceView;
  metrics: RepMetrics;
  ethosIndex: number | null;
  scorable: boolean;
  delta: number | null;
  /** The delta is against your line (#532). */
  againstLine: boolean;
  /** Your line (#532), for the turn's notch (#537); null without one. */
  lineScore: number | null;
  baseline: boolean;
  /** The first recording after a day without one (#535). */
  comeback: boolean;
  boss: boolean;
  live: boolean;
  waiting: boolean;
  timed: boolean;
  counting: boolean;
  landAfter: number;
  lead: number;
  bubbleAt: number;
  celebrate: boolean;
  celebrating: boolean;
  starSize: number;
  take: TakeAudio | null;
  cappedNote: ReactNode;
  /** The reminder ask (#430), in the cue's slot. */
  ask: ReactNode;
  under: ReactNode;
  short: boolean;
  /** A phone 700pt or taller: a tester's question fits under Demos in his room. */
  tall: boolean;
  /** A moment (a best, the first recording, a lesson's ending, a rung): Demos takes his share first. */
  moment: boolean;
  /** When the take's own moment sounds, in ms from the glance's first frame: the proof token lands on it (#509). */
  landed?: number;
}) {
  /* Demos answers the turn (#547, the Rive brief's `good` and `notYet`):
     the moment the count lands, a quick hop on a take over your line, a
     calm dip and rise on one under it. Never sad, never a sulk (the brief,
     "Decided against"); nothing with no line, and nothing under reduced
     motion. Played once, on his wrapper, so his pose swaps under it. */
  const react = useRef<HTMLDivElement>(null);
  const reaction = timed && !waiting && againstLine && delta !== null && delta !== 0 ? (delta > 0 ? "good" : "notYet") : null;
  useEffect(() => {
    const el = react.current;
    if (!el || !reaction || prefersReducedMotion()) return;
    const t = setTimeout(() => {
      el.animate(
        reaction === "good"
          ? [
              { transform: "translateY(0) scale(1, 1)" },
              { transform: "translateY(0) scale(1.04, 0.95)", offset: 0.18 },
              { transform: "translateY(-14px) scale(0.98, 1.03)", offset: 0.5 },
              { transform: "translateY(0) scale(1.03, 0.97)", offset: 0.82 },
              { transform: "translateY(0) scale(1, 1)" },
            ]
          : [
              { transform: "translateY(0) rotate(0deg)" },
              { transform: "translateY(5px) rotate(-1.5deg)", offset: 0.45 },
              { transform: "translateY(0) rotate(0deg)" },
            ],
        { duration: DURATION.celebrate, easing: EASE_OUT }
      );
    }, landAfter);
    return () => clearTimeout(t);
  }, [reaction, landAfter]);
  /* One chip plays on a glance (#427). On a take that proved a swap the
     proof token's is that one (#509): Demos's moment stands as its time,
     still traced, as it does where nothing can play it. */
  const chip = view.moment ? (
    take?.playable && !view.proof ? (
      <MomentChip moment={view.moment} take={take} marker="glance" />
    ) : (
      /* Nothing can play it (a lost clip): the time as text, never a dead button (#424). */
      <span data-glance-chip className="font-semibold tabular-nums">
        {view.moment.clock}
      </span>
    )
  ) : null;
  /* The clause before the chip is bound to it ("first ▶0:02", "1
     searching at ▶0:20"), so the time never wraps away from what it
     times (the review: "4 fillers, first / at ▶0:02 ."): from the last
     comma when that is four words or fewer, else the last word. */
  const parts: ReactNode[] = [];
  view.parts.forEach((p, i) => {
    if (p.kind === "moment") return;
    const next = view.parts[i + 1];
    if (p.earned) {
      /* The count of a carried cue that held (#477): earned, so sage. */
      parts.push(
        <span key={i} data-glance-held className="font-semibold text-sage-700">
          {p.text}
        </span>
      );
      return;
    }
    if (next?.kind !== "moment") {
      parts.push(<Fragment key={i}>{wholeWords(p.text)}</Fragment>);
      return;
    }
    const text = p.text.trimEnd();
    const comma = text.lastIndexOf(", ");
    const clause = comma >= 0 ? text.slice(comma + 2) : null;
    const cut = clause !== null && clause.split(" ").length <= 4 ? comma + 2 : text.lastIndexOf(" ") + 1;
    const head = text.slice(0, cut);
    const tail = text.slice(cut).replace(/ /g, "\u00a0");
    parts.push(
      <Fragment key={i}>
        {wholeWords(head)}
        <span className="whitespace-nowrap">
          {tail}
          {tail ? "\u00a0" : ""}
          {chip}
        </span>
      </Fragment>
    );
  });
  if (view.parts[0]?.kind === "moment") parts.unshift(<Fragment key="m">{chip}</Fragment>);
  const spoken = (
    <>
      <p data-glance-line className="text-balance">
        {parts}
        {view.held && <span className="sr-only"> Held.</span>}
      </p>
      {ask ??
        (view.cue && (
          <p data-glance-cue className="mt-0.5 text-balance text-detail leading-[24px] font-normal text-stone-500">
            {view.cue}
          </p>
        ))}
    </>
  );
  const arrival = waiting ? "invisible" : timed ? "arrive" : "";
  const arrivalStyle = timed && !waiting ? ({ animationDelay: `${bubbleAt}ms` } as CSSProperties) : undefined;
  const burst = celebrating ? (
    <span aria-hidden className="earned-burst">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  ) : null;
  const greet = timed && !celebrate && !waiting ? bubbleAt + SAID_AFTER_MS : undefined;
  const demos = (size: number, fit: boolean) => (
    <div ref={react} data-demos-react={reaction ?? undefined} className={fit ? "h-full w-full" : "inline-block"} style={{ transformOrigin: "50% 100%" }}>
      {demosPose(size, fit)}
    </div>
  );
  const demosPose = (size: number, fit: boolean) =>
    celebrating ? (
      /* The still, not the clip: the celebrate clip's alpha leaves a
         white matte over his head on anything but the plain ground. */
      <DemosArt key="celebrate" pose="celebrate" size={size} fit={fit} grounded={fit} idle={false} greetAfterMs={0} className="fade-in" />
    ) : (
      <DemosArt
        key={waiting ? "speaking-wait" : "speaking"}
        pose="speaking"
        size={size}
        fit={fit}
        grounded={fit}
        idle={fit ? undefined : false}
        greetAfterMs={greet}
      />
    );
  /* The three stars, each with its goal under it (#504): what each one
     asks of a take this long, lit where the take met it. */
  const goals = closeGoals({ slips: m.fillerCount + m.repairCount, durationS: m.durationS, stars: m.stars });
  const stars = (n: number, after: number) => (
    <div className={`w-full ${waiting ? "invisible" : ""}`}>
      <StarGoals key={waiting ? "wait" : "land"} n={n} goals={goals} size={starSize} land={live && !waiting} landAfterMs={after} />
    </div>
  );

  /* Demos in his room, his line over his head: everywhere but a phone
     under 600pt, and a tester's glance on one under 700pt, where he
     stands beside his line at 112 so the question fits. The proof token
     (#509) takes its height the same way on a phone under 700pt: he
     stands beside his line; and where the glance also asks something
     there (a tester's question, the reminder ask, whose row stacks in a
     bubble beside him), he steps off and his line stays plain, as under
     600. The token never costs the glance its one screen (375x667
     scrolled by 21 to 45pt with him in his room). */
  const plain = short || (!tall && !!view.proof && (!!under || !!ask));
  const beside = !plain && !tall && (!!under || !!view.proof);
  return (
    <div data-glance className="flex w-full flex-1 flex-col">
      {/* Up to 24pt over the stars, so the header's back to the stars
          stays near 48 under a lesson's bar and under 64 without one (the
          review: the old 32pt spacer left a 70pt band under the header). */}
      {!plain && !beside && <div aria-hidden className="max-h-6 flex-1 basis-0" />}
      <div className="mt-5 flex flex-col items-center text-center [@media(max-height:700px)]:mt-3">
        {ethosIndex !== null ? (
          <>
            {stars(m.stars, landAfter)}
            <EthosScore
              value={ethosIndex}
              size="xl"
              count={counting}
              durationMs={TURN.ms}
              from={0}
              line={lineScore}
              srLabel="Your Ethos"
              className={`mt-4 justify-center [@media(max-height:700px)]:mt-2 ${counting ? "" : "invisible"}`}
            />
            {/* "▲ 3 since last time", the words on the screen (the review:
                a bare "▲ 3" said nothing about what it was against). */}
            {/* The answer waits for the count to land (#537): the turn is the window before it. */}
            <Delta delta={delta} baseline={baseline} boss={boss} line={againstLine} className={`mt-1 ${counting ? "turn-after" : "invisible"}`} />
          </>
        ) : !scorable ? (
          <>
            {/* A take too short to score meets no goal, and its stars say
                so with their goals under them (#504): it was handed one
                "for showing up", which is participation (#10). */}
            {stars(m.stars, 0)}
            <h2 className="font-display mt-3 text-title">Not scored</h2>
          </>
        ) : (
          <>
            {stars(m.stars, lead)}
            <div className="mt-4 flex items-baseline justify-center gap-1.5 [@media(max-height:700px)]:mt-2">
              <span className="font-display text-num-xl tabular-nums">{m.fillerCount}</span>
              <span className="text-body font-normal text-stone-500">filler{m.fillerCount === 1 ? "" : "s"}</span>
            </div>
            {cappedNote && <div className="mt-1">{cappedNote}</div>}
          </>
        )}
        {/* Comeback pays most (#535): what it paid, beside the take's own
            number, in the earned line's slot when nothing else holds it.
            A best or a level-up keeps the slot; the header's "+3" says it. */}
        {comeback && !view.earned && ethosIndex !== null && (
          <p
            data-comeback
            className={`mt-1 flex items-center gap-1.5 text-body font-semibold text-sage-700 ${counting ? "turn-after" : "invisible"}`}
          >
            <Coin size={18} /> {COMEBACK_LINE}
          </p>
        )}
        {view.earned && (
          <p
            data-earned
            className={`mt-1 text-body font-semibold text-balance ${view.earned.tone === "earned" ? "text-sage-700" : "text-ink"} ${
              ethosIndex === null ? "" : counting ? "turn-after" : "invisible"
            }`}
          >
            {view.earned.levelUp ? <LevelUpWords pieces={view.earned.levelUp.pieces} /> : view.earned.text}
            {view.earned.delta ? (
              <span className={view.earned.delta > 0 ? "text-sage-700" : "text-rust"}>
                {" "}
                <Trend delta={view.earned.delta} />
              </span>
            ) : null}
          </p>
        )}
        {/* Say it better's proof token (#509): a saved swap's better
            phrase said in this take, found in Whisper's words. An object
            outside the word ceiling (OUTSIDE_CEILING), earned so sage, that
            lands with the take's moment. Two targets side by side, never
            one in the other: the door opens the swap's sheet over the
            results, the chip plays where it was said. */}
        {/* With its number, or on a capped take, which the count reads
            too (lib/say.ts usesOf): the cap is the score's, never the words'. */}
        {view.proof && (ethosIndex !== null || !!cappedNote) && (
          <div className={`mt-3 flex max-w-full justify-center [@media(max-height:700px)]:mt-2 ${counting ? "" : "invisible"}`}>
            <span className="star-land max-w-full" style={{ "--land-after": `${landed}ms` } as CSSProperties}>
              <span {...{ [OUTSIDE_CEILING]: "" }} className="proof-token">
                <button
                  type="button"
                  data-say-token-door
                  onClick={view.proof.open}
                  aria-haspopup="dialog"
                  /* Its words first (rule 10), and the struck phrase as a
                     screen reader is told one everywhere: "instead of". */
                  aria-label={`${view.proof.better}, instead of ${view.proof.said}`}
                  className="proof-door"
                >
                  <span aria-hidden className="proof-check">
                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m3 7.4 2.6 2.6L11 4.4" />
                    </svg>
                  </span>
                  <span aria-hidden className="flex min-w-0 flex-col">
                    <span className="proof-better">{view.proof.better}</span>
                    {view.proof.struck !== "never" && (
                      <span
                        data-proof-said={view.proof.struck}
                        className={`proof-said ${view.proof.struck === "wide" ? "[@media(max-width:374px)]:hidden" : ""}`}
                      >
                        {view.proof.said}
                      </span>
                    )}
                  </span>
                  <TapTick />
                </button>
                <span className="proof-play">
                  {take?.playable ? (
                    <MomentChip moment={view.proof.moment} take={take} marker="say" />
                  ) : (
                    <span data-say-chip className="font-semibold tabular-nums">
                      {view.proof.moment.clock}
                    </span>
                  )}
                </span>
              </span>
            </span>
          </div>
        )}
        {/* The first take under #476 (#491): the jump is partly the
            rule's, said once, plain, under what it qualifies, with the
            Pause scores that moved. Grey, never sage: it is not earned. */}
        {view.rulesNote && ethosIndex !== null && (
          <p
            data-rules-note
            className={`mt-1.5 max-w-[300px] text-caption text-balance text-stone-500 ${counting ? "" : "invisible"}`}
          >
            {view.rulesNote}
          </p>
        )}
      </div>

      {plain ? (
        /* Under 600pt: no room for him; his line stays, plain, the chip in it. */
        <div
          className={`mt-3 flex flex-1 flex-col justify-center text-left font-body text-detail leading-[24px] font-normal text-ink ${arrival}`}
          style={arrivalStyle}
        >
          <div className="text-center">{spoken}</div>
          {under}
        </div>
      ) : beside ? (
        /* A tester's glance on a phone under 700pt: Demos beside his line
           at 112 (the Log's layout), so the match question fits under it.
           The spare height splits over and under his row as the room's
           bands split it (#567): all of it under the row left 70pt of
           bare ground over the door at 375x667 on a one-line line. */
        <>
          <div aria-hidden data-glance-band className="min-h-3 max-h-14 flex-1 basis-0" />
          <div className="flex w-full shrink-0 flex-col">
            <div className="flex w-full items-start gap-3 text-left">
              <div className="relative shrink-0">
                {demos(112, false)}
                {burst}
              </div>
              <div className={`min-w-0 flex-1 ${arrival}`} style={arrivalStyle}>
                <SpeechBubble tail="left">{spoken}</SpeechBubble>
              </div>
            </div>
            {under}
          </div>
          <div aria-hidden data-glance-band className="max-h-12 flex-1 basis-0" />
        </>
      ) : (
        <>
          {/* The band from the score to his line: 12 to 56, so with the
              delta's line box it stays under rule 7's 64. */}
          <div aria-hidden data-glance-band className="min-h-4 max-h-14 flex-1 basis-0 [@media(max-height:700px)]:min-h-3" />
          {/* His line over his head, its tail at his face, at his
              introduction's 20px (the review: at 17 regular it was the
              faintest thing on the screen and the only one that traces to
              a moment). */}
          <div data-coach-room className={`shrink-0 ${arrival}`} style={arrivalStyle}>
            <SpeechBubble tail="down" voice="lead" className="text-center">
              {spoken}
            </SpeechBubble>
          </div>
          {/* Demos takes what the bands leave, from 88: at a moment his
              share comes first, on an ordinary practice the bands' (about
              200 at 390x844). Up to 240 beside the number; up to 290 on a
              take too short to score, where there is no number for him to
              outweigh and he is the message. #400's 270 left a daily one
              (no lesson bar) 14 that both bands were full for, so his feet
              stood 74 off the door at 390x844 (rule 7's 64; the final pass
              of 19 Nov): at 290 he takes it, 284 there, 272 in a lesson.
              Under 700pt tall he gives way to 64, the floor he already has
              under 600, only when the line needs the room: a first
              recording's "You said freezing: 1 of 4 pauses mid-sentence"
              takes two lines beside the reminder ask at 375x667. */}
          <div
            className={`relative mt-3 min-h-[88px] basis-0 [@media(max-height:700px)]:min-h-16 ${scorable ? "max-h-[240px]" : "max-h-[290px]"} ${
              moment ? "grow-[4]" : "grow"
            }`}
          >
            <div className="absolute inset-0 [container-type:size]">
              <div
                className={`absolute bottom-0 left-1/2 -translate-x-1/2 [container-type:size] ${
                  scorable ? "size-[min(100cqh,240px)]" : "size-[min(100cqh,290px)]"
                }`}
              >
                {demos(scorable ? 240 : 290, true)}
                {burst}
              </div>
            </div>
          </div>
          {under}
          {/* His feet to the door: up to 48, the door's own 12 on top of it. */}
          <div aria-hidden data-glance-band className="max-h-12 flex-1 basis-0" />
        </>
      )}
    </div>
  );
}

/**
 * The level-up moment's words (#498), "Pace reached level 3, Variety
 * level 3 and 3 more", each named trait behind its 8px mark as You's rows
 * draw it: its tone for the five the lessons teach, You's stone mark for
 * the four the Index only reads. The marks are drawn, never read: the
 * words say it all.
 */
function LevelUpWords({ pieces }: { pieces: LevelUpPiece[] }) {
  return (
    <>
      {pieces.map((p, i) => {
        if (typeof p === "string") return <Fragment key={i}>{p}</Fragment>;
        const toned = isTraitKey(p.key);
        return (
          <span key={i} className="whitespace-nowrap">
            <span aria-hidden data-trait={toned ? p.key : undefined} className="mr-1.5 inline-flex align-[0.08em]">
              <span className={toned ? "trait-dot" : "size-2 shrink-0 rounded-[2px] bg-stone-200"} />
            </span>
            {p.name}
          </span>
        );
      })}
    </>
  );
}
