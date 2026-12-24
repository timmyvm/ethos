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
import { MOST_PAUSES, type RewardMoment } from "./rewards";
import { TRAITS, type LevelUp } from "./traits";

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

const TRAIT_RECORD: Partial<Record<TraitId, string>> = { fillers: "Cleanest recording yet", pause: MOST_PAUSES };

/** He is the one standing there saying it: what the engine says about Demos, he says about himself. */
export const inHisWords = (text: string): string =>
  text.replace(/\b(?:he|Demos) (cuts? in|asks?)\b/gi, (_, did: string) => `I ${did.replace(/^(cut|ask)s/, "$1")}`);

const UP = ["", "", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const listed = (all: readonly string[]) => (all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}` : all[0]);
/** More of the same than this is not a thing to look forward to, so it is not said. */
const NEAR = 9;

/** "Pausing and Restarts, both to level 2.", or by level where they are not at one. */
function wentUp(ups: readonly LevelUp[]): string {
  const at = (to: number) => listed(ups.filter((u) => u.to === to).map((u) => TRAITS.find((t) => t.key === u.key)!.name));
  const levels = [...new Set(ups.map((u) => u.to))].sort((a, b) => b - a);
  return `${levels.length > 1 ? levels.map((to) => `${at(to)} to level ${to}`).join(", ") : `${at(levels[0])}, ${ups.length === 2 ? "both" : "all"} to level ${levels[0]}`}.`;
}

/**
 * What it won that is worth the heading: a game's next level, or the last of them,
 * or the skills that went up. Under it is what that means: what a level takes is said
 * in recordings, because XP is only ever the account's (lib/traits.ts). Where there
 * is nothing worth saying under it the line is left to him.
 */
export function wonHead(p: { ladderMoment?: RewardMoment | null; levelUp?: readonly LevelUp[] | null }): { title: string; line: string | null } | null {
  if (p.ladderMoment) return { title: p.ladderMoment.headline, line: inHisWords(p.ladderMoment.detail) || null };
  const ups = p.levelUp ?? [];
  if (ups.length > 1) return { title: `${UP[ups.length]} skills went up`, line: wentUp(ups) };
  if (!ups.length) return null;
  const [{ key, to, more }] = ups;
  return { title: `Level ${to} in ${TRAITS.find((t) => t.key === key)!.name}`, line: more <= NEAR ? `${more === 1 ? "One" : more} more like this one for level ${to + 1}.` : null };
}

/**
 * The one other thing worth saying as it goes on the record, the first that is
 * true: a record at what the recording was for, a game's best round, or what the
 * camera made of it on a plan that shows it.
 */
export function earnedLine(p: {
  bests: readonly RewardMoment[];
  trait: TraitId;
  presence?: { score: number; previous: number | null } | null;
}): string | null {
  const record = TRAIT_RECORD[p.trait];
  for (const headline of [record, "Best round yet"]) if (headline && p.bests.some((b) => b.headline === headline)) return headline;
  if (!p.presence) return null;
  const { score, previous } = p.presence;
  return `Your Presence was ${score}${previous !== null && score > previous ? `, up ${score - previous}` : ""}`;
}

/** What a game's ladder asks of the next round: its second sentence, with the noun it left to the first. Null once the game is mastered. */
export function ladderCue(line: string): string | null {
  const first = line.match(/[.!?]\s+(?=\S)/);
  const rest = first ? line.slice((first.index ?? 0) + first[0].length).trim() : "";
  if (!rest) return null;
  return rest
    .replace(/^One more on another day opens/, "Another day’s round opens")
    .replace(/^One more(?= opens)/, "One more round")
    .replace(/^Two on two different days open/, "Two days’ rounds open");
}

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
