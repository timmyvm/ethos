/**
 * The Log, read: every recording they have made (app/history/page.tsx).
 *
 * Pure reads over stored recordings, for the Log and for a recording's own page:
 * what one is called (`recordingName`, the lesson or the game) and what it was
 * about (`recordingTopic`, the title of its row), the skill it practised
 * (`recordingTrait`) or what else it was made for (`madeFor`), the line at the top of
 * the Log (`logLine`), the scale it is read against (`lineScale`), what stands under its
 * number (`logCaption`) and the numbers held under it (`logSum`), the best there
 * has been (`bestRecording`), the list and its months (`logList`, `byMonth`) and a day
 * in words (`dayWords`, `shortDay`).
 * Nothing here decides what a number means: every bar is a recording, and every
 * number printed is the one that was stored for it.
 */

import type { RepRow } from "./client-data";
import { lessonById, lessonFor } from "@/content/lessons";
import { pathItemById } from "@/content/path";
import type { Pool } from "@/content/portfolio";
import { TRAIT, type TraitId } from "@/content/traits";
import { COLD_TOPICS } from "./cold-topics";
import { dayKey } from "./days";
import { DRILLS } from "./drills";
import { gameOfLessonId, questionById } from "./games";
import { isDaily } from "./home";
import { HOSTILE_PROMPTS, HOSTILE_TAKE_ID, hostileRecordOf } from "./hostile";
import { parsePracticeId } from "./lesson-progress";
import { isOnRecord, skillFor, skillOf } from "./life";
import { PER_RECORD } from "./record";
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
 * level, "Interrupted, level 2": the ladder is per level, so the row says which
 * rung it was. A round recorded before 0026, with no `round`, keeps the
 * game's name alone, since its level was never stored.
 *
 * One of the old order's lessons (lib/drills.ts) is "Today's practice"
 * (#493): it was the day's, and its own title is a lesson nobody can find
 * now.
 */
export const TODAYS_PRACTICE = "Today’s practice";
/** One that was filed under nothing anybody can name, from before there were topics. "Recording" is what all of them are, and the name of none. */
export const NO_TOPIC = "Just talking";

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
  return NO_TOPIC;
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

/** Bars on a line of somebody's recordings where they are its whole width: as many as the line has places for (components/press/Line.tsx). */
export const LOG_BARS = 48;
/**
 * How tall a number stands on one of those. The bars go from a little under the lowest of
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

/* ------------------------------------------------ the line at the top of the Log */

/** Places on it to begin with, so that three recordings already reach across a good part of it. */
const AT_FIRST = 7;
/** And the most: as many as a record holds. */
export const LINE_MOST = PER_RECORD;
/** There is always one more than they have filled, until it is full. */
export const placesFor = (filled: number): number => Math.min(LINE_MOST, Math.max(AT_FIRST, filled + 1));

/** The lowest there has been stands a third as tall as the best, once this many lie between the two. Where they are nearer each other they stand nearer each other: ten points is not a cliff. */
const SPREAD = 100;
const LEAST = 1 / 3;

/** One recording, standing. */
export interface LineBar<T> { r: T; n: number; h: number }
export interface LogLine<T> {
  /** the oldest first, each of them a recording that can be pressed */
  bars: LineBar<T>[];
  /** how many there is room for: what is not filled is a dot */
  places: number;
  /** how many recordings it stands for */
  of: number;
  /** which of them is their last score, the one that stands over the line, and which is the best: null where there is only the one */
  now: number;
  best: number | null;
  /** the first score there was, that last one, and the best */
  first: number;
  last: number;
  top: number | null;
}

interface Numbered { id: string; created_at: string; lesson_id: string | null; ethos_index: number | null; mode?: string | null }
/** Their last score is the one that is on Today (lib/home.ts `isDaily`): a topic's or a lesson's, and where there is none of those, the newest there is. `scored` is the oldest first, and has one in it. */
const theLast = <T extends { lesson_id?: string | null; mode?: string | null }>(scored: readonly T[]): T => scored.filter(isDaily).at(-1) ?? scored[scored.length - 1];
/** The middle one of a few, which is one of them and not a sum about them: so every bar has a day, and can be opened. */
const middle = <T extends Numbered>(some: readonly T[]): T => [...some].sort((a, b) => a.ethos_index! - b.ethos_index!)[(some.length - 1) >> 1];

/**
 * The line of it all: every recording that has a score, from the first to the newest,
 * as tall as its score. Once there are more than it has places for, a bar is the middle
 * one of a few that follow each other, and the best is always there itself. Null with no
 * score yet. One too short to score has none, and neither has one made past the day's
 * scores: they are in the list, and there is nothing to draw of them here.
 *
 * Their last score is the one that is on Today (lib/home.ts `isDaily`): a topic's or a
 * lesson's. Somebody who presses 658 there finds 658 here, whatever they have played since,
 * and what they have played is on the line after it. It has a bar of its own as the best has.
 */
export function logLine<T extends Numbered>(oldestFirst: readonly T[]): LogLine<T> | null {
  const scored = oldestFirst.filter((r) => r.ethos_index !== null);
  if (scored.length === 0) return null;
  const best = bestRecording(oldestFirst), newest = theLast(scored);
  const rows = shareOut(scored, LINE_MOST).map((some) => some.find((r) => r === best) ?? some.find((r) => r === newest) ?? middle(some));
  const n = rows.map((r) => r.ethos_index!);
  const [low, high] = [Math.min(...n), Math.max(...n)];
  const span = Math.max(SPREAD, high - low);
  const at = (one: T | null) => rows.findIndex((r) => r === one);
  /* the best and the last can only be one bar where they are made close together in a very long line: it is the best's, and now is there */
  const now = at(newest) < 0 ? Math.max(at(best), 0) : at(newest);
  return {
    bars: rows.map((r, i) => ({ r, n: n[i], h: 1 - ((1 - LEAST) * (high - n[i])) / span })),
    places: placesFor(rows.length),
    of: scored.length,
    now,
    best: best ? at(best) : null,
    first: n[0],
    last: newest.ethos_index!,
    top: best?.ethos_index ?? null,
  };
}

/**
 * The scale the line is read against (components/log/LogTop.tsx): round scores inside what the bars
 * span, and their usual score, each with how far up the line it stands. The bars are as tall as
 * `logLine` made them, so a score is at the same height here as the bar that has it: `at` is 0 on
 * the floor and 1 at the top of the tallest bar, and a round score just over their best is a
 * little past that.
 *
 * Three lines at the most, on scores somebody would count in (50s, 100s), and never one so near
 * their usual that the two figures would stand on each other.
 */
export interface LineScale { lines: { v: number; at: number }[]; usual: { v: number; at: number } | null }
const STEPS = [10, 20, 25, 50, 100, 200, 250, 500, 1000] as const;
/** How far up a rule may stand: clear of the floor, and no further over the best than the room over the line. */
const RULED = [0.14, 1.1] as const;
/** Two figures nearer than this would touch, on the shortest line there is (app/look/log.css): a figure is 13. */
const APART = 0.14;
export function lineScale(bars: readonly { n: number }[], usual: number | null = null): LineScale {
  if (!bars.length) return { lines: [], usual: null };
  const n = bars.map((b) => b.n);
  const [low, high] = [Math.min(...n), Math.max(...n)];
  const span = Math.max(SPREAD, high - low);
  const at = (v: number) => 1 - ((1 - LEAST) * (high - v)) / span;
  const value = (a: number) => high - ((1 - a) * span) / (1 - LEAST);
  const [from, to] = [Math.max(0, value(RULED[0])), Math.min(1000, value(RULED[1]))];
  let lines: number[] = [];
  for (const step of STEPS) {
    lines = [];
    for (let v = Math.ceil(from / step) * step; v <= to; v += step) lines.push(v);
    if (lines.length <= 4) break;
  }
  /* four of them: the one nearest the floor says least */
  if (lines.length > 3) lines = lines.slice(-3);
  /* the usual of one score is that score: there is nothing to hold it against yet */
  const theirs = usual === null || bars.length < 2 ? null : { v: usual, at: at(usual) };
  return { lines: lines.map((v) => ({ v, at: at(v) })).filter((l) => !theirs || Math.abs(l.at - theirs.at) >= APART), usual: theirs };
}

/**
 * The numbers held under the line: their best score and its day, day 1's score and its day, and how many
 * recordings they have made this week, which begins on Monday as the month under it does. From every
 * recording the account holds, as the line is, so nothing here can disagree with it. Null under two scores:
 * a best of one is only the number, and that is said over the line already.
 *
 * No figure stands twice over the month. The score over the line is their last (`theLast`), so a pane
 * never holds that one again:
 *
 *  - `best` is their best, in the gold of what is earned. Where the score over the line is the best, it is
 *    the best there was before it (`old`), and where that was day 1's it is left to day 1's pane.
 *  - `first` is the first score there was, which is what "since day 1" is counted from. It is not held
 *    where it is their best (that pane has it) or the same figure as the one over the line. `dayOne` is
 *    whether it was made on the day of their first recording: a first score made later is called that.
 *
 * A nought is never said (as on the games' side, lib/log-games.ts `gamesCaption`): in a week with
 * nothing in it yet, `made` is this month's, then this year's, then all there are.
 *
 * With `quiet` there is no best: the support line came up in this visit (lib/account-gate.ts `resting`),
 * and nothing is held up as won. Their first score and what they have made are facts, and stay.
 */
export interface LogSum { best: { score: number; at: string; old: boolean } | null; first: { score: number; at: string; dayOne: boolean } | null; made: { n: number; when: "this week" | "this month" | "this year" | "so far" } }
export function logSum<T extends { created_at: string; ethos_index: number | null; scorable?: boolean | null; lesson_id?: string | null; mode?: string | null }>(oldestFirst: readonly T[], now: Date, quiet = false): LogSum | null {
  const top = bestRecording(oldestFirst);
  if (!top) return null;
  const scored = oldestFirst.filter((r) => r.ethos_index !== null);
  const last = theLast(scored), over = last.ethos_index as number, day1 = scored[0];
  /* what the gold pane holds: their best, or the best there was before the one that is over the line, the first to get that far where two did */
  /* and before it is before it: a game they played since can be the higher of the others, and is no old best */
  const isNew = top === last, before = isNew ? scored.slice(0, scored.indexOf(last)) : [];
  const peak = !isNew ? top : before.length ? before.reduce((a, b) => ((b.ethos_index as number) > (a.ethos_index as number) ? b : a)) : null;
  const best = quiet || !peak || peak.ethos_index === over || (isNew && peak === day1) ? null : { score: peak.ethos_index as number, at: peak.created_at, old: isNew };
  const on = oldestFirst.filter(isOnRecord);
  const first = day1.ethos_index === over || (best !== null && peak === day1) ? null : { score: day1.ethos_index as number, at: day1.created_at, dayOne: dayKey(new Date(day1.created_at)) === dayKey(new Date((on[0] ?? day1).created_at)) };
  const made = on.map((r) => new Date(r.created_at).getTime());
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const since = (from: Date) => made.filter((t) => t >= from.getTime()).length;
  const when = ([["this week", new Date(y, m, d - ((now.getDay() + 6) % 7))], ["this month", new Date(y, m, 1)], ["this year", new Date(y, 0, 1)]] as const).map(([when, from]) => ({ n: since(from), when })).find((p) => p.n > 0) ?? { n: made.length, when: "so far" as const };
  return { best, first, made: when };
}

/**
 * What stands under a number: what it is, and under that the one thing there is to say about it, in gold where it is
 * the best there has been. `up` is how far up they are since day 1: it is a figure of its own beside the score, in the
 * green of what went up (components/log/LogTop.tsx). It is a sentence only aloud (`upSaid`), and under the most a
 * score can be, which has no room beside it.
 */
export interface Caption { is: string; news: string | null; gold?: boolean; up?: number; /** what `up` is counted from, where that is not day 1: "28 Dec" (`scoredFrom`) */ since?: string }
/**
 * What stands under their score, and how far they have come. Where they are further from
 * their best than from day 1, the line under it has a cliff in it that anybody can see, and
 * good news over that is worth nothing: so nothing is said of how far up they are, and never
 * that they are down. Their best has a pane of its own under the line (`logSum`), so it is not
 * said here as well; what stands in its place is the day of this score and what it was for,
 * which whoever draws it knows (components/log/LogTop.tsx).
 *
 * With `quiet` it only says what the number is: there is no news, no gold and nothing that went up
 * in the visit in which the support line came up for what they said (lib/account-gate.ts `resting`).
 * `since` is the day their first score is of, where that was not day 1.
 */
export function logCaption({ first, last, top }: Pick<LogLine<unknown>, "first" | "last" | "top">, quiet = false, since: string | null = null): Caption {
  const from = since === null ? {} : { since };
  const is = top === null ? "your first score, out of 1000" : "your last score, out of 1000";
  if (quiet) return { is, news: null };
  if (top === null) return { is, news: "This is the one to beat" };
  /* a score of four places has no room beside it for a second figure, so there how far up they are is said in the sentence, as it was */
  if (last === top) return last <= first ? { is, news: "That’s your best", gold: true } : last > 999 ? { is, news: `Your best, ${upSaid(last - first, since)}`, gold: true } : { is, news: "Your best", gold: true, up: last - first, ...from };
  return last > first && last - first >= top - last ? { is, news: null, up: last - first, ...from } : { is, news: null };
}
/** How far up they are, for somebody who cannot see the figure: "up 51 since day 1". */
export function upSaid(by: number, since: string | null = null): string { return `up ${by} since ${since ?? "day\u00a01"}`; }

/** The day of their first score, where it was made on another day than their first recording: the coach does not always answer, and then "since day 1" is not what it is counted from. */
export function scoredFrom(oldestFirst: readonly { created_at: string; ethos_index: number | null; scorable?: boolean | null }[], now: Date): string | null {
  const one = oldestFirst.find(isOnRecord), first = oldestFirst.find((r) => r.ethos_index !== null);
  return !one || !first || dayKey(new Date(one.created_at)) === dayKey(new Date(first.created_at)) ? null : shortDay(first.created_at, now).replace(/ /g, "\u00a0");
}

/** All of it in one line, for somebody who cannot see it. With `quiet` it does not name the best (`logCaption`). */
export function lineSaid({ bars, of, first, last, top }: LogLine<unknown>, quiet = false): string {
  const n = bars.length;
  if (n === 1) return "One bar, for your first score";
  const what = of === n ? `A bar for each of your ${n} scores` : `${of} scores in ${n} bars, day 1 to now`;
  return `${what}, from ${first} to ${last}${quiet || top === null ? "" : `. The best is ${top}`}`;
}

/** What one was made for, after its day: "Yesterday, Pausing". The skill, or else which game, or that it was a topic for none. */
export function madeFor(r: Pick<RepRow, "lesson_id"> & { mode?: string | null }): string {
  const skill = skillFor(r.lesson_id) ?? recordingTrait(r);
  if (skill) return skillOf(skill).name;
  if (r.mode === "boss" || r.lesson_id?.startsWith("boss:")) return "the boss";
  if (r.lesson_id === HOSTILE_TAKE_ID) return "Hostile Q&A";
  return gameOfLessonId(r.lesson_id)?.name ?? (r.lesson_id === "upload" ? "an upload" : "a topic");
}

/**
 * The best there has been: the recording with the highest score over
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
  /** how many the free plan's seven days hold back, and the day of the oldest of them: never one of day one's, and never the newest */
  hidden: number;
  back: string | null;
  /** day one's, when those days would have held it back: it is listed on every plan, under the rest */
  first: T | null;
  /** which one is day one's: the first of them all that is on the record */
  dayOne: string | null;
}

/**
 * The Log's list: every recording the account holds, newest first, from the
 * spine (`fetchRepSpine` reads them all, a few columns each), less what a cutoff
 * holds back. Each row is the recording's whole read where the newest 90 hold
 * it, so a round keeps its level and Hostile its claim, and the spine's own row
 * past them.
 *
 * Day one is never held back, and that is the day: all they said on it. "In three
 * months you can play day one back" is said to everybody in the first run, before
 * anybody has a plan (app/welcome), and this is where it is true. (Its first was
 * the only one that opened, under a day that said it had three and was their best.) Neither is the newest: somebody back after two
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
  const thatDay = dayOne && dayKey(new Date(dayOne.created_at));
  const rows: T[] = [];
  let first: T | null = null;
  let back: string | null = null;
  let hidden = 0;
  for (let i = every.length - 1; i >= 0; i--) {
    const r = every[i];
    if (r === newest || new Date(r.created_at).getTime() >= cutoff) rows.push(out(r));
    else if (r === dayOne) first = out(r);
    else if (thatDay !== null && dayKey(new Date(r.created_at)) === thatDay) rows.push(out(r));
    else {
      hidden += 1;
      back = r.created_at;
    }
  }
  return { rows, hidden, back, first, dayOne: dayOne?.id ?? null };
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

/** From here back a day and its month could be another year's: as on their plan (lib/plan-view.ts). */
const YEAR_AFTER_DAYS = 300;
/**
 * A day as it stands under the line, at one of its two ends, and under a number: "5 Dec", and with its year
 * once it is so far back that it could be another one's. On 1 January everything of the week before wore its
 * year, and three of them took all the room there is under the line.
 */
export function shortDay(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  return write(d, { day: "numeric", month: "short", ...(now.getTime() - d.getTime() > YEAR_AFTER_DAYS * 86_400_000 ? { year: "numeric" } : {}) });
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
