/**
 * Ride the win (#536, docs/growth/casinos.md feature 7): the house money
 * effect, pointed at a harder practice instead of a bigger bet. After a
 * take over your line or with three stars, the quiet link under the way
 * on is "Take the weekly boss" while the week's boss is not taken, else
 * "Try Hostile Q&A" while a round is left. The win is the number over it
 * ("▲ 22 over your line", three lit stars), said once: the essay's "22
 * over your line. Try a Hostile question?" printed it twice on one
 * screen. Once a day, and only after a win: the hard mode offered after
 * a loss would be the break-even effect, which is chasing.
 */

import { takeThisWeek, type BossTakeRow } from "./boss";
import { dayKey } from "./coins";
import { hostileAllowance } from "./hostile";

export type RideTo = "boss" | "hostile";

/** The day the offer was last made on this phone, "YYYY-MM-DD". */
export const RIDE_KEY = "ethos.ride.offered";

const RIDES: Record<RideTo, { tap: string; href: string }> = {
  boss: { tap: "Take the weekly boss", href: "/boss?from=today" },
  hostile: { tap: "Try Hostile Q&A", href: "/hostile?from=today" },
};

/**
 * Where a win would point, read from the recordings before the take: the
 * week's boss until it is taken, then Hostile Q&A while a free account
 * has a round left (#478). Null when neither is open.
 */
export function rideTarget(
  rows: readonly BossTakeRow[],
  premium: boolean,
  now: Date = new Date()
): RideTo | null {
  if (!takeThisWeek(rows, now)) return "boss";
  if (premium || hostileAllowance(rows, now).left > 0) return "hostile";
  return null;
}

/** A win the offer can stand on: over your line, or three stars. */
export function won(p: { ethosIndex: number | null; line: number | null; stars: number }): boolean {
  return (p.ethosIndex !== null && p.line !== null && p.ethosIndex > p.line) || p.stars === 3;
}

/** The offer as the glance draws it, or null. */
export function rideOffer(
  p: { ethosIndex: number | null; line: number | null; stars: number },
  to: RideTo | null,
  offeredOn: string | null,
  now: Date = new Date()
): { tap: string; href: string } | null {
  if (!won(p) || !to || offeredOn === dayKey(now)) return null;
  return RIDES[to];
}

/** The day this phone last made the offer; null when it never has, or storage is shut. */
export function offeredOn(): string | null {
  try {
    return localStorage.getItem(RIDE_KEY);
  } catch {
    return null;
  }
}

/** Remember today's offer, so the day's next win makes none. */
export function markOffered(now: Date = new Date()): void {
  try {
    localStorage.setItem(RIDE_KEY, dayKey(now));
  } catch {
    /* A shut storage offers again on the next win: one more quiet link, no harm. */
  }
}
