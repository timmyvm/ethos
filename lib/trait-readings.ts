/**
 * The five skills read off a recording (DECISIONS #257): the raw number each one is, out
 * of `RepMetrics` or a stored row, where that sits against other people, and how much the
 * place is worth trusting. One place, so there is one definition of "your pausing".
 *
 * Not lib/traits.ts, which turns every dimension of the score into a level on You. The
 * populations are content/norms.ts.
 */

import { NORMS } from "@/content/norms";
import { TRAITS, type TraitId } from "@/content/traits";
import { FILLED_PAUSES, per100, type RepMetrics } from "./metrics";
import { rowScorable, rowSubstance, type SubstanceRow } from "./rep-substance";
import { REPAIR_ZERO_AT } from "./index-score";
import { fraction, percentile } from "./percentile";

export interface TraitReading {
  id: TraitId;
  /** The measurement, in the trait's own unit. */
  raw: number;
  /** 0 to 100, "the percentage of people you are doing better than". */
  percentile: number;
  /** The same, unrounded. */
  fraction: number;
}

/**
 * The raw number per trait. Each one is a single field of `RepMetrics`
 * or one division away from it, on purpose: a trait whose raw value
 * needs a paragraph of derivation is a trait nobody can check.
 */
const RAW: Record<TraitId, (m: RepMetrics) => number> = {
  /*
   * Pausing is measured as LANDED pauses a minute, not all pauses.
   * Ethos's whole position on silence is that placement is the skill
   * (`pause-quality.ts`), and a count that included the searching ones
   * would go UP when somebody got worse.
   */
  pause: (m) => perMin(m.composedPauses, m.durationS),
  /*
   * Filled pauses per hundred words, not all fillers per minute. Two
   * separate reasons, both in docs/percentiles.md.
   *
   * The SET, because every published rate counts um and uh and nothing
   * else, and Ethos also counts like, you know and basically. Placing
   * somebody against one set while measuring another is not a
   * percentile, it is a subtraction between two different quantities.
   *
   * The UNIT, because per minute rewards talking faster. The same
   * speaker at 120 and at 160 words a minute, saying "um" exactly as
   * often per sentence, appears to have cut a third of them.
   */
  fillers: (m) => m.filledPer100,
  /* Per hundred words for the same two reasons as fillers: the norm
     (Bortfeld's 1.94) is reported that way, and per minute lets
     somebody buy a better restart number by talking faster. */
  repairs: (m) => per100(m.repairCount, m.substance.wordCount),
  pace: (m) => m.wpm,
  /* Distinct words per hundred spoken: the lexical measure the Index
     already calls "range", scaled to a unit a person can picture. */
  range: (m) => m.substance.distinctRatio * 100,
};

function perMin(count: number, durationS: number): number {
  if (!Number.isFinite(durationS) || durationS <= 0) return 0;
  return (count * 60) / durationS;
}

/** Every trait, read off one recording, in the order they are defined. */
function readTraits(m: RepMetrics): TraitReading[] {
  return TRAITS.map((t) => {
    const norm = NORMS[t.id];
    const raw = RAW[t.id](m);
    return {
      id: t.id,
      raw,
      percentile: percentile(raw, norm),
      fraction: fraction(raw, norm),
    };
  });
}

/**
 * The raw measurement, printed. One decimal under ten, none above:
 * "1.8 clean pauses a minute" is a number somebody can picture and
 * "155.4 words a minute" is a number pretending to a precision a
 * sixty-second sample does not have. A whole one keeps its decimal, so
 * "1.8, up from 1.0" is one kind of number; none at all is "0".
 */
export function fmtRaw(n: number): string {
  if (!Number.isFinite(n) || n === 0) return "0";
  return n >= 9.95 ? String(Math.round(n)) : n.toFixed(1);
}

/**
 * Where a reading sits, in words (#471, docs/plan-next.md §7: "where you
 * sit: the percentiles exist; say them in words"). A tester read "93rd
 * percentile" beside Fillers and asked what it was based on and whether
 * it was a leaderboard (hny); worse, on a trait where fewer is better,
 * "93rd" beside "Fillers" reads as more fillers than nearly everyone.
 * The words carry the direction: the percentile is the share of people
 * this reading does better than, said as "than 93 in 100 people".
 * Clamped to 1 to 99, so it never claims everyone or no one. It says what
 * there is more or fewer of, because the line of how they got there stands
 * between it and the number, and `PLACE_FROM` stands under it wherever
 * it is printed: what it is held against is published research
 * (content/norms.ts), never other people on Ethos, and an estimate, so
 * there is no leaderboard to be on.
 */
export function placeWords(r: Pick<TraitReading, "id" | "percentile">): string {
  const than = `than ${Math.max(1, Math.min(99, Math.round(r.percentile)))} in 100 people`;
  switch (r.id) {
    case "pause":
      return `More clean pauses ${than}`;
    /* um and uh alone, because that is what the research counted (RAW above) */
    case "fillers":
      return `Fewer ums ${than}`;
    case "repairs":
      return `Fewer sentences started twice ${than}`;
    case "pace":
      return `Nearer an easy pace ${than}`;
    case "range":
      return `More varied words ${than}`;
  }
}
export const PLACE_FROM = "Estimated from published research";

/**
 * Whether a stored recording measured anything: the engine's own
 * substance gate (`isScorable`), as `lib/traits.ts` already asks before
 * a take may level a trait. A take under twenty words read "Not enough
 * to score" on its results, and a one-word 8s take still came back as
 * Pace 7 wpm, Fillers 0 and a clean run: every surface that reads a
 * trait, a record or a badge off a row skips the rows this refuses. Not
 * `ethos_index`: a meter-capped take is scorable and carries none.
 *
 * Since #511 the row says so itself (`reps.scorable`, migration 0037);
 * a row without it is re-read from its transcript, as before
 * (lib/rep-substance.ts `rowScorable`).
 *
 * Remembered per row, because every screen that reads a number asks it of
 * every row.
 */
const measuredRows = new WeakMap<object, boolean>();
export function measured(row: SubstanceRow): boolean {
  const known = measuredRows.get(row);
  if (known !== undefined) return known;
  const ok = rowScorable(row);
  measuredRows.set(row, ok);
  return ok;
}

/**
 * The same five traits, read off a STORED recording rather than a live
 * one (DECISIONS #257).
 *
 * Four of them come straight out of the row. The fifth does not, and
 * the workaround is written down rather than hidden: `repairs_per_min`
 * is not a column, but `dimensions.tier1.repairs` is, and
 * `repairScore` is exactly invertible:
 *
 *     score = round(100 * (1 - rate / 3))   so   rate = 3 * (1 - score/100)
 *
 * which recovers the rate to within the rounding of the score, about
 * 0.015 a minute. The one place it is lossy is the floor: a score of 0
 * means "three a minute or worse" and cannot say which, so it is
 * reported as three and the trait cannot go below that. Nobody at that
 * end of the scale is served worse by a lower bound than by a blank.
 *
 * The right fix is a column, and that is worth doing before this ships
 * to anyone: every other trait here is the number itself.
 */
export function readTraitsFromRow(row: SubstanceRow & {
  duration_s: number;
  wpm: number;
  filler_count: number;
  /* Every hit carries the word it matched, so the filled pauses can be
     counted back out of a stored row without a new column. */
  fillers?: { word: string }[] | null;
  pauses: { kind: string }[];
  dimensions: { tier1: { repairs?: number } } | null;
}): TraitReading[] {
  const repairsScore = row.dimensions?.tier1?.repairs;
  const repairRate =
    typeof repairsScore === "number"
      ? REPAIR_ZERO_AT * (1 - repairsScore / 100)
      : 0;
  /* The word count and Variety's ratio, from 0037's columns, or from the
     transcript on a row without them (#511): the same numbers either way. */
  const sub = rowSubstance(row);
  const filled = (row.fillers ?? []).filter((f) => FILLED_PAUSES.has(f.word));
  const m = {
    durationS: row.duration_s,
    composedPauses: row.pauses.filter((p) => p.kind === "pre").length,
    fillersPerMin: perMin(row.filler_count, row.duration_s),
    filledPauseCount: filled.length,
    filledPer100: per100(filled.length, sub.wordCount),
    /* The rate comes back from the score, so the COUNT has to be
       rebuilt from it before it can be re-expressed per hundred
       words. Two derivations deep, which is why there should be a
       column (docs/percentiles.md, Restarts). */
    repairCount: repairRate * (row.duration_s / 60),
    repairsPerMin: repairRate,
    wpm: row.wpm,
    substance: sub,
  } as RepMetrics;
  return readTraits(m);
}
