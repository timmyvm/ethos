/**
 * What a recording broke, said under its number and beside the record
 * (components/result/ResultFlow.tsx), and the line over Record on the day after a miss.
 */

import type { RepRow } from "./client-data";
import { pausesBetween } from "./metric-labels";
import { isScorable, type RepMetrics } from "./metrics";
import { heldPauseMarks } from "./pause-mark";
import type { RepairState } from "./streak";
import { measured } from "./trait-readings";

export interface RewardMoment {
  /** Short, coach register, never hype. */
  headline: string;
  /** The number underneath it. Always present. */
  detail: string;
}

/**
 * The line over Record on the day after a miss (lib/rep-screen.ts overRecord): "Two recordings of 20+
 * words keep your 5 days in a row" before the first, "One more of 20+
 * words keeps your 5 days in a row" before the second. Both name the 20
 * words: a shorter take is stored unscorable and keeps nothing
 * (lib/streak.ts repairAfterTake), so "This one keeps", which any take
 * earns on a plain day, would promise a keep it does not give (the psych
 * review, 26 Nov). "One more" is the results' own word for the second.
 */
export function repairCue(repair: Pick<RepairState, "run" | "counted">): string {
  return repair.counted === 0
    ? `Two recordings of 20+ words keep your ${repair.run} days in a row`
    : `One more of 20+ words keeps your ${repair.run} days in a row`;
}

/**
 * The take's landed pauses (DECISIONS #427): the count the track, the
 * pause map's key and the results all give, `heldPauseMarks(pauses).landed`,
 * so one take never says "3 landed" in one place and "3 composed" read
 * another way in the next. A pause before a sentence judged filled or
 * dead is not one; a pause carrying no verdict counts by its kind. A
 * metrics object with no pause list (an older shape) keeps its count.
 */
export function landedHeard(m: Pick<RepMetrics, "pauses" | "composedPauses">): number {
  const ps = m.pauses as RepMetrics["pauses"] | undefined;
  if (!ps || ps.length === 0) return m.composedPauses;
  return heldPauseMarks(ps).landed;
}

/**
 * Personal bests worth calling out. A record is the least arguable
 * reward there is — it's a comparison against the user's own history.
 *
 * `prior` must be the recordings from BEFORE this one, captured up front.
 * Deriving it by lopping the last row off a post-recording fetch looks
 * equivalent and isn't: when a recording fails to persist, that fetch never
 * contains it, and the slice silently discards a real prior recording —
 * understating the record the user is being congratulated on beating.
 */
/** The pause record's headline, which the results' earned line matches on. */
export const MOST_PAUSES = "Most pauses yet";

export function personalBests(
  all: RepRow[],
  current: RepMetrics,
  currentIndex: number | null
): RewardMoment[] {
  /* Only takes that measured something hold or break a record: a
     two-word take read "Cleanest recording yet, 0/min", and a stored
     one would stand as a best nothing could beat. */
  if (!isScorable(current.substance)) return [];
  const prior = all.filter(measured);
  if (prior.length === 0) return [];
  const out: RewardMoment[] = [];

  const bestIndex = prior.reduce((a, r) => Math.max(a, r.ethos_index ?? 0), 0);
  if (currentIndex !== null && bestIndex > 0 && currentIndex > bestIndex) {
    out.push({
      headline: "Best Ethos yet",
      detail: `${currentIndex}, past your ${bestIndex}`,
    });
  }

  const fpmOf = (r: RepRow) =>
    r.duration_s > 0 ? r.filler_count / (r.duration_s / 60) : Infinity;
  const bestFpm = Math.min(...prior.map(fpmOf));
  if (Number.isFinite(bestFpm) && current.fillersPerMin < bestFpm) {
    out.push({
      headline: "Cleanest recording yet",
      detail: `${current.fillersPerMin} ${current.fillersPerMin === 1 ? "filler" : "fillers"} a minute, under your ${Math.round(bestFpm * 100) / 100}`,
    });
  }

  /* This take's pauses between sentences that landed, never an amount of
     silence (the review of #490). It counted every one-second pause, the
     ones inside a sentence too, and then every pause before a sentence,
     the dead ones past 3.5 seconds and the ones next to an um too, so a
     take with more of the fault Demos names could break the record (the
     review of build 6). Now it is the count the score and Hear it back give
     (landedHeard).
     Each earlier recording's best is read by the kinds it stored, every
     pause before a sentence (`pausesBetween`, the Log's count, #495), and
     never by its verdicts: no path that reads a stored recording moves
     with its stored verdicts (#422, lib/stored-scores.test.ts). That
     count is never below the pauses that landed on it, so a record is
     only ever withheld by it, never claimed. A recording with no pause
     list measured none, so it holds no best (unknown is never zero). The
     "Held the room" badge keeps its own rule. */
  const withPauses = prior.filter((r) => Array.isArray(r.pauses));
  const bestBetween = Math.max(...withPauses.map((r) => pausesBetween(r.pauses)));
  const between = landedHeard(current);
  if (withPauses.length > 0 && between > bestBetween) {
    out.push({
      headline: MOST_PAUSES,
      detail: `${between} ${between === 1 ? "pause" : "pauses"} between sentences, past your ${bestBetween}`,
    });
  }

  return out;
}
