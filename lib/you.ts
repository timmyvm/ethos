/**
 * You, worked out (app/you/page.tsx, components/you/). Two questions: who am I here,
 * and what am I better at. No reads and no React, so every state is something a test
 * can hold (lib/you.test.ts). The skills are lib/trait-sheet.ts.
 *
 * Nothing here is counted a second way: the days in a row and the recordings are the
 * ones on Today (lib/life.ts), the level is lib/xp.ts, and what the rows at the foot
 * hold is what those pages hold.
 */

import type { Achievement } from "./achievements";
import type { Life } from "./life";
import { PER_RECORD } from "./record";

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/* ------------------------------------------------------------ three numbers */

export interface Fact {
  kind: "run" | "recordings" | "gold" | "best";
  n: number;
  /** under the number */
  words: string;
}

/**
 * Days in a row, recordings, and the records that went gold. Before there is a gold
 * one, the longest run there has been stands in its place: a nought would be telling
 * them what they have not got.
 */
export function factsOf(life: Pick<Life, "recordings" | "gold" | "cut">, run: number, longest: number): Fact[] {
  /* a full one is gold from the recording that filled it, as the record on Today is */
  const gold = life.gold + (life.cut === PER_RECORD ? 1 : 0);
  return [
    { kind: "run", n: run, words: `${run === 1 ? "day" : "days"} in a row` },
    { kind: "recordings", n: life.recordings, words: life.recordings === 1 ? "recording" : "recordings" },
    gold ? { kind: "gold", n: gold, words: gold === 1 ? "gold record" : "gold records" } : { kind: "best", n: Math.max(longest, run), words: "best run" },
  ];
}

/* ------------------------------------------------------------------ earned */

/** The ones they have, the hardest first: that is the one to be proud of. One this phone has not shown them yet goes to the front, so it lands where they are looking. */
export function earnedFirst(all: readonly Achievement[], fresh: string | null = null): Achievement[] {
  const have = all.filter((a) => a.earned).reverse();
  return fresh ? [...have.filter((a) => a.id === fresh), ...have.filter((a) => a.id !== fresh)] : have;
}

/** The one nearest to being earned. Two as near as each other go by the shelf's own order, which is the easier one first. Null once they have them all. */
export function nearest(all: readonly Achievement[]): Achievement | null {
  return all.filter((a) => !a.earned).reduce<Achievement | null>((best, a) => (!best || a.progress > best.progress ? a : best), null);
}

/* --------------------------------------------------------- the rows at the foot */

/** Say it better's row: how many phrases are on it, and nothing while there are none. */
export const sayValue = (saved: number): string | undefined => (saved ? `${saved} saved` : undefined);
/** and under it, what there is to try today, or, before there is anything on it, what it is */
export const sayNote = (saved: number, due: number): string | null => (saved === 0 ? "Better words for what you said" : due > 0 ? `${due} to try out loud today` : null);
export const coinsValue = (n: number): string => (n ? many(n, "coin") : "No coins yet");
