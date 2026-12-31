/**
 * A skill, told in three screens and a recording (app/practice/[trait]): what it is,
 * the same thing said two ways, how it is done, and then they talk. This is its words
 * and what each screen knows; the stage is components/press/Walk.tsx, the drawing
 * components/lessons/SkillWalk.tsx. No reads and no React (lib/skill-walk.test.ts).
 */

import { LESSONS, type Lesson } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import { TRAIT, type TraitId } from "@/content/traits";
import { withFrom, type From } from "./back-from";
import type { RepRow } from "./client-data";
import { PACE_ZONE, outsidePace } from "./dimension-rows";
import { MIN_WORDS_TO_SCORE } from "./metrics";
import { skillOf, type Filed, type Life } from "./life";
import { lastTopicOf, practiceOf, talkOf } from "./next-practice";
import { repHref } from "./rep-href";
import { mean, shareOut } from "./log";
import { onDay } from "./say-view";
import { barsOf, countIn, countThen, lessonNext, printed, readingOf, sinceDayOne } from "./trait-sheet";
import { measured } from "./trait-readings";
import { curly } from "./typeset";

export const SKILL_STEPS = ["what", "ways", "how"] as const;
export type SkillStep = (typeof SKILL_STEPS)[number];

/** What he says on each. On the first he is in the picture of it; on the others there is only what he says, over what there is to hear or to pick. */
export function saysOf(skill: TraitId, step: SkillStep): string {
  const t = TRAIT[skill];
  if (step === "what") return `##${skillOf(skill).name}##\n${curly(t.why)}`;
  return step === "ways" ? curly(t.walkthrough.ask) : "Three ways to do it. Pick one for your next minute.";
}
/** What he says to which of the two they pressed. The other one is put right by what they hear next, so he only says what to listen for. */
export const answerTo = (skill: TraitId, better: boolean): string => (better ? "That’s the one." : curly(TRAIT[skill].walkthrough.other));
export const CTA: Record<SkillStep, string> = { what: "Show me", ways: "How to do it", how: "Talk for a minute" };

/** The newest recording that has a number for this skill, and what it is. */
function lastOf(skill: TraitId, rows: readonly RepRow[]): { row: RepRow; v: number } | null {
  for (let i = rows.length - 1; i >= 0; i--) {
    const v = measured(rows[i]) ? readingOf(skill, rows[i]) : null;
    if (v !== null) return { row: rows[i], v };
  }
  return null;
}
/** Over the key on the last of them: where they are now, which is what the next minute is held against. */
export function lastTime(skill: TraitId, rows: readonly RepRow[] | null): { now: string; of: string } | null {
  const last = rows && lastOf(skill, rows);
  const had = last && countIn(skill, last.row);
  return had && { now: had.n, of: `${had.of}, last time` };
}

/**
 * Where Talk goes. From the skill it is that skill's own next practice, so that a minute
 * talked from here is on the record as one, as it is from everywhere else, and it comes back
 * for the last screen. With `lesson` it is the one they pressed (lib/lesson-view.ts
 * `lessonHref`), and it comes back to that lesson's own page. With nothing known of what
 * they have done it is the first practice there is.
 */
export function talkFrom(skill: TraitId, { life, filed, pool, way, from, lesson: asked = null }: { life: Known; filed: readonly Filed[]; pool: Pool; /** which of the three they picked, and the recorder says it to them */ way?: number; from?: From; lesson?: Lesson | null }): string {
  const { lesson, practice } = asked ? practiceIn(asked, life) : nextIn(skill, life);
  const talk = talkOf({ lesson, practice, skill, left: 0 }, { pool, last: lastTopicOf(filed, pool) });
  return repHref({ lesson: lesson.id, q: String(practice), topic: talk.swapped ? talk.topic.id : undefined, tip: way, back: withFrom(asked ? `/lessons/${asked.id}` : `/practice/${skill}?done=1`, from) });
}
/** What they have done, or null where that is not known. */
type Known = Pick<Life, "lessons" | "practices"> | null;
const practiceIn = (lesson: Lesson, life: Known) => ({ lesson, practice: practiceOf(lesson, life?.practices[lesson.id] ?? []) });
const nextIn = (skill: TraitId, life: Known) => practiceIn(life ? lessonNext(skill, life) : LESSONS.find((l) => l.trait === skill)!, life);
/** The one of the three he would try: what that practice leads with anyway (content/lessons.ts). */
export const hisWay = (skill: TraitId, life: Known): number => (nextIn(skill, life).practice - 1) % TRAIT[skill].howTo.length;

/* ----------------------------------------------------------- back from talking */

/** How that one went against the one before it. `none` is not one of what is counted, whatever came before; `first` has nothing before it. */
type Went = "first" | "none" | "better" | "same" | "other";
export interface After {
  /** the title: each is true by itself, whoever reads it */
  title: string;
  went: Went | null;
  /** the number, or null where that recording has none */
  now: string | null;
  /** what it is of, and what it was the time before */
  of: string;
  /** what there is to say besides: which way is better, for a first one, and where an easy pace is */
  line: string | null;
}

/** What is counted because there should be less of it: none at all is as good as it gets. */
const FEWER: readonly TraitId[] = ["fillers", "repairs"];
/** What a title says when it is neither better nor the same. It says which way, and never that it is worse: one recording is not a story. */
const OTHER: Record<TraitId, (up: boolean, /** and so were there, whichever was the longer recording */ counted: boolean) => string> = {
  fillers: (_, counted) => (counted ? "A few more than last time" : "Closer together than last time"),
  repairs: (_, counted) => (counted ? "A few more than last time" : "Closer together than last time"),
  pause: (_, counted) => (counted ? "Fewer than last time" : "Further apart than last time"),
  pace: (up) => (up ? "Faster than last time" : "Slower than last time"),
  range: () => "Fewer different words than last time",
};

/** Which way is better, for a first number: nobody can tell that from a figure alone. One that cannot get any better says so. */
function nextTime(skill: Exclude<TraitId, "pace">, said: number): string | null {
  if (FEWER.includes(skill)) return said < 0.05 ? null : "Next time, fewer.";
  return skill === "range" && said >= 99.5 ? "That’s as high as it goes." : "Next time, more.";
}
/** Pace has a right place and not a right way. A big 212 over "something to beat" told somebody who had talked far too fast to go faster, so it is held against the stretch that is easy to follow, every time. */
const paceSays = (wpm: number) => `${outsidePace(wpm) ?? `Inside the ${PACE_ZONE.lo} to ${PACE_ZONE.hi} that’s easy to follow`}.`;

/**
 * Back from talking: the number that recording made, held against the one before it. A
 * recording that measured nothing says so, and why.
 */
export function afterOf(skill: TraitId, rows: readonly RepRow[]): After {
  const newest = rows.at(-1);
  const said = newest && measured(newest) ? readingOf(skill, newest) : null;
  if (!newest || said === null) return { title: "Too short to count", went: null, now: null, of: "", line: `It takes ${MIN_WORDS_TO_SCORE} words. It’s in your Log all the same.` };
  const before = lastOf(skill, rows.slice(0, -1));
  const is = countIn(skill, newest)!, had = before && countIn(skill, before.row);
  const now = is.n, was = had && had.n;
  /* as far as one recording has to be from another before anything is made of it (lib/trait-sheet.ts) */
  const further = (a: number, b: number) => sinceDayOne(skill, a, b) !== null;
  const easy = (wpm: number) => skill === "pace" && outsidePace(wpm) === null;
  const went: Went = FEWER.includes(skill) && now === "0" ? "none" : !before ? "first" : further(said, before.v) ? "better" : further(before.v, said) ? "other" : "same";
  const title = went === "none" ? "Not one" : went === "first" ? "That’s your first one" : went === "better" ? "That’s better" : went === "other" ? OTHER[skill](said > before!.v, skill === "pause" ? parseInt(now, 10) < parseInt(was!, 10) : parseInt(now, 10) > parseInt(was!, 10)) : easy(said) ? `Easy to follow${easy(before!.v) ? " again" : ""}` : now === was ? "Same as last time" : "About the same as last time";
  /* a count is held against the last one with how long each of them was, because the two are never as long as each other */
  const against = !had || (now === was && is.seconds === had.seconds) ? "" : is.seconds === null && went === "better" ? `, ${said < before!.v ? "down" : "up"} from ${was}` : `, ${countThen(had)} last time`;
  return { title, went, now, of: `${is.of}${against}`, line: skill === "pace" ? paceSays(said) : before ? null : nextTime(skill, said) };
}

export interface LineSoFar {
  /** how tall each is, 0 to 1, the oldest first */
  bars: number[];
  /** the numbers at its two ends, and when the first of them was: "on day 1", "on 12 Nov" */
  first: string;
  last: string;
  when: string;
  /** how many recordings are on it */
  of: number;
}
/** As many places as leave Demos his own at the end of the line (components/lessons/SkillAfter.tsx): on every phone all of him is past the last of them. */
const SO_FAR = 13;
/** Every one of these there has been, for the line he stands at the end of. `whole` when `rows` goes back to day one. Null where none has one. */
export function soFar(skill: TraitId, rows: readonly RepRow[], whole: boolean, now: Date = new Date()): LineSoFar | null {
  const kept = rows.filter(measured);
  const read = kept.flatMap((r) => { const v = readingOf(skill, r), had = countIn(skill, r); return v === null || !had ? [] : [{ id: r.id, at: r.created_at, v, had }]; });
  if (!read.length) return null;
  const n = read.map((r) => r.v);
  return {
    bars: barsOf(skill, shareOut(n, SO_FAR).map(mean)),
    first: read[0].had.n,
    last: read[read.length - 1].had.n,
    when: `${read[0].had.seconds === null ? "" : `in\u00a0${read[0].had.seconds} seconds `}${whole && read[0].id === kept[0].id ? "on day\u00a01" : onDay(read[0].at, now)}`,
    of: n.length,
  };
}
