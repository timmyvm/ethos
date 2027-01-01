/**
 * A skill on You: its row, and the sheet behind it (components/you/Five.tsx).
 *
 * The row is its number and how far they have come, as a line, and the line agrees with the
 * number (`barsOf`): of ums and restarts a bar is how many there were, so it comes down as
 * there are fewer, and of the rest taller is better. On the sheet the number stands with what
 * it is a number of (`unitOf`), and which way is better is said beside it (`betterIs`), because
 * nobody can tell that from a number. The two together are one sentence for a screen reader
 * (`saysOf`).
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
/** The same as a figure, with what it is a number of said under it (`unitOf`): a share is so many of every 100. */
export const figureOf = (key: SkillKey, v: number): string => printed(key, v).replace(/%$/, "");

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

/** What is counted because there should be less of it: the count itself is what is drawn, and it is better as it comes down. */
const FEWER: ReadonlySet<SkillKey> = new Set<SkillKey>(["fillers", "repairs"]);
/** What the number is a number of, as it stands under the figure on its sheet. */
const UNIT: Record<TraitId, string> = {
  fillers: "ums and likes a\u00a0minute",
  pause: "clean pauses a\u00a0minute",
  repairs: "restarts a\u00a0minute",
  pace: "words a\u00a0minute",
  range: "of every 100 words were new ones",
};
export const unitOf = (key: SkillKey): string => (isCounted(key) ? UNIT[key] : "out of 100");
/** Which way is better, because nobody can tell that from the number. One that cannot get any better says what that was, and one out of 100 says it itself. */
export function betterIs(key: SkillKey, v: number): string | null {
  const none = printed(key, v) === "0";
  switch (key) {
    case "fillers": return none ? "Not one um or like last time." : "Fewer is better.";
    case "repairs": return none ? "Last time you finished every sentence you started." : "Fewer is better.";
    case "pace": return `${PACE_ZONE.lo} to ${PACE_ZONE.hi} is easy to follow.`;
    case "pause": case "range": return "More is better.";
    default: return null;
  }
}
/** The two together as one sentence, which is what the skill is to somebody who hears the page. */
export function saysOf(key: SkillKey, v: number): string {
  const n = printed(key, v), way = betterIs(key, v);
  if (n === "0" && FEWER.has(key)) return way!;
  if (n === "0" && key === "pause") return `No clean pauses last time. ${way}`;
  return [`${figureOf(key, v)} ${unitOf(key)}.`, way].filter(Boolean).join(" ");
}

const outOfZone = (wpm: number) => (wpm < PACE_ZONE.lo ? PACE_ZONE.lo - wpm : wpm > PACE_ZONE.hi ? wpm - PACE_ZONE.hi : 0);
/**
 * How far one has to have come before it is said. Less is one recording being unlike
 * another: a restart more or fewer in a minute that was a few seconds longer.
 */
const ENOUGH: Record<SkillKey, number> = { fillers: 0.5, pause: 0.5, repairs: 0.5, pace: 3, range: 2, structure: 3, credibility: 3, engagement: 3, confidence: 3 };
/** The same number as one that only ever gets better by going up: how far it is under none at all, and for pace how far out of the stretch that is easy to follow. */
const upOf = (key: SkillKey, v: number): number => (FEWER.has(key) ? -v : key === "pace" ? -outOfZone(v) : v);
/** How much better `now` is than `then`, in the skill's own unit. */
const gain = (key: SkillKey, now: number, then: number): number => upOf(key, now) - upOf(key, then);

/** How far that is, as a figure: "−6.5", "+0.8". It is taken off the two numbers as they are printed, so it is what anybody gets who takes one of them from the other. */
export function gained(key: SkillKey, now: number, then: number): string {
  const by = parseFloat(figureOf(key, now)) - parseFloat(figureOf(key, then));
  return `${by < 0 ? "\u2212" : "+"}${figureOf(key, Math.abs(by))}`;
}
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
  /** its last number as it is printed, and as a figure over what it is a number of, or null where no recording has one */
  value: string | null;
  figure: string | null;
  /** and in a sentence, with which way is better */
  says: string | null;
  /** how that one went, or null where it was not scored for it */
  band: Band | null;
  /** what it was on day one, and whether it has gone the right way since; null until there is another one to hold against it */
  since: { says: string; good: boolean } | null;
  /** which way is better, in the words that stand beside it on its sheet */
  way: string | null;
  /** what it was on day one as one sentence, and only when it is better; and how far that is, as a figure */
  better: string | null;
  gain: string | null;
  /** its line on the page: how tall each one is, the oldest first. What a tall one means is `tallerIs` */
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
    if (!last) return { ...said, value: null, figure: null, says: null, way: null, band: null, since: null, better: null, gain: null, bars: [] };
    /* one counted by other rules is not what it was on day one (lib/restarts.ts) */
    const alike = !!dayOne && (key !== "repairs" || restartRulesOf(dayOne.dimensions) === restartRulesOf(kept.find((r) => r.id === last.id)?.dimensions));
    const then = dayOne && alike && dayOne.id !== last.id ? readingOf(key, dayOne) : null;
    const better = then === null ? null : sinceDayOne(key, last.v, then);
    return { ...said, value: printed(key, last.v), figure: figureOf(key, last.v), says: saysOf(key, last.v), way: betterIs(key, last.v), band: bandIn(key, kept.find((r) => r.id === last.id)!), since: then === null ? null : { says: `${printed(key, then)} on day 1`, good: better !== null }, better, gain: better === null ? null : gained(key, last.v, then!), bars: barsOf(key, ways?.[key]?.n ?? read.slice(-ROW_BARS).map((r) => r.v), ROW_BARS) };
  });
}

export const FIVE: readonly TraitId[] = SKILLS.map((k) => k.id);

/* --------------------------------------------------------- its line over time */

/** As many as the line has places for on the sheet, and as many as there is room for in a row, between what the skill is and how it went. With fewer than half of them there the sheet's has half the places, twice as wide. */
export const LINE_BARS = 48;
export const ROW_BARS = 14;
export const placesOf = (n: number): number => (n > LINE_BARS / 2 ? LINE_BARS : LINE_BARS / 2);
/**
 * How much is as tall as the whole line, in the skill's own unit: that many of what there
 * should be less of, and of the rest that much of a change. Less than that is drawn as the
 * little it is, and never stretched into a lot.
 */
const REACH: Record<SkillKey, number> = { fillers: 5, pause: 4, repairs: 2.5, pace: 40, range: 20, structure: 40, credibility: 40, engagement: 40, confidence: 40 };
/** How far under the lowest of them the floor is, and how low a bar may be before it is a dot again. One that is a count may be lower, because it is never drawn as more than there were: wherever it stands it is still taller than the dot of one with none (app/look/lessons.css). */
const UNDER = 0.35;
const LEAST = 0.09;
const A_FEW = 0.04;
/** Where a line that has no best stands, and half as much over it and under it as there is. */
const MIDDLE = (1 + LEAST) / 2;
/** Words a minute, right in the middle of what is easy to follow. */
const EASIEST = (PACE_ZONE.lo + PACE_ZONE.hi) / 2;

interface Reading { id: string; at: string; v: number }
/** What each recording says of a skill, leaving out the ones that cannot. `kept` measured something, all of it. */
const readingsOf = (key: SkillKey, kept: readonly RepNumbers[]): Reading[] => kept.flatMap((r) => { const v = readingOf(key, r); return v === null ? [] : [{ id: r.id, at: r.created_at, v }]; });
/**
 * How tall each is, 0 to 1. The bars agree with their number.
 *
 * Of ums and restarts there should be fewer, so a bar is how many there were in that minute and
 * a line of them comes down as somebody gets better: pink is an um, and what they see is less and
 * less of it. (For a week it was the other way up, so that every line in the app climbed, #969:
 * under "9.3 to 2.8" the bars went up, and whoever was not told that taller was better read more
 * ums every week.) None at all is the line's own dot, which is nothing said, and never a bar that
 * is missing; the fewest there can be is still a bar.
 *
 * Of the rest taller is better. Pace is how near it is to the middle of what is easy to follow,
 * and a bar that touches the top is right there. (Anywhere from 130 to 160 words a minute is as
 * good as another and scores the same; but drawn so, somebody whose pace is always good had a flat
 * wall for a line, and nothing of theirs in it.) Pauses, new words and the coach's four have no
 * best, so they stand round the middle of the line, and what is seen is what changed: twenty two
 * recordings at 60 to 64 new words in a hundred were one block of the same bar, and then a row of
 * stubs. One of those by itself has nothing to be held against, and is half way up.
 *
 * Past `places` it is all of them in as many steps, as the Log has it (lib/log.ts `shareOut`):
 * the longer somebody has practised, the more of how far they have come is in each.
 */
export function barsOf(key: SkillKey, all: readonly number[], places = Math.max(all.length, 2)): number[] {
  if (FEWER.has(key)) {
    const each = shareOut(all, places).map(mean);
    const top = Math.max(REACH[key], ...each);
    return each.map((n) => (n > 0 ? Math.max(A_FEW, n / top) : 0));
  }
  /* each is turned the right way up before some of them are put together: one far too fast and one far too slow are not a good one between them */
  const ups = shareOut(all.map((v) => (key === "pace" ? -Math.abs(v - EASIEST) : v)), places).map(mean);
  if (!ups.length) return [];
  const lo = Math.min(...ups), hi = Math.max(...ups);
  const span = Math.max(REACH[key], hi - lo);
  if (key === "pace") {
    const floor = Math.min(lo - span * UNDER, -REACH[key] * (1 + UNDER));
    return ups.map((u) => Math.max(LEAST, 1 - u / floor));
  }
  if (ups.length < 2) return [0.5];
  return ups.map((u) => MIDDLE + ((u - (lo + hi) / 2) / span) * (1 - LEAST));
}
/** What the bars say, for somebody who hears them. */
export const tallerIs = (key: SkillKey): string => (FEWER.has(key) ? "Fewer is shorter" : "Taller is better");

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
  /** how tall each one is, 0 to 1, the oldest first (`barsOf`) */
  bars: number[];
  /** how many places it has */
  places: number;
  /** whether every recording is on it */
  whole: boolean;
  /** what stands under its two ends, so nobody has to work it out: "9.3 on day 1", "2.8 yesterday". With one bar there is only its day: its number is the one over the line. */
  ends: readonly LineEnd[];
}
/** One end of it: its number, and when it was. No number where there is none that can be held against the last. */
export interface LineEnd { n: string | null; at: string }

/** "yesterday", "on Monday", "on 12 Nov", and the day never parts from its month */
const onThat = (at: string, now: Date): string => { const day = saidOn(at, now).replace(" ", "\u00a0"); return /^(today|yesterday)$/.test(day) ? day : `on ${day}`; };
/**
 * A bar a recording, and past forty eight the whole way in as many steps, as at the top of
 * the Log. Without `ways` the first of them could not be read, so it is the last forty
 * eight, and it begins on the day the first of those was. A first one whose restarts were
 * counted by other rules has its day and no number (lib/restarts.ts). Null where none has one.
 */
export function skillLine(key: SkillKey, rows: readonly RepRow[], dayOne: RepRow | null, ways: Ways | null = null, now: Date = new Date()): SkillLine | null {
  const read = readingsOf(key, rows.filter(measured));
  const last = read.at(-1);
  const way = ways?.[key];
  const shown = way?.n ?? read.slice(-LINE_BARS).map((r) => r.v);
  if (!last) return null;
  const from = way?.at ?? read[read.length - shown.length].at;
  const theirs = from === dayOne?.created_at;
  const rulesOf = (r: RepRow | null | undefined) => (r ? restartRulesOf(r.dimensions) : null);
  const alike = key !== "repairs" || rulesOf(theirs ? dayOne : rows.find((r) => r.created_at === from)) === rulesOf(rows.find((r) => r.id === last.id));
  /* the first end is read off the recording itself where it is theirs, as the gain over it is: the ways keep two places, and 9.247 rounded twice is 9.3 under a gain that was taken from 9.2 */
  const start = (theirs && dayOne ? readingOf(key, dayOne) : null) ?? shown[0];
  return {
    bars: barsOf(key, shown, LINE_BARS),
    places: placesOf(shown.length),
    whole: !!way,
    ends: shown.length < 2 ? [{ n: null, at: theirs ? "day\u00a01" : onThat(from, now).replace(/^on /, "") }] : [
      { n: alike ? figureOf(key, start) : null, at: theirs ? "on day\u00a01" : onThat(from, now) },
      { n: figureOf(key, last.v), at: onThat(last.at, now) },
    ],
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

