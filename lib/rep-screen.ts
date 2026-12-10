/**
 * Rules of the recording screen (app/rep/page.tsx) worth a test, kept out
 * of the component so they can be read and checked on their own. The
 * screen stays mounted through Retake, Go again, Practice N of 3, Next
 * lesson and Another round, so most of these are about what one take may
 * claim when another came before it on the same day or the same screen.
 */

import { achievements } from "./achievements";
import type { RepRow } from "./client-data";
import type { LevelN } from "./games";
import type { RepMetrics } from "./metrics";
import { nextMilestones } from "./progress";
import {
  anticipation,
  endNote,
  personalBests,
  repairCue,
  type RewardMoment,
} from "./rewards";
import { bestMoment } from "./round-copy";
import type { RepairState, StreakState } from "./streak";

/**
 * The streak roll-up plays on the take that made today count, and only
 * there: the increment is the event (#226), and its chime is earned once
 * (#140). A second take of a day already spoken used to roll 6 to 7 and
 * play the fanfare again, and so did a take whose row never landed while
 * yesterday kept the streak alive.
 */
export function celebratesStreak(
  streak: StreakState,
  before: { didToday: boolean } | null
): boolean {
  return streak.current > 0 && streak.didToday && !(before?.didToday ?? false);
}

/**
 * The line under Record: what the next take is about to earn (#48). Read
 * on open and again after every take, so the next take on this screen
 * never repeats "This one keeps a 6-day streak alive" once the debrief
 * has said 7.
 */
export function recordCue(p: {
  reps: RepRow[];
  starMap: Record<string, number>;
  streak: StreakState;
  xp: number;
  /** The day after a miss, while two takes can keep it (lib/streak.ts repairState): its line leads. */
  repair?: RepairState | null;
  /** Your line (#532), or null where there is none to beat (no score yet, the weekly boss). */
  line?: number | null;
}): RewardMoment | null {
  return anticipation(
    nextMilestones({
      reps: p.reps,
      starMap: p.starMap,
      streak: p.streak,
      xp: p.xp,
      freezesEquipped: 0,
      achievements: achievements(p.reps),
    }),
    p.streak,
    p.repair ?? null,
    p.line ?? null
  );
}

/**
 * The line under the next Record once a take has landed, before its rows
 * are read back (closure.md row 14). Only the repair's line moves here:
 * the take that brought the first recording of 20+ words in says what the
 * second does, and the take that kept the day leaves nothing to say until
 * the read lands. The read replaces it with the stored truth; when that
 * read fails, this stands, so the line never asks for two recordings after
 * one is in (the review, 26 Nov). Any other take leaves the line alone.
 */
/**
 * The one line under Record, when two could stand there (the reel's
 * honest wins, builds 1 and 5). Today's scored recordings used
 * ("You've used today's 3 scored recordings...") takes the cue's place
 * once this phone is sure of it on a free plan, and holds the slot empty
 * while the plan is still being read, so nothing flips. The repair's line
 * wins over it: a capped take still has 20+ words, is stored scorable and
 * keeps the missed day (lib/streak.ts keptDays (d)), so the line that says
 * so stays and the used line waits until the repair is done.
 */
export function underRecord(p: {
  cue: RewardMoment | null;
  /** lib/scored-left.ts scoredUsed: this account, this local day, none left (ready screens never ask). */
  usedOnPhone: boolean;
  /** The plan as read: true Premium, false free, null not read yet. */
  plan: boolean | null;
  premium: boolean;
}): { cue: RewardMoment | null; used: boolean } {
  const used = p.usedOnPhone && !p.premium && p.cue?.repair !== true;
  if (!used) return { cue: p.cue, used: false };
  if (p.plan === true) return { cue: p.cue, used: false };
  return { cue: null, used: p.plan === false };
}

export function cueAfterTake(
  cue: RewardMoment | null,
  before: RepairState | null,
  after: RepairState | null
): RewardMoment | null {
  if (!before || after === before) return cue;
  if (!after) return null;
  return cue ? { ...cue, headline: repairCue(after) } : null;
}

/**
 * The records and the closing line on the results walk. A take too short
 * to score measured nothing (and earns no star since #504), so
 * it breaks no record and its closing line reads no number off it: a
 * one-word take used to end on "Zero fillers, 5 seconds, clean." It ends
 * on the streak, or on the count.
 */
export function takeRewards(p: {
  scorable: boolean;
  /** The history from before this take, captured up front (personalBests). */
  prior: RepRow[];
  metrics: RepMetrics;
  ethosIndex: number | null;
  streak: StreakState;
  repCount: number;
  /**
   * A game round's best at its level (M4): `before` from the snapshot
   * taken before the take (#53), `now` with this round in. "Best round
   * yet" leads the records when it went up; a first round breaks nothing.
   */
  gameBest?: {
    game: string;
    level: LevelN;
    before: number | null;
    now: number | null;
  } | null;
}): { bests: RewardMoment[]; closing: RewardMoment } {
  if (p.scorable) {
    const round = p.gameBest ? bestMoment({ gameId: p.gameBest.game, ...p.gameBest }) : null;
    return {
      bests: [
        ...(round ? [round] : []),
        ...personalBests(p.prior, p.metrics, p.ethosIndex),
      ],
      closing: endNote({
        metrics: p.metrics,
        streak: p.streak,
        repCount: p.repCount,
      }),
    };
  }
  // endNote's own last two lines, the ones that read nothing off the take.
  if (p.streak.current > 1) {
    return {
      bests: [],
      closing: {
        headline: `${p.streak.current} days running`,
        detail: "You showed up again.",
        tone: "earned",
      },
    };
  }
  return {
    bests: [],
    closing: {
      headline: `Recording ${p.repCount} logged`,
      // Nothing was measured, so it does not say so (#416 review).
      detail: "Kept. Give the next one 60 to 90 seconds.",
      tone: "neutral",
    },
  };
}

/**
 * The round's landing (F5, #140): the buzz when the reveal lands the
 * game's one thing (Q&A held, Speed rush or Interview landed). Never on
 * a miss and never twice in a round. Its sound is the glance's since
 * #505 (`glanceCues`' "round", after the stars), and the streak's moment
 * on the way out keeps its own: one take no longer has one sound, each
 * moment has its own. The mic is torn down by the results, so neither
 * can reach a recording.
 */
export function roundChimes(p: {
  /** The reveal landed a win (`roundWon`). */
  win: boolean;
  /** This round's reveal already landed (a step back to the score). */
  played: boolean;
}): boolean {
  return p.win && !p.played;
}

/**
 * Think time (DECISIONS #35) opens before a take, once. When it runs out
 * the screen goes back to Record, and that Record starts the take: it
 * used to open another thirty seconds, so only "I'm ready" could ever
 * start one.
 */
export function thinksFirst(frameStep: boolean, thoughtAlready: boolean): boolean {
  return frameStep && !thoughtAlready;
}

/**
 * What stands between a tapped exit and where it goes (DECISIONS #427):
 * at most one beat per exit, in this order. The streak's moment (#480)
 * first, on the first exit that leaves after the take that made today
 * count: after the results and before Today, never between a lesson's
 * practices, on Another round or on Retake, where it waits, owed, for the
 * exit that leaves. Then the save wall (#134) and a free account's taste
 * of a Premium game (#419) on any exit, as before; Since day one (#11,
 * #198 a) only on an exit that leaves the session (the header's back,
 * Back to the lesson, Next lesson, Go again). A beat not shown stays due
 * for the next exit that leaves. The reminder ask left the exit for the
 * glance itself (#430): people glance and leave.
 *
 * The moment is a celebration, not an ask, so after its Continue the
 * same exit goes on through the asks in their order, still at most one
 * (`afterStreak`): the save wall, the taste, Since day one. They cannot
 * wait for a later exit (the #480 review): the moment is owed by the
 * day's first take, so for someone who speaks once a day every exit that
 * leaves is the moment's, and Since day one (due from day 3) and the
 * taste (once, on today's free round) would never come.
 */
export type ExitBeat = "streak" | "gate" | "taste" | "pro" | null;

export function exitBeat(p: {
  /** The save wall is due (gateMoment). */
  gate: boolean;
  /** A free account's taste of a Premium game is due. */
  tasteDue: boolean;
  /** Since day one is due (proMomentDue). */
  proDue: boolean;
  /** The exit leaves the session. */
  leaves: boolean;
  /** The streak's moment is owed (lib/streak-moment.ts). */
  streakDue: boolean;
  /** This exit has just played the streak's moment: it never plays twice. */
  afterStreak?: boolean;
}): ExitBeat {
  if (p.leaves && p.streakDue && !p.afterStreak) return "streak";
  if (p.gate) return "gate";
  if (p.tasteDue) return "taste";
  if (p.leaves && p.proDue) return "pro";
  return null;
}

/**
 * Where the recording screen's back link goes when nothing sent a
 * `back`: the place a take of this kind is opened from. A game opens
 * from Practice, and its debrief already leaves to Practice; its back
 * link used to say Today.
 */
export function defaultBack(config: { kind: string; lessonId: string }): string {
  if (config.kind === "boss") return "/boss";
  if (config.lessonId.startsWith("game:")) return "/games";
  return "/";
}

/**
 * recording-4: the back control names where it goes, like every other
 * back in the app (BackLink, system-4), never a lowercase "back". The
 * names are the tab bar's.
 */
export function backLabel(href: string): string {
  const path = href.split(/[?#]/)[0];
  if (path === "/") return "Today";
  if (path === "/games") return "Practice";
  if (path === "/boss" || path.startsWith("/boss/")) return "Weekly boss";
  if (/^\/(lessons?|practice)\//.test(path)) return "Lesson";
  return "Back";
}

/**
 * Demos's line on the scoring wait (COPY-RULES, two registers, #560):
 * what he is doing while the route works, said beside him under the
 * take's length, where a game round's fact stands. The rows under the
 * panel stay the ledger; this is the frame. Seen on every take, so it
 * rotates by the day, the same all day. Each fits the panel's column
 * in two lines beside him (28 characters at most) and holds true for
 * the whole wait: no number, nothing a take could contradict.
 */
export const WAIT_LINES = [
  "Demos is listening back.",
  "Demos is timing your pauses.",
  "Demos is hunting for ums.",
] as const;

/** Which wait line a day gets: the same all day, a different one most days. */
export function waitLine(day: string): string {
  let n = 0;
  for (const c of day) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return WAIT_LINES[n % WAIT_LINES.length];
}
