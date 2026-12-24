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
}

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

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
  };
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
 * Under it, only when a day off carried the run to today, said where it
 * is used (COPY-RULES, placement): "A day off covered Wednesday."
 */
export function freezeLine(bridged: Date[]): string | null {
  if (bridged.length === 0) return null;
  const names = bridged.map((d) => WEEKDAY[d.getDay()]);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${names.length === 1 ? "A day off" : "Days off"} covered ${list}.`;
}

/**
 * Under it, when this take kept the day before (closure.md row 14), in
 * freezeLine's grammar: "Two recordings covered Tuesday."
 */
export function keptLine(kept: Date | null): string | null {
  return kept ? `Two recordings covered ${WEEKDAY[kept.getDay()]}.` : null;
}

/** On the day the count passes the longest run before it: the number it passed. */
export function bestLine(pastRun: number): string {
  return `Longest run yet, past your ${pastRun}.`;
}

/** A day off earned: the ledger's "+1", its unit named. */
export const FREEZE_CHIP = "+1 day off";

/* What he says about it. He is the one wearing it, so it is about his tail and never about the person, and there is no figure in it: the count is over it, as big as it goes. */
const OWN: Readonly<Record<number, string>> = {
  1: "That gold stripe’s yours.\nTalk tomorrow, get another.",
  2: "Two stripes.\nIt’s a habit starting.",
  7: "A week, out loud.\nIt’s as tall as I am.",
  14: "Two weeks, out loud.\nIt goes right round me now.",
  30: "A month, out loud.\nI’ve had to wind it up.",
  50: "Fifty stripes.\nI need a bigger chair.",
  100: "A hundred.\nIt goes round me twice.",
  200: "Two hundred.\nDoorways are a problem.",
  365: "A year, out loud.\nPlease send snacks.",
};
const BESIDE = ["That’s another stripe.\nHeavier than it looks.", "One more stripe.\nI keep turning round to look.", "Today’s spoken for.\nSo is my tail."] as const;
const ROUND = ["It won’t fit beside me\nany more.", "I’ve started wearing it\nas a scarf.", "Today’s spoken for.\nSomewhere, an um is nervous."] as const;
/** it stands beside him up to this many, and goes round him after (components/demos/tail.ts COILED) */
const STANDS = 12;

/** The day's own line, and on the days between, one of three in turn. The same count always says the same thing. */
export function streakCheer(to: number): string {
  if (OWN[to]) return OWN[to];
  if (to > 365 && to % 365 === 0) return "Another year, out loud.\nMore snacks, please.";
  if (to > 100 && to % 4 === 0) return "It goes all the way round.\nSeveral times.";
  const list = to > STANDS ? ROUND : BESIDE;
  return list[Math.max(0, to) % list.length];
}

/** What he says under the count, one thing: the best run passed, what carried the run to today, that they are back, or the day's own line. */
export function stripeSay(m: Pick<StreakMomentView, "to" | "pastRun" | "bridged" | "kept" | "back">): string {
  if (m.pastRun !== null) return `${bestLine(m.pastRun)}\nMy tail’s never been longer.`;
  const froze = freezeLine(m.bridged);
  if (froze) return `${froze}\nYou did the rest.`;
  const saved = keptLine(m.kept);
  if (saved) return `${saved}\nGood save.`;
  return m.back ? "Good to have you back.\nThat gold stripe’s yours." : streakCheer(m.to);
}

/** When the stripe comes out: long enough after the screen for the tail it is about to grow to have been seen. */
const STRIPE_AT = 1115;
/** What the screen does, in ms: his sound starts, the stripe comes out on the note it lands on, he says something, and there is somewhere to go. */
export function stripeClock(tier: StreakTier): { soundAt: number; at: number; sayAt: number; keyAt: number } {
  return { soundAt: STRIPE_AT - Math.round(SOUND_HITS[STREAK_SOUND[tier]].land * 1000), at: STRIPE_AT, sayAt: STRIPE_AT + 620, keyAt: STRIPE_AT + 1000 };
}

const KEY = "ethos.streak.moment";

/** The local day this phone last showed the moment, or null. */
export function momentShownOn(): string | null {
  return phoneStore.getItem(KEY);
}

export function markMomentShown(day: string): void {
  phoneStore.setItem(KEY, day);
}
