/**
 * What Talk is for (docs/duo/plan.md, decision 4).
 *
 * ONE SELECTOR. The record on Today, the command menu, the reminder on the phone
 * and the one the server sends all open the same recording: the next practice of
 * the skill they are on (lib/life.ts `lifeOf`), on that practice's own topic.
 * So today's recording is a lesson's, every one of them moves something, and
 * somebody who only ever presses Talk goes through all forty five. On their first
 * days, and every second one after that, what they talk about is what they said
 * they came for (`cameFor`): the lesson is the same one, and it counts for it.
 *
 * Which skill comes after the one they finish is decided on the raw measurement,
 * never on a percentile: every scale in content/norms.ts is provisional, and the
 * measurement is true either way (docs/percentiles.md). To compare five numbers in
 * five units each is put between nought and one (`standing`). That is for
 * comparing, it is not a score, and it is never shown.
 */

import { LESSONS, lessonById, lessonFor, type Lesson } from "@/content/lessons";
import { NORMS } from "@/content/norms";
import { GOALS, PAINS, type Pool } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import { dayKey } from "./days";
import { parsePracticeId } from "./lesson-progress";
import type { Filed, Life } from "./life";
import { repHref } from "./rep-href";
import { TOPICS, fitsPool, topicById, type Goal, type Topic } from "./topics";
import type { TraitReading } from "./trait-readings";

/**
 * Where a trait's raw value sits, 0 worst to 1 best, for comparison
 * only. Built from each norm's own median and spread, so the two live
 * in one place and move together: a value at the population median
 * scores 0.5 in every trait, which is what makes five different units
 * comparable at all.
 */
export function standing(trait: TraitId, raw: number): number {
  const n = NORMS[trait];
  const median = n.shape === "lognormal" ? Math.exp(n.mu) : n.mu;
  if (!Number.isFinite(raw) || median <= 0) return 0.5;

  if (n.direction === "band") {
    const lo = n.band?.lo ?? median;
    const hi = n.band?.hi ?? median;
    if (raw >= lo && raw <= hi) return 1;
    const off = raw < lo ? lo - raw : raw - hi;
    return clamp(1 - off / Math.max(1, (hi - lo) * 1.5));
  }
  const ratio = raw / median;
  /* One median above is 0 and one below is 1 for a "lower is better"
     trait, and the other way round for "higher". Linear on the ratio
     rather than the value, because these are rates. */
  const better = n.direction === "lower" ? 2 - ratio : ratio;
  return clamp(better / 2);
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** The skill their record starts on: the first thing they said they notice, or null where they said nothing (the answer names it, content/portfolio.ts). */
export const focusOf = (pains: readonly unknown[] | null | undefined): TraitId | null => PAINS.find((p) => p.id === pains?.[0])?.trait ?? null;

/** The skills from the one that needs most to the one that needs least, off one recording. Ties go by name, so a phone and the server agree. */
export function weakestFirst(readings: readonly TraitReading[]): TraitId[] {
  return readings
    .map((r) => ({ id: r.id, s: standing(r.id, r.raw) }))
    .sort((a, b) => a.s - b.s || a.id.localeCompare(b.id))
    .map((r) => r.id);
}

/* ------------------------------------------------------- what they talk about */

/** The topic a stored recording was about, by its id, or null where it was not one of ours (a game, the boss, anything older). */
export function topicIdOf(lessonId: string | null | undefined, pool: Pool): string | null {
  const p = parsePracticeId(lessonId);
  if (p) {
    const lesson = lessonById(p.lessonId);
    return p.topicId ?? (lesson ? (lessonFor(lesson, pool).practices[p.practice - 1]?.topicId ?? null) : null);
  }
  return lessonId?.startsWith("topic:") ? lessonId.slice("topic:".length) : null;
}

/** The topic of the newest recording, in whatever order the rows come. One too short to score still said something about it. */
export function lastTopicOf(rows: readonly Filed[], pool: Pool): string | null {
  let last: Filed | null = null;
  for (const r of rows) if (!last || r.created_at > last.created_at) last = r;
  return last ? topicIdOf(last.lesson_id, pool) : null;
}

/** Every topic a lesson speaks on, in any pool: a stand-in is never one of these, or it would come round again in its own lesson. */
const TAUGHT = new Set((["all", "school"] satisfies Pool[]).flatMap((pool) => LESSONS.flatMap((l) => lessonFor(l, pool).practices.map((p) => p.topicId))));

/** Another topic of the same shape, always the same one for the same topic: the phone and the server have to agree. */
export function standInFor(topic: Topic, pool: Pool): Topic {
  const at = TOPICS.indexOf(topic);
  const round = [...TOPICS.slice(at + 1), ...TOPICS.slice(0, Math.max(0, at))];
  return round.find((t) => t.shape === topic.shape && fitsPool(t, pool) && !TAUGHT.has(t.id)) ?? topic;
}

/** So many days they have talked on begin with what they came for, and after that every second one does. */
const FIRST_DAYS = 4;
/**
 * The topic today asks of somebody who said what they want to be able to do, or null on a day that is
 * the lesson's own, and for one more on the same day. It is the first they have not talked about yet
 * of the four for their answer; then of the other twelve, because whoever has to hold a room is asked
 * things they cannot answer as well; and once there is none left, the one that was longest ago.
 */
export function cameFor(goal: Goal | null | undefined, rows: readonly Filed[], now: Date, pool: Pool): string | null {
  const at = GOALS.findIndex((g) => g.id === goal);
  const days = new Set(rows.map((r) => dayKey(new Date(r.created_at))));
  if (at < 0 || days.has(dayKey(now)) || (days.size >= FIRST_DAYS && (days.size - FIRST_DAYS) % 2 === 0)) return null;
  const when = new Map<string, string>();
  for (const r of rows) { const id = topicIdOf(r.lesson_id, pool); if (id && (when.get(id) ?? "") < r.created_at) when.set(id, r.created_at); }
  const theirs = [...GOALS.slice(at), ...GOALS.slice(0, at)].flatMap((g) => TOPICS.filter((t) => t.goal === g.id && fitsPool(t, pool)));
  return theirs.reduce((a, b) => ((when.get(b.id) ?? "") < (when.get(a.id) ?? "") ? b : a)).id;
}

export interface Talk {
  /** the lesson as this person's pool has it, and which of its three this is */
  lesson: Lesson;
  practice: number;
  skill: TraitId;
  topic: Topic;
  /** the topic is not the practice's own, so the address and the stored id say which */
  swapped: boolean;
}

/**
 * The next recording. Its topic is the practice's own, unless they swapped it, or today asks
 * what they came for (`asks`), or it is the one they talked about last: nobody is asked the
 * same thing twice in a row, however they got here.
 */
export function talkOf(next: Life["next"], { pool, last = null, swap = null, asks = null }: { pool: Pool; last?: string | null; swap?: string | null; asks?: string | null }): Talk {
  const lesson = lessonFor(next.lesson, pool);
  const own = topicById(lesson.practices[next.practice - 1]?.topicId) ?? TOPICS[0];
  const topic = topicById(swap) ?? (asks === last ? null : topicById(asks)) ?? (own.id === last ? standInFor(own, pool) : own);
  return { lesson, practice: next.practice, skill: next.skill, topic, swapped: topic.id !== own.id };
}

/** Where it opens. `ready` on a day nobody has spoken yet; `first` on somebody's very first. It comes back to Today. */
export function talkHref(t: Talk, { ready = false, first = false }: { ready?: boolean; first?: boolean } = {}): string {
  return repHref({ lesson: t.lesson.id, q: String(t.practice), topic: t.swapped ? t.topic.id : undefined, ready, first, back: "/" });
}

/** A lesson they picked for themselves: the first of its three that is not done, or the first again once all are. */
export function practiceOf(lesson: Lesson, done: readonly number[]): number {
  const at = lesson.practices.findIndex((_, i) => !done.includes(i + 1));
  return at < 0 ? 1 : at + 1;
}
