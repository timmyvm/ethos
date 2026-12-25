import { tipLabel } from "./tip-labels";

/**
 * Tips while you're actually speaking.
 *
 * The one thing to do stands under the topic from before the clock starts.
 * This is the other half: the two or three things that are only
 * actionable *while you talk*, delivered at the moment they apply.
 *
 * Three rules, and they're what makes this not-intrusive rather than a
 * banner:
 *
 * 1. **Timed, not rotating.** Advice that goes round is noise you learn to
 *    ignore. These fire at points in the arc of a take (a third of the way in, past
 *    the middle, near the end), so a tip is either relevant now or absent.
 * 2. **One line, short enough to read in a glance.** You cannot read and
 *    speak at the same time (the same reason notes disappear when the
 *    clock starts). Anything over ~40 characters is a distraction, not a
 *    tip, so the test enforces the ceiling.
 * 3. **They yield.** A live nudge ("Eyes down") is about the take in
 *    progress and always wins; a tip never competes with it.
 *
 * Content traces to the pause work (DECISIONS #97 / Goldman-Eisler):
 * juncture pauses — before you start, after a point lands, at a topic
 * change, and in place of an "um" — are the ones that score. Nothing
 * here is generic public-speaking advice; every line names something the
 * scorer actually measures.
 */

interface LiveTip {
  /** Fraction of the cap this becomes relevant at. */
  at: number;
  text: string;
  /** Only shown when the camera is on. */
  video?: boolean;
}

/** How long one tip stays up. Long enough to read once, not to re-read. */
export const TIP_HOLD_S = 6;

/** Said on every one of them, near the end. */
const CLOSING: LiveTip = { at: 0.85, text: "The last line is the one they keep." };
/** The camera's own, where the camera is on. */
const HANDS: LiveTip = { at: 0.7, text: "Let your hands finish the sentence.", video: true };

/**
 * What comes while they talk. A practice has three tactics: the first is under
 * the topic from the start (lib/rep-screen.ts `askOf`), and the other two come
 * here, one a third of the way in and one past the middle, in the few words that
 * can be read without stopping (lib/tip-labels.ts). Positions are fractions of
 * the time they are talking for, so half a minute gets the same arc as a whole
 * one.
 *
 * In Speed rush the clock is the game, so one line is left, near the end.
 */
export function liveTipsFor(p: { game?: string | null; tips: readonly string[] }): LiveTip[] {
  if (p.game === "rush") return [CLOSING];
  const own = p.tips.slice(1, 3).map((tip, i) => ({ at: [0.3, 0.52][i], text: tipLabel(tip) }));
  return [...own, HANDS, CLOSING];
}

/**
 * The tip to show right now, or null.
 *
 * Deliberately a pure function of elapsed time rather than a scheduler
 * with its own state: the recording screen already owns a clock, and a second
 * source of truth for "where are we" is how a tip ends up on screen
 * during the results view.
 */
export function liveTipAt(elapsed: number, cap: number, video: boolean, tips: readonly LiveTip[]): string | null {
  if (cap <= 0 || elapsed < 0) return null;
  const fraction = elapsed / cap;
  // Latest tip whose moment has passed and hasn't expired. Latest, not
  // first: near the end of a long recording several are behind us, and the
  // closing line is the one that matters.
  let best: LiveTip | null = null;
  for (const tip of tips) {
    if (tip.video !== undefined && tip.video !== video) continue;
    if (tip.at > fraction) continue;
    const shownAt = tip.at * cap;
    if (elapsed - shownAt > TIP_HOLD_S) continue;
    if (!best || tip.at > best.at) best = tip;
  }
  return best?.text ?? null;
}

/** A tip stands down this long before Demos may cut in (F1)... */
const CUT_IN_QUIET_BEFORE_S = 1;
/** ...and this long after he did, while his line is up. */
const CUT_IN_QUIET_AFTER_S = 3.5;

/**
 * Does the live tip yield to a cut-in at `elapsed`? From one second
 * before his aim (he may cut in on any voiced frame after it) until he
 * has, and for 3.5 seconds after, so two messages never share the
 * screen. `at` null is a cut-in still waiting for its word.
 */
export function yieldsToCutIn(
  elapsed: number,
  cutIns: readonly { aim: number; forceBy: number; at: number | null }[]
): boolean {
  return cutIns.some((c) =>
    c.at === null
      ? elapsed >= c.aim - CUT_IN_QUIET_BEFORE_S && elapsed <= c.forceBy + CUT_IN_QUIET_AFTER_S
      : elapsed >= c.at - CUT_IN_QUIET_BEFORE_S && elapsed < c.at + CUT_IN_QUIET_AFTER_S
  );
}
