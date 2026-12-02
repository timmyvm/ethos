/**
 * The turn (#537, docs/growth/casinos.md feature 2): the glance's Ethos
 * number counts up from 0 over `TURN.ms` past a notch at your line, and
 * one note plays where it crosses. A take under its line counts in
 * silence. The curve is CountUp's own, 1 - (1 - t)^3, the same for every
 * take and driven only by the final number: it never slows near the
 * line, never overshoots and settles back.
 */

import { TURN } from "./motion";

/** The number the count shows at `ms` into it. */
export function turnShown(ms: number, value: number, length: number = TURN.ms): number {
  const t = Math.min(1, Math.max(0, ms / length));
  return value * (1 - Math.pow(1 - t, 3));
}

/**
 * When the count passes your line, in ms from its start, or null when it
 * never does: no line yet, or a score at or under it.
 */
export function turnCross(value: number | null, line: number | null, length: number = TURN.ms): number | null {
  if (value === null || line === null || value <= line) return null;
  if (line <= 0) return 0;
  return Math.round((1 - Math.cbrt(1 - line / value)) * length);
}
