/**
 * Where a phrase was said in one of their recordings, as something to hear
 * (components/press/Player.tsx): the sentence it was said in, first word to last,
 * and what is to be marked in it. A word alone is a noise, and a second either side
 * of it is a sentence with both ends cut off.
 *
 * Pure (lib/say-moment.test.ts). Every second it hands over is counted from where the
 * stretch starts, as a Player has it, and `from` is where that is in the recording.
 */

import type { Word } from "./metrics";
import { partOf, playedLine, type PlayedWord } from "./player-line";
import { said, type SaidPiece } from "./said";
import { markIn, phraseAt, type TimedWord } from "./say";

export interface Moment {
  repId: string;
  /** when that recording was made (ISO) */
  at: string;
  from: number;
  until: number;
  seconds: number;
  words: PlayedWord[];
  /** the line of it, from the words that were said and from no others */
  bars: number[];
}

/** A breath before the first word, and the end of the last one. */
const LEAD_S = 0.12;
const TAIL_S = 0.32;
/** Where people ran on, no more of it than this, and this much either side of the phrase. */
const MOST_S = 9;
const EACH_S = 3.4;

type Timed = Extract<SaidPiece, { kind: "word" }> & { start: number };
const timed = (p: SaidPiece | undefined): p is Timed => p?.kind === "word" && p.start !== null;

/**
 * `phrase` is what is listened for, and `not` what it replaced, which it is never found
 * inside. `better` is what stands after it where it is what they said before: struck, and
 * the better words, which light once the old ones have gone by. Null where it is not there.
 */
export function momentOf(
  take: { id: string; created_at: string; transcript: string | null },
  words: readonly TimedWord[] | null | undefined,
  { phrase, not = null, better = null }: { phrase: string; not?: string | null; better?: string | null }
): Moment | null {
  const hit = phraseAt(words, phrase, not);
  if (!hit || !words) return null;
  const pieces = said({ transcript: take.transcript ?? "", words: words as Word[] });
  const at = pieces.findIndex((p) => timed(p) && p.start >= hit.start - 0.01 && p.start < hit.end);
  const endOf = (start: number) => words.find((w) => Math.abs(w.start - start) < 0.005)?.end ?? start + 0.4;
  let [from, until] = [hit.start, hit.end];
  if (at >= 0) {
    const { sentence } = pieces[at] as Timed;
    const inIt = (p: SaidPiece) => p.kind !== "word" || p.sentence === sentence;
    let [a, b] = [at, at];
    while (a > 0 && inIt(pieces[a - 1])) a--;
    while (b < pieces.length - 1 && inIt(pieces[b + 1])) b++;
    const starts = pieces.slice(a, b + 1).filter(timed).map((p) => p.start);
    const all = [Math.min(hit.start, ...starts), Math.max(hit.end, ...starts.map(endOf))] as const;
    const near = starts.filter((s) => s >= hit.start - EACH_S && endOf(s) <= hit.end + EACH_S);
    [from, until] = all[1] - all[0] <= MOST_S || !near.length ? all : [Math.min(hit.start, ...near), Math.max(hit.end, ...near.map(endOf))];
  }
  const begins = Math.max(0, from - LEAD_S), ends = until + TAIL_S;
  const seconds = ends - begins;
  /* the last word of it and not the first of the next, however close that comes */
  const part = partOf({ from: begins, until: until - 0.001, pieces });
  /* this is about the phrase, so an um in it is said and is not marked */
  const heard = part.words.map(({ text, at }): PlayedWord => ({ text, at, len: Math.max(0.05, endOf(at + begins) - at - begins) }));
  const mine = (w: PlayedWord) => w.at + begins >= hit.start - 0.01 && w.at + begins < hit.end - 0.01;
  return {
    repId: take.id, at: take.created_at, from: begins, until: ends, seconds,
    words: marked(heard, mine, better, hit.end - begins),
    bars: playedLine({ seconds, words: heard }).bars,
  };
}

/** The same words before it is known when each of them was said, or where there is no sound to go with them: a sentence with the phrase marked in it, evenly spaced. */
export function unheard(sentence: string, { phrase, better = null }: { phrase: string; better?: string | null }): PlayedWord[] {
  const at = markIn(sentence, phrase);
  const words = (text: string) => text.trim().split(/\s+/).filter(Boolean);
  if (!at) return words(sentence).map((text, i) => ({ text, at: i * 0.4 }));
  const [glued, ...rest] = [/^\S*/.exec(at.after)![0], ...words(at.after.replace(/^\S*/, ""))];
  const old = words(`${at.match}${glued}`), before = words(at.before);
  const all = [...before, ...old, ...rest].map((text, i) => ({ text, at: i * 0.4 }));
  return marked(all, (w) => w.at >= before.length * 0.4 - 0.01 && w.at < (before.length + old.length) * 0.4 - 0.01, better, (before.length + old.length) * 0.4);
}

/** The phrase in it: the better words are what the sentence turns on. The old ones are one thing, struck, with the better words after them, and a comma goes with whichever is left standing. */
function marked(words: readonly PlayedWord[], mine: (w: PlayedWord) => boolean, better: string | null, ends: number): PlayedWord[] {
  const old = words.filter(mine), first = words.findIndex(mine);
  if (better === null || first < 0) return words.map((w) => (mine(w) ? { ...w, kind: "point" } : w));
  const struck = old.map((w) => w.text).join(" "), stop = /[^\p{L}\p{N}]+$/u.exec(struck)?.[0] ?? "";
  return words.flatMap((w, i): PlayedWord[] => (!mine(w) ? [w] : i === first ? [{ text: struck.slice(0, struck.length - stop.length), at: w.at, kind: "left" }, { text: `${better}${stop}`, at: ends, kind: "point" }] : []));
}
