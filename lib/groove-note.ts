/**
 * What a recording won, said over the record it goes on (components/result/Groove.tsx): one
 * title, one line under it, which is the fact, the figure a badge was won with, and at most one
 * picture of it. A recording that won nothing has no such page. Its groove is cut on Today, in front
 * of them (lib/result-fresh.ts), and nobody has to press past it.
 *
 * What was won leads, the rarest first, and only that one: the record going gold, a badge, a
 * game mastered, a lesson finished, a boss cut in gold. Before any of it, the day after a miss,
 * is why there is one more to do today. But a lesson is three days of somebody's, so one that
 * was finished by the same recording is said after whatever leads (`also`), and never not at all.
 *
 * Nothing is congratulated that did not go up. A lesson whose last is no better than its first
 * is all three done, which is worth its three rings, and says which of them was the best.
 *
 * The number a full record is for is how many white marks are on it: how many the first nine
 * had against the last nine. It is only ever said when it is fewer.
 */

import type { TraitId } from "@/content/traits";
import { PACE_ZONE } from "./glance";
import { BAND, PER_RECORD, type Groove, type Hue } from "./record";
import { markWord, type Said } from "./life";
import type { WonWith } from "./result-won";

/** what the label turns over to show, once it is on: the badge, that game's picture on gold, or the lesson's own three rings, ticked only where the last of them was better than the first */
export type Turned = { kind: "badge"; id: string } | { kind: "game"; id: string } | { kind: "lesson"; better: boolean; hue: Exclude<Hue, "cream"> };
export interface GrooveNote { title: string; line: string; turned?: Turned; /** the figure it was won with, which is the biggest thing on the page */ won?: WonWith }

const marksIn = (grooves: readonly Groove[]) => grooves.reduce((n, g) => n + g.nicks.length, 0);

export function grooveNote(p: {
  /** every recording there is on their records, this one with them */
  recordings: number;
  /** the grooves of the record that is on, this one the last */
  grooves: readonly Groove[];
  /** the recordings those are, for what to call the white marks */
  rows: readonly Pick<Said, "fillers">[];
  /** the day after a miss: what the second recording does */
  repair?: string | null;
  /** the hardest badge that was won on this one (lib/result-won.ts) */
  badge?: { id: string; name: string; line: string; won?: WonWith | null; easy?: boolean } | null;
  /** it was the last of a game's three days at three stars */
  mastered?: { id: string; name: string } | null;
  /** this was the last of a lesson's three, and how each of them went (`lessonCounts`) */
  lesson?: { title: string; hue: Exclude<Hue, "cream">; counts: LessonCounts | null } | null;
  /** a boss they beat, whose groove is cut in gold (lib/boss-fight.ts goldNote) */
  gold?: { title: string; line: string } | null;
}): GrooveNote | null {
  const { recordings: n, grooves } = p;
  const also = p.lesson ? ` And “${p.lesson.title}” is done.` : "";
  if (p.repair) return { title: p.repair, line: `You missed one yesterday. A second today covers it.${also}` };
  if (grooves.length === PER_RECORD) {
    const [then, now] = [marksIn(grooves.slice(0, BAND)), marksIn(grooves.slice(-BAND))];
    return { title: now < then ? "Fewer fillers than before" : "That’s gone gold", line: now < then ? `${n} recordings. The first nine${n > PER_RECORD ? " on this record" : ""} had ${then} ${markWord(p.rows, then)}, the last nine had ${now || "none"}.${also}` : `${n} recordings, and every groove on it is you.${also}` };
  }
  if (p.badge && !(p.badge.easy && p.gold)) return { title: p.badge.name, line: `${p.badge.line}${also}`, turned: { kind: "badge", id: p.badge.id }, ...(p.badge.won ? { won: p.badge.won } : null) };
  if (p.mastered) return { title: `${p.mastered.name}, mastered`, line: "Three days at level 3, three stars every time.", turned: { kind: "game", id: p.mastered.id } };
  if (p.lesson) {
    const { title, hue, counts } = p.lesson;
    if (counts?.better) return { title: "That’s a lesson done", line: `“${title}”, all three: ${counts.says}.`, turned: { kind: "lesson", better: true, hue } };
    /* they did all of it, and that is what is said. What they got, and which was the best of them, is theirs to make something of. */
    return { title: "All three done", line: counts ? `${counts.says[0].toUpperCase()}${counts.says.slice(1)}.${counts.best === null ? "" : ` The ${["first", "second", "last"][counts.best]} was the best of them.`}` : `“${title}”, all three.`, turned: { kind: "lesson", better: false, hue } };
  }
  return p.gold ?? null;
}

/** What the recordings of a lesson are counted in. A stored one keeps no count of its restarts or its different words, so a lesson about those is told by its scores. */
const UNIT: Partial<Record<TraitId, string>> = { fillers: "ums and likes", pause: "clean pauses", pace: "words a minute" };
const offPace = (wpm: number) => Math.max(0, PACE_ZONE[0] - wpm, wpm - PACE_ZONE[1]);

export interface LessonCounts {
  /** "4, then 4, then 3 ums and likes": the same thing counted in a lesson's three, in the order they were done */
  says: string;
  /** the last of them is better than the first */
  better: boolean;
  /** which was the best, from nought, or null where no one of them was */
  best: number | null;
}
/** A lesson's three, held against each other. Null while one of them is not known. */
export function lessonCounts(trait: TraitId, counts: readonly (number | null)[]): LessonCounts | null {
  if (counts.length < 2 || counts.some((c) => c === null)) return null;
  const all = counts.map((c) => Math.round(c!)), unit = UNIT[trait];
  /* the more the better, whatever it is that was counted */
  const good = all.map((c) => (trait === "fillers" ? -c : trait === "pace" ? -offPace(c) : c));
  const top = Math.max(...good), row = all.join(", then ");
  return { says: unit ? `${row} ${unit}` : `scores of ${row}`, better: good[good.length - 1] > good[0], best: good.filter((g) => g === top).length === 1 ? good.indexOf(top) : null };
}
