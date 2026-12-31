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

/* -------------------------------------------------------------- the skills */

/** the three that are counted by the minute, and how fast somebody talks, which is words a minute */
const BY_THE_MINUTE: readonly string[] = ["fillers", "pause", "repairs", "pace"];
/**
 * A skill's number as it stands on its pane: the figure, and under it its unit, in the words
 * its sheet says it in (lib/trait-sheet.ts `saysOf`). So many "a min"; of every hundred words
 * so many "% new"; and one of the coach's four is "of 100". A number never stands without what
 * it is a number of (COPY-RULES.md, the ledger). `value` is as lib/trait-sheet.ts prints it,
 * and null where no recording has one: then there is no figure, and no unit either.
 */
export function skillHeld(key: string, value: string | null): Held | null {
  if (value === null) return null;
  if (key === "range") return { n: value.replace(/%$/, ""), of: "%\u00a0new" };
  return { n: value, of: BY_THE_MINUTE.includes(key) ? "a\u00a0min" : "of\u00a0100" };
}
/** How many of them the last recording left to work on, said once at the head of them: the ring round a pane is the mark these words point to. Nothing where there is none. */
export const toWorkOn = (n: number): string | null => (n > 0 ? `${n} to work on` : null);

/* ---------------------------------------------------------------- his tail */

/** On it: how many days it is, and the most it has been, or that this is the most. With none on it, what puts one on: the first of all, or, for somebody who has had a run before this, the first of a new one, with the best of them beside it. `needs` is what comes before that: a guest who has had their one recording signs up before the next, or opens the link that is on its way, and is not told to do what they cannot. `quiet` is the visit in which the support line came up (lib/account-gate.ts `resting`): the count is there, and nothing calls it their longest. */
export type Needs = "Sign up" | "Open the link" | null;
export function tailSays({ days, best }: Pick<TailRun, "days" | "best">, needs: Needs = null, quiet = false): { says: string; aside: string | null } {
  const was = best > 1 ? `Best ${best}` : null;
  if (days === 0) return { says: needs ? `${needs}, talk, and a new run starts.` : best > 0 ? "Talk today and a new run starts." : "Talk today and the first stripe goes on.", aside: was };
  return { says: days === 1 ? "1 day" : `${days} days in a row`, aside: days < best ? was : days > 1 && !quiet ? "Your longest yet" : null };
}
/** The same count as a figure set on his tail, and the words beside it: "6", "days in a row". Null with none on it: there is no nought to set. */
export const tailFigure = ({ days }: Pick<TailRun, "days">): Held | null => (days === 0 ? null : { n: String(days), of: days === 1 ? "day" : "days in a row" });

/** How far in from its own left edge the ink of each figure begins, of how big it is set (Lexend at 800, read off the face). At the size of a caption it is nothing; at 280px a 1 stood 17 to the right of the words under it, and a 2 did not. */
const INK = [0.036, 0.061, 0.01, 0.025, 0.014, 0.029, 0.031, 0.039, 0.034, 0.03] as const;
/** What a number as big as the screen is moved left by, so that its ink begins where the words under it begin: they are set in the same face, and theirs begins a pixel in. */
export const inkAt = (n: number): number => INK[Number(String(n)[0])] - 0.004;
/** And how wide each of them is, off the same face, so a 400 is as big as its room allows and no bigger: it is a sixth wider than an 888. */
const WIDE = [0.705, 0.589, 0.548, 0.619, 0.681, 0.609, 0.589, 0.558, 0.607, 0.588] as const;
export const wideAt = (n: number): number => [...String(n)].reduce((sum, c) => sum + WIDE[Number(c)], 0);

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

/* ------------------------------------------------- the rows under the skills */

/** How many phrases are on Say it better's list, and nothing while there are none. */
export const sayValue = (saved: number): string | undefined => (saved ? many(saved, "phrase") : undefined);
/** The one fact at the right end of its row is how many there are to say out loud today ("3 today"), and where there are none, how many are on it (`sayValue`). This is the first: nought is none today. */
export const sayToday = (saved: number, due: number): number => (saved && due > 0 ? due : 0);
/** Its picture is the phrases as the line, as long as a skill's line is in its pane: of seven places, how many are a bar (one they say now), the rest dots. One said is a bar, and until all are said one is still a dot. */
export const SAY_PLACES = 7;
export function saidPlaces(said: number, of: number): number {
  if (!of || !said) return 0;
  return said >= of ? SAY_PLACES : Math.min(SAY_PLACES - 1, Math.max(1, Math.round((said / of) * SAY_PLACES)));
}
/** What the Shop's purse says they have (components/shop/Purse.tsx). */
export const coinsValue = (n: number): string => (n ? many(n, "coin") : "No coins");
