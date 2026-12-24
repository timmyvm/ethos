/**
 * What one more groove means: the words over the record as it goes on
 * (components/result/Groove.tsx). One title and one or two sentences, from the
 * only person who has heard all of it.
 *
 * What is true comes first and is said once: why there is one more to do today,
 * the record going gold, a lesson finished, a whole ring, a level, a first. A
 * recording with none of those gets one of his own lines, each on its own
 * number, and after those one of a few in turn.
 *
 * The number a record is for is how many white marks are on it: how many the
 * first nine had against the last nine. It is only ever said when it is fewer.
 */

import type { TraitId } from "@/content/traits";
import { BAND, PER_RECORD, type Groove } from "./record";
import { markWord, type Said } from "./life";

export interface GrooveNote { title: string; line: string }

/** Each of these is said once, on its own recording. */
const ONCE: { readonly [recording: number]: string } = {
  2: "Two grooves. It’s a very short album.",
  3: "Three. I’ve started humming.",
  5: "Five. I’d buy that.",
  9: "Nine. I’d know you anywhere.",
  12: "Side A’s coming along.",
  18: "Eighteen. I’ve made shelf space.",
  24: "My neighbours know every word.",
  27: "Twenty seven. The needle’s worn.",
  36: "Thirty six. Nine more for gold.",
  46: "The difficult second album.",
  100: "A hundred. They’ll want a box set.",
};
const ANY = ["I’ll play that one again.", "I’ve turned it up.", "Same voice, new groove.", "That’s going round my head all day."] as const;

const marksIn = (grooves: readonly Groove[]) => grooves.reduce((n, g) => n + g.nicks.length, 0);

export function grooveNote(p: {
  /** every recording there is on their records, this one with them */
  recordings: number;
  /** the grooves of the record that is on, this one the last */
  grooves: readonly Groove[];
  /** the recordings those are, for what to call the white marks */
  rows: readonly Pick<Said, "fillers">[];
  /** nothing in this one to joke about: it is kept, and that is all there is to say */
  plain?: boolean;
  /** the day after a miss: what the second recording does */
  repair?: string | null;
  /** this was the last of a lesson's three, and how each of them went ("4, 4 and 3 fillers") */
  lesson?: { title: string; counts: string | null } | null;
  /** this was the ninth of a skill */
  ring?: string | null;
  /** a level, or several: the heading is that and the line what it means, or his where there is nothing to add (lib/glance.ts wonHead) */
  won?: { title: string; line: string | null } | null;
  /** a first, a best at what it was for: already a sentence */
  earned?: string | null;
}): GrooveNote {
  const { recordings: n, grooves } = p;
  const full = grooves.length === PER_RECORD;
  const [then, now] = [marksIn(grooves.slice(0, BAND)), marksIn(grooves.slice(-BAND))];
  const fewer = grooves.length >= 2 * BAND && now < then;
  const word = (rows: readonly Pick<Said, "fillers">[], k: number) => markWord(rows, k);
  const on = "That’s on the record";

  if (p.plain) return { title: on, line: n === 1 ? "It’s kept." : "It’s kept, with the others." };
  if (full) return { title: "That’s gone gold", line: fewer ? `${n} recordings. The first nine${n > PER_RECORD ? " on this record" : ""} had ${then} ${word(p.rows, then)}, the last nine had ${now || "none"}.` : `${n} recordings, and every groove on it is you.` };
  if (p.repair) return { title: on, line: /[.!?]$/.test(p.repair) ? p.repair : `${p.repair}.` };
  if (n === 1) return { title: on, line: `Your first groove. The gaps are your pauses${grooves[0]?.nicks.length ? ` and the white marks are your ${word(p.rows, 2)}` : ""}. ${PER_RECORD} of these fill a record.` };
  if (p.ring) return { title: `That’s the whole ${p.ring} ring`, line: p.lesson?.counts ? `Nine recordings. The last three had ${p.lesson.counts}.` : "Nine recordings, all of them about one thing." };
  if (p.lesson) return { title: "That’s a lesson done", line: p.lesson.counts ? `“${p.lesson.title}”, all three of them: ${p.lesson.counts}.` : `“${p.lesson.title}”, all three of them.` };
  const his = ONCE[n] ?? (fewer && n % 2 ? `The first nine on this record had ${then} ${word(p.rows, then)}. The last nine had ${now || "none"}.` : ANY[n % ANY.length]);
  if (p.won) return { title: p.won.title, line: p.won.line ?? his };
  return { title: on, line: p.earned ?? his };
}

/** What the recordings of a lesson are counted in. A stored one keeps no count of its restarts or its different words, so a lesson about those is told by the numbers themselves. */
const UNIT: Partial<Record<TraitId, string>> = { fillers: "fillers", pause: "clean pauses", pace: "words a minute" };

/** "4, 4 and 3 fillers": the same thing counted in a lesson's three, in the order they were done. Null while one of them is not known. */
export function threeCounts(trait: TraitId, counts: readonly (number | null)[]): string | null {
  if (counts.length < 2 || counts.some((c) => c === null)) return null;
  const all = `${counts.slice(0, -1).join(", ")} and ${counts[counts.length - 1]}`;
  const unit = UNIT[trait];
  return unit ? `${all} ${unit}` : `scores of ${all}`;
}
