/**
 * You, worked out (app/you/page.tsx, components/you/). Two questions: who am I here,
 * and what am I better at. No reads and no React, so every state is something a test
 * can hold (lib/you.test.ts). The skills are lib/trait-sheet.ts.
 *
 * Nothing here is counted a second way: the days in a row are the stripes on his tail
 * (components/demos/tail-days.ts), the recordings are the ones the Log has and Privacy and
 * data would delete, and what the rows at the foot hold is what those pages hold. XP and
 * levels are counted as they were and are on no screen: nobody knew what they were for.
 */

import type { TailRun } from "@/components/demos/tail-days";
import type { Achievement } from "./achievements";

const many = (n: number, one: string) => `${n.toLocaleString("en-AU")} ${one}${n === 1 ? "" : "s"}`;

/* ---------------------------------------------------------------- their name */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Under it: "Since 16 October", with the year where that is not this one, on one line. How many there have been is a figure of its own on the page, and is said once. `all` is every one of them, the oldest first. */
export function recordedSince(all: readonly { created_at: string }[], now: Date = new Date()): string {
  if (!all.length) return "Nothing recorded yet";
  const d = new Date(all[0].created_at);
  return `Since ${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`}`.replace(/ /g, "\u00a0");
}

/* ------------------------------------------------------- the numbers that are held */

/** A figure and the words under it that say what it is. */
export interface Held { n: string; of: string }
const held = (n: number, one: string): Held => ({ n: n.toLocaleString("en-AU"), of: n === 1 ? one : `${one}s` });
/** How many recordings there have been: the ones the Log has, and Privacy and data would delete. */
export const recordingsHeld = (all: readonly unknown[]): Held => held(all.length, "recording");
export const coinsHeld = (n: number): Held => held(n, "coin");
/** Their best score, or null where nothing has been scored yet: then there is no figure, and never a nought. */
export function bestScore(all: readonly { ethos_index: number | null }[]): Held | null {
  let best = 0;
  for (const r of all) if (r.ethos_index != null && r.ethos_index > best) best = r.ethos_index;
  return best ? { n: String(best), of: "best score" } : null;
}
/** How big a figure beside the first of them is drawn: four places and more step down, so 1,366 stands in the same pane 22 did. */
export const figSize = (n: string): "m" | "s" => (n.length > 3 ? "s" : "m");

/* ---------------------------------------------------------------- his tail */

/** On it: how many days it is, and the most it has been, or that this is the most. With none on it, what puts the first one on. */
export function tailSays({ days, best }: Pick<TailRun, "days" | "best">): { says: string; aside: string | null } {
  const was = best > 1 ? `Best ${best}` : null;
  /* with none on it, a week or more is worth remembering, and two days are not */
  if (days === 0) return { says: "Talk today and the first stripe goes on.", aside: best >= 7 ? was : null };
  return { says: days === 1 ? "1 day" : `${days} days in a row`, aside: days < best ? was : days > 1 ? "Your longest yet" : null };
}
/** The same count as a figure set on his tail, and the words beside it: "6", "days in a row". Null with none on it: there is no nought to set. */
export const tailFigure = ({ days }: Pick<TailRun, "days">): Held | null => (days === 0 ? null : { n: String(days), of: days === 1 ? "day" : "days in a row" });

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
