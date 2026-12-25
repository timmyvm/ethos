/**
 * Which of the restarts that were counted somebody would hear as one.
 *
 * What is counted (lib/metrics.ts `restartsIn`) is any run-up said again within two words,
 * and plain English does that all day: "at the end of the day", "a friend of a friend", "I
 * think I know", "Some days I write. Some days I don't". They are in the score, and that is
 * not this file's to change. But nobody is shown a sentence that was right and told to
 * finish it (a judge was, 25 December, and stopped believing the rest): what he points at,
 * plays, and has them carry into tomorrow is one of these, or there is none.
 */

import { isHum } from "./life";
import { restartsIn } from "./metrics";
import type { TranscriptUnit } from "./transcript-words";

/** Between the two of them, a word like this holds the sentence together: "the best of the best". */
const HOLDS = new Set("of and by to after in for or on as than with from but at if so is was are were not is it's that i you we they he she".split(" "));
/** Said twice because it is meant twice. */
const MEANT = new Set("very really so no yes yeah never many much long far again more that had bye ha okay ok too well blah please".split(" "));

export interface SaidAt {
  /** the word as it is counted: lower case, and nothing round it */
  key: string;
  /** which sentence it was in, where that is known */
  sentence: number | string | null;
}

/** Where each one is, among the words handed over: the first try begins at `from` and the second at `again`. */
export function heardRestarts(said: readonly SaidAt[]): { from: number; again: number }[] {
  const keys = said.map((w) => w.key);
  return restartsIn(keys).filter(({ from, again }) => {
    let run = 0;
    while (run < again - from && keys[from + run] === keys[again + run]) run++;
    /* two sentences that begin the same are two sentences */
    const [a, b] = [said[from].sentence, said[again].sentence];
    if (a !== null && b !== null && a !== b) return false;
    const between = keys.slice(from + run, again).filter((k) => !isHum(k));
    if (!between.length) return run > 1 || !MEANT.has(keys[from]);
    return run > 1 && !between.some((k) => HOLDS.has(k));
  });
}

/** The same, in words that have their times: when the first try began, and when the second did. */
export function restartsFrom(units: readonly Pick<TranscriptUnit, "key" | "start" | "sentence">[]): { from: number; again: number }[] {
  const timed = units.filter((u) => u.start !== null && u.key);
  return heardRestarts(timed.map((u) => ({ key: u.key, sentence: u.sentence }))).map((r) => ({ from: timed[r.from].start!, again: timed[r.again].start! })).sort((a, b) => a.from - b.from);
}
