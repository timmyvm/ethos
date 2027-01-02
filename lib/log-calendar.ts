/**
 * The Log as a month. Each practised day is one cell: its best score, or that
 * something was said and not scored. A day on which all that was made was too
 * short to score is a cell as well, so those can be found and opened: it is not
 * a practised day, and today's key is still today's. Pure, so the page only draws it.
 */

import { dayKey } from "./days";

export interface DayCell {
  key: string;
  day: number;
  inMonth: boolean;
  today: boolean;
  /** it has not come yet */
  ahead: boolean;
  /** the best score that day, or null where nothing scored */
  score: number | null;
  /** how many recordings that count were made on it */
  takes: number;
  /** a recording that counts was made, scored or not */
  spoken: boolean;
  /** all that was made on it was too short to score: how many of those there are, and none where something counts */
  short: number;
  /** its month, said with its date where the days of two stand in one grid: on the first of them, and on the 1st ("14 Dec", "1 Jan") */
  of?: string;
}
/** What a day holds: its best score, how many recordings count, and how many were too short to. */
export interface DayOf { score: number | null; takes: number; short?: number }

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEKDAYS = WEEK;

/** Monday-first weeks covering the month, including the days of the months either side; and so many weeks more before them. */
export function monthGrid(year: number, month: number, now: Date, byDay: ReadonlyMap<string, DayOf>, before = 0): DayCell[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - lead - 7 * before);
  const today = dayKey(now);
  return Array.from({ length: 42 + 7 * before }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = dayKey(d);
    const hit = byDay.get(key);
    return {
      key,
      day: d.getDate(),
      inMonth: d.getMonth() === month,
      today: key === today,
      ahead: key > today,
      score: hit?.score ?? null,
      takes: hit?.takes ?? 0,
      spoken: !!hit?.takes,
      short: hit && !hit.takes ? hit.short ?? 0 : 0,
    };
  });
}

/** One entry a day: the best score, how many recordings count, and how many were too short to. */
export function daysOf(rows: readonly { created_at: string; ethos_index: number | null; scorable?: boolean | null }[]): Map<string, Required<DayOf>> {
  const out = new Map<string, Required<DayOf>>();
  for (const r of rows) {
    const key = dayKey(new Date(r.created_at));
    const was = out.get(key) ?? { score: null, takes: 0, short: 0 };
    if (r.scorable === false) was.short += 1;
    else {
      was.takes += 1;
      if (r.ethos_index != null && (was.score == null || r.ethos_index > was.score)) was.score = r.ethos_index;
    }
    out.set(key, was);
  }
  return out;
}

const weeksOf = (grid: readonly DayCell[]) => Array.from({ length: grid.length / 7 }, (_, i) => grid.slice(i * 7, i * 7 + 7));

/** A month is its own from the fifteenth: by then it has two whole weeks behind it. */
const TWO_WEEKS = 14;
/** What half a window has room for, which is as many as most months have. */
const FIVE = 5;

/**
 * A month as the Log draws it, a week after another.
 *
 * A phone has the weeks there is something to see in: from the one they began in (`since`, the day of their
 * first recording, or null while nobody knows it) to the one they are in. A week that was over before they
 * had said anything, and one that is all still to come, are grey dates and nothing else.
 *
 * And this month is never an empty sheet. On the first of it somebody with sixty days in a row opened the Log
 * on one: a month of scores had gone overnight, and four days of this very week with it (31 Dec). So until it
 * has two weeks of its own it begins two earlier, with every day of them as it is in its own month. It is for
 * what they said in them, so somebody who comes back after a while is not met by the weeks they were away.
 *
 * `half` a window has every week of a month, and would stand empty with one: so while this one has few it is
 * five there, more of theirs first and then what is still to come.
 */
export function monthDrawn({ year, month, now, byDay, since, half = false }: { year: number; month: number; now: Date; byDay: ReadonlyMap<string, DayOf>; since: string | null; half?: boolean }): DayCell[] {
  const today = dayKey(now), weeks = weeksOf(monthGrid(year, month, now, byDay, FIVE - 1));
  const own = weeks.slice(FIVE - 1).filter((w) => w.some((c) => c.inMonth));
  const begun = (w: DayCell[]) => w[0].key <= today, theirs = (w: DayCell[]) => begun(w) && (since === null || w[6].key >= since);
  const mine = own.filter(half ? begun : theirs);
  /* (a month from before they began has nothing to see in it, and is whole) */
  if (!firstDays(year, month, now)) return (half || !mine.length ? own : mine).flat();
  const before = weeks.slice(0, FIVE - 1).filter(theirs).slice(-Math.max(2, half ? FIVE - mine.length : 0));
  const from = since === null ? 0 : before.findIndex((w) => w.some((c) => c.spoken || c.short)), behind = from < 0 ? [] : before.slice(from);
  const grid = [...behind, ...(half ? own.slice(0, Math.max(mine.length, FIVE - behind.length)) : mine)].flat();
  /* and which of the two a day is of stands over it: on the first there is of the one before, and where this one's own begin */
  return grid.map((c, i) => ((c.day === 1 ? i > 0 || !c.inMonth : i === 0 && !c.inMonth) ? { ...c, of: monthShort(c.key) } : c));
}
/** Whether it is this month, and in its first two weeks: then its days and those of the one before stand in one grid. */
export const firstDays = (year: number, month: number, now: Date): boolean => year === now.getFullYear() && month === now.getMonth() && now.getDate() <= TWO_WEEKS;

/**
 * The days whose score is over that of the practised day before it, whichever month that was in:
 * those went up, and are the only ones that are green. A day with nothing scored on it is neither
 * side of that: it is not counted against the next one.
 */
export function daysUp(byDay: ReadonlyMap<string, { score: number | null }>): Set<string> {
  const up = new Set<string>();
  let before: number | null = null;
  for (const key of [...byDay.keys()].sort()) {
    const { score } = byDay.get(key)!;
    if (score === null) continue;
    if (before !== null && score > before) up.add(key);
    before = score;
  }
  return up;
}

const named = (key: string, how: Intl.DateTimeFormatOptions) => new Date(`${key}T12:00:00`).toLocaleDateString("en-AU", how);
/** "Dec", of a day by its key. */
const monthShort = (key: string) => named(key, { month: "short" });
/** "31 December", of a day by its key: for somebody who hears it. */
export const monthDay = (key: string) => named(key, { day: "numeric", month: "long" });

export function monthName(year: number, month: number, now: Date): string {
  const d = new Date(year, month, 1);
  return d.toLocaleDateString("en-AU", { month: "long", ...(year === now.getFullYear() ? {} : { year: "numeric" }) });
}

/**
 * What the grid is called. In the first two weeks of a month it begins with the days of the one before
 * (`monthDrawn`), and with "January" over them the first thing under that name was 14 December, which
 * reads as a fault (2 Jan). So it has both their names, wherever a whole week of the
 * one before is up or something was said in it. Somebody who began on the 1st has this month and no other.
 */
export function gridName(grid: readonly DayCell[], year: number, month: number, now: Date): string {
  const name = monthName(year, month, now), before = firstDays(year, month, now) ? grid.slice(0, grid.findIndex((c) => c.inMonth)) : [];
  return before.length >= 7 || before.some((c) => c.spoken || c.short) ? `${named(before.at(-1)!.key, { month: "long" })} and ${name}` : name;
}

export function shiftMonth(year: number, month: number, by: number): { year: number; month: number } {
  const d = new Date(year, month + by, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}
