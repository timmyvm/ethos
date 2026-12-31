/**
 * The Log as a month. Each practised day is one cell: its best score, or that
 * something was said and not scored. Pure, so the page only draws it.
 */

import { dayKey } from "./days";

export interface DayCell {
  key: string;
  day: number;
  inMonth: boolean;
  today: boolean;
  /** the best score that day, or null where nothing scored */
  score: number | null;
  takes: number;
  /** a recording that counts was made, scored or not */
  spoken: boolean;
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEKDAYS = WEEK;

/** Monday-first weeks covering the month, including the days of the months either side. */
export function monthGrid(year: number, month: number, now: Date, byDay: ReadonlyMap<string, { score: number | null; takes: number }>): DayCell[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - lead);
  const today = dayKey(now);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = dayKey(d);
    const hit = byDay.get(key);
    return {
      key,
      day: d.getDate(),
      inMonth: d.getMonth() === month,
      today: key === today,
      score: hit?.score ?? null,
      takes: hit?.takes ?? 0,
      spoken: !!hit,
    };
  });
}

/** One entry a day: the best score, and how many recordings. */
export function daysOf(rows: readonly { created_at: string; ethos_index: number | null; scorable?: boolean | null }[]): Map<string, { score: number | null; takes: number }> {
  const out = new Map<string, { score: number | null; takes: number }>();
  for (const r of rows) {
    if (r.scorable === false) continue;
    const key = dayKey(new Date(r.created_at));
    const was = out.get(key) ?? { score: null, takes: 0 };
    was.takes += 1;
    if (r.ethos_index != null && (was.score == null || r.ethos_index > was.score)) was.score = r.ethos_index;
    out.set(key, was);
  }
  return out;
}

/** The weeks of a month that have a day of it in them: five of them, or six, and four in a February that begins on a Monday. A week that is all another month's is not drawn. */
export function monthWeeks(grid: readonly DayCell[]): DayCell[] {
  const weeks: DayCell[] = [];
  for (let i = 0; i < grid.length; i += 7) { const week = grid.slice(i, i + 7); if (week.some((c) => c.inMonth)) weeks.push(...week); }
  return weeks;
}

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

export function monthName(year: number, month: number, now: Date): string {
  const d = new Date(year, month, 1);
  return d.toLocaleDateString("en-AU", { month: "long", ...(year === now.getFullYear() ? {} : { year: "numeric" }) });
}

export function shiftMonth(year: number, month: number, by: number): { year: number; month: number } {
  const d = new Date(year, month + by, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}
