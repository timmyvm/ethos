/**
 * What one more groove means: the words over the record as it goes on
 * (components/result/Groove.tsx). One title and one or two sentences, from the
 * only person who has heard all of it, and at most one thing on the other side
 * of the label.
 *
 * What was won leads, the rarest first, and only that one: the record going gold,
 * a badge, a game mastered, a lesson finished, a boss cut in gold, a level, a best.
 * Before any of it, the day after a miss, is why there is one more to do today. A
 * recording with none of those gets one of his own lines, each on its own number,
 * and after those one of twelve in turn, a day each, so none is back within the week.
 * A second recording of the day says only that it is the second.
 *
 * The number a record is for is how many white marks are on it: how many the
 * first nine had against the last nine. It is only ever said when it is fewer.
 */

import type { TraitId } from "@/content/traits";
import { BAND, PER_RECORD, type Groove } from "./record";
import { markWord, type Said } from "./life";

/** what the label turns over to show, once it is on: the badge, that game's picture on gold, or a tick */
export type Turned = { kind: "badge"; id: string } | { kind: "game"; id: string } | { kind: "lesson" };
export interface GrooveNote { title: string; line: string; turned?: Turned }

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
/** Dry, and about the record or himself, never about how good they are. */
const ANY = [
  "Same voice, new groove.",
  "I only ever hold it by the edges.",
  "I’ve turned it up.",
  "The hole in the middle’s meant to be there.",
  "I’ll play that one again.",
  "It’s still warm.",
  "One more ring for me to dust.",
  "I’ve been asked not to dance.",
  "I’ve filed it under you.",
  "It goes round. I checked.",
  "I’ve cleaned the needle for the next one.",
  "It smells of new record in here.",
] as const;
const COUNTED = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** One of his, by the day. The next ones made that day are counted and that is all: a joke told twice before lunch is a machine. */
const hisLine = (day: number, today: number) => (today > 1 ? `That’s ${COUNTED[today] ?? today} today.` : ANY[((day % ANY.length) + ANY.length) % ANY.length]);

const marksIn = (grooves: readonly Groove[]) => grooves.reduce((n, g) => n + g.nicks.length, 0);

export function grooveNote(p: {
  /** every recording there is on their records, this one with them */
  recordings: number;
  /** the grooves of the record that is on, this one the last */
  grooves: readonly Groove[];
  /** the recordings those are, for what to call the white marks */
  rows: readonly Pick<Said, "fillers">[];
  /** which day it is, counted in days, and how many they have made on it, this one with them: whose turn it is among his lines */
  day?: number;
  today?: number;
  /** nothing in this one to joke about: it is kept, and that is all there is to say */
  plain?: boolean;
  /** the day after a miss: what the second recording does */
  repair?: string | null;
  /** the hardest badge that was won on this one (lib/result-won.ts) */
  badge?: { id: string; name: string; line: string; easy?: boolean } | null;
  /** it was the last of a game's three days at three stars */
  mastered?: { id: string; name: string } | null;
  /** this was the last of a lesson's three, and how each of them went ("4, then 4, then 3 ums and likes") */
  lesson?: { title: string; counts: string | null } | null;
  /** a boss they beat, whose groove is cut in gold (lib/boss-fight.ts goldNote) */
  gold?: { title: string; line: string } | null;
  /** a level, and what the next takes where that is near */
  level?: { title: string; line: string | null } | null;
  /** a best at something, and what it passed */
  best?: { title: string; line: string } | null;
  /** something else that was measured, already a sentence */
  earned?: string | null;
}): GrooveNote {
  const { recordings: n, grooves } = p;
  const full = grooves.length === PER_RECORD;
  const [then, now] = [marksIn(grooves.slice(0, BAND)), marksIn(grooves.slice(-BAND))];
  const fewer = grooves.length >= 2 * BAND && now < then;
  const word = (rows: readonly Pick<Said, "fillers">[], k: number) => markWord(rows, k);
  const on = "That’s on the record";
  const dot = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);

  if (p.plain) return { title: on, line: n === 1 ? "It’s kept." : "It’s kept, with the others." };
  if (full) return { title: "That’s gone gold", line: fewer ? `${n} recordings. The first nine${n > PER_RECORD ? " on this record" : ""} had ${then} ${word(p.rows, then)}, the last nine had ${now || "none"}.` : `${n} recordings, and every groove on it is you.` };
  const his = ONCE[n] ?? (fewer && n % 2 ? `The first nine on this record had ${then} ${word(p.rows, then)}. The last nine had ${now || "none"}.` : hisLine(p.day ?? n, p.today ?? 1));
  if (p.repair) return { title: p.repair, line: "You missed one yesterday. A second today covers it." };
  /* on somebody's first it is the first record they have ever seen here, and nothing else says what it is */
  if (p.badge && !(p.badge.easy && p.gold)) return { title: p.badge.name, line: n === 1 ? `${p.badge.line} And that’s your first groove. ${PER_RECORD} of them fill a record.` : p.badge.line, turned: { kind: "badge", id: p.badge.id } };
  if (n === 1) return { title: on, line: `Your first groove. The gaps are pauses${grooves[0]?.nicks.length ? ` and the white marks are ${word(p.rows, 2)}` : ""}. ${PER_RECORD} of these fill a record.` };
  if (p.mastered) return { title: `${p.mastered.name}, mastered`, line: "Three days at level 3, three stars every time.", turned: { kind: "game", id: p.mastered.id } };
  if (p.lesson) return { title: "That’s a lesson done", line: p.lesson.counts ? `“${p.lesson.title}”, all three: ${p.lesson.counts}.` : `“${p.lesson.title}”, all three.`, turned: { kind: "lesson" } };
  if (p.gold) return p.gold;
  if (p.level) return { title: p.level.title, line: p.level.line ?? his };
  if (p.best) return { title: p.best.title, line: dot(p.best.line) };
  return { title: on, line: p.earned ? dot(p.earned) : his };
}

/** What the recordings of a lesson are counted in. A stored one keeps no count of its restarts or its different words, so a lesson about those is told by the numbers themselves. */
const UNIT: Partial<Record<TraitId, string>> = { fillers: "ums and likes", pause: "clean pauses", pace: "words a minute" };

/** "4, then 4, then 3 ums and likes": the same thing counted in a lesson's three, in the order they were done. Null while one of them is not known. */
export function threeCounts(trait: TraitId, counts: readonly (number | null)[]): string | null {
  if (counts.length < 2 || counts.some((c) => c === null)) return null;
  const all = counts.join(", then ");
  const unit = UNIT[trait];
  return unit ? `${all} ${unit}` : `scores of ${all}`;
}
