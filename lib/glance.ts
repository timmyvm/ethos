/**
 * What has to be known about a recording to talk about it: the one skill it was
 * for, whether it is somebody's first, what else it earned, and how the other two
 * of its lesson went (the week's boss is lib/boss-fight.ts). The results
 * (components/result/ResultFlow.tsx) read all of it from here; the words are in
 * lib/score-view.ts, lib/heard.ts and lib/groove-note.ts.
 *
 * Every number is a field of a recording or a second in it. Where one is not
 * known the answer is null, and nothing is said.
 */

import type { TraitId } from "@/content/traits";
import { parsePracticeId } from "./lesson-progress";
import { traitForSaid } from "./lesson-up-next";
import { recordingTrait } from "./log";
import type { Pause } from "./metrics";
import { heldPauseMarks } from "./pause-mark";

/** Playing a filler starts a second before it and stops a second and a half after. */
export const FILLER_LEAD_S = 1;
export const FILLER_TAIL_S = 1.5;
/** The words a minute that are easy to follow. */
export const PACE_ZONE: readonly [number, number] = [130, 160];

/** m:ss, as every second of a recording is written. */
export function clock(t: number): string {
  const s = Math.max(0, t);
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

/**
 * Said of one too short to score that was kept: a fact, never something earned.
 * The day still counts, which any stored recording does (lib/streak.ts
 * computeStreak). Never of one sent with no session, which is not stored.
 */
export const KEPT_LINE = "This one still counts for today.";

/** What it was for: its lesson's skill, else Today's, else fillers, which every recording has a count of (a topic of their own, the boss, an upload). */
export function glanceTrait(config: { lessonId: string; practice?: { trait: TraitId } | null }): TraitId {
  return recordingTrait({ lesson_id: config.lessonId }) ?? config.practice?.trait ?? "fillers";
}

/* ---------------------------------------------------------- their first */

/**
 * Somebody's first scored recording: none before it, a number of its own and none
 * to hold it against. A game's round says its round instead. Not known is never first.
 */
export function baselineTake(p: { repCountBefore: number | null; ethosIndex: number | null; previousIndex: number | null; game?: boolean }): boolean {
  return p.repCountBefore === 0 && p.ethosIndex !== null && p.previousIndex === null && !p.game;
}

/**
 * The introduction asked what bothers them, and he said what he would count for it
 * (content/portfolio.ts PAINS). The first recording answers that before anything
 * else: "You said rushing. 184 words a minute." The skill to talk about, or null
 * where there is nothing to add: fillers lead already, whoever is talking.
 */
export function firstAnswers(p: { /** what they picked, as the app repeats it back */ said: string | null | undefined; scorable?: boolean; capped?: boolean }): TraitId | null {
  if (!p.said || p.scorable === false || p.capped) return null;
  const trait = traitForSaid(p.said);
  return trait === "fillers" ? null : trait;
}

/* ------------------------------------------------------- what it earned */

/** A new best number, as lib/rewards.ts names it. The score says that one itself. */
export const BEST_ETHOS = "Best Ethos yet";

/** What the camera made of it, on a plan that shows it. */
export const presenceLine = ({ score, previous }: { score: number; previous: number | null }): string => `Your Presence was ${score}${previous !== null && score > previous ? `, up ${score - previous}` : ""}`;

/* ------------------------------------------------- the end of a lesson */

/** What a lesson's ending reads off one of its three: a stored row, or the one on the screen. */
export interface PracticeTake {
  fillers: number;
  pauses: Pause[];
  wpm: number;
  index: number | null;
}

/** One practice's own count, in the lesson's skill. A stored row keeps no count of restarts or of different words, so those two count the number itself. */
export function practiceCount(trait: TraitId, t: PracticeTake): number | null {
  if (trait === "fillers") return t.fillers;
  if (trait === "pause") return heldPauseMarks(t.pauses ?? []).landed;
  if (trait === "pace") return t.wpm;
  return t.index;
}

/**
 * The lesson's three, the newest recording of each (rows oldest first, as
 * fetchReps gives them), this one read off the screen so one still being saved is
 * counted. Null while any of the three has none: a lesson is done when all of it is.
 */
export function lessonTakes(p: {
  lessonId: string;
  of: number;
  practice: number;
  current: PracticeTake;
  rows: readonly { lesson_id: string | null; filler_count: number; pauses: Pause[] | null; wpm: number; ethos_index: number | null }[];
}): PracticeTake[] | null {
  const out: PracticeTake[] = [];
  for (let n = 1; n <= p.of; n++) {
    if (n === p.practice) {
      out.push(p.current);
      continue;
    }
    /* on whatever topic: one they swapped is on the end of the id, and it is still this practice */
    const row = [...p.rows].reverse().find((r) => { const x = parsePracticeId(r.lesson_id); return x?.lessonId === p.lessonId && x.practice === n; });
    if (!row) return null;
    out.push({ fillers: row.filler_count, pauses: row.pauses ?? [], wpm: row.wpm, index: row.ethos_index });
  }
  return out;
}
