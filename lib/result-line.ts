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

/** Two numbers this many places apart stand side by side. Any nearer and each leans away from the other; next door to each other, there is only room for one. */
const ROOM = 3;
const LEAN_PX = 5;
/**
 * The ones that wear their number, and how far to one side, once he has got to the
 * first `upTo` of them. All of them do, where every one has room for it. Where they come
 * too thick for that only the last does, and it is how many there have been: some with a
 * number and some without reads as a miscount, and this is one number going along the
 * line. Which of the two it is is settled by all there are, so it never changes half way.
 */
export function numbered(places: readonly number[], upTo = places.length): ReadonlyMap<number, number> {
  const got = places.slice(0, upTo);
  const row = [...places].sort((a, b) => a - b);
  if (row.some((p, i) => i > 0 && p - row[i - 1] < 2)) return new Map(got.slice(-1).map((p) => [p, 0]));
  const along = [...got].sort((a, b) => a - b);
  const out = new Map<number, number>();
  for (let i = 0; i < along.length; ) {
    let j = i;
    while (j + 1 < along.length && along[j + 1] - along[j] < ROOM) j++;
    for (let k = i; k <= j; k++) out.set(along[k], (k - (i + j) / 2) * LEAN_PX);
    i = j + 1;
  }
  return out;
}
