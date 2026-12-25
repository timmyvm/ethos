/**
 * A sentence started twice, as somebody listening would hear one.
 *
 * Until 25 December 2026 any run-up said again within two words was counted (lib/metrics.ts
 * `restartsIn`), and plain English does that all day: "at the end of the day", "a friend of a
 * friend", "I think I know", "I have to walk to it", "Some days I write. Some days I don't". Of
 * 28 counted in twelve ordinary talks 8 were restarts. Two people who had never seen the app
 * caught it out, and stopped believing the rest of the numbers.
 *
 * So what is counted, and marked, and advised on, is this. A recording from before it keeps the
 * count it was scored with, and its marks are the ones that were counted then: nothing stored is
 * scored again (#422), and `dimensions.restartRules` says which is which.
 */

import { isHum } from "./life";
import { normalizeWord, restartsIn, type Word } from "./metrics";
import { STOPWORDS } from "./thesaurus";
import { transcriptPieces, type TranscriptUnit } from "./transcript-words";

/** Which rules counted a recording's restarts: this file's, or, with nothing said of it, the ones before. */
export const RESTART_RULES = 964;
export function restartRulesOf(dimensions: unknown): number {
  const v = dimensions && typeof dimensions === "object" ? (dimensions as { restartRules?: unknown }).restartRules : 0;
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/** Between the two of them, a word like this holds the sentence together: "the best of the best". */
const HOLDS = new Set("of and by to after in for or on as than with from but at if so is was are were not is it's that i you we they he she".split(" "));
/** One of the small words, said twice because it is meant twice. Any other word said twice running is as often meant: "If you want to start, start tonight." */
const MEANT = new Set("very really so no yes yeah never many much long far again more that had bye ha okay ok too well blah please".split(" "));
const stumble = (key: string): boolean => /^i(['’]|$)/.test(key) || (STOPWORDS.has(key) && !MEANT.has(key));
/** As long as a run-up is counted (lib/metrics.ts). */
const RUN_UP = 4;

export interface SaidAt {
  /** the word as it is counted: lower case, and nothing round it */
  key: string;
  /** which sentence it was in, where that is known */
  sentence: number | string | null;
  /** an um, a like: nothing that was said between the two tries */
  filler?: boolean;
}

/** Where each one is, among the words handed over: the first try begins at `from` and the second at `again`, and they are the same for `run` words. */
export function heardRestarts(said: readonly SaidAt[]): { from: number; again: number; run: number }[] {
  const keys = said.map((w) => w.key);
  return restartsIn(keys).flatMap(({ from, again }) => {
    let run = 0;
    while (run < Math.min(RUN_UP, again - from) && keys[from + run] === keys[again + run]) run++;
    /* two sentences that begin the same are two sentences */
    const [a, b] = [said[from].sentence, said[again].sentence];
    if (a !== null && b !== null && a !== b) return [];
    const between = said.slice(from + run, again).filter((w) => !w.filler && !isHum(w.key)).map((w) => w.key);
    const heard = between.length ? run > 1 && !between.some((k) => HOLDS.has(k)) : run > 1 || stumble(keys[from]);
    return heard ? [{ from, again, run }] : [];
  }).sort((a, b) => a.from - b.from);
}

/** The same, in words that have their times: when the first try began, and when the second did. */
export function restartsFrom(units: readonly (Pick<TranscriptUnit, "key" | "start" | "sentence"> & Partial<Pick<TranscriptUnit, "mark">>)[]): { from: number; again: number }[] {
  const timed = units.filter((u) => u.start !== null && u.key);
  return heardRestarts(timed.map((u) => ({ key: u.key, sentence: u.sentence, filler: u.mark === "filler" }))).map((r) => ({ from: timed[r.from].start!, again: timed[r.again].start! }));
}

export interface Restart {
  /** when the first try began, and when the words of the second began and ended; null where nobody timed them */
  from: number | null;
  at: number | null;
  until: number | null;
  /** the words that were said twice */
  said: string;
  /** where the second try is among the words, the ones that have letters in them */
  first: number;
  last: number;
}

/** Under this much of what was said found again in the list of its words, the list is read by itself, without its sentences. */
const FOUND = 0.6;
/**
 * Every restart of a recording: what the server counts and what the phone marks, off the same two
 * things, so the one is always as many as the other.
 */
export function restartsOf(words: readonly Word[], text: string): Restart[] {
  const list = words.map((w) => ({ ...w, key: normalizeWord(w.word) })).filter((w) => w.key);
  const units = transcriptPieces(text, [...words]).filter((p): p is TranscriptUnit => p.kind === "word" && p.start !== null);
  const at = new Map(units.map((u) => [u.start!, u]));
  const found = list.filter((w) => at.has(w.start)).length >= list.length * FOUND;
  const said = list.map((w): SaidAt => { const u = found ? at.get(w.start) : undefined; return { key: w.key, sentence: u?.sentence ?? null, filler: u?.mark === "filler" }; });
  return heardRestarts(said).map(({ from, again, run }) => ({ from: list[from].start, at: list[again].start, until: list[again + run - 1].end, said: said.slice(again, again + run).map((w) => w.key).join(" "), first: again, last: again + run - 1 }));
}
