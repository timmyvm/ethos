/**
 * What a percentile is measured against, one for each skill (DECISIONS #256, #262).
 *
 * All five are provisional. The research found published centres and no published
 * spread from one speaker to the next, which is the half a percentile is made of. So
 * these are the best estimate there is, and the app says "estimated from published
 * research" wherever it prints one (lib/trait-readings.ts `placeWords`). What each
 * number rests on, with its sources, is in docs/percentiles.md.
 */

import { fromMedian, type Norm } from "@/lib/percentile";
import type { TraitId } from "./traits";

/**
 * How much the place is worth trusting, never the measurement:
 *
 *   good         published distributions, with their spread, on people and a task like these
 *   partial      published centres, with the spread estimated or the people a stretch
 *   provisional  no published spread that can be used
 */
export type NormQuality = "good" | "partial" | "provisional";

interface SourcedNorm extends Norm {
  quality: NormQuality;
}

/**
 * Landed pauses a minute: held silences that fall at a boundary.
 *
 * Scoring placement rather than presence is the oldest replicated
 * result in the field and it survived the audit intact. Almost every
 * NUMBER offered in support of the scale did not: see the Pausing
 * section of docs/percentiles.md, which is mostly a list of what the
 * audit took back.
 */
const pause: SourcedNorm = {
  ...fromMedian(3.5, 2),
  shape: "lognormal",
  direction: "higher",
  quality: "provisional",
};

/**
 * Filled pauses per hundred words: um, uh, erm. Not the discourse
 * markers, which are counted, timestamped and never placed (#260).
 *
 * The only trait whose proposal was audited before the session ran out,
 * and the audit changed both parameters: the centre down from 4.53 to
 * 3.0, and the spread UP from 0.75 to 1.0.
 */
const fillers: SourcedNorm = {
  ...fromMedian(3.0, 2.72),
  shape: "lognormal",
  direction: "lower",
  quality: "provisional",
};

/**
 * Restarts per hundred words: a phrase run again near where it was
 * first said. The audit caught this one describing itself wrongly.
 *
 * The copy calls it "sentences you abandoned and began again a
 * DIFFERENT way", and `detectRepairs` has never checked the landing:
 * a verbatim repeat scores exactly the same as a restart. Bortfeld
 * reports those two separately (1.94 and 1.47 per 100 words), so the
 * norm is their SUM until the code narrows to match its own name.
 */
const repairs: SourcedNorm = {
  ...fromMedian(3.41, 2.72),
  shape: "lognormal",
  direction: "lower",
  quality: "provisional",
};

/**
 * Words a minute, silence included: "speaking rate", not articulation
 * rate. The trait with the most real data, and the one whose reading
 * most clearly indicts a shipped constant.
 */
const pace: SourcedNorm = {
  ...fromMedian(148, Math.exp(0.198)),
  shape: "lognormal",
  direction: "band",
  /*
   * 130 to 160 is the app's one zone (#21), kept here so a skill's page
   * and the Index cannot disagree about what "in the zone" means. The
   * evidence says it is the 26th to the 65th percentile and should move
   * to roughly 125 to 175 with an asymmetric penalty. That is one
   * change across index-score.ts and this file, made deliberately, not
   * half of it inside a research pass. docs/percentiles.md, Pace.
   */
  band: { lo: 130, hi: 160 },
  quality: "provisional",
};

/**
 * Distinct words per hundred spoken. No researcher was assigned to this
 * one, and the reason it stays provisional is arithmetic rather than a
 * gap in the literature.
 */
const range: SourcedNorm = {
  shape: "normal",
  mu: 58,
  sigma: 9,
  direction: "higher",
  quality: "provisional",
};

export const NORMS: Record<TraitId, SourcedNorm> = {
  pause,
  fillers,
  repairs,
  pace,
  range,
};
