/**
 * How fast Demos talks (#501, Timothy, 18 Nov: "it needs more pop in the text
 * sound"): what he says lands a word at a time, with a blip under each
 * (lib/intro-sound.ts), and his mouth moves while it does. The one who says it is
 * components/press/Bubble.tsx.
 *
 * Quick, so it never holds a reader up: a word every 50 to 85 ms, the step set per
 * line so no line takes much more than 0.9 s however long it is (a reader takes
 * about 240 ms a word). A tap anywhere finishes it at once.
 */

export const TALK_PACE = {
  /** The most a line's words take, before the step's floor stretches it. */
  lineMs: 900,
  /** Between two words: never faster, never slower. */
  minStepMs: 50,
  maxStepMs: 85,
} as const;

/** The step between two words of a line this long. */
export function stepFor(words: number): number {
  if (words <= 0) return TALK_PACE.maxStepMs;
  return Math.round(Math.min(TALK_PACE.maxStepMs, Math.max(TALK_PACE.minStepMs, TALK_PACE.lineMs / words)));
}
