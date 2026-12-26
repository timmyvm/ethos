/**
 * A skill on You: its row, and the sheet behind it (components/you/Five.tsx).
 *
 * The row says what the skill is (lib/numbers.ts `WHAT_IT_IS`), how the last one went, and
 * how far they have come, as a line. It has no number on it: "3.8 a minute" stood on two
 * rows, one better for falling and one for rising. So on the line up is good, whatever is
 * counted (`barsOf`), and the number is in one sentence on the sheet, which says which way
 * is better (`saysOf`).
 *
 * That number is off the newest recording that measured anything, by the minute: fillers,
 * good pauses and restarts a minute, words a minute, and the share of their words that were
 * new ones. A minute is what every recording is about, so these are the numbers they saw when
 * it was scored (lib/numbers.ts counts the same things), and a short one and a long one can
 * still stand beside each other. The four the coach judges are out of 100, as they are
 * everywhere.
 *
 * How it went is one of three words, and they are the ones its recording's own page has
 * for it (lib/dimension-rows.ts), so the two never disagree. What it was on day one is said
 * where it has got better since, and nobody is ever told that they got worse.
 */

import { LESSONS, type Lesson } from "@/content/lessons";
import type { Pool } from "@/content/portfolio";
import type { TraitId } from "@/content/traits";
import type { RepNumbers, RepRow } from "./client-data";
import { DIMENSION_NAME, PACE_ZONE, bandOf, type Band, type JudgedKey } from "./dimension-rows";
import { repairsFromScore } from "./index-score";
import { markWord, skillOf, SKILLS, type Filed, type Life } from "./life";
import { lastTopicOf, practiceOf, talkOf } from "./next-practice";
import { heldPauseMarks } from "./pause-mark";
import { rowSubstance } from "./rep-substance";
import { repHref } from "./rep-href";
import { restartRulesOf } from "./restarts";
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

/**
 * What one recording had of a skill, as it was counted in it: "4", "ums and likes in 63 seconds".
 * By the minute is for two recordings held against each other and for the one sentence below:
 * nobody has ever talked about their own voice like that. `seconds` is null for the two that are
 * no count of anything, a pace and a share. Null where that recording cannot say.
 */
export function countIn(key: TraitId, r: RepRow): { n: string; of: string; seconds: number | null } | null {
  const v = readingOf(key, r);
  if (v === null) return null;
  if (key === "pace" || key === "range") return { n: printed(key, v), of: key === "pace" ? "words a minute" : "different words", seconds: null };
  /* cut to the second, as its own page has it */
  const seconds = Math.floor(r.duration_s);
  const again = key === "repairs" ? repairsFromScore(r.dimensions?.tier1?.repairs, r.duration_s) : null;
  const n = key === "fillers" ? r.filler_count : again ? again.repairCount : heldPauseMarks(r.pauses ?? []).landed;
  const what = key === "fillers" ? markWord([r], n) : key === "pause" ? `clean pause${n === 1 ? "" : "s"}` : `sentence${n === 1 ? "" : "s"} started twice`;
  return { n: `${n}${again?.atLeast ? "+" : ""}`, of: `${what} in\u00a0${seconds}\u00a0second${seconds === 1 ? "" : "s"}`, seconds };
}
/** The same of an earlier one, after it: "9 in 58". */
export const countThen = ({ n, seconds }: { n: string; seconds: number | null }): string => (seconds === null ? n : `${n} in\u00a0${seconds}`);

/** The number in one sentence, and which way is better, because nobody can tell that from the number. One that cannot get any better says what that was. */
export function saysOf(key: SkillKey, v: number): string {
  const n = printed(key, v);
  switch (key) {
    case "fillers": return n === "0" ? "Not one um or like last time." : `${n} ums and likes a\u00a0minute. Fewer is better.`;
    case "repairs": return n === "0" ? "Last time you finished every sentence you started." : `${n} restarts a\u00a0minute. Fewer is better.`;
    case "pause": return n === "0" ? "No clean pauses last time. More is better." : `${n} clean pauses a\u00a0minute. More is better.`;
    case "pace": return `${n} words a\u00a0minute. ${PACE_ZONE.lo} to ${PACE_ZONE.hi} is easy to follow.`;
    case "range": return `${Math.round(v)} of every 100 words were new ones. More is better.`;
    default: return `${n} out of 100.`;
  }
}

const outOfZone = (wpm: number) => (wpm < PACE_ZONE.lo ? PACE_ZONE.lo - wpm : wpm > PACE_ZONE.hi ? wpm - PACE_ZONE.hi : 0);
/**
 * How far one has to have come before it is said. Less is one recording being unlike
 * another: a restart more or fewer in a minute that was a few seconds longer.
 */
const ENOUGH: Record<SkillKey, number> = { fillers: 0.5, pause: 0.5, repairs: 0.5, pace: 3, range: 2, structure: 3, credibility: 3, engagement: 3, confidence: 3 };
/** The same number as one that only ever gets better by going up: how far it is under none at all, and for pace how far out of the stretch that is easy to follow. */
const upOf = (key: SkillKey, v: number): number => (key === "fillers" || key === "repairs" ? -v : key === "pace" ? -outOfZone(v) : v);
/** How much better `now` is than `then`, in the skill's own unit. */
const gain = (key: SkillKey, now: number, then: number): number => upOf(key, now) - upOf(key, then);

/** "Down from 9.2 on day 1", and nothing at all where it is no better. */
export function sinceDayOne(key: SkillKey, now: number, then: number): string | null {
  return gain(key, now, then) >= ENOUGH[key] ? `${now < then ? "Down" : "Up"} from ${printed(key, then)} on day 1` : null;
}

/** How one recording did at a skill, out of 100, in the word its own page has for it. Null where it was not scored for it: one from before restarts were, or one no coach read. */
export function bandIn(key: SkillKey, r: RepRow): Band | null {
  const score = isCounted(key) ? r.dimensions?.tier1?.[key] : r.dimensions?.tier2?.[key]?.score;
  return typeof score === "number" && Number.isFinite(score) ? bandOf(Math.max(0, Math.min(100, Math.round(score)))) : null;
}

export interface SkillRow {
  key: SkillKey;
  name: string;
  /** its colour, or null for one of the coach's four */
  hue: Hue | null;
  /** its last number as it is printed, or null where no recording has one */
  value: string | null;
  /** and in a sentence, with which way is better */
  says: string | null;
  /** how that one went, or null where it was not scored for it */
  band: Band | null;
  /** what it was on day one, and whether it has gone the right way since; null until there is another one to hold against it */
  since: { says: string; good: boolean } | null;
  /** the same as one sentence, and only when it is better */
  better: string | null;
  /** its line on the page: how tall each one is, the oldest first, and taller is always better */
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
    const said = { key, name: skillName(key), hue: skillHue(key) };
    const read = readingsOf(key, kept);
    const last = read.at(-1);
    if (!last) return { ...said, value: null, says: null, band: null, since: null, better: null, bars: [] };
    /* one counted by other rules is not what it was on day one (lib/restarts.ts) */
    const alike = !!dayOne && (key !== "repairs" || restartRulesOf(dayOne.dimensions) === restartRulesOf(kept.find((r) => r.id === last.id)?.dimensions));
    const then = dayOne && alike && dayOne.id !== last.id ? readingOf(key, dayOne) : null;
    const better = then === null ? null : sinceDayOne(key, last.v, then);
    return { ...said, value: printed(key, last.v), says: saysOf(key, last.v), band: bandIn(key, kept.find((r) => r.id === last.id)!), since: then === null ? null : { says: `${printed(key, then)} on day 1`, good: better !== null }, better, bars: barsOf(key, ways?.[key]?.n ?? read.slice(-ROW_BARS).map((r) => r.v), ROW_BARS) };
  });
}

export const FIVE: readonly TraitId[] = SKILLS.map((k) => k.id);

/* --------------------------------------------------------- its line over time */

/** As many as the line has places for on the sheet, and as many as there is room for in a row, between what the skill is and how it went. With fewer than half of them there the sheet's has half the places, twice as wide. */
export const LINE_BARS = 48;
export const ROW_BARS = 14;
export const placesOf = (n: number): number => (n > LINE_BARS / 2 ? LINE_BARS : LINE_BARS / 2);
/**
 * How much of a change is as tall as the whole line, in the skill's own unit: less than
 * that is drawn as the small change it is, and never stretched into a big one.
 */
const REACH: Record<SkillKey, number> = { fillers: 5, pause: 4, repairs: 2.5, pace: 40, range: 20, structure: 40, credibility: 40, engagement: 40, confidence: 40 };
/** The three there is a best of: none at all, and right where a talk is easy to follow. */
const HAS_BEST = new Set<SkillKey>(["fillers", "repairs", "pace"]);
/** How far under the lowest of them the floor is, and how low a bar may be before it is a dot again. */
const UNDER = 0.35;
const LEAST = 0.09;
/** Where a line that has no best stands, and half as much over it and under it as there is. */
const MIDDLE = (1 + LEAST) / 2;
/** Words a minute, right in the middle of what is easy to follow. */
const EASIEST = (PACE_ZONE.lo + PACE_ZONE.hi) / 2;

interface Reading { id: string; at: string; v: number }
/** What each recording says of a skill, leaving out the ones that cannot. `kept` measured something, all of it. */
const readingsOf = (key: SkillKey, kept: readonly RepNumbers[]): Reading[] => kept.flatMap((r) => { const v = readingOf(key, r); return v === null ? [] : [{ id: r.id, at: r.created_at, v }]; });
/**
 * How tall each is, 0 to 1, and taller is better whatever is counted: ums and restarts are
 * the other way up, and pace is how near it is to the middle of what is easy to follow. So every
 * line in the app climbs as somebody gets better. Past `places` it is all of them in as many
 * steps, as the Log has it (lib/log.ts `shareOut`): the longer somebody has practised, the
 * more of how far they have come is in each.
 *
 * Where there is a best, the top is that: a bar that touches it is a recording without one
 * um. (Anywhere from 130 to 160 words a minute is as good as another and scores the same; but
 * drawn so, somebody whose pace is always good had a flat wall for a line, and nothing of theirs
 * in it. So the bars say how near each was to the middle of that.) Where there is none, they
 * stand round the middle of the line, so what is seen is what changed: twenty two recordings
 * at 60 to 64 new words in a hundred were one block of the same bar, and then a row of stubs.
 * One of those by itself has nothing to be held against, and is half way up.
 */
export function barsOf(key: SkillKey, all: readonly number[], places = Math.max(all.length, 2)): number[] {
  /* each is turned the right way up before some of them are put together: one far too fast and one far too slow are not a good one between them */
  const ups = shareOut(all.map((v) => (key === "pace" ? -Math.abs(v - EASIEST) : upOf(key, v))), places).map(mean);
  if (!ups.length) return [];
  const lo = Math.min(...ups), hi = Math.max(...ups);
  const span = Math.max(REACH[key], hi - lo);
  if (HAS_BEST.has(key)) {
    const floor = Math.min(lo - span * UNDER, -REACH[key] * (1 + UNDER));
    return ups.map((u) => Math.max(LEAST, 1 - u / floor));
  }
  if (ups.length < 2) return [0.5];
  return ups.map((u) => MIDDLE + ((u - (lo + hi) / 2) / span) * (1 - LEAST));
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
  /** how tall each one is, 0 to 1, the oldest first: taller is better */
  bars: number[];
  /** how many places it has */
  places: number;
  /** the numbers at its two ends, for somebody who cannot see it, and whether every recording is on it */
  first: string;
  last: string;
  whole: boolean;
  /** and when they were, which is what is under them: "day 1" and "today" */
  when: readonly [string, string];
}

/**
 * A bar a recording, and past forty eight the whole way in as many steps, as at the top of
 * the Log. Without `ways` the first of them could not be read, so it is the last forty
 * eight, and says so. Null under two: a line of one is only the number again.
 */
export function skillLine(key: SkillKey, rows: readonly RepRow[], dayOne: RepRow | null, ways: Ways | null = null, now: Date = new Date()): SkillLine | null {
  const read = readingsOf(key, rows.filter(measured));
  const last = read.at(-1);
  const way = ways?.[key];
  const shown = way?.n ?? read.slice(-LINE_BARS).map((r) => r.v);
  if (!last || shown.length < 2) return null;
  const from = way?.at ?? read[read.length - shown.length].at;
  return {
    bars: barsOf(key, shown, LINE_BARS),
    places: placesOf(shown.length),
    first: printed(key, shown[0]),
    last: printed(key, last.v),
    whole: !!way,
    when: [from === dayOne?.created_at ? "day 1" : way || shown.length < LINE_BARS ? saidOn(from, now) : `your last ${LINE_BARS}`, saidOn(last.at, now)],
  };
}

/* -------------------------------------------------------- what is worth knowing */

/** Why anybody would mind. The five from content/traits.ts, cut to what fits under a line; the four say what is asked of them. What the number is has been said over it (`saysOf`). */
export const WORTH: Record<SkillKey, string> = {
  fillers: "Every um, uh and like is a gap you filled with sound instead of silence.",
  pause: "Pauses of a second or so, after a full sentence. It’s the clearest sign you meant it.",
  repairs: "Sentences you stopped and started again. They sound as unsure as an um does.",
  pace: "Too fast and people miss the point, too slow and they stop listening.",
  range: "Use the same words again and again and people stop hearing them.",
  structure: "Say your point first, back it up, and end where you meant to.",
  credibility: "Real examples, said without a “maybe” or an “I guess”.",
  engagement: "A first line that hooks, something to picture, and talking straight to them.",
  confidence: "How even you sound to the last word. Every “maybe” and every restart pulls it down.",
};

/**
 * Where the last one puts them among people who speak, in one line that says which way is
 * better (lib/trait-readings.ts; `PLACE_FROM` goes under it). Only the five have one, and
 * only when it is good news: "More clean pauses than 4 in 100 people" is the bottom four, said
 * as praise, and "More clean pauses than 80 in 100 people" right under "Work on this" is two answers to one question.
 */
export function placed(key: SkillKey, rows: readonly RepRow[]): string | null {
  if (!isCounted(key)) return null;
  const last = rows.findLast((r) => measured(r) && readingOf(key, r) !== null);
  const reading = last && bandIn(key, last) !== "work" ? readTraitsFromRow(last).find((r) => r.id === key) : null;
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

