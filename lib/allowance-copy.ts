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

/** The allowance, as the paywall's first benefit carries it: "(free: 3 a day)". */
export const FREE_ALLOWANCE = `(free: ${DAILY_GRANT} a day)`;

/** What Premium gives over it, the benefit itself. */
export const SCORED_BENEFIT = "Every recording scored";

/** What a capped take's door names as the sheet's opener: "3 scored recordings a day free". */
export const CAPPED_REASON = `${DAILY_GRANT} scored recordings a day free`;

/**
 * The allowance meter's count (the premium-states plan, S1;
 * components/ui/Allowance.tsx): the scored recordings used today, out of
 * the day's grant, "1 of 3 scored today". Under Record on a free plan
 * from the first one used, and under a capped take's filler hero. It
 * counts what is used, as Undertone's "2 of 2 sessions used" did: the
 * number moves with each take, and at the cap it reads as the whole.
 */
export function scoredToday(used: number): string {
  const n = Math.max(0, Math.min(DAILY_GRANT, Math.floor(used)));
  return `${n} of ${DAILY_GRANT} scored today`;
}

/**
 * At the cap, when the score comes back: the meter tops up at the
 * device's own midnight (lib/metering.ts, the day key from the take's
 * offset), so "at midnight" is the true time. It said "tomorrow", which
 * is also true and names no time.
 */
export const SCORED_BACK = "Ethos score back at midnight.";

/**
 * Hostile Q&A's free rounds on the same meter (the review of the
 * premium-states round: the recorder's dots counted used while Hostile's
 * row lit them for rounds left, so the same three dots meant opposite
 * things on one screen). Used, out of `of` (lib/hostile.ts
 * `HOSTILE_FREE_ROUNDS`): "2 of 3 rounds used". The window is the
 * limiter's last 24 hours, not the day, so the count names no day.
 */
export function roundsUsed(used: number, of: number): string {
  const n = Math.max(0, Math.min(of, Math.floor(used)));
  return `${n} of ${of} rounds used`;
}

/**
 * At Hostile's cap, when the next round opens, on the person's own clock
 * (lib/time-label.ts `backAt`: "at 4:12 pm", "tomorrow at 4:12 pm"):
 * "Next round tomorrow at 4:12 pm". A line on Today's row as it stands;
 * the meter's back line adds its stop.
 */
export function nextRound(when: string): string {
  return `Next round ${when}`;
}

/**
 * The same time on a row's one line beside the meter's dots (Today's and
 * Practice's Hostile rows), where "Next round tomorrow at 4:12 pm" runs
 * past the column at 390: "Next tomorrow at 4:12 pm". The dots say the
 * rounds are used; the row's name says it whole (`nextRound`).
 */
export function nextShort(when: string): string {
  return `Next ${when}`;
}

/** The capped glance's door from PRO_MOMENT_DAYS on, on its own line under the meter: Settings' own words. */
export const SEE_PREMIUM = "See Premium";

/**
 * A capped take reopened from the Log (#542): what happened, said in the
 * past, since "back at midnight" is wrong once that day is over. It took
 * the place of "Demos didn't judge this one", which blamed Demos for the
 * allowance. Read from `dimensions.capped`, stored since #524; a capped
 * row from 19 to 26 Nov has no marker and keeps the old line. The meter's
 * own words, in the past (S1).
 */
export const CAPPED_PAST = `${DAILY_GRANT} of ${DAILY_GRANT} scored that day, so this one has no Ethos score.`;

/**
 * The capped take's own section in Every number: what is back at
 * midnight, and that the take still counts.
 */
export const CAPPED_SHEET = "Your Ethos score and Demos's read are back at midnight. This one still counts toward your streak.";

/**
 * Since day one's line over See Premium. "a day" is held together
 * (a no-break space), so a 390 phone never ends a line on "a".
 */
export const PRO_MOMENT_LINE = `Free shows the last 7 days and scores ${DAILY_GRANT} recordings a\u00a0day. Premium opens all of it.`;
