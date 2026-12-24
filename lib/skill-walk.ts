/**
 * A skill, told in three screens and a recording (app/practice/[trait]): what it is,
 * the same thing said two ways, how it is done, and then they talk. This is its words
 * and what each screen knows; the stage is components/press/Walk.tsx, the drawing
 * components/lessons/SkillWalk.tsx. No reads and no React (lib/skill-walk.test.ts).
 */

import { LESSONS } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import { TRAIT, type TraitId } from "@/content/traits";
import { withFrom, type From } from "./back-from";
import type { RepRow } from "./client-data";
import { PACE_ZONE, outsidePace } from "./dimension-rows";
import { MIN_WORDS_TO_SCORE } from "./metrics";
import { MEASURES } from "./lesson-view";
import { skillOf, type Filed, type Life } from "./life";
import { lastTopicOf, practiceOf, talkOf } from "./next-practice";
import { repHref } from "./rep-config";
import { mean, shareOut } from "./log";
import { onDay } from "./say-view";
import { barsOf, lessonNext, printed, readingOf, sinceDayOne } from "./trait-sheet";
import { measured } from "./trait-readings";
import { curly } from "./typeset";

export const SKILL_STEPS = ["what", "ways", "how"] as const;
type SkillStep = (typeof SKILL_STEPS)[number];

/** What he says on each, with him in the middle on the first and leaning on what there is to read on the others. */
export function saysOf(skill: TraitId, step: SkillStep): string {
  const t = TRAIT[skill];
  if (step === "what") return `##${skillOf(skill).name}##\n${curly(t.why)}`;
  return step === "ways" ? curly(t.walkthrough.ask) : "Three ways to do it. Pick one for your next minute.";
}
export const CTA: Record<SkillStep, string> = { what: "Show me", ways: "How to do it", how: "Talk for a minute" };

/** Over the key on the last of them: where they are now, which is what the next minute is held against. */
export function lastTime(skill: TraitId, rows: readonly RepRow[] | null): string | null {
  const last = rows?.findLast((r) => measured(r) && readingOf(skill, r) !== null);
  return last ? `Last time: ${printed(skill, readingOf(skill, last)!)} ${MEASURES[skill]}` : null;
}

/**
 * Where Talk goes: the skill's own next practice, so that a minute talked from here
 * is on the record as one, as it is from everywhere else. It comes back for the last
 * screen. With nothing known of what they have done it is the skill's first.
 */
export function talkFrom(skill: TraitId, { life, filed, pool, way, from }: { life: Known; filed: readonly Filed[]; pool: Pool; /** which of the three they picked, and the recorder says it to them */ way?: number; from?: From }): string {
  const { lesson, practice } = nextIn(skill, life);
  const talk = talkOf({ lesson, practice, skill, left: 0 }, { pool, last: lastTopicOf(filed, pool) });
  return repHref({ lesson: lesson.id, q: String(practice), topic: talk.swapped ? talk.topic.id : undefined, tip: way, back: withFrom(`/practice/${skill}?done=1`, from) });
}
/** What they have done, or null where that is not known. */
type Known = Pick<Life, "lessons" | "practices"> | null;
function nextIn(skill: TraitId, life: Known) {
  const lesson = life ? lessonNext(skill, life) : LESSONS.find((l) => l.trait === skill)!;
  return { lesson, practice: practiceOf(lesson, life?.practices[lesson.id] ?? []) };
}
/** The one of the three he would try: what that practice leads with anyway (content/lessons.ts). */
export const hisWay = (skill: TraitId, life: Known): number => (nextIn(skill, life).practice - 1) % TRAIT[skill].howTo.length;

export interface After {
  /** what he says over it */
  say: string;
  /** the number, or null where that recording has none */
  now: string | null;
  /** the one before it */
  then: string | null;
  unit: string;
  better: boolean;
  /** under the number: what it is held against, or what there is to say where there is none */
  line: string;
}

/** Which way is better, for a first number: nobody can tell that from a figure alone. One that cannot get any better says so. */
function nextTime(skill: Exclude<TraitId, "pace">, said: number): string {
  if (skill === "fillers" || skill === "repairs") return said < 0.05 ? "That’s as low as it goes." : "Next time, fewer.";
  return skill === "range" && said >= 99.5 ? "That’s as high as it goes." : "Next time, more.";
}
/** Pace has a right place and not a right way. A big 212 over "something to beat" told somebody who had talked far too fast to go faster, so it is held against the stretch that is easy to follow, every time. */
const paceSays = (wpm: number) => `${outsidePace(wpm) ?? `Inside the ${PACE_ZONE.lo} to ${PACE_ZONE.hi} that’s easy to follow`}.`;

/**
 * Back from talking: the number that recording made, held against the one before it.
 * It says which way it went only when it went the right way. A recording that measured
 * nothing says so, and why.
 */
export function afterOf(skill: TraitId, rows: readonly RepRow[]): After {
  const unit = MEASURES[skill];
  const newest = rows.at(-1);
  const said = newest && measured(newest) ? readingOf(skill, newest) : null;
  if (!newest || said === null) return { say: "That one was too short to count.", now: null, then: null, unit, better: false, line: `A number needs ${MIN_WORDS_TO_SCORE} words. It’s in your Log all the same.` };
  const prev = rows.slice(0, -1).findLast((r) => measured(r) && readingOf(skill, r) !== null);
  const was = prev ? readingOf(skill, prev)! : null;
  const better = was !== null && sinceDayOne(skill, said, was) !== null;
  const before = was === null ? null : printed(skill, was) === printed(skill, said) ? "The same as the time before." : `It was ${printed(skill, was)} the time before.`;
  const about = skill === "pace" ? paceSays(said) : was === null ? nextTime(skill, said) : null;
  return {
    say: was === null ? "That’s your first number." : better ? (said < was ? "Down. The good kind of down." : "Up. That’s the right way.") : "That’s one more on the record.",
    now: printed(skill, said),
    then: was === null ? null : printed(skill, was),
    unit,
    better,
    line: [about, before].filter(Boolean).join(" "),
  };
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
const SO_FAR = 26;
/** Every one of these there has been, for the line under the number. `whole` when `rows` goes back to day one. Null where none has one. */
export function soFar(skill: TraitId, rows: readonly RepRow[], whole: boolean, now: Date = new Date()): LineSoFar | null {
  const kept = rows.filter(measured);
  const read = kept.flatMap((r) => { const v = readingOf(skill, r); return v === null ? [] : [{ id: r.id, at: r.created_at, v }]; });
  if (!read.length) return null;
  const n = read.map((r) => r.v);
  return {
    bars: barsOf(skill, shareOut(n, SO_FAR).map(mean)),
    first: printed(skill, n[0]),
    last: printed(skill, n[n.length - 1]),
    when: whole && read[0].id === kept[0].id ? "on day 1" : onDay(read[0].at, now),
    of: n.length,
  };
}
