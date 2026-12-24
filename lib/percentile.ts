/**
 * Percentiles (DECISIONS #256). The maths only: where the numbers come
 * from, and how good they are, is `content/norms.ts` and
 * `docs/percentiles.md`.
 *
 * The job is to turn one measurement of one person into "you are at the
 * Nth percentile", honestly. Three things make that harder than it
 * sounds, and each one is a decision recorded here rather than a line
 * of arithmetic nobody can find later.
 *
 * 1. DIRECTION. For most speech traits the raw scale is not the health
 *    scale. Fewer fillers is better, so the percentile has to invert.
 *
 * 2. BANDS. Speech rate has no "more is better": too slow and too fast
 *    are both worse than the middle. A percentile of the raw value
 *    would tell somebody speaking at 210 wpm that they beat 97% of
 *    people, which is true and useless. So a banded trait is ranked on
 *    DISTANCE FROM THE BAND CENTRE, and the percentile answers "how
 *    many people are further from the middle than you". The assumption
 *    that buys — that the two sides of the band cost the same — is
 *    stated in docs/percentiles.md because it is the shakiest thing
 *    here.
 *
 * 3. SHAPE. Rates that cannot go below zero and have a long right tail
 *    (fillers a minute, pause length) are log-normal, not normal.
 *    Using a normal there puts a quarter of the population below zero,
 *    which shows up as everybody scoring above the 50th.
 *
 * Everything is a pure function of the parameters, so
 * `lib/percentile.test.ts` can check the maths against values computed
 * independently rather than against itself.
 */

/**
 * The standard normal CDF, via the Abramowitz and Stegun 7.1.26
 * approximation to erf. Absolute error below 1.5e-7, which is four
 * orders of magnitude tighter than the norms it will be applied to.
 */
export function normalCdf(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

/**
 * How a trait's raw scale relates to its health scale.
 *
 *   lower   fewer is better (fillers a minute, sentence restarts)
 *   higher  more is better (lexical variety)
 *   band    there is a middle, and both sides of it are worse (pace)
 */
type Direction = "lower" | "higher" | "band";

/** The shape of the population's raw values. */
type Shape = "normal" | "lognormal";

export interface Norm {
  shape: Shape;
  /**
   * For "normal", the mean and SD of the value itself. For "lognormal",
   * the mean and SD OF ITS NATURAL LOG, which is what the papers that
   * fit log-normals report and what `fromMedian` builds.
   */
  mu: number;
  sigma: number;
  direction: Direction;
  /** Required when direction is "band": the healthy range. */
  band?: { lo: number; hi: number };
}

/**
 * Build a log-normal from the numbers papers usually give: a median (or
 * geometric mean) and the ratio between the 84th percentile and the
 * median, which is one log-SD up.
 *
 * Here because doing it at each call site is how a sigma ends up being
 * the SD of the raw values in one trait and of their logs in another,
 * and nothing downstream would ever notice.
 */
export function fromMedian(median: number, ratio84: number): Pick<Norm, "mu" | "sigma"> {
  return { mu: Math.log(median), sigma: Math.log(ratio84) };
}

/** P(X ≤ x) under the norm's own shape. */
function cdf(x: number, n: Norm): number {
  if (n.shape === "lognormal") {
    if (x <= 0) return 0;
    return normalCdf((Math.log(x) - n.mu) / n.sigma);
  }
  return normalCdf((x - n.mu) / n.sigma);
}

/**
 * Where one measurement sits, 0 to 100, as "the percentage of the
 * population you are doing BETTER than on this trait".
 *
 * Rounded to a whole number, because a percentile with a decimal claims
 * a precision no speech norm in the literature can support, and because
 * "58th" is a thing a person can hold and "58.3rd" is not.
 */
export function percentile(value: number, n: Norm): number {
  return Math.round(100 * fraction(value, n));
}

/** The same, unrounded: 0 to 1. */
export function fraction(value: number, n: Norm): number {
  if (!Number.isFinite(value)) return 0;

  if (n.direction === "band") {
    const band = n.band;
    if (!band) throw new Error("a banded norm needs a band");
    const centre = centreOf(band, n);
    const mine = Math.abs(transform(value, n) - centre);
    /*
     * How many people are FURTHER from the middle than this. Both tails
     * count, and they are not symmetric once the population's own mean
     * sits off-centre in the band, which is why this is computed rather
     * than doubled.
     */
    const below = cdfT(centre - mine, n);
    const above = 1 - cdfT(centre + mine, n);
    return clamp(below + above);
  }

  const p = cdf(value, n);
  return clamp(n.direction === "lower" ? 1 - p : p);
}

/**
 * A banded trait is ranked in the space the norm is fitted in: for a
 * log-normal that is log space, or the "middle" of a 130 to 160 band
 * would be the arithmetic 145 while the population's own middle sat
 * somewhere else entirely.
 */
function transform(x: number, n: Norm): number {
  return n.shape === "lognormal" ? Math.log(Math.max(1e-9, x)) : x;
}
function centreOf(band: { lo: number; hi: number }, n: Norm): number {
  return (transform(band.lo, n) + transform(band.hi, n)) / 2;
}
/** CDF in the transformed space, so the band maths stays in one space. */
function cdfT(t: number, n: Norm): number {
  return normalCdf((t - n.mu) / n.sigma);
}
function clamp(x: number): number {
  return Math.max(0, Math.min(1, x));
}
