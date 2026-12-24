/**
 * The Log, read: every recording they have made (app/history/page.tsx).
 *
 * Pure reads over stored recordings, for the Log and for a recording's own page:
 * what one is called (`recordingName`, the lesson or the game) and what it was
 * about (`recordingTopic`, the title of its row), the skill it practised
 * (`recordingTrait`), the line at the top of the Log (`logLine`), the best there
 * has been (`bestRecording`), the list and its months (`logList`, `byMonth`) and
 * a day in words (`dayWords`). Nothing here decides what a number means: every
 * bar drawn and every number printed is a stored Ethos number.
 */

import type { RepRow } from "./client-data";
import { lessonById, lessonFor } from "@/content/lessons";
import { pathItemById } from "@/content/path";
import type { Pool } from "@/content/portfolio";
import { TRAIT, type TraitId } from "@/content/traits";
import { COLD_TOPICS } from "./cold-topics";
import { DRILLS } from "./drills";
import { gameOfLessonId, questionById } from "./games";
import { HOSTILE_PROMPTS, HOSTILE_TAKE_ID, hostileRecordOf } from "./hostile";
import { parsePracticeId } from "./lesson-progress";
import { isOnRecord } from "./life";
import { measured } from "./trait-readings";
import { topicById } from "./topics";
import { UNKNOWN_POOL } from "./pool";

/**
 * Day 1 vs now (ComparisonCard, the results' Since day one): the first
 * and the latest recordings that measured something. A take too short
 * to score is stored with no fillers and no pauses, and as "now" it
 * printed fillers 9.3 to 0.0 in green (regression review, edges F5).
 * Null under two.
 */
export function sinceDayOne(reps: RepRow[]): { first: RepRow; last: RepRow } | null {
  const kept = reps.filter(measured);
  return kept.length < 2 ? null : { first: kept[0], last: kept[kept.length - 1] };
}

/**
 * What a recording is called by its lesson or game. A stored `lesson_id`
 * is one of six shapes: a lesson's practice (`lesson:<id>:<n>`), a path
 * item of the old order (`pause-1-3`), one of its lessons (`f1`), a game
 * (`game:<id>:<q>`), a boss topic (`boss:<id>`) or Hostile Q&A's take
 * (`hostile-take`).
 *
 * A game round measured on the server (`round`, lib/round.ts) names its
 * level, "Q&A, level 2": the ladder is per level, so the row says which
 * rung it was. A round recorded before 0026, with no `round`, keeps the
 * game's name alone, since its level was never stored.
 *
 * One of the old order's lessons (lib/drills.ts) is "Today's practice"
 * (#493): it was the day's, and its own title is a lesson nobody can find
 * now.
 */
export const TODAYS_PRACTICE = "Today’s practice";

export function recordingName(
  r: Pick<RepRow, "lesson_id" | "mode"> & { round?: { game?: unknown; level?: unknown } | null }
): string {
  const id = r.lesson_id;
  const practice = parsePracticeId(id);
  const lesson = practice ? lessonById(practice.lessonId) : null;
  if (lesson) return lesson.title;
  const item = pathItemById(id);
  if (item) return item.title;
  if (id && DRILLS.some((d) => d.id === id)) return TODAYS_PRACTICE;
  const game = gameOfLessonId(id);
  if (game) {
    const level = r.round?.game === game.id ? r.round.level : null;
    return level === 1 || level === 2 || level === 3 ? `${game.name}, level ${level}` : game.name;
  }
  if (id === HOSTILE_TAKE_ID) return "Hostile Q&A";
  /* a topic of the day's, and what a skill's walk once filed: the second takes the skill's name */
  if (id?.startsWith("topic:") && topicById(id.slice("topic:".length))) return TODAYS_PRACTICE;
  const walk = traitWalk(id);
  if (walk) return TRAIT[walk].name;
  /* The boss has one name everywhere (#494, and its review): a take
     filed under its topic, or a boss take from before topics were
     filed, is the Weekly boss, as Today, Games and the Log's Games
     side call it. */
  if (id?.startsWith("boss:") || r.mode === "boss") return "Weekly boss";
  /* made somewhere else and brought here (app/upload): there is no topic to name it by */
  if (id === "upload") return "Uploaded recording";
  return "Recording";
}

/**
 * Two of the old lessons open on how to speak rather than what about ("Hold
 * one full second of silence, then answer: what's a rule you live by?",
 * "No think time. Your topic is the last object you touched. Go."), so
 * their first sentence is not their topic. Every other one's is.
 */
const DRILL_TOPIC: Record<string, string> = {
  h3: "A rule you live by",
  t3: "The last object you touched",
};

/**
 * An old lesson's prompt names its topic, then says how ("Argue that one
 * everyday habit is underrated. Full stop, one beat, next sentence."):
 * the topic is its first sentence, a title's full stop dropped (#454),
 * a question keeping its mark.
 */
function firstSentence(prompt: string): string {
  const end = /[.?!](?=\s|$)/.exec(prompt);
  const first = end ? prompt.slice(0, end.index + 1) : prompt;
  return first.replace(/\.$/, "").trim();
}

/**
 * What a recording was about, the Log's row title since #506: a person
 * finds a recording by what they talked about ("Whether being busy is a
 * choice"), and the lesson's name ("Punctuate with silence") stays on
 * the recording's own page. Read from the stored `lesson_id` alone, so it
 * is the topic the recorder showed:
 *
 *  - a lesson's practice: its topic in this person's pool (#492: the
 *    recorder resolves it through `lessonFor` with the phone's pool);
 *  - Today's practice or a spun topic (`topic:<id>`): the topic;
 *  - an item of the old order: its topic;
 *  - one of its lessons: its prompt's first sentence (DRILL_TOPIC for two);
 *  - the weekly boss: its Cold Topic;
 *  - a game round: the question drawn;
 *  - Hostile Q&A: the claim argued, from its stored verdict;
 *  - anything else (a trait's walk, a recording older than its id's
 *    shape): `recordingName`, never an empty or raw id.
 */
export function recordingTopic(
  r: Pick<RepRow, "lesson_id" | "mode"> & { round?: unknown },
  pool: Pool = UNKNOWN_POOL
): string {
  const id = r.lesson_id;
  const practice = parsePracticeId(id);
  const lesson = practice ? lessonById(practice.lessonId) : null;
  if (lesson && practice) {
    /* the topic they swapped to, where they did (lib/lesson-progress.ts practiceLessonId) */
    const prompt = topicById(practice.topicId)?.prompt ?? lessonFor(lesson, pool).practices[practice.practice - 1]?.prompt;
    if (prompt) return prompt;
  }
  if (id?.startsWith("topic:")) {
    const topic = topicById(id.slice("topic:".length));
    if (topic) return topic.prompt;
  }
  const item = pathItemById(id);
  const itemTopic = item ? topicById(item.topicId) : null;
  if (itemTopic) return itemTopic.prompt;
  const drill = id ? DRILLS.find((d) => d.id === id) : null;
  if (drill) return DRILL_TOPIC[drill.id] ?? firstSentence(drill.prompt);
  if (id?.startsWith("boss:")) {
    const cold = COLD_TOPICS.find((t) => t.id === id.slice("boss:".length));
    if (cold) return cold.title;
  }
  const game = gameOfLessonId(id);
  const question = game ? questionById(game, id?.split(":")[2]) : null;
  if (question) return question.prompt;
  if (id === HOSTILE_TAKE_ID) {
    const record = hostileRecordOf(r.round);
    const claim = record ? HOSTILE_PROMPTS.find((p) => p.id === record.claimId)?.claim : null;
    if (claim) return claim;
  }
  return recordingName({ lesson_id: id, mode: r.mode, round: (r.round ?? null) as { game?: unknown; level?: unknown } | null });
}

/** The trait of a trait's walk (`practice:trait-pause`, lib/rep-config.ts), or null. */
function traitWalk(id: string | null): TraitId | null {
  const m = id?.match(/^practice:trait-(\w+)$/);
  return m && Object.prototype.hasOwnProperty.call(TRAIT, m[1]) ? (m[1] as TraitId) : null;
}

/** The old order's three units that were for one skill; the rest are for none. */
const UNIT_TRAIT: Record<string, TraitId> = {
  "Filler elimination": "fillers",
  "Pace control": "pace",
  "The pause": "pause",
};

/**
 * The skill a recording was for, which is the colour of its groove. Null for
 * a game, the boss, a topic of their own, and the old order's Structure,
 * Compression and Thinking under fire: those are for no one skill, and a
 * colour they did not earn would teach the wrong thing.
 */
export function recordingTrait(r: Pick<RepRow, "lesson_id">): TraitId | null {
  const id = r.lesson_id;
  if (!id) return null;
  const walk = traitWalk(id);
  if (walk) return walk;
  const practice = parsePracticeId(id);
  if (practice) return lessonById(practice.lessonId)?.trait ?? null;
  const item = pathItemById(id);
  if (item) return item.trait;
  const drill = DRILLS.find((d) => d.id === id);
  return drill ? (UNIT_TRAIT[drill.unit] ?? null) : null;
}

/** Bars on the line at the top of the Log: as many as the line has places for (components/press/Line.tsx). */
export const LOG_BARS = 48;
/**
 * How tall a number stands on it. The bars go from a little under the lowest of
 * them, so nobody's worst is nothing and a climb is most of what there is to see, to
 * the highest, or to two hundred over that floor where they are all much alike. So a
 * flat run is flat, and the same number is always the same height as itself.
 */
const UNDER = 60;
const SPAN = 200;
export function ethosScale(values: readonly number[]): (v: number) => number {
  const floor = Math.max(0, Math.min(...values) - UNDER);
  const span = Math.max(SPAN, Math.max(...values) - floor);
  return (v) => (v - floor) / span;
}

/**
 * Everything they have said in as many places as there are, the oldest first. Past
 * that many, the first is still the first by itself and the last the newest, because
 * those two are what is said about it, and the ones between are shared out evenly. It
 * kept only the newest forty eight, so the longer somebody practised the flatter
 * their own picture got.
 */
export function shareOut<T>(all: readonly T[], places = LOG_BARS): T[][] {
  if (all.length <= places) return all.map((x) => [x]);
  const [between, n] = [all.slice(1, -1), places - 2];
  const from = (k: number) => Math.floor((k * between.length) / n);
  return [[all[0]], ...Array.from({ length: n }, (_, k) => between.slice(from(k), from(k + 1))), [all[all.length - 1]]];
}
/** What a bar that is several of them stands at. */
export const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;

export interface LogLine {
  /** how tall each one is, 0 to 1, the oldest first */
  bars: number[];
  /** which of them is the best there has been, or has it among the ones it stands for; null when there is only one */
  best: number | null;
  /** the numbers at its two ends, and the best one's */
  first: number;
  last: number;
  top: number | null;
  /** how many recordings are on it: a bar each, for as long as there is a place for each */
  of: number;
}

/**
 * The line of it all: every recording that has a number, from the first to the
 * newest, a bar each and as tall as its number. Past forty eight a bar is a few of
 * them at their mean, but the best stands at its own height wherever it falls. Null
 * with no number yet. One too short to score has none, and neither has one made past
 * the day's scored recordings: they are in the list, and there is nothing to draw of
 * them here.
 */
export function logLine<T extends { id: string; created_at: string; ethos_index: number | null }>(oldestFirst: readonly T[]): LogLine | null {
  const scored = oldestFirst.filter((r) => r.ethos_index !== null);
  if (scored.length === 0) return null;
  const top = bestRecording(oldestFirst);
  const places = shareOut(scored);
  const best = top ? places.findIndex((p) => p.some((r) => r.id === top.id)) : -1;
  const n = places.map((p, i) => (i === best ? top!.ethos_index! : mean(p.map((r) => r.ethos_index!))));
  return {
    bars: n.map(ethosScale(n)),
    best: best < 0 ? null : best,
    first: n[0],
    last: n[n.length - 1],
    top: top?.ethos_index ?? null,
    of: scored.length,
  };
}

/** All of it in one line, for somebody who cannot see it. */
export function lineSaid({ bars, of, first, last, top }: LogLine): string {
  const n = bars.length;
  if (n === 1) return "One bar, for your first Ethos number";
  const each = Math.round(of / n);
  const what = of === n ? `A bar for each of your ${n} recordings` : `${each > 1 ? `A bar for about every ${each} of your` : "Your"} ${of} recordings, day 1 to today`;
  return `${what}, from ${first} to ${last}${top === null ? "" : `. The best is ${top}`}`;
}

/**
 * The best there has been: the recording with the highest Ethos number over
 * every recording the account holds (the spine, not the free plan's seven
 * days), the first to reach it when two tie, since that one set it. Null
 * under two scored recordings: a best of one is only the number.
 */
export function bestRecording<T extends { created_at: string; ethos_index: number | null }>(
  oldestFirst: readonly T[]
): T | null {
  let best: T | null = null;
  let scored = 0;
  for (const r of oldestFirst) {
    if (r.ethos_index === null) continue;
    scored += 1;
    if (best === null || r.ethos_index > (best.ethos_index as number)) best = r;
  }
  return scored >= 2 ? best : null;
}

export interface Listed<T> {
  /** what is listed, the newest first */
  rows: T[];
  /** how many the free plan's seven days hold back, and the day of the oldest of them: never day one's, and never the newest */
  hidden: number;
  back: string | null;
  /** day one's, when those days would have held it back: it is listed on every plan, under the rest */
  first: T | null;
  /** which one is day one's: the first of them all that is on the record */
  dayOne: string | null;
  /** how many are on the record, listed or not: the same number as on Today and on You (lib/life.ts isOnRecord) */
  total: number;
}

/**
 * The Log's list: every recording the account holds, newest first, from the
 * spine (`fetchRepSpine` reads them all, a few columns each), less what a cutoff
 * holds back. Each row is the recording's whole read where the newest 90 hold
 * it, so a round keeps its level and Hostile its claim, and the spine's own row
 * past them.
 *
 * Day one's is never held back. "In three months you can play day one back" is
 * said to everybody in the first run, before anybody has a plan (app/welcome),
 * and this is where it is true. Neither is the newest: somebody back after two
 * weeks is met with the last thing they said, and not with an offer in its place.
 */
export function logList<T extends { id: string; created_at: string; scorable?: boolean | null }>(
  spine: readonly T[],
  whole: readonly T[],
  cutoff = -Infinity
): Listed<T> {
  const every = spine.length > 0 ? spine : whole;
  const byId = new Map(whole.map((r) => [r.id, r]));
  const out = (r: T) => byId.get(r.id) ?? r;
  const on = every.filter(isOnRecord);
  const dayOne = on[0] ?? null;
  const newest = on[on.length - 1];
  const rows: T[] = [];
  let first: T | null = null;
  let back: string | null = null;
  let hidden = 0;
  for (let i = every.length - 1; i >= 0; i--) {
    const r = every[i];
    if (r === newest || new Date(r.created_at).getTime() >= cutoff) rows.push(out(r));
    else if (r === dayOne) first = out(r);
    else {
      hidden += 1;
      back = r.created_at;
    }
  }
  return { rows, hidden, back, first, dayOne: dayOne?.id ?? null, total: on.length };
}

/*
 * Making one of these is most of what it costs to write a date, and a year of
 * recordings writes seven hundred of them, so each is made once. They are read on
 * the person's own calendar whatever happens to the phone's zone meanwhile: the
 * day is taken off the Date first, and written as that day anywhere.
 */
const written = new Map<string, Intl.DateTimeFormat>();
function write(d: Date, how: Intl.DateTimeFormatOptions): string {
  const key = JSON.stringify(how);
  let f = written.get(key);
  if (!f) written.set(key, (f = new Intl.DateTimeFormat(undefined, { ...how, timeZone: "UTC" })));
  return f.format(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

export interface LogMonth<T> { key: string; name: string; rows: T[] }

/** The list a month at a time, on the phone's own calendar. A month of another year says which. */
export function byMonth<T extends { created_at: string }>(newestFirst: readonly T[], now: Date = new Date()): LogMonth<T>[] {
  const out: LogMonth<T>[] = [];
  for (const r of newestFirst) {
    const d = new Date(r.created_at);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    let month = out[out.length - 1];
    if (!month || month.key !== key) {
      const name = write(d, { month: "long", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
      month = { key, name, rows: [] };
      out.push(month);
    }
    month.rows.push(r);
  }
  return out;
}

/**
 * A day in words: "Today", "Yesterday", then the weekday and the date
 * ("Sun 15 Nov"), on the phone's own calendar. A day of another year says which, and
 * not what weekday it was ("16 Dec 2026"): together they pushed the end off the row,
 * which is where "beaten" is. Where the month over it has said the year (`dated`) it is
 * a day like any other.
 */
export function dayWords(iso: string, now: Date = new Date(), dated = false): string {
  const d = new Date(iso);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const back = Math.round((day(now) - day(d)) / 86_400_000);
  if (back === 0) return "Today";
  if (back === 1) return "Yesterday";
  /* Two reads joined by a space, so no locale puts a comma after the
     weekday ("Mon, 16 Nov" in en-AU). */
  if (!dated && d.getFullYear() !== now.getFullYear()) return write(d, { day: "numeric", month: "short", year: "numeric" });
  return `${write(d, { weekday: "short" })} ${write(d, { day: "numeric", month: "short" })}`;
}
