/**
 * The one time Premium is offered without a locked thing being touched
 * (DECISIONS #11): on the way out of the results, on the third distinct day
 * of speaking or later. It is Since day one, their first recording against
 * their latest, with the sheet one deliberate tap behind it.
 *
 * Rules, from the monetization map (docs/growth/04 §2):
 *  - never where nothing is for sale (lib/use-on-sale.ts): shown is spent,
 *    so it waits for a day on which there is something to open;
 *  - never before the third day of speaking, whatever the count of
 *    recordings — a binge of five on day one is enthusiasm, not felt
 *    progress across days;
 *  - shown once per browser, like the save-progress wall, and declining
 *    is quiet and final;
 *  - never for premium accounts, never over the save-progress wall
 *    (the account ask outranks the money ask, and the caller owns that
 *    precedence);
 *  - the streak is never mentioned on it.
 */

import { phoneStore } from "./store";

export const PRO_MOMENT_DAYS = 3;

const KEY = "ethos.pro.day3";

/** Pure: does this exit earn the moment? The caller reads the flags. */
export function proMomentDue(args: {
  premium: boolean;
  /** Something can be bought where this is running (`useOnSale()`). */
  onSale?: boolean;
  /** Distinct local days containing a recording (lib/days.ts). */
  daysSpoken: number;
  /** How many recordings exist: it needs two. */
  repCount: number;
  shown: boolean;
  /**
   * There are two ends to it: two measured recordings on two calendar days
   * (lib/since-day-one.ts `sinceStands`). Three days of takes too short to
   * measure leave nothing to draw, and two measured on one day would print
   * "Day 1" under both numbers (#526). Either way the moment waits, unshown,
   * for a later exit.
   */
  comparable: boolean;
}): boolean {
  if (args.onSale === false || args.premium || args.shown) return false;
  if (args.daysSpoken < PRO_MOMENT_DAYS) return false;
  if (!args.comparable) return false;
  return args.repCount >= 2;
}

/** Once a browser, so one that would not remember is never asked at all. */
export const proMomentShown = (): boolean => phoneStore.forgets() || phoneStore.getItem(KEY) !== null;

export const markProMomentShown = (): void => phoneStore.setItem(KEY, new Date().toISOString());
