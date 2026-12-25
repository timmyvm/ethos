import { HELD_MIN_S, type Pause, type RepMetrics } from "./metrics";
import type { PauseVerdict } from "./pause-quality";

/**
 * Whether a pause did its job, and why not, wherever one is counted or drawn: the
 * score, his line, the row in Every number and the chips between their words all
 * ask here, so a pause is the same thing on every screen.
 *
 * It is read off the verdict the recording was stored with (lib/pause-quality.ts),
 * never judged again (#422, #424): a pause before a sentence with a sound in it is
 * still a pause before a sentence, and it is not a clean one. A row from before
 * verdicts existed falls back to where the pause was.
 */

/** A stored pause or a live one, judged or not. */
export type MarkedPause = { kind?: Pause["kind"]; verdict?: PauseVerdict };

/** It came between two sentences and was quiet: a landing or the opening when it was judged, a pause before a sentence when it was not. */
export function landedPause(p: MarkedPause): boolean {
  return p.verdict ? p.verdict === "landing" || p.verdict === "opening" : p.kind === "pre";
}

type Judged = Pause & { verdict?: string; note?: string };
/** The pauses the score counts, in the order they came: long enough to be one, and never a beat between two words. */
export const heldPauses = (m: Pick<RepMetrics, "pauses">): Judged[] => [...((m.pauses ?? []) as Judged[])].sort((a, b) => a.t - b.t).filter((p) => p.kind !== "beat" && p.len >= HELD_MIN_S);

/** The pauses that were held, and how many of them did their job. A beat between two words is rhythm, and is in neither. */
export function heldPauseMarks(pauses: readonly MarkedPause[]): { held: number; landed: number; searching: number } {
  const held = pauses.filter((p) => p.kind !== "beat");
  const landed = held.filter(landedPause).length;
  return { held: held.length, landed, searching: held.length - landed };
}

/**
 * Why a held pause did or did not count (#490): between sentences (it did),
 * mid-sentence, after a sentence too short to be a point, past 3.5 seconds, next to
 * an um, or with a sound the phone heard in it (a stored verdict from before #476
 * says so in its note).
 */
type PauseWhy = "between" | "mid" | "short" | "long" | "um" | "sound";

export function pauseWhy(p: MarkedPause & { note?: string }): PauseWhy {
  if (landedPause(p)) return "between";
  if (p.verdict === "filled") return /mic heard/i.test(p.note ?? "") ? "sound" : "um";
  if (p.verdict === "dead") return "long";
  if (p.kind === "mid") return "mid";
  return "short";
}

/** Each reason as the words after "a pause". */
export const PAUSE_WHY_WORDS: Record<PauseWhy, string> = {
  between: "between sentences",
  mid: "mid-sentence",
  short: "after only a few words",
  long: "over 3.5 seconds",
  um: "next to an um",
  sound: "with a sound in it",
};

/** The reason every one that did not count shares, or null when they differ or there are none. */
export function sharedMiss(pauses: readonly (MarkedPause & { note?: string })[]): PauseWhy | null {
  const whys = new Set(pauses.filter((p) => p.kind !== "beat" && !landedPause(p)).map(pauseWhy));
  return whys.size === 1 ? [...whys][0] : null;
}

/** What became of the ones that did not count, after "the other one" or "the other 2", where they all did the same. */
export function missedWords(why: Exclude<PauseWhy, "between">, n: number): string {
  return { mid: "came mid-sentence", short: "came after only a few words", long: "ran over 3.5 seconds", um: `${n === 1 ? "was" : "were"} next to an um`, sound: `had a sound in ${n === 1 ? "it" : "them"}` }[why];
}

/**
 * What the filled ones had in them, after a count of them: "had an um next to it".
 * An um is what fills a pause since #476; one the phone's own trace filled is
 * called a sound, because that is all that is known of it.
 */
export function filledWords(pauses: readonly (MarkedPause & { note?: string })[], n: number): string {
  const whys = new Set(pauses.filter((p) => p.verdict === "filled").map(pauseWhy));
  const it = n === 1 ? "it" : "them";
  if (whys.has("sound") && whys.has("um")) return `had an um or a sound in ${it}`;
  if (whys.has("sound")) return `had a sound in ${it}`;
  return `had an um next to ${it}`;
}
