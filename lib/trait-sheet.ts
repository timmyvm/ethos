/**
 * A skill on You: its row, and the sheet behind it (components/you/Five.tsx).
 *
 * One number a skill, off the newest recording that measured anything, by the
 * minute: fillers, good pauses and restarts a minute, words a minute, and the share
 * of their words that were different. A minute is what every recording is about, so
 * these are the numbers they saw when it was scored (lib/numbers.ts counts the same
 * things), and a short one and a long one can still stand beside each other. The
 * four the coach judges are out of 100, as they are everywhere.
 *
 * Which way it has gone is against day one, in words, and only when it is better.
 * Nobody is ever told that they got worse.
 */

import { LESSONS, type Lesson } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import type { RepNumbers, RepRow } from "./client-data";
import { DIMENSION_NAME, PACE_ZONE, type JudgedKey } from "./dimension-rows";
import { repairsFromScore } from "./index-score";
import { skillOf, SKILLS, type Filed, type Life } from "./life";
import { lastTopicOf, practiceOf, talkOf } from "./next-practice";
import { heldPauseMarks } from "./pause-mark";
import { rowSubstance } from "./rep-substance";
import { repHref } from "./rep-config";
import { mean, shareOut } from "./log";
import { saidOn } from "./say";
import { fmtRaw, measured, placeWords, readTraitsFromRow } from "./trait-readings";

/** The five everybody has, and the four the coach judges. */
export type SkillKey = TraitId | JudgedKey;
export const JUDGED: readonly JudgedKey[] = ["structure", "credibility", "engagement", "confidence"];

export const isCounted = (key: string): key is TraitId => SKILLS.some((k) => k.id === key);
/** The short name people read: "Restarts", "Steadiness". */
export const skillName = (key: SkillKey): string => (isCounted(key) ? skillOf(key).name : DIMENSION_NAME[key]);

type Hue = (typeof SKILLS)[number]["hue"];
export const skillHue = (key: SkillKey): Hue | null => (isCounted(key) ? skillOf(key).hue : null);

/* ------------------------------------------------------------- the number */

const perMinute = (n: number, seconds: number) => (n * 60) / seconds;

/**
 * One skill off one recording, or null where that recording cannot say: one from
 * before restarts were scored has no restarts, and one no coach read has none of the
 * coach's four. Never nought for something nobody counted.
 */
export function readingOf(key: SkillKey, r: RepNumbers): number | null {
  const seconds = r.duration_s;
  if (!(seconds > 0)) return null;
  switch (key) {
    case "fillers": return perMinute(r.filler_count, seconds);
    case "pause": return perMinute(heldPauseMarks(r.pauses ?? []).landed, seconds);
    /* the row keeps no count of restarts: it is read back from the score they made, as the recording's own page does */
    case "repairs": return repairsFromScore(r.dimensions?.tier1?.repairs, seconds)?.repairsPerMin ?? null;
    case "pace": return Number.isFinite(r.wpm) ? r.wpm : null;
    case "range": return rowSubstance(r).distinctRatio * 100;
    default: {
      const score = r.dimensions?.tier2?.[key]?.score;
      return typeof score === "number" && Number.isFinite(score) ? score : null;
    }
  }
}

/** As it is printed: a rate to one place under ten, a share with its sign, and a whole number for the rest. */
export function printed(key: SkillKey, v: number): string {
  if (key === "range") return `${Math.round(v)}%`;
  return key === "fillers" || key === "pause" || key === "repairs" ? fmtRaw(v) : String(Math.round(v));
}

/** What the number is of, under it. The row's name says the rest. */
export const UNIT: Record<SkillKey, string> = {
  fillers: "a minute",
  pause: "a minute",
  repairs: "a minute",
  pace: "words a minute",
  range: "different words",
  structure: "out of 100",
  credibility: "out of 100",
  engagement: "out of 100",
  confidence: "out of 100",
};

const outOfZone = (wpm: number) => (wpm < PACE_ZONE.lo ? PACE_ZONE.lo - wpm : wpm > PACE_ZONE.hi ? wpm - PACE_ZONE.hi : 0);
/**
 * How far one has to have come before it is said. Less is one recording being unlike
 * another: a restart more or fewer in a minute that was a few seconds longer.
 */
const ENOUGH: Record<SkillKey, number> = { fillers: 0.5, pause: 0.5, repairs: 0.5, pace: 3, range: 2, structure: 3, credibility: 3, engagement: 3, confidence: 3 };
/** How much better `now` is than `then`, in the skill's own unit. */
function gain(key: SkillKey, now: number, then: number): number {
  if (key === "fillers" || key === "repairs") return then - now;
  if (key === "pace") return outOfZone(then) - outOfZone(now);
  return now - then;
}

/** "Down from 9.2 on day 1", and nothing at all where it is no better. */
export function sinceDayOne(key: SkillKey, now: number, then: number): string | null {
  return gain(key, now, then) >= ENOUGH[key] ? `${now < then ? "Down" : "Up"} from ${printed(key, then)} on day 1` : null;
}

export interface SkillRow {
  key: SkillKey;
  name: string;
  /** its colour, or null for one of the coach's four */
  hue: Hue | null;
  /** its last number as it is printed, or null where no recording has one */
  value: string | null;
  unit: string;
  /** which way it has gone since day one, and only when it is better */
  better: string | null;
  /** its line on the page: how tall each one is, the oldest first */
  bars: number[];
}

/**
 * The rows. `rows` is what they have recorded, the oldest first, as far back as was
 * read; `dayOne` is the first of them all that measured anything, which past ninety
 * recordings is read by itself, and null until it is known. `ways` is each skill over
 * all of them; without it a line is the last ones there are to hand.
 */
export function skillRows(keys: readonly SkillKey[], rows: readonly RepRow[], dayOne: RepRow | null, ways: Ways | null = null): SkillRow[] {
  const kept = rows.filter(measured);
  return keys.map((key) => {
    const said = { key, name: skillName(key), hue: skillHue(key), unit: UNIT[key] };
    const read = readingsOf(key, kept);
    const last = read.at(-1);
    if (!last) return { ...said, value: null, better: null, bars: [] };
    const then = dayOne && dayOne.id !== last.id ? readingOf(key, dayOne) : null;
    return { ...said, value: printed(key, last.v), better: then === null ? null : sinceDayOne(key, last.v, then), bars: barsOf(key, stepsOf(ways?.[key]?.n ?? read.slice(-ROW_BARS).map((r) => r.v), ROW_BARS)) };
  });
}

export const FIVE: readonly TraitId[] = SKILLS.map((k) => k.id);

/* --------------------------------------------------------- its line over time */

/** As many as the line has places for (components/press/Line.tsx), and as many as there is room for in a row, between a name and its number. */
export const LINE_BARS = 48;
export const ROW_BARS = 22;
/** Where a bar starts and how tall one can be, in the skill's own unit, so a change is seen for what it is: a rate from nothing, a pace and a share from the least anybody speaks at. */
const REACH: Record<SkillKey, readonly [from: number, to: number]> = {
  fillers: [0, 6], pause: [0, 5], repairs: [0, 3], pace: [60, 200], range: [30, 80],
  structure: [0, 100], credibility: [0, 100], engagement: [0, 100], confidence: [0, 100],
};

interface Reading { id: string; at: string; v: number }
/** What each recording says of a skill, leaving out the ones that cannot. `kept` measured something, all of it. */
const readingsOf = (key: SkillKey, kept: readonly RepNumbers[]): Reading[] => kept.flatMap((r) => { const v = readingOf(key, r); return v === null ? [] : [{ id: r.id, at: r.created_at, v }]; });
/** All of it in as many places as there are, as the Log has it (lib/log.ts `shareOut`): the longer somebody has practised, the more of how far they have come is in each. */
const stepsOf = (n: readonly number[], places: number): number[] => shareOut(n, places).map(mean);
/** How tall each is, 0 to 1, against the tallest it stands with. */
export function barsOf(key: SkillKey, shown: readonly number[]): number[] {
  const [from, to] = REACH[key];
  const top = Math.max(to, ...shown);
  return shown.map((v) => Math.max(0, Math.min(1, (v - from) / (top - from))));
}

/** One skill all the way: what every recording there has been says of it, the oldest first, and when the first of those was. */
export interface Way { at: string; n: number[] }
export type Ways = Partial<Record<SkillKey, Way>>;
/** Every skill's. `rows` is all of them, the oldest first, or what has come since `was` was worked out (lib/kept-count.ts). */
export function waysOf(rows: readonly RepNumbers[], was: Ways = {}): Ways {
  const kept = rows.filter(measured);
  const ways: Ways = {};
  for (const key of [...FIVE, ...JUDGED]) {
    const read = readingsOf(key, kept);
    const had = was[key];
    if (had || read.length) ways[key] = { at: had?.at ?? read[0].at, n: [...(had?.n ?? []), ...read.map((r) => Math.round(r.v * 100) / 100)] };
  }
  return ways;
}

export interface SkillLine {
  /** how tall each one is, 0 to 1, the oldest first */
  bars: number[];
  /** the number each one is, for one that goes along with the line: as it is printed, and always with its decimal, so what stands beside it stays where it is */
  said: string[];
  /** the numbers at its two ends, and whether every recording is on it */
  first: string;
  last: string;
  whole: boolean;
  /** and when they were, which is what is under them: "day 1" and "today" */
  when: readonly [string, string];
}

/**
 * A bar a recording, each as tall as its number, and past forty eight the whole way in
 * as many steps, as at the top of the Log. Without `ways` the first of them could not be
 * read, so it is the last forty eight, and says so. Null under two: a line of one is
 * only the number again.
 */
export function skillLine(key: SkillKey, rows: readonly RepRow[], dayOne: RepRow | null, ways: Ways | null = null, now: Date = new Date()): SkillLine | null {
  const read = readingsOf(key, rows.filter(measured));
  const last = read.at(-1);
  const way = ways?.[key];
  const shown = way ? stepsOf(way.n, LINE_BARS) : read.slice(-LINE_BARS).map((r) => r.v);
  if (!last || shown.length < 2) return null;
  const from = way?.at ?? read[read.length - shown.length].at;
  return {
    bars: barsOf(key, shown),
    said: shown.map((v) => (UNIT[key] === "a minute" && v < 9.95 ? v.toFixed(1) : printed(key, v))),
    first: printed(key, shown[0]),
    last: printed(key, last.v),
    whole: !!way,
    when: [from === dayOne?.created_at ? "day 1" : way || shown.length < LINE_BARS ? saidOn(from, now) : `your last ${LINE_BARS}`, saidOn(last.at, now)],
  };
}

/* -------------------------------------------------------- what is worth knowing */

/** What the number counts and why anybody would mind. The five from content/traits.ts, cut to what fits under a number; the four in one line each. */
export const WORTH: Record<SkillKey, string> = {
  fillers: "Every um, uh and like is a gap you filled with sound instead of silence.",
  pause: "Pauses of a second or so, after a full sentence. It’s the clearest sign you meant it.",
  repairs: "Sentences you left and began again another way. People hear one the way they hear an um.",
  pace: `${PACE_ZONE.lo} to ${PACE_ZONE.hi} is easy to follow. Too fast and people miss the point, too slow and they stop listening.`,
  range: "Say the same phrase three times in a minute and that’s what people remember.",
  structure: "Whether the answer has a point, something to hold it up, and an ending.",
  credibility: "Whether you say things as known, without hedging them away.",
  engagement: "Whether somebody would stay with you to the last line.",
  confidence: "How even you sound from the first word to the last.",
};

/**
 * Where the last one puts them among people who speak, in one sentence that says
 * which way is better and that it is an estimate (lib/trait-readings.ts). Only the
 * five have one, and only when it is good news: "More pauses than 4 in 100 speakers"
 * is the bottom four, said as praise.
 */
export function placed(key: SkillKey, rows: readonly RepRow[]): string | null {
  if (!isCounted(key)) return null;
  const last = rows.findLast((r) => measured(r) && readingOf(key, r) !== null);
  const reading = last ? readTraitsFromRow(last).find((r) => r.id === key) : null;
  return reading && reading.percentile >= 50 ? placeWords(reading) : null;
}

/* ------------------------------------------------------------- practising it */

/** A skill's own next lesson: one that is begun, else the first that is not done, else the first again. */
export function lessonNext(skill: TraitId, life: Pick<Life, "lessons">): Lesson {
  const mine = LESSONS.filter((l) => l.trait === skill);
  const did = (l: Lesson) => life.lessons[l.id] ?? 0;
  return mine.find((l) => did(l) > 0 && did(l) < l.practices.length) ?? mine.find((l) => did(l) < l.practices.length) ?? mine[0];
}

/**
 * Where "Practise pausing" goes: the recorder, on that skill's next practice, as a
 * lesson pressed in the sheet under Today's record does (lib/home.ts `talkNow`). It
 * comes back here. The coach's four have no lessons of their own, and are read off
 * any recording, so theirs goes on with the record.
 */
export function practiseHref(skill: SkillKey, life: Pick<Life, "lessons" | "practices" | "next">, filed: readonly Filed[], pool: Pool): string {
  const to = isCounted(skill) ? skill : life.next.skill;
  const lesson = lessonNext(to, life);
  const talk = talkOf({ lesson, practice: practiceOf(lesson, life.practices[lesson.id] ?? []), skill: to, left: 0 }, { pool, last: lastTopicOf(filed, pool) });
  return repHref({ lesson: talk.lesson.id, q: String(talk.practice), topic: talk.swapped ? talk.topic.id : undefined, back: "/you" });
}

/** The words on its key. Two of the five are named for the fault, and nobody wants to practise that. */
const PRACTISE: Record<TraitId, string> = {
  fillers: "Practise saying fewer",
  pause: "Practise pausing",
  repairs: "Practise finishing sentences",
  pace: "Practise your pace",
  range: "Practise new words",
};
export const practiseLabel = (skill: SkillKey | null): string => (skill && isCounted(skill) ? PRACTISE[skill] : "Talk for a minute");

/** What a skill measures, for somebody who has not talked yet: what will be there. */
export const TO_COME: Record<TraitId, string> = {
  fillers: "The ums, uhs and likes",
  pause: "Where you go quiet",
  repairs: "Sentences you start twice",
  pace: "Words a minute",
  range: "How often you find a new word",
};
