/**
 * The north star on /active (#550, docs/vision.md: day-14 retention).
 * Nothing reported it: Timothy could see who recorded this fortnight
 * (#431) and what each take's outcome brought back the next day (#540),
 * but not whether people were still speaking two weeks in.
 *
 * Every account is grouped by the week of its first recording (Monday to
 * Sunday on the page's calendar). For each week: how many started, how
 * many recorded on day 14 (day 0 is the first recording's day), and how
 * many recorded on every one of days 0 to 13, a 14-day streak by its own
 * days (a freeze is not a day spoken, #4). A week whose last starter has
 * not reached day 14 yet says so; it is never read as a zero.
 *
 * Pure, like lib/active.ts: the route reads who and when, nothing else.
 */

import { addDays, zoneDayKey } from "./tester-days";

export const NORTH_STAR_DAY = 14;
/** How many starting weeks the page reads back. */
export const NORTH_STAR_WEEKS = 8;

export interface StarWeek {
  /** The week's Monday, "YYYY-MM-DD". */
  week: string;
  /** Accounts whose first recording fell in the week. */
  started: number;
  /** Of those whose day 14 is over: how many there are, how many recorded on day 14, how many on every day 0 to 13. */
  due: number;
  back: number;
  streak: number;
}

function mondayOf(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return addDays(day, -dow);
}

export function northStar(
  reps: readonly { user_id: string; created_at: string }[],
  now: Date,
  zone: string,
  opts: { weeks?: number; viewerId?: string | null } = {}
): StarWeek[] {
  const weeks = opts.weeks ?? NORTH_STAR_WEEKS;
  const today = zoneDayKey(now, zone);
  const days = new Map<string, Set<string>>();
  for (const r of reps) {
    if (r.user_id === opts.viewerId) continue;
    const set = days.get(r.user_id) ?? new Set<string>();
    set.add(zoneDayKey(r.created_at, zone));
    days.set(r.user_id, set);
  }
  const thisWeek = mondayOf(today);
  const out = new Map<string, StarWeek>(
    Array.from({ length: weeks }, (_, i) => {
      const week = addDays(thisWeek, -7 * i);
      return [week, { week, started: 0, due: 0, back: 0, streak: 0 }];
    })
  );
  for (const spoke of days.values()) {
    const first = [...spoke].sort()[0];
    const row = out.get(mondayOf(first));
    if (!row) continue;
    row.started += 1;
    const day14 = addDays(first, NORTH_STAR_DAY);
    /* Day 14 is over once today is past it. */
    if (day14 >= today) continue;
    row.due += 1;
    if (spoke.has(day14)) row.back += 1;
    if (Array.from({ length: NORTH_STAR_DAY }, (_, i) => addDays(first, i)).every((d) => spoke.has(d))) row.streak += 1;
  }
  return [...out.values()];
}
