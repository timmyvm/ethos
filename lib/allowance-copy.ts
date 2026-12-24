import { DAILY_GRANT } from "./metering";

/*
 * The free plan's allowance in words (#514, Timothy 19 Nov: "a free
 * account gets a score 3 times a day max", then "Nah give them a few
 * recordings yo"). A free account gets DAILY_GRANT scored recordings a
 * day, fresh each day (lib/metering.ts); every line that states the
 * allowance is built from that number here, so the copy can never say a
 * rate the meter does not keep. "Scored" is the Ethos score: a fourth
 * take still has every measured number, and no Ethos score.
 */

/**
 * How many days back the Log shows a free account (mechanics.md: the free
 * tier sees the last 7 days). The Log's gate reads it (app/history), and
 * so does every line that says it (the app's Premium sheet v2, its Log
 * line and its "Is it worth it?"), so the copy can never say a window the
 * Log does not keep.
 */
export const FREE_DAYS = 7;

/** What Premium gives over the allowance. What free keeps of it stands beside it on the sheet (lib/paywall-gives.ts `FREE_A_DAY`). */
export const SCORED_BENEFIT = "Every recording scored";

/** What a capped take's door names as the sheet's opener: "3 scored recordings a day free". */
export const CAPPED_REASON = `${DAILY_GRANT} scored recordings a day free`;

/** The scored recordings used today, out of the day's: "3 of 3 scored today", under a recording that got no score (lib/score-view.ts). */
export function scoredToday(used: number): string {
  const n = Math.max(0, Math.min(DAILY_GRANT, Math.floor(used)));
  return `${n} of ${DAILY_GRANT} scored today`;
}

/**
 * The same, as what is left, at the top of the recorder: "2 scores left today".
 * There is nothing to add up before they talk, only whether this one gets a score.
 */
export function scoredLeftToday(used: number): string {
  const left = DAILY_GRANT - Math.max(0, Math.min(DAILY_GRANT, Math.floor(used)));
  return left ? `${left} ${left === 1 ? "score" : "scores"} left today` : "No scores left today";
}

/**
 * At the cap, when the score comes back: the meter tops up at the
 * device's own midnight (lib/metering.ts, the day key from the take's
 * offset), so "at midnight" is the true time. It said "tomorrow", which
 * is also true and names no time.
 */
export const SCORED_BACK = "More at midnight.";

/**
 * At Hostile's cap, when the next round opens, on the person's own clock
 * (lib/time-label.ts `backAt`: "at 4:12 pm", "tomorrow at 4:12 pm"):
 * "Next round tomorrow at 4:12 pm". A line on Today's row as it stands;
 * the meter's back line adds its stop.
 */
export function nextRound(when: string): string {
  return `Next round ${when}`;
}

/** The capped results' door from PRO_MOMENT_DAYS on, on its own line under the meter: Settings' own words. */
export const SEE_PREMIUM = "See Premium";

/**
 * A capped take reopened from the Log (#542): what happened, said in the
 * past, since "back at midnight" is wrong once that day is over. It took
 * the place of "Demos didn't judge this one", which blamed Demos for the
 * allowance. Read from `dimensions.capped`, stored since #524; a capped
 * row from 19 to 26 Nov has no marker and keeps the old line. The meter's
 * own words, in the past (S1).
 */
export const CAPPED_PAST = `${DAILY_GRANT} of ${DAILY_GRANT} scored that day, so this one has no Ethos number.`;

/**
 * The capped take's own section in Every number: what is back at
 * midnight, and that the take still counts.
 */
export const CAPPED_SHEET = "The Ethos number and my read of it are back at midnight. This one still counts for today.";

/**
 * Since day one's line over See Premium. "a day" is held together
 * (a no-break space), so a 390 phone never ends a line on "a".
 */
export const PRO_MOMENT_LINE = `Free shows day 1 and the last ${FREE_DAYS} days, and scores ${DAILY_GRANT} recordings a\u00a0day. Premium opens all of it.`;
