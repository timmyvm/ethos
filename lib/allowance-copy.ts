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

/**
 * At the cap, when the score comes back: the meter tops up at the
 * device's own midnight (lib/metering.ts, the day key from the take's
 * offset), so "at midnight" is the true time. It said "tomorrow", which
 * is also true and names no time.
 */
export const SCORED_BACK = "More at midnight.";

/** The capped results' door from PRO_MOMENT_DAYS on, on its own line under the meter: Settings' own words. */
export const SEE_PREMIUM = "See Premium";
