/**
 * Something that can be heard, as a `Player` draws it (components/press/Player.tsx): how
 * tall each place on its line is, which of them are ums, which are a quiet, and its words,
 * each with the second it is said. Every second here is counted from the start of the
 * sound that plays, and not of the recording it was cut from: `partOf` does that sum.
 */

import { SLOTS } from "@/components/press/sentence";
import { grooveOf } from "./record";
import { resultLine, umPlaces } from "./result-line";
import type { SaidPiece } from "./said";

/** A word of it, and when it is said. lib/telling.ts hands these over as they are. */
export interface PlayedWord {
  text: string;
  at: number;
  /** how long it takes; left out, until the one after it */
  len?: number;
  /** um: a pink chip. quiet: a blue chip with its seconds in it. left: said, and left for another go at it, so it is struck. point: what the sentence turns on */
  kind?: "word" | "um" | "quiet" | "left" | "point";
}
export interface Quiet { at: number; len: number }

export interface PlayedLine {
  /** how tall each place is, and 0 for a dot */
  bars: number[];
  ums: number[];
  quiets: Set<number>;
  /** what it turns on, where its words say so (`point`): in a colour of its own, if the page has one for it */
  points: Set<number>;
}

/** Between two words that run on there is nothing to see. From here on it is a dot. */
const RUNS_ON_S = 0.3;
const between = (from: number, to: number, s: number) => s >= from && s < to;

/** The places from one second to another: one of them at the least, whatever it was. */
function placesFrom(at: number, len: number, seconds: number): number[] {
  const each = seconds / SLOTS;
  const all = Array.from({ length: SLOTS }, (_, i) => i).filter((i) => between(at, at + len, (i + 0.5) * each));
  return all.length ? all : [Math.min(SLOTS - 1, Math.max(0, Math.floor((at + len / 2) / each)))];
}

/**
 * The line of it. How loud it was is drawn where it is known (`bars`); where it is not, the
 * line is drawn from its words, a hump a word, as long as each took to say; and with neither
 * it is drawn from its pauses, exactly as its groove is (lib/record.ts). So it is never made
 * up: where they went quiet there is a dot in every one of the three.
 */
export function playedLine({ seconds, over = seconds, bars, words, ums = [], quiets = [] }: {
  /** how long it is, and how long the line is, where another one beside it is longer */
  seconds: number;
  over?: number;
  bars?: readonly number[] | null;
  words?: readonly PlayedWord[] | null;
  ums?: readonly number[];
  quiets?: readonly Quiet[];
}): PlayedLine {
  const whole = Math.max(seconds, 0.1), long = Math.max(over, whole);
  const said = (words ?? []).filter((w) => w.kind !== "quiet");
  const hush = [...quiets, ...(words ?? []).flatMap((w) => (w.kind === "quiet" ? [{ at: w.at, len: w.len ?? 0 }] : []))];
  const um = [...ums, ...said.flatMap((w) => (w.kind === "um" ? [w.at + (w.len ?? 0) / 2] : []))].sort((a, b) => a - b);
  let line: number[];
  if (bars?.length) line = fitted(bars, whole / long);
  else if (said.length) {
    line = Array<number>(SLOTS).fill(0);
    said.forEach((w, n) => {
      const next = said[n + 1]?.at ?? whole;
      const quiet = hush.some((q) => q.at < next && q.at + q.len > w.at + 0.01);
      const end = w.at + (w.len ?? Math.min(0.5, next - w.at));
      const len = Math.max(0.05, (!quiet && next - end < RUNS_ON_S ? next : end) - w.at);
      const at = placesFrom(w.at, len, long);
      const loud = 0.62 + 0.38 * Math.abs(Math.sin(n * 2.3 + 0.8));
      at.forEach((i, k) => { line[i] = Math.max(line[i], 0.24, Math.sin((Math.PI * (k + 0.5)) / at.length) ** 0.7 * loud); });
    });
  } else line = fitted(resultLine([], grooveOf({ seconds: whole, pauses: hush.map((q) => ({ t: q.at, len: q.len })), ums: um }, 1, "cream")), whole / long);
  const blue = new Set(hush.flatMap((q) => placesFrom(q.at, q.len, long)));
  for (const i of blue) line[i] = 0;
  const pink = umPlaces(um, long);
  for (const i of pink) { blue.delete(i); line[i] = Math.max(line[i], 0.5); }
  const points = new Set(said.flatMap((w) => (w.kind === "point" ? placesFrom(w.at, w.len ?? 0, long) : [])).filter((i) => line[i] && !pink.includes(i)));
  return { bars: line, ums: pink, quiets: blue, points };
}

/** As many places as there are on the line, whatever was handed over, in the first `share` of it. */
function fitted(bars: readonly number[], share: number): number[] {
  const n = Math.max(1, Math.round(SLOTS * share));
  return Array.from({ length: SLOTS }, (_, i) => (i < n ? (bars[Math.min(bars.length - 1, Math.floor(((i + 0.5) / n) * bars.length))] ?? 0) : 0));
}

/**
 * A stretch of a recording, with everything in it counted from where the stretch starts:
 * what a `Player` of it takes. `chips` says which of its pauses are shown in the words (the
 * ones that did their job, or all of them).
 */
export function partOf({ from, until, pieces, fillers = [], pauses = [], chips = () => true }: {
  from: number;
  until: number;
  pieces?: readonly SaidPiece[];
  fillers?: readonly { t: number }[];
  pauses?: readonly { t: number; len: number }[];
  chips?: (pause: { t: number; len: number }) => boolean;
}): { seconds: number; words: PlayedWord[]; ums: number[]; quiets: Quiet[] } {
  const here = (t: number) => t >= from - 0.02 && t < until;
  const words: PlayedWord[] = [];
  let open = false;
  for (const p of pieces ?? []) {
    /* what is between two words is their comma or their full stop, and goes with the one before it */
    if (p.kind === "gap") { if (open && words.length) words[words.length - 1].text += p.text.trim(); continue; }
    if (p.kind === "cut") { open = false; continue; }
    if (p.kind === "pause") { open = here(p.t); if (open && chips(p.pause)) words.push({ text: "", at: p.t - from, len: p.len, kind: "quiet" }); open = false; continue; }
    /* one the word list never timed is said with the one before it */
    const t: number | null = p.start ?? (open && words.length ? words[words.length - 1].at + from : null);
    open = t !== null && here(t);
    if (open) words.push({ text: p.text, at: Math.max(0, t! - from), ...(p.mark === "filler" ? { kind: "um" as const } : null) });
  }
  return {
    seconds: Math.max(0, until - from),
    words,
    ums: fillers.filter((f) => here(f.t)).map((f) => f.t - from),
    quiets: pauses.filter((p) => here(p.t)).map((p) => ({ at: p.t - from, len: Math.min(p.len, until - p.t) })),
  };
}

/** Which of its words has been said last at this second: -1 before the first. */
export function wordAt(words: readonly PlayedWord[], t: number): number {
  let at = -1;
  for (let i = 0; i < words.length && words[i].at <= t + 0.001; i++) at = i;
  return at;
}
