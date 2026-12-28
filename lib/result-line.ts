/**
 * A recording as the line the results draw: 48 places from its first word to its
 * last (components/press/Line.tsx), and which of them are ums.
 *
 * It is the line they have just made (lib/voice-line.ts, from the loudness the
 * phone heard), so nothing about it changes between Stop and the score. A
 * recording whose loudness is not to hand is drawn from its pauses, exactly as
 * its groove is.
 */

import type { Groove } from "./record";
import { lineOf } from "./voice-line";

const SLOTS = 48;

export function resultLine(levels: readonly number[], groove: Pick<Groove, "bars">): number[] {
  if (levels.length) return lineOf([...levels]);
  /* two of a groove's bars to one place on the line, as the record bends it (lib/record.ts bars) */
  return Array.from({ length: SLOTS }, (_, i) => Math.max(groove.bars[i * 2] ?? 0, groove.bars[i * 2 + 1] ?? 0));
}

/** Which place each um has, in the order they were said. Never two in one place, so they can be counted. */
export function umPlaces(ts: readonly number[], seconds: number): number[] {
  const out: number[] = [];
  for (const t of ts) {
    let i = Math.min(SLOTS - 1, Math.max(0, Math.floor((t / Math.max(1, seconds)) * SLOTS)));
    while (out.includes(i) && i < SLOTS - 1) i++;
    while (out.includes(i) && i > 0) i--;
    out.push(i);
  }
  return out;
}

/** From this far along the line he stands on it: what would stand over it there hangs under it. */
export const HIS_FEET = 0.62;

/** Where they went quiet for long enough to be a pause: the dots of the line that are one of those, and never a bar, because there they were still talking. */
export function quietPlaces(pauses: readonly { t: number; len: number; kind?: string }[], seconds: number, bars: readonly number[], atLeast: number): number[] {
  const each = Math.max(1, seconds) / SLOTS;
  return Array.from({ length: SLOTS }, (_, i) => i).filter((i) => !bars[i] && pauses.some((p) => p.kind !== "beat" && p.len >= atLeast && (i + 1) * each > p.t + 0.1 && i * each < p.t + p.len - 0.1));
}

/** The line of a recording that took up only so much of a longer one: a round against its own clock. What nobody said yet is dots. */
export function lineWithin(bars: readonly number[], seconds: number, long: number): number[] {
  if (long <= seconds) return [...bars];
  const n = Math.max(1, Math.round((seconds / long) * SLOTS));
  return Array.from({ length: SLOTS }, (_, i) => (i < n ? (bars[Math.min(bars.length - 1, Math.floor(((i + 0.5) / n) * bars.length))] ?? 0) : 0));
}
