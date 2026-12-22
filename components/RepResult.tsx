"use client";

import { AiReport } from "@/components/AiReport";
import { lineWords } from "@/lib/your-line";
import { COMEBACK_LINE } from "@/lib/coins";
import { Coin } from "@/components/Coin";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { SwapFrom, SwapTo, Trend } from "@/components/ui/TrendMark";
import { EthosScore } from "@/components/ui/EthosScore";
import { AccuracyCard } from "@/components/AccuracyCard";
import { DemosArt, preloadPose } from "@/components/DemosArt";
import { DimensionList } from "@/components/DimensionList";
import { InteractiveTranscript } from "@/components/InteractiveTranscript";
import { CAPPED_PAST, CAPPED_SHEET } from "@/lib/allowance-copy";
import { DURATION, EASE_OUT, TURN } from "@/lib/motion";
import { turnCross } from "@/lib/turn";
import { coinCues, glanceCues, topMoment, type GlanceClock, type GlanceWin, type SoundId } from "@/lib/sound-recipes";
import { useSoundCues } from "@/lib/use-sound-cues";
import { glanceHaptics } from "@/lib/haptic-cues";
import { useHapticCues } from "@/lib/use-haptic-cues";
import { preloadHaptics, type Moment } from "@/lib/haptics";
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
import {
  BOSS_AGAINST,
  FIRST_BOSS,
  glanceBeats,
  levelDots,
  KEPT_LINE,
  OUTSIDE_CEILING,
  unscoredLedger,
  unscoredNote,
  unscoredTitle,
  type GlanceBeats,
  type GlanceMoment,
  type GlancePart,
  type ProofToken,
  type SheetSection,
} from "@/lib/glance";
import type { LevelUpPiece } from "@/lib/traits";
import { isTraitKey } from "@/lib/dimension-rows";
import { closeGoals, type FillerHit, type RepMetrics, type Word } from "@/lib/metrics";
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
 * judge" said Demos chose to skip it, and the house never says judged),
 * and the score by its one name, the Ethos score (P3, L2-15). Never on a
 * take too short to score: that one says its own cause (P3, L1-06).
 */
export const NO_INDEX_LINE = "Demos's read is missing, so this one has no Ethos score.";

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
 * The glance's clock (#537, the YAY wave): the count over `TURN.ms` from
 * the glance's first frame (after a round card's `lead`), the stars from
 * its landing, 120 ms apart, and the turn where the count passes your
 * line. Shared by the glance's sounds, haptics and frames, and by the
 * results' header (its coins) and lesson bar, so all of them keep one time.
 */
export function glanceClockFor(p: { ethosIndex: number | null; line: number | null; reduced: boolean; lead?: number }): GlanceClock {
  const lead = p.reduced ? 0 : (p.lead ?? 0);
  const cross = turnCross(p.ethosIndex, p.line);
  return {
    landAfter: (p.ethosIndex !== null ? TURN.ms : 0) + lead,
    starStep: STAR_STEP_MS,
    starMs: STAR_MS,
    reduced: p.reduced,
    crossAt: cross === null ? null : lead + cross,
  };
}

/** A frame, at 60 Hz: a class set now is drawn on the next one. */
const FRAME_MS = 16;
/** Where `.chip-pop` peaks (20% of its 200 ms): the header's "+N" is at its largest on the coin's ping. */
const CHIP_PEAK_MS = 40;

/** A beat the glance draws on: its frame comes once the glance's clock reaches it, and stays. */
export type GlanceBeat = "count" | "done" | "top" | "celebrate" | "huge" | "stamp" | "demos";

/** The glance's choreography as it runs (lib/glance.ts `glanceBeats`, on the glance's own clock). */
export type GlanceTimeline = {
  beats: GlanceBeats;
  clock: GlanceClock;
  /** The beat has come (or the picture is still: reduced motion, a glance that does not run). */
  has: (beat: GlanceBeat) => boolean;
  /** How many of the credited coins' pings have come: the header counts on them. */
  pings: () => number;
  /** For `useGlanceFrame`: a beat has come. */
  subscribe: (fn: () => void) => () => void;
  version: () => number;
  /** When the clock started (`performance.now()`, the commit after the count began), or null before it runs. */
  startedAt: () => number | null;
  /** The clock runs: the glance is on screen and its count has begun. */
  going: boolean;
};

/** The moments a glance can play, built before its first star (plan 5.4): the app's patterns, nowhere else. */
const GLANCE_MOMENTS: readonly Moment[] = [
  "lineCross",
  "starLand",
  "threeStars",
  "roundWon",
  "recordSet",
  "newBest",
  "lessonDone",
  "levelUp",
  "bossBeaten",
  "mastered",
  "coinsCredited",
  "comeback",
];

/**
 * The glance's beats as they come (the YAY wave, plan section 3): the
 * clock starts on the glance's first frame, in the commit, as its sounds'
 * and haptics' do (lib/use-sound-cues.ts); a top moment read after its
 * slot plays from when it was read, and one that has started keeps its
 * sound; the credited coins ping from when the ledger said so. Each beat,
 * once come, stays (a later read never takes a frame back). Under reduced
 * motion, and on a glance that does not run, every frame is drawn at
 * once; the sounds and haptics keep their times either way.
 */
export function useGlanceBeats(p: {
  /** The glance is on screen and its clock runs. */
  go: boolean;
  /** The glance runs at all (a live take); a still one draws its end state. */
  live: boolean;
  win: GlanceWin;
  ethosIndex: number | null;
  line: number | null;
  lead?: number;
  /** The coins the ledger credited this take (0 until read). */
  coins?: number;
  celebrate?: boolean;
  /** The take's rewards read is in, or failed. */
  settled?: boolean;
}): GlanceTimeline {
  const [reduced] = useState(
    () => typeof document !== "undefined" && document.documentElement.dataset.motion === "reduce"
  );
  const clock = glanceClockFor({ ethosIndex: p.ethosIndex, line: p.line, reduced, lead: p.lead });
  const start = useRef<number | null>(null);
  const elapsed = () => (start.current === null ? 0 : Math.round(performance.now() - start.current));
  const top = p.win.stars > 0 ? topMoment(p.win) : null;
  const played = useRef<SoundId | null>(null);
  const coins = p.coins ?? 0;
  /* When the top moment and the credited coins became known, on the
     glance's clock, noted in the render that first sees them: a state set
     after the commit left one render laying the late top in its passed
     slot, and its beats (Demos's line, the stamp) fired from it. */
  const arrival = useRef<{ top: SoundId | null; topAt: number; coinsAt: number | null }>({ top: null, topAt: 0, coinsAt: null });
  const known = arrival.current;
  if (top !== known.top) {
    known.top = top;
    known.topAt = elapsed();
  }
  if (coins > 0 && known.coinsAt === null) known.coinsAt = elapsed();
  useLayoutEffect(() => {
    if (p.go && start.current === null) start.current = performance.now();
  }, [p.go]);
  const beats = glanceBeats({
    win: p.win,
    clock,
    topFrom: known.topAt,
    playedTop: played.current,
    coins: coins > 0 && known.coinsAt !== null ? { n: coins, from: known.coinsAt } : null,
    celebrate: p.celebrate,
    settled: p.settled,
  });
  const times: Record<string, number | null> = {
    count: clock.landAfter,
    done: beats.starsDone,
    celebrate: beats.celebrateAt,
    huge: beats.huge,
    stamp: beats.stampAt,
    demos: beats.demosAt,
    top: beats.top?.at ?? null,
    /* The header's "+N" pops to its peak (40 ms into `.chip-pop`) on each ping. */
    ...Object.fromEntries((beats.coins?.pings ?? []).map((t, k) => [`ping${k}`, t - CHIP_PEAK_MS])),
  };
  const key = Object.entries(times)
    .map(([k, t]) => `${k}:${t}`)
    .join("|");
  /* The beats that have come, kept outside React's state: a beat
     re-renders only what reads it (`useGlanceFrame`: the glance, the
     header's coins, the lesson's bar), never the whole results screen,
     whose render on a beat ran into the haptic timers due on that beat. */
  const store = useRef<{ fired: Set<string>; version: number; listeners: Set<() => void> }>(null);
  store.current ??= { fired: new Set(), version: 0, listeners: new Set() };
  const box = store.current;
  const latest = useRef({ times, top: beats.top });
  latest.current = { times, top: beats.top };
  useEffect(() => {
    if (!p.go) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    /* A frame's class is drawn on the frame after it is set: each visual
       beat is set one frame early, so it is seen on its own time. The
       top's start sets no frame: it holds which sound has played. */
    const lead = (k: string) => (k === "top" ? 0 : FRAME_MS);
    const step = () => {
      timer = null;
      const due = Object.entries(latest.current.times).filter((e): e is [string, number] => e[1] !== null && !box.fired.has(e[0]));
      if (due.length === 0) return;
      const now = elapsed();
      /* Under reduced motion every frame is drawn at once. */
      const ready = due.filter(([k, t]) => (reduced && k !== "top") || t - lead(k) <= now);
      if (ready.length) {
        if (ready.some(([k]) => k === "top")) played.current = latest.current.top?.sound ?? null;
        for (const [k] of ready) box.fired.add(k);
        box.version++;
        for (const f of box.listeners) f();
      }
      const rest = due.filter(([k]) => !box.fired.has(k));
      if (rest.length) timer = setTimeout(step, Math.max(0, Math.min(...rest.map(([k, t]) => t - lead(k))) - now));
    };
    step();
    return () => {
      if (timer) clearTimeout(timer);
    };
    // The key is the times; `elapsed` reads a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.go, key, reduced]);
  const still = !p.live;
  const subscribe = useRef((fn: () => void) => {
    box.listeners.add(fn);
    return () => {
      box.listeners.delete(fn);
    };
  }).current;
  return {
    beats,
    clock,
    startedAt: () => start.current,
    going: p.go,
    subscribe,
    version: () => box.version,
    has: (b) => still || box.fired.has(b),
    pings: () => (still ? (beats.coins?.pings.length ?? 0) : (beats.coins?.pings ?? []).filter((_, k) => box.fired.has(`ping${k}`)).length),
  };
}

/**
 * Re-renders its caller on each of the glance's beats, so what it draws
 * from `has` and `pings` lands on its frame.
 */
export function useGlanceFrame(t: GlanceTimeline): void {
  useSyncExternalStore(t.subscribe, t.version, t.version);
}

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
  streakLine = true,
  ask = null,
  under = null,
  sheet = null,
  moment = false,
  rulesNote = null,
  sounds = null,
  sayDoor = null,
  timeline = null,
  bossLast,
  onCount,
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
  /** On the glance of a capped take, under its hero: the allowance meter ("3 of 3 scored today", "Ethos score back at midnight."), with the plum door from day 3 (#514, the premium-states plan S1). */
  cappedNote?: ReactNode;
  /**
   * A stored take too short to score may say it still counts toward the
   * streak (P3, KEPT_LINE). False the day after a miss while the repair
   * is open: two takes of 20+ words keep that run, so a short one keeps
   * nothing of it, and the line would promise what the streak won't do.
   */
  streakLine?: boolean;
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
  /**
   * The live glance's beats (`useGlanceBeats`), when the screen keeps the
   * clock itself so its header's coins and its lesson bar land on the same
   * frames; without it the glance keeps its own.
   */
  timeline?: GlanceTimeline | null;
  /**
   * The weekly boss's comparison (the YAY wave, plan row 13): your most
   * recent earlier boss's Ethos, whenever it was ("▲ 34 on your last
   * boss"), null when this is your first ("Your first weekly boss"), and
   * unset where it is not known: then the server's last week's boss.
   */
  bossLast?: number | null;
  /**
   * The glance's count has begun (or there is none to wait for): the
   * screen that keeps the glance's clock starts it here, so the sounds,
   * haptics and frames keep the digits' time.
   */
  onCount?: () => void;
}) {
  const show = (s: ResultSection) => section === "all" || section === s;
  const debrief = section === "score";
  const { metrics: m, coach, tier1, anchors, ethosIndex, previousIndex } =
    result;
  const bossAgainst = topic !== null && bossLast !== undefined;
  const delta =
    ethosIndex !== null && lineScore !== null
      ? ethosIndex - lineScore
      : ethosIndex !== null && bossAgainst
        ? bossLast === null
          ? null
          : ethosIndex - bossLast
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
  /* The glance's clock starts with its count (the YAY wave): the digits
     start in a passive effect, which a busy mount puts 50 to 100 ms after
     the commit (measured on the fixture build), and the turn's note, the
     notch's dot and the stars are all timed from the count. A glance with
     no number has none to wait for. */
  const [countGo, setCountGo] = useState(false);
  const countStarted = () => {
    setCountGo(true);
    onCount?.();
  };
  const startsAtOnce = ethosIndex === null || reduced;
  useEffect(() => {
    if (!glancing || !timed || waiting || countGo) return;
    if (startsAtOnce) {
      countStarted();
      return;
    }
    /* A count that never reports (it cannot, but a clock must not hang on it). */
    const t = setTimeout(countStarted, 300);
    return () => clearTimeout(t);
    // `countStarted` only sets state and tells the screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glancing, timed, waiting, countGo, startsAtOnce]);
  /* The glance's sounds (#505), on the stars' own clock, once they go. */
  const glanceWin = { ...sounds, stars: m.stars };
  /* The glance's beats (the YAY wave): the screen's, when it keeps the
     clock for its header and lesson bar too, else the glance's own. */
  const ownBeats = useGlanceBeats({
    go: glancing && timed && !waiting && !timeline && countGo,
    live: timed,
    win: glanceWin,
    ethosIndex,
    line: lineScore,
    lead: leadMs,
    celebrate,
  });
  const beats = timeline ?? ownBeats;
  const glanceClock = beats.clock;
  const glanceGoes = glancing && timed && !waiting && !!sounds && beats.going;
  /* The coins the ledger credited (plan row 21), one ping a coin when the
     header's "+N" pops: never on a glance with no star, and not again
     where the comeback in the top slot is their sound. */
  const credited = beats.beats.coins && !beats.beats.coins.carried ? beats.beats.coins : null;
  useSoundCues(glanceGoes ? [...glanceCues(glanceWin, glanceClock), ...(credited ? coinCues(credited.n, credited.at) : [])] : null);
  /* And felt (#571, lib/haptic-cues.ts): each sound's moment at its ms,
     a star as its ding plays, the top moment on its own hits, the coins
     on their pings. Nothing on a loss (plan section 4): no near miss, no
     settle on a starless take. */
  useHapticCues(
    glanceGoes ? glanceHaptics(glanceWin, glanceClock, { coins: credited ? { n: credited.n, atMs: credited.at } : null }) : null
  );
  /* The app builds the glance's patterns before its first star (plan 5.4). */
  useEffect(() => {
    if (glancing && live) preloadHaptics(GLANCE_MOMENTS);
    // Once, on the glance's mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* When the take's own moment sounds: the top slot, after `three` on
     three stars. Say it better's proof token lands on it (#509). */
  const momentAt = reduced ? 0 : (beats.beats.top?.at ?? beats.beats.starsDone);
  const bubbleAt = timed && !reduced ? starsDone + (celebrate ? 240 : 0) : 0;
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    if (!celebrate || !timed || waiting) return;
    preloadPose("celebrate");
    if (glancing) return;
    const t = setTimeout(() => setCelebrating(true), starsDone);
    return () => clearTimeout(t);
  }, [celebrate, timed, waiting, starsDone, glancing]);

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
        stored={!!result.repId && streakLine}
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
        celebrate={celebrate}
        timeline={beats}
        onCount={countGo ? undefined : countStarted}
        bossAgainst={bossAgainst}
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
          return result.accuracy ? <AccuracyCard accuracy={result.accuracy} topic={topic} id={result.repId} /> : null;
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
              <p className="mt-1 text-caption text-stone-400">
                AI-generated feedback
                <br />
                <AiReport where="Results, Demos's read" id={result.repId} />
              </p>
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
          /* A take too short to score (P3, S3): its count against the bar
             at the head, the bar under it, and its measured numbers as
             one ledger line. No rows: each is a score out of 100, and the
             server gives such a take no score, not even a partial one
             (app/api/analyze/route.ts). Its length has no target: the
             bar is words, never "60 to 90 seconds". */
          if (result.scorable === false) {
            return (
              <section data-unscored>
                <h2 className="section-head">{unscoredTitle(m)}</h2>
                <p className="mt-1 text-caption text-stone-500">{unscoredNote(m)}</p>
                <p data-take-length data-take-ledger className="font-display mt-3 text-row">
                  {unscoredLedger(m)}
                </p>
              </section>
            );
          }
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
              {!coach && !view.sections.includes("capped") && (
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
                  scored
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
          <NotScored metrics={m} ledger />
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
              <br />
              <AiReport where="Results, the glance" id={result.repId} />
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
                <br />
                <AiReport where="Results, Tomorrow" id={result.repId} />
              </p>
            )}
          </div>
        </div>
      )}

      {show("score") && result.accuracy && (
        <div className="mt-7 w-full text-left">
          <AccuracyCard accuracy={result.accuracy} topic={topic} id={result.repId} />
        </div>
      )}

      {/* A take too short to score has no scores to list (P3, S3): its
          count, its bar and its numbers are NotScored's, above. */}
      {show("numbers") && result.scorable !== false && (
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
          {!coach && (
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
              scored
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
/** The baseline's line in the Delta's slot (#135): the first score is the floor. */
const DAY_ZERO = "Day 0. Everything after this has a number to beat.";

function Delta({
  delta,
  baseline,
  boss = false,
  against,
  first = false,
  line = false,
  small = false,
  className = "",
}: {
  delta: number | null;
  baseline: boolean;
  boss?: boolean;
  /** What the change is against, where the caller names it (the boss's "on your last boss", plan row 13). */
  against?: string;
  /** A first weekly boss: nothing earlier to beat, and the slot says so. */
  first?: boolean;
  /** Against your line (#532): over it in sage, under it in plain ink, never rust. */
  line?: boolean;
  small?: boolean;
  className?: string;
}) {
  /* Small is under a 56 hero, the Log stage's change line: 13/700. */
  const size = small ? "font-display text-link font-bold" : "font-display text-body font-bold";
  if (delta !== null && delta !== 0) {
    /* Under your line, or under your last boss, is plain ink as #532 has
       it: a comparison you set yourself is a number, never a warning. */
    const tone = delta > 0 ? "text-sage-700" : line || against ? "text-ink" : "text-rust";
    return (
      <p className={`${size} tabular-nums ${tone} ${className}`}>
        <Trend delta={delta} against={line ? lineWords(delta) : (against ?? (boss ? "on last week's boss" : "since last time"))} />
      </p>
    );
  }
  if (delta === null && first) {
    return <p className={`${size} text-sage-700 ${className}`}>{FIRST_BOSS}</p>;
  }
  if (delta === null && baseline) {
    return <p className={`${size} text-stone-500 ${className}`}>{DAY_ZERO}</p>;
  }
  return null;
}

/**
 * No score, never a score of zero. Saying "I don't know" over and over
 * has no fillers and a fine pace; reporting those numbers as an
 * achievement would be the app lying to you.
 *
 * The title is the glance's, the take's count against the scorer's bar
 * ("12 of 20 words"; "Not scored" for 20 or more words, mostly the same
 * few), and the line under it is the bar in the ledger's words (P3, S3:
 * one story on the glance, in Every number and here). What to do next is
 * Demos's, in his bubble under it. On a stored recording (`ledger`) its
 * measured numbers follow as one line, where a scored take lists its
 * scores: a take with no score has none to list.
 */
function NotScored({ metrics: m, centred = false, ledger = false }: { metrics: RepMetrics; centred?: boolean; ledger?: boolean }) {
  return (
    <div data-unscored className={centred ? "flex flex-col items-center" : "mt-5"}>
      {centred && (
        <span className="[&>span]:gap-3!">
          <Stars n={m.stars} size={40} arch />
        </span>
      )}
      <h2 className={`font-display text-title ${centred ? "mt-5" : ""}`}>{unscoredTitle(m)}</h2>
      <p className="mt-2 text-body text-stone-500 text-pretty">{unscoredNote(m)}</p>
      {ledger && (
        <p data-take-ledger className="font-display mt-3 text-row">
          {unscoredLedger(m)}
        </p>
      )}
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
  stored = false,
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
  celebrate,
  timeline,
  onCount,
  bossAgainst,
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
  /** The take was stored (it has a row): a take too short to score says it still counts toward the streak (P3). */
  stored?: boolean;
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
  celebrate: boolean;
  /** The glance's beats as they come (`useGlanceBeats`): every frame below lands on one. */
  timeline: GlanceTimeline;
  /** The count has begun: the glance's clock starts. */
  onCount?: () => void;
  /** The boss's Delta is against your last boss, or names your first (plan row 13). */
  bossAgainst: boolean;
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
  /* A sentence that goes on past the chip ("“um” at ▶0:02. 8 more words
     ...", P3) keeps its stop with the chip, so the stop never starts a
     line on its own. */
  const glueOf = (k: number): string => {
    const after = view.parts[k];
    return after?.kind === "text" ? (/^[.,;:!?]+/.exec(after.text)?.[0] ?? "") : "";
  };
  view.parts.forEach((part, i) => {
    if (part.kind === "moment") return;
    const next = view.parts[i + 1];
    const glued = view.parts[i - 1]?.kind === "moment" && chip ? glueOf(i).length : 0;
    const p = glued ? { ...part, text: part.text.slice(glued) } : part;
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
          {chip ? glueOf(i + 2) : ""}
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
  useGlanceFrame(timeline);
  const { beats } = timeline;
  const has = timeline.has;
  /* Demos's line waits for the take's last land (plan section 3), so he
     never talks over its moment: the bubble arrives on its beat. */
  const arrival = waiting ? "invisible" : timed ? (has("demos") ? "arrive" : "invisible") : "";
  /* His pose and the 12-piece burst: on `three`'s chord with three stars,
     else on the top moment's land (a best's strike, a lesson's chord). */
  const celebrating = celebrate && has("celebrate");
  /* The huge tier (the boss beaten, a game mastered): the score's block is
     struck and 24 pieces burst on its land, a second burst after three's. */
  const huge = beats.huge !== null && has("huge");
  const both = beats.huge !== null && beats.celebrateAt === beats.huge;
  const pieces = (n: number, key: string) => (
    <span key={key} aria-hidden className="earned-burst" data-pieces={n}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
  const burst = (
    <>
      {celebrating && !both && pieces(12, "twelve")}
      {huge && pieces(24, "huge")}
    </>
  );
  const greet = timed && !celebrate && !waiting && has("demos") ? SAID_AFTER_MS : undefined;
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
  const close = closeGoals({ slips: m.fillerCount + m.repairCount, durationS: m.durationS, stars: m.stars });
  /* A take too short to score asks one thing of itself (P3, S3): star 1's
     "20+ words", open. Stars 2 and 3 ask nothing of it: a slip goal
     ("Under 2 slips" on 9 seconds) named a bar it never reached. */
  const goals: readonly string[] = scorable ? close : [close[0], "", ""];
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
  /* What is earned beyond the stars lands with the take's top moment
     (plan rows 5 to 13): hidden until its land, then it stamps. A level's
     line enters on its first bell and reaches 1.0 on its D7, its dots
     popping on the bells. A line that is not earned (Presence, Accuracy)
     answers the count as the Delta does. */
  const top = beats.top;
  const stamped = (tone: "earned" | "plain") => !!top && tone === "earned";
  const stampClass = has("stamp") ? (top?.sound === "level" ? "earned-enter" : "earned-stamp") : "invisible";
  const dots = levelDots(top).map((t) => t - (top?.at ?? 0));
  /* A beaten boss's Delta is its line (plan row 13): it stamps on the home chord. */
  const deltaStamps = boss && top?.sound === "boss";
  const deltaClass = deltaStamps ? stampClass : counting ? "turn-after" : "invisible";
  const earnedClass = view.earned
    ? ethosIndex === null
      ? ""
      : stamped(view.earned.tone)
        ? stampClass
        : counting
          ? "turn-after"
          : "invisible"
    : "";
  /* The comeback's line comes with its first coin's ping (plan row 20). */
  const comebackPings = beats.coins && beats.coins.n === 3;
  const comebackClass = comebackPings ? (timeline.pings() > 0 ? "chip-pop" : "invisible") : counting ? "turn-after" : "invisible";
  /* The polite live region (plan section 4): the Delta and the earned line
     said once each, as each lands. Focus never moves. */
  const against = bossAgainst ? BOSS_AGAINST : againstLine && delta !== null ? lineWords(delta) : boss ? "on last week's boss" : "since last time";
  const deltaSaid =
    ethosIndex === null
      ? null
      : delta !== null && delta !== 0
        ? `${delta > 0 ? "Up" : "Down"} ${Math.abs(delta)} ${against}`
        : bossAgainst && boss && delta === null
          ? FIRST_BOSS
          : delta === null && baseline
            ? DAY_ZERO
            : null;
  const deltaLanded = deltaStamps ? has("stamp") : has("count");
  const earnedLanded = view.earned ? (ethosIndex !== null && stamped(view.earned.tone) ? has("stamp") : has("count")) : false;
  const announce = [deltaLanded ? deltaSaid : null, earnedLanded ? view.earned?.text : null].filter(Boolean).join(". ");
  /* One clock (plan section 3): the sounds and haptics count from the
     count's start, while a CSS animation counts from the first frame the
     glance drew, 50 to 100 ms before it on a busy mount (measured on the
     fixture build). The glance's CSS delays take that gap
     (`--glance-skew`, negative when the frame came first), so a star's
     stamp lands on its ding. */
  const root = useRef<HTMLDivElement>(null);
  const startedAt = timeline.startedAt;
  const going = timeline.going;
  useEffect(() => {
    if (!timed || waiting || !going) return;
    let raf = 0;
    let tries = 0;
    /* Two anchors: what started with the glance's first frame (the stars,
       the Delta's fade) and what started with the count (the turn's
       hairline and dot), each given its own gap back. */
    const startOf = (el: HTMLElement, sel: string) => {
      const at = el.querySelector(sel)?.getAnimations?.()[0]?.startTime;
      return at === null || at === undefined ? null : Number(at);
    };
    let first: number | null = null;
    let turn: number | null = null;
    const measure = () => {
      const el = root.current;
      const from = startedAt();
      if (!el || from === null) return;
      first ??= startOf(el, "[data-star-goals] .star-land, .turn-after, .goal-land");
      turn ??= startOf(el, ".turn-fill[data-turning]");
      const set = (name: string, at: number | null) => {
        const skew = at === null ? null : Math.round(at - from);
        if (skew !== null && Math.abs(skew) < 400) el.style.setProperty(name, `${skew}ms`);
      };
      set("--glance-skew", first);
      set("--turn-skew", turn);
      const wantsTurn = !!el.querySelector(".turn-fill[data-turning]");
      if ((first === null || (wantsTurn && turn === null)) && ++tries < 30) raf = requestAnimationFrame(measure);
    };
    raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [timed, waiting, going, startedAt]);
  return (
    <div ref={root} data-glance className="flex w-full flex-1 flex-col">
      <p data-glance-said aria-live="polite" className="sr-only">
        {timed ? announce : ""}
      </p>
      {/* Up to 24pt over the stars, so the header's back to the stars
          stays near 48 under a lesson's bar and under 64 without one (the
          review: the old 32pt spacer left a 70pt band under the header). */}
      {!plain && !beside && <div aria-hidden className="max-h-6 flex-1 basis-0" />}
      <div
        data-glance-score
        className={`mt-5 flex flex-col items-center text-center [@media(max-height:700px)]:mt-3 ${huge ? "card-thump" : ""}`}
      >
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
              crossAt={live ? beats.crossAt : null}
              onCount={onCount}
              srLabel="Your Ethos"
              className={`mt-4 justify-center [@media(max-height:700px)]:mt-2 ${counting ? "" : "invisible"}`}
            />
            {/* "▲ 3 since last time", the words on the screen (the review:
                a bare "▲ 3" said nothing about what it was against). */}
            {/* The answer waits for the count to land (#537): the turn is the window before it. */}
            <Delta
              delta={delta}
              baseline={baseline}
              boss={boss}
              against={bossAgainst ? BOSS_AGAINST : undefined}
              first={bossAgainst && boss && delta === null}
              line={againstLine}
              className={`mt-1 ${deltaClass}`}
            />
          </>
        ) : !scorable ? (
          <>
            {/* A take too short to score meets no goal, and its stars say
                so with their goals under them (#504): it was handed one
                "for showing up", which is participation (#10). */}
            {stars(m.stars, 0)}
            {/* Its count against the bar (P3, S3: "12 of 20 words"), the
                one story the sheet and the stored recording tell. */}
            <h2 className="font-display mt-3 text-title">{unscoredTitle(m)}</h2>
            {/* In the earned slot, which no unscored take fills: the day
                still counts (lib/streak.ts). Stone, never sage, and only
                where the take was stored. */}
            {stored && (
              <p data-streak-line className="mt-1 text-body font-semibold text-balance text-stone-500">
                {KEPT_LINE}
              </p>
            )}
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
            className={`mt-1 flex items-center gap-1.5 text-body font-semibold text-sage-700 ${comebackClass}`}
          >
            <Coin size={18} /> {COMEBACK_LINE}
          </p>
        )}
        {view.earned && (
          <p
            data-earned
            className={`mt-1 text-body font-semibold text-balance ${view.earned.tone === "earned" ? "text-sage-700" : "text-ink"} ${earnedClass}`}
          >
            {view.earned.levelUp ? (
              <LevelUpWords pieces={view.earned.levelUp.pieces} pops={timed && has("stamp") ? dots : null} />
            ) : (
              view.earned.text
            )}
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
              <div className={`min-w-0 flex-1 ${arrival}`}>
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
          <div data-coach-room className={`shrink-0 ${arrival}`}>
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
function LevelUpWords({ pieces, pops = null }: { pieces: LevelUpPiece[]; pops?: readonly number[] | null }) {
  /* On the glance (plan S6) the named traits' dots pop on the level's
     first three bells, `pops` ms after the line starts to enter. */
  let dot = 0;
  return (
    <>
      {pieces.map((p, i) => {
        if (typeof p === "string") return <Fragment key={i}>{p}</Fragment>;
        const toned = isTraitKey(p.key);
        const at = pops ? pops[dot] : undefined;
        dot++;
        return (
          <span key={i} className="whitespace-nowrap">
            <span
              aria-hidden
              data-trait={toned ? p.key : undefined}
              className={`mr-1.5 inline-flex align-[0.08em]${at !== undefined ? " dot-pop" : ""}`}
              style={at !== undefined ? ({ "--pop-at": `${at}ms` } as CSSProperties) : undefined}
            >
              <span className={toned ? "trait-dot" : "size-2 shrink-0 rounded-[2px] bg-stone-200"} />
            </span>
            {p.name}
          </span>
        );
      })}
    </>
  );
}
