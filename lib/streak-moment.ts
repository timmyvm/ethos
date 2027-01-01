/**
 * The day's stripe (DECISIONS #480): one full screen, on the way out that leaves
 * the results of the recording that first made today count. A day in a row is a
 * stripe on his tail, and this is it coming out. Pure, so when it shows and what
 * it says can be read and tested apart from the screen
 * (`components/StreakMoment.tsx` draws it, `app/rep/page.tsx` owes it).
 *
 * When, and only then:
 *  - the recording made today count: the stored run has today in it, and it did
 *    not before (`celebratesStreak`, #226). A second one of a day already spoken
 *    never shows it; neither does one whose row never landed, nor one too short to
 *    count (inside 1.5s, or unheard: nothing is stored, so the run never moved,
 *    #406).
 *  - once a day on this phone: a day it was shown on never shows it again,
 *    whatever a stale read says (`ethos.streak.moment`).
 *
 * The number is the stored count and nothing else. Yesterday's is the run as it
 * stood before today's recording; a freeze covers a gap and never adds a day
 * (lib/streak.ts), so a run carried over Wednesday goes 3 to 4 and says so. A
 * first day, or a day after a break, goes 0 to 1, and there is no word about the
 * run before it: a run that ended is never shown being cut off him.
 *
 * Its size is the day's (`streakTier`): the daily chime; a best run, on the one
 * day the count passes the longest run that ended before this one began; the
 * milestone's at 7, 14 and 30; 50, 100 and 200 with `air`; 365 and each year with
 * brass. Fixed, public days, never drawn at random. A loss has no size: a run
 * that broke, a freeze spent or none left is never a moment.
 */

import { dayKey } from "./days";
import { celebratesStreak } from "./rep-screen";
import { SOUND_HITS, STREAK_SOUND, streakTier, type SoundId, type StreakTier } from "./sound-recipes";
import type { Moment } from "./haptics";
import { phoneStore } from "./store";
import { computeStreak, freezeBalance, type RepairState, type StreakState } from "./streak";

export type { StreakTier };

export interface StreakMomentView {
  /** Yesterday's count: the number it opens on, his tail a stripe short. */
  from: number;
  /** Today's: what it is once the stripe is out. */
  to: number;
  /** They have had a run before this one, and this is its first day. */
  back: boolean;
  /** The days just before today a freeze carried, oldest first: the gap this take crossed. */
  bridged: Date[];
  /** The missed day this take kept, its second recording of 20+ words (closure.md row 14), or null. */
  kept: Date | null;
  /** The local day it belongs to (`dayKey`), for once a day. */
  day: string;
  /** The day's size (`streakTier`): its sound, its haptic, its shape. Never a loss. */
  tier: StreakTier;
  /** On a best day, the longest earlier run this one just passed ("past your 12"); null otherwise. */
  pastRun: number | null;
  /** This take earned a streak freeze: the balance rose, below the cap. */
  freezeEarned: boolean;
  /** His tail as it is once today's stripe is out (`stripesOf`). */
  tail: Stripes;
}

/** Every stripe of a run, the oldest first, by its place: `hollow` are the days nobody spoke that something else covered. They are on his tail and are not in the count. */
export interface Stripes { all: number; hollow: number[] }

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayBefore(now: Date, n: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
}

/**
 * The moment the take that just landed is owed, or null. `streak` is the
 * stored streak read back after the take (freezes and kept days counted),
 * `before` what the screen knew before it (null when that read failed),
 * `repDates`, `frozenDays` and `keptDays` everything the streak was
 * counted from.
 *
 * The day after a miss (closure.md row 14): while the repair is still
 * open after the take (`repair`, its first recording of 20+ words, or one
 * too short to count), nothing is owed; if the second never comes,
 * midnight is the plain break it always was. The take that keeps the day
 * owes the moment, from the run it kept (5) to today's count (6), the
 * kept day drawn in the week and named under it.
 */
export function streakMoment(p: {
  streak: StreakState;
  before: { didToday: boolean; repair?: RepairState | null } | null;
  repDates: Date[];
  frozenDays: Date[];
  /** Days two recordings kept (lib/streak.ts keptDays). */
  keptDays?: Date[];
  /** The repair as it stands after this take, still open, or null. */
  repair?: RepairState | null;
  now: Date;
  /** The day this phone last showed the moment (`momentShownOn`). */
  shownOn: string | null;
  /**
   * The longest run that ended before this run began (`longestEarlierRun`,
   * counted from every day the account holds). Omitted: no best, ever, so
   * a caller holding part of the history never claims one.
   */
  longestEarlierRun?: number;
  /**
   * The longest run as it stood before this take. Omitted: counted here,
   * from the same days as yesterday's count.
   */
  longestBefore?: number;
  /**
   * The freeze balance's other inputs (lib/streak.ts `freezeBalance`):
   * freezes bought, and spent (the frozen days, when omitted). Omitted:
   * no day off is said, since the balance cannot be told.
   */
  freezes?: { purchased: number; spent?: number };
}): StreakMomentView | null {
  if (p.repair) return null;
  const kept = p.keptDays ?? [];
  /* The repair the screen held before this take, while it is still
     yesterday's (a screen left open past midnight holds an older one). */
  const opened = p.before?.repair && dayKey(p.before.repair.missed) === dayKey(dayBefore(p.now, 1)) ? p.before.repair : null;
  const keptNow =
    opened && p.streak.didToday && p.streak.current > 0 && kept.some((k) => dayKey(k) === dayKey(opened.missed))
      ? opened.missed
      : null;
  if (!keptNow && !celebratesStreak(p.streak, p.before)) return null;
  const day = dayKey(p.now);
  if (p.shownOn === day) return null;
  const to = p.streak.current;
  /* Yesterday's count is the streak as it stood before today's take: the
     same count over every stored day but today. Today adds exactly one
     day to a run that reached yesterday, or starts one, so it is always
     one under today's; the clamp keeps a torn read from rolling down.
     The take that kept yesterday rolls from the run it kept. */
  const earlier = p.repDates.filter((d) => dayKey(d) !== day && d.getTime() <= p.now.getTime());
  const yesterday = computeStreak(earlier, p.now, [...p.frozenDays, ...kept]);
  const before = keptNow && opened ? opened.run : yesterday.current;
  const from = Math.max(0, Math.min(before, to - 1));
  const tail = stripesOf(p.repDates, [...p.frozenDays, ...kept], p.now);
  const tier = streakTier(to, { best: passesBest(from, to, p.longestEarlierRun) });
  return {
    from,
    to,
    back: to === 1 && (p.longestEarlierRun ?? 0) > 0,
    bridged: from > 0 && !keptNow ? bridgedDays(p.frozenDays, p.now, p.repDates) : [],
    kept: keptNow,
    day,
    tier,
    pastRun: tier === "best" ? (p.longestEarlierRun ?? null) : null,
    freezeEarned: p.freezes
      ? earnsFreeze(p.longestBefore ?? yesterday.longest, p.streak.longest, p.freezes.spent ?? p.frozenDays.length, p.freezes.purchased)
      : false,
    /* a read that does not add up to the count is not drawn: then there is a stripe a day */
    tail: tail.all - tail.hollow.length === to ? tail : { all: to, hollow: [] },
  };
}

/** The run that reaches today, a day at a time back from it, for as long as each was spoken or covered (as the sheet his tail opens in has it, components/demos/tail-days.ts). It begins with a day somebody spoke. */
export function stripesOf(repDates: Date[], covered: Date[], now: Date): Stripes {
  const [spoken, off] = [new Set(repDates.map(dayKey)), new Set(covered.map(dayKey))];
  const back: boolean[] = [];
  for (let n = 0; ; n++) {
    const k = dayKey(dayBefore(now, n));
    if (!spoken.has(k) && !off.has(k)) break;
    back.push(spoken.has(k));
  }
  while (back.length && !back[back.length - 1]) back.pop();
  return { all: back.length, hollow: back.flatMap((full, n) => (full ? [] : [back.length - 1 - n])).reverse() };
}

/**
 * The best-run rule (plan row 27): the count passes the longest run that
 * ended before this one began, by exactly the day it adds. Yesterday's
 * count was that run, today's is one more; never on a first run (no
 * earlier run), so never on the days after (yesterday's count is past
 * it), and a milestone on the same day outranks it (`streakTier`).
 */
export function passesBest(from: number, to: number, longestEarlierRun: number | undefined): boolean {
  if (longestEarlierRun === undefined || !(longestEarlierRun > 0)) return false;
  return from === longestEarlierRun && to === longestEarlierRun + 1;
}

/**
 * A freeze earned by this take: the balance rose (lib/streak.ts
 * `freezeBalance`, the run's longest before the take and after it, the
 * same freezes spent and bought). A full cap earns nothing, and a run
 * shorter than the longest moves nothing.
 */
export function earnsFreeze(longestBefore: number, longestAfter: number, spent: number, purchased: number): boolean {
  return freezeBalance(longestAfter, spent, purchased) > freezeBalance(longestBefore, spent, purchased);
}

/**
 * The longest run that ended before the current run began: the run the
 * best rule measures against. Days are covered by a recording or bridged
 * (a freeze, a kept day, `bridges`), and runs count spoken days only, as
 * `computeStreak` does. The current run is the one reaching today, or
 * yesterday when today is not spoken yet; with none, every run is earlier.
 */
export function longestEarlierRun(repDates: Date[], bridges: Date[], now: Date): number {
  const spoken = repDates.filter((d) => d.getTime() <= now.getTime());
  const covered = new Set([...spoken, ...bridges].map(dayKey));
  let n = covered.has(dayKey(now)) ? 0 : 1;
  if (!covered.has(dayKey(dayBefore(now, n)))) return computeStreak(spoken, now, bridges).longest;
  while (covered.has(dayKey(dayBefore(now, n + 1)))) n += 1;
  const start = dayBefore(now, n).getTime();
  const before = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() < start;
  return computeStreak(spoken.filter(before), now, bridges.filter(before)).longest;
}

/** The streak's haptic at each tier (lib/haptics.ts). */
export const STREAK_HAPTIC: Record<StreakTier, Moment> = {
  daily: "streakDay",
  best: "streakBest",
  milestone: "streakMilestone",
  century: "streakCentury",
  year: "streakYear",
};

/** The tier's sound and its haptic. */
export function tierCues(tier: StreakTier): { sound: SoundId; haptic: Moment } {
  return { sound: STREAK_SOUND[tier], haptic: STREAK_HAPTIC[tier] };
}

/**
 * The frozen days running back from yesterday, oldest first: the gap
 * today's take crossed. A day with a recording on it was spoken, whatever
 * freeze was also filed for it, so it is
 * never named as a freeze and the gap ends there.
 */
export function bridgedDays(frozenDays: Date[], now: Date, repDates: Date[] = []): Date[] {
  const frozen = new Set(frozenDays.map(dayKey));
  const spoken = new Set(repDates.map(dayKey));
  const out: Date[] = [];
  for (let n = 1; n <= 7; n++) {
    const k = dayKey(dayBefore(now, n));
    if (!frozen.has(k) || spoken.has(k)) break;
    out.unshift(dayBefore(now, n));
  }
  return out;
}

/**
 * On a day the run would have ended without it, that is what the screen says first: what saved
 * it, the day before. Null on every other day.
 */
export function savedBy(m: Pick<StreakMomentView, "bridged" | "kept">): string | null {
  if (m.kept) return "Saved by two recordings";
  if (!m.bridged.length) return null;
  return m.bridged.length === 1 ? "Saved by a day off" : `Saved by ${m.bridged.length} days off`;
}

/** And which stripes those are, with the day beside each: the ones just before today's. */
export function savedDays(m: Pick<StreakMomentView, "bridged" | "kept" | "tail">): { at: number; says: string }[] {
  const days = m.kept ? [m.kept] : m.bridged;
  return days.map((d, i) => ({ at: m.tail.all - 1 - days.length + i, says: WEEKDAY[d.getDay()] })).filter(({ at }) => m.tail.hollow.includes(at));
}

/** On the day the count passes the longest run before it: the number it passed. */
export function bestLine(pastRun: number): string {
  return `Longest run yet, past your ${pastRun}.`;
}

/** A day off earned: the ledger's "+1", its unit named. */
export const FREEZE_CHIP = "+1 day off";

/* What he says about it: about the days of talking, never about his tail or the person. The count is over it, as big as it goes, so it is not said again. */
const OWN: Readonly<Record<number, string>> = {
  1: "That gold stripe’s yours.\nTalk tomorrow, get another.",
  2: "Two stripes.\nThat’s a pattern now.",
  3: "That’s another day.\nSame time tomorrow.",
  4: "Four days in.\nThis is how it starts.",
  5: "Five days of talking\non purpose.",
  6: "One more day.\nThe habit is forming.",
  7: "A whole week of talking\non purpose.",
  8: "Eight days.\nPast the first week.",
  9: "Today’s spoken for.\nSee you tomorrow.",
  10: "Double figures.\nThat took showing up.",
  11: "Eleven days.\nKeep the run going.",
  12: "Twelve days.\nTwo short of a fortnight.",
  13: "Thirteen days.\nOne short of a fortnight.",
  14: "Two weeks of talking\non purpose.",
  20: "Twenty days.\nOne short of three weeks.",
  21: "Three weeks of talking\non purpose.",
  26: "Twenty-six days.\nTwo short of four weeks.",
  29: "Four weeks, and a day\ninto the next.",
  50: "Fifty days.\nThat’s a lot of talking.",
  100: "A hundred days: three bands\nand sixteen stripes.",
  200: "Two hundred days.\nThat’s real practice.",
  365: "A whole year, out loud.",
};
/** From the fifteenth day until four weeks are full it is round him, and on a day with no line of its own these take turns, so each of them is true whatever day it is. This page is seen every day, so there are enough of them that none is back within a week. */
const ROUND = [
  "Another day on the record.",
  "Still going.\nThat’s the hard part.",
  "Somewhere, an um\nis getting nervous.",
  "Another day spoken.\nOn to the next.",
  "Another one done.\nKeep it steady.",
  "Day after day.\nIt adds up.",
  "Still at it.\nGood.",
] as const;
/** Whose turn it is: how many days since the fortnight had no line of their own. */
const turnOf = (to: number): number => Array.from({ length: Math.max(0, to - 15) }, (_, i) => 15 + i).filter((d) => !OWN[d]).length;
/** Every four full weeks are woven into one band (components/demos/tail.ts), and the days since then are stripes of their own after it. */
const FOUR_WEEKS = 28;
const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"] as const;
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"] as const;
/** In words, because the count is over it as a figure, as big as it goes. */
const inWords = (n: number): string => (n < 20 ? ONES[n] : n < 100 ? `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ""}` : `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${inWords(n % 100)}` : ""}`);
const asStart = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The day's own line, or one of those in turn; and once there is a band on it, how far it is to the next. The same count always says the same thing. (On the day a band is woven he says that and nothing else: components/StreakMoment.tsx.) */
export function streakCheer(to: number): string {
  if (OWN[to]) return OWN[to];
  if (to > 365 && to % 365 === 0) return "Another year, out loud.";
  if (to <= FOUR_WEEKS) return ROUND[turnOf(to) % ROUND.length];
  const [bands, past] = [Math.floor(to / FOUR_WEEKS), to % FOUR_WEEKS];
  return past % 2 ? `${asStart(inWords(past))} ${past === 1 ? "stripe" : "stripes"} since\nthe last band.` : `${asStart(inWords(FOUR_WEEKS - past))} more and that’s\n${inWords(bands + 1)} bands.`;
}

/** What he says under the count, one thing: the best run passed, that they are back, or the day's own line. Where something saved it, that is over it (`savedBy`), and there is nothing to add. */
export function stripeSay(m: Pick<StreakMomentView, "to" | "pastRun" | "bridged" | "kept" | "back">): string {
  if (savedBy(m)) return "";
  if (m.pastRun !== null) return bestLine(m.pastRun);
  return m.back ? "Good to have you back.\nThat gold stripe’s yours." : streakCheer(m.to);
}

/**
 * The mark a run is on its way to: a week, two weeks, four (which his tail weaves into a band, components/demos/tail.ts), and
 * then each band after that. The page draws the stretch to that one mark and no other (components/StreakMoment.tsx): it is a
 * meter, and never a map of stops. On the day a mark is reached the stretch is the one it fills.
 */
const MARKS = [7, 14, FOUR_WEEKS] as const;
export function nextMark(days: number): { /** the last day of the stretch before this one */ from: number; mark: number } {
  let from = 0;
  for (const mark of MARKS) { if (days <= mark) return { from, mark }; from = mark; }
  const bands = Math.ceil(days / FOUR_WEEKS);
  return { from: (bands - 1) * FOUR_WEEKS, mark: bands * FOUR_WEEKS };
}

/** A day of the stretch: one they talked on, one something else covered (a stripe that is only its gold edge, as on his tail), or one still to come. */
export type StretchDay = "spoken" | "saved" | "to";
/**
 * The stretch to the next mark, a day at a time from its first, as his tail has them. `out` is how many of the days that count
 * are out: yesterday's, until today's stripe comes. A day that was saved is on it and is not counted, so a stretch with one in it
 * is a day longer than the days it takes.
 */
export function stretchTo(m: Pick<StreakMomentView, "to" | "tail">, out: number = m.to): { mark: number; days: StretchDay[]; /** which of them is today's, or -1 */ today: number } {
  /* A year is thirteen bands and a day, so on the biggest day there is the stretch had only just begun again, to 392. On that day it is the year that is full: its bands, one after another, and the day itself is the mark. */
  if (m.to > 0 && m.to % 365 === 0) return { mark: m.to, days: Array<StretchDay>(Math.floor(365 / FOUR_WEEKS)).fill("spoken"), today: -1 };
  const { from, mark } = nextMark(m.to);
  const hollow = new Set(m.tail.hollow);
  const days: StretchDay[] = [];
  let n = 0, today = -1;
  for (let i = 0; i < m.tail.all; i++) {
    if (hollow.has(i)) { if (n >= from) days.push("saved"); continue; }
    n += 1;
    if (n <= from) continue;
    if (n === m.to) today = days.length;
    days.push(n <= out ? "spoken" : "to");
  }
  for (let k = Math.max(n, from) + 1; k <= mark; k++) days.push("to");
  return { mark, days, today };
}

/** When the stripe comes out: long enough after the screen for the tail it is about to grow to have been seen. */
const STRIPE_AT = 1115;
/** On a day that is a bigger one, with his tail long enough to go round him, it goes round him first, all of it. */
const ROUND_AT = 100;
export const ROUND_MS = 1200;
/** and on any other day it only has to come */
const COMES = { after: 200, ms: 640 } as const;

/** What the screen does, in ms: his tail comes round him, his sound starts, the stripe comes out on the note it lands on, he says something, and there is somewhere to go. */
export function stripeClock(tier: StreakTier, round = false): { comes: { after: number; ms: number }; turns: boolean; soundAt: number; at: number; sayAt: number; keyAt: number } {
  const turns = round && tier !== "daily" && tier !== "best";
  /* Each time round is felt, so what is felt with the stripe begins after the last of them (one vibrator, lib/haptics.ts), which is five sixths of the way through: it is slower as it closes. */
  const land = Math.round(SOUND_HITS[STREAK_SOUND[tier]].land * 1000);
  const at = turns ? ROUND_AT + Math.round(ROUND_MS * 0.86) + land : STRIPE_AT;
  return { comes: turns ? { after: ROUND_AT, ms: ROUND_MS } : COMES, turns, soundAt: at - land, at, sayAt: at + 620, keyAt: at + 1000 };
}

const KEY = "ethos.streak.moment";

/** The local day this phone last showed the moment, or null. */
export function momentShownOn(): string | null {
  return phoneStore.getItem(KEY);
}

export function markMomentShown(day: string): void {
  phoneStore.setItem(KEY, day);
}
