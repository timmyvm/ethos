/**
 * You, worked out (app/you/page.tsx, components/you/). Two questions: who am I here,
 * and what am I better at. No reads and no React, so every state is something a test
 * can hold (lib/you.test.ts). The skills are lib/trait-sheet.ts.
 *
 * Nothing here is counted a second way: the days in a row are the stripes on his tail
 * (components/demos/tail-days.ts), the level is lib/xp.ts, and what the rows at the foot
 * hold is what those pages hold.
 */

import type { TailRun } from "@/components/demos/tail-days";
import type { Achievement } from "./achievements";

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/* ---------------------------------------------------------------- his tail */

/** Under it: how many days it is, and the most it has been, or that this is the most. With none on it, what puts the first one on. */
export function tailSays({ days, best }: Pick<TailRun, "days" | "best">): { says: string; aside: string | null } {
  const was = best > 1 ? `Best ${best}` : null;
  /* with none on it, a week or more is worth remembering, and two days are not */
  if (days === 0) return { says: "Talk today and the first stripe goes on.", aside: best >= 7 ? was : null };
  return { says: days === 1 ? "1 day" : `${days} days in a row`, aside: days < best ? was : days > 1 ? "Your longest yet" : null };
}

/* ------------------------------------------------------------------ earned */

/** The ones they have, the newest first. One this phone has not shown them yet goes to the front, so it lands where they are looking. */
export function earnedFirst(all: readonly Achievement[], fresh: string | null = null): Achievement[] {
  const have = all.filter((a) => a.won).sort((a, b) => Date.parse(b.won!.at) - Date.parse(a.won!.at));
  return fresh ? [...have.filter((a) => a.id === fresh), ...have.filter((a) => a.id !== fresh)] : have;
}

/** The rest, the nearest first. Two as near as each other go by the shelf's own order, which is the easier one first. */
export const stillToCome = (all: readonly Achievement[]): Achievement[] => all.filter((a) => !a.earned).sort((a, b) => b.progress - a.progress);

/** The day it was won, short enough to stand under its name: "14 Dec", and the year where that is not this one. */
export function wonOn(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

/* --------------------------------------------------------- the rows at the foot */

/** Say it better's row: how many phrases are on it, and nothing while there are none. */
export const sayValue = (saved: number): string | undefined => (saved ? many(saved, "phrase") : undefined);
/** and under it, what there is to say today, or, before there is anything on it, what it is */
export const sayNote = (saved: number, due: number): string | null => (saved === 0 ? "Better words for what you said" : due > 0 ? `${due} to say out loud today` : null);
export const coinsValue = (n: number): string => (n ? many(n, "coin") : "No coins");
