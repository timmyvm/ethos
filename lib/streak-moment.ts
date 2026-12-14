/**
 * The streak's moment (DECISIONS #480). Timothy, 16 Nov, with Duolingo's
 * streak screens beside him: "after u complete a lesson have a fire icon
 * turn bright orange and add a ticker that increases from day > day after
 * so 3 > 4".
 *
 * One full screen, on the exit that leaves the results of the take that
 * first made today count: the flame starts unlit on yesterday's count,
 * lights, and the count rolls to today's. Pure, so when it shows and what
 * it says can be read and tested apart from the screen
 * (`components/StreakMoment.tsx` draws it, `app/rep/page.tsx` owes it).
 *
 * When, and only then:
 *  - the take made today count: the stored streak has today in it, and
 *    it did not before the take (`celebratesStreak`, #226). A second take
 *    of a day already spoken never shows it; neither does a take whose
 *    row never landed, nor a take too short to count (inside 1.5s, or
 *    unheard: nothing is stored, so the streak never moved, #406).
 *  - once a day on this phone: a day it was shown on never shows it
 *    again, whatever a stale read says (`ethos.streak.moment`).
 *
 * The number it says is the stored count and nothing else. Yesterday's
 * number is the streak as it stood before today's take; a freeze bridges a
 * gap and never adds a day (lib/streak.ts), so a run carried over Wednesday
 * by a freeze rolls 3 to 4, with Wednesday drawn as a freeze in the week
 * and named under the line. A first day, or a day after a break, goes 0 to
 * 1. On a day nothing carried the run, Demos says one line under the week
 * instead (`streakCheer`, #560). No line here ever mentions losing it.
 *
 * Its size is the day's (the YAY wave, plan S4 and S5; `streakTier`): the
 * daily chime; a best run, on the one day the count passes the longest
 * run that ended before this one began; the milestone's run to D7 at 7,
 * 14 and 30; 50, 100 and 200 with `air`; 365 and each year with brass.
 * Fixed, public days, never drawn. A streak freeze the take earned (the
 * balance rose, below the cap) lands as a chip under the week. A loss has
 * no tier: a run broken, a freeze spent or none left is never a moment.
 */

import { celebratesStreak } from "./rep-screen";
import { weekStart } from "./level";
import { SOUND_HITS, STREAK_SOUND, streakTier, type SoundId, type StreakTier } from "./sound-recipes";
import type { Moment } from "./haptics";
import { SPRING, springMs } from "./spring";
import { DURATION } from "./motion";
import { computeStreak, freezeBalance, type RepairState, type StreakState } from "./streak";

export type { StreakTier };

export type DayMark = "spoken" | "frozen" | "kept" | "open";

export interface MomentDay {
  /** M, T, W, T, F, S, S. */
  label: string;
  /** Spoken (today always is, here), carried by a freeze, kept by two recordings (lib/streak.ts keptDays), or none. */
  mark: DayMark;
  today: boolean;
}

export interface StreakMomentView {
  /** Yesterday's count: the number the moment opens on, the flame unlit. */
  from: number;
  /** Today's: the number it rolls to as the flame lights. */
  to: number;
  /** This week, Monday first, today spoken. */
  week: MomentDay[];
  /** The days just before today a freeze carried, oldest first: the gap this take crossed. */
  bridged: Date[];
  /** The missed day this take kept, its second recording of 20+ words (closure.md row 14), or null. */
  kept: Date | null;
  /** The local day it belongs to (`dayKey`), for once a day. */
  day: string;
  /** The day's size (`streakTier`): its sound, its haptic, its shape. Never a loss. */
  tier: StreakTier;
  /** 7 and up (a milestone, a century, a year): the roll waits for the run's D7 (#140, #505). */
  milestone: boolean;
  /** On a best day, the longest earlier run this one just passed ("past your 12"); null otherwise. */
  pastRun: number | null;
  /** This take earned a streak freeze: the balance rose, below the cap. */
  freezeEarned: boolean;
}

const LABELS = ["M", "T", "W", "T", "F", "S", "S"];
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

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
   * no chip, since the balance cannot be told.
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
    week: momentWeek(p.repDates, p.frozenDays, p.now, kept),
    bridged: from > 0 && !keptNow ? bridgedDays(p.frozenDays, p.now, p.repDates) : [],
    kept: keptNow,
    day,
    tier,
    milestone: tier === "milestone" || tier === "century" || tier === "year",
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

/** The streak's haptic at each tier (lib/haptics.ts), one pattern from the flame's light. */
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

/** This week, Monday first: each day spoken, frozen, kept or open, today spoken. */
export function momentWeek(repDates: Date[], frozenDays: Date[], now: Date, keptDays: Date[] = []): MomentDay[] {
  const start = weekStart(now);
  const today = dayKey(now);
  const spoken = new Set(repDates.filter((d) => d.getTime() <= now.getTime()).map(dayKey));
  spoken.add(today);
  const frozen = new Set(frozenDays.map(dayKey));
  const kept = new Set(keptDays.map(dayKey));
  return LABELS.map((label, i) => {
    const k = dayKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    const mark: DayMark = spoken.has(k) ? "spoken" : frozen.has(k) ? "frozen" : kept.has(k) ? "kept" : "open";
    return { label, mark, today: k === today };
  });
}

/**
 * The frozen days running back from yesterday, oldest first: the gap
 * today's take crossed. A day with a recording on it was spoken, whatever
 * freeze was also filed for it (the week row draws it spoken), so it is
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
 * The moment's one line, "4 days running": the count, drawn large where
 * it rolls, over the words that finish it (`streakLabel`). It stands as
 * the screen's title, so it takes no full stop (COPY-RULES, #454). One
 * grammar for every count, a first day included: "1 day running".
 */
export function streakLine(to: number): string {
  return `${to} ${streakLabel(to)}`;
}

/** The words under the count: "days running", "day running". */
export function streakLabel(to: number): string {
  return to === 1 ? "day running" : "days running";
}

/**
 * Under it, only when a freeze carried the run to today, said where the
 * freeze is spent (COPY-RULES, placement): "A freeze covered Wednesday."
 */
export function freezeLine(bridged: Date[]): string | null {
  if (bridged.length === 0) return null;
  const names = bridged.map((d) => WEEKDAY[d.getDay()]);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${names.length === 1 ? "A freeze" : "Freezes"} covered ${list}.`;
}

/**
 * Under it, when this take kept the day before (closure.md row 14), in
 * freezeLine's grammar: "Two recordings covered Tuesday."
 */
export function keptLine(kept: Date | null): string | null {
  return kept ? `Two recordings covered ${WEEKDAY[kept.getDay()]}.` : null;
}

/**
 * Under the week, on the day the count passes the longest run before it
 * (plan row 27): the number it passed, in the glance's grammar ("Best
 * yet, past your 690"). The day's news, so it takes the slot from the
 * freeze's line and the cheer; the week's row still draws a frozen or
 * kept day in its own shape.
 */
export function bestLine(pastRun: number): string {
  return `Longest run yet, past your ${pastRun}.`;
}

/** The chip a streak freeze earned lands with, under the week: the ledger's "+1", its unit named. */
export const FREEZE_CHIP = "+1 streak freeze";

/**
 * Under the week when no freeze and no kept day needs naming there:
 * Demos's one line (COPY-RULES, two registers, #560). The count is the
 * ledger; this is the frame round it, so it never restates or bends the
 * number. The first day and every day the streak changes shape (7, 14,
 * 30, 50, 100, 200, a year and each year after) get their own; every
 * other day takes one of five picked by the count, so the line seen most
 * often turns over. One line at 320, never a word about losing it, never
 * hype or a promise about who you are (#561).
 */
const STREAK_CHEERS = [
  "Today's spoken for.",
  "Another day said out loud.",
  "Signed, sealed, spoken.",
  "Demos has it on record.",
  "Somewhere, an um is nervous.",
];

const TIER_CHEERS: Record<number, string> = {
  7: "A whole week of talking on purpose.",
  14: "Demos is quietly impressed.",
  /* A red panda has twenty toes. */
  30: "Demos ran out of toes to count on.",
  50: "Demos needs a bigger notebook.",
  /* The odometer just grew a place. */
  100: "Three digits. Demos counted twice.",
  200: "Demos framed this one.",
  365: "A whole year of talking on purpose.",
};

export function streakCheer(to: number): string {
  if (to <= 1) return "A flame has to start somewhere.";
  if (TIER_CHEERS[to]) return TIER_CHEERS[to];
  if (to > 365 && to % 365 === 0) return "Another year of talking on purpose.";
  return STREAK_CHEERS[to % STREAK_CHEERS.length];
}

/** A flat flame step: 80 ms ease-out on each of the figure's first three hits (plan S4). */
export const FLAME_STEP_MS = 80;
/** The steps' scales: flat, no glow, shadow or bloom (#480). */
export const FLAME_STEPS = [1.02, 1.04, 1.06] as const;
/** 50 and up: the flame grows to this on the roll and holds. */
export const FLAME_HOLD = 1.12;
/** A year's second burst, after the first. */
export const SECOND_BURST_MS = 240;

export type MomentClock = {
  lightAt: number;
  rollAt: number;
  rollMs: number;
  lineAt: number;
  end: number;
  /** The flame's three flat steps, on the figure's first three hits: 360, 450, 540 (a day), 360, 490, 620 (7 up). */
  steps: number[];
  /** Bursts round the flame: none for a day or a best, one on the roll from 7, 24 pieces from 50, a second for a year. */
  bursts: { at: number; pieces: number }[];
  /** The scale the flame keeps after the roll: 1, or `FLAME_HOLD` from 50. */
  hold: number;
  /** A freeze earned: its chip lands here, under the week. */
  chipAt: number;
  /** The chip's spring, 0.6 to 1. */
  chipMs: number;
};

/**
 * The moment's clock, in ms from its first frame. The screen arrives,
 * the flame lights as its sound starts, steps up flat on the figure's
 * first three notes, and the count rolls on the sound's landing note
 * (#226, #505: `STREAK_LAND_S`, one length for every tier from 7), with
 * today's day filling under it (and from 7 a burst round the flame); the
 * line comes in once the count has turned, the settle click with it, and
 * a freeze earned lands 200 ms after the line. Reduced motion draws the
 * end. `true` and `false` are the milestone and the day, as before tiers.
 */
export function momentTimeline(tier: StreakTier | boolean): MomentClock {
  const t: StreakTier = tier === true ? "milestone" : tier === false ? "daily" : tier;
  const hits = SOUND_HITS[STREAK_SOUND[t]];
  const lightAt = DURATION.max;
  const rollAt = lightAt + Math.round(hits.land * 1000);
  const rollMs = springMs(SPRING.base);
  const lineAt = rollAt + DURATION.base;
  const steps = hits.hits.slice(0, FLAME_STEPS.length).map((h) => lightAt + Math.round(h * 1000));
  const bursts =
    t === "year"
      ? [
          { at: rollAt, pieces: 24 },
          { at: rollAt + SECOND_BURST_MS, pieces: 12 },
        ]
      : t === "century"
        ? [{ at: rollAt, pieces: 24 }]
        : t === "milestone"
          ? [{ at: rollAt, pieces: 12 }]
          : [];
  const chipAt = lineAt + DURATION.base;
  const chipMs = springMs(SPRING.snappy);
  const end = Math.max(rollAt + rollMs, lineAt + DURATION.base, ...bursts.map((b) => b.at + DURATION.celebrate));
  return {
    lightAt,
    rollAt,
    rollMs,
    lineAt,
    end,
    steps,
    bursts,
    hold: t === "century" || t === "year" ? FLAME_HOLD : 1,
    chipAt,
    chipMs,
  };
}

/* A burst's pieces in the streak's own colours: the flame, its rim, earned gold. */
const BURST_COLOURS = ["var(--color-streak)", "var(--earned-gold)", "var(--streak-rim)"];
/** The burst's fan, in degrees either side of straight up: the top and the sides, never down over the count. */
export const BURST_FAN = 130;
/** A burst piece's side, from the flame's square: about a fortieth of it, 6 to 10 px, so it reads at every size. */
export function burstPieceSize(flame: number): number {
  return Math.max(6, Math.min(10, Math.round(flame / 40)));
}

/**
 * Where each piece of a burst flies, as fractions of the flame's square
 * from its centre: a fan over the top and the sides, never down over the
 * count (#480: the count is the event), alternately near and far. A
 * second burst sits half a step round from the first, so it reads as an
 * echo, not a repeat. Fixed, so every phone draws the same burst.
 */
export function burstPieces(pieces: number, echo = false): { x: number; y: number; r: number; delay: number; colour: string }[] {
  const step = (2 * BURST_FAN) / pieces;
  return Array.from({ length: pieces }, (_, i) => {
    const deg = -BURST_FAN + step * (i + (echo ? 1 : 0.5));
    const rad = (deg * Math.PI) / 180;
    /* Clear of the flame's outline, which from 50 has grown to 1.12: the echo flies wider still. */
    const far = (i % 2 === 0 ? 1 : 0.84) * (echo ? 1.12 : 1);
    return {
      x: Math.sin(rad) * 0.56 * far,
      y: -Math.cos(rad) * 0.62 * far,
      r: (i % 3 === 0 ? -1 : 1) * (30 + ((i * 17) % 40)),
      delay: (i * 7) % 50,
      colour: BURST_COLOURS[i % BURST_COLOURS.length],
    };
  });
}

/**
 * The odometer: each place of today's count against yesterday's, from
 * the right, with whether it turns. 9 to 10 turns both places, the tens
 * arriving from nothing; 3 to 4 turns one. Tabular figures keep every
 * place one width.
 */
export function odometer(from: number, to: number): { was: string; now: string; turns: boolean }[] {
  const a = String(from);
  const b = String(to);
  const width = Math.max(a.length, b.length);
  const pa = a.padStart(width, " ");
  const pb = b.padStart(width, " ");
  return [...pb].map((ch, i) => {
    const was = pa[i] === " " ? "" : pa[i];
    const now = ch === " " ? "" : ch;
    return { was, now, turns: was !== now };
  });
}

const KEY = "ethos.streak.moment";

/** The local day this phone last showed the moment, or null. */
export function momentShownOn(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function markMomentShown(day: string): void {
  try {
    localStorage.setItem(KEY, day);
  } catch {}
}
