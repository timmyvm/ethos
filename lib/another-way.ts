/**
 * Whether a line said in Say it better's test (app/say/test) is their sentence said a
 * better way that is not the one we had. The screen asks for "a better way" and holds
 * only one phrase, so somebody who said "preparing for" where it had "getting ready for"
 * was read their own words back and told how it goes: marked wrong for a right answer.
 *
 * What it says of them has to be so, so it is hard to please. All four have to hold:
 *
 *   what they said before is not in it, nor most of it, however it was run together;
 *   most of the rest of their sentence is, in the order they said it;
 *   and that is not only small words, which are in any sentence at all, and has in it
 *   what the phrase was about, which is the word that stood next to it;
 *   and something new stands with it, unless what was there could simply go: a filler,
 *   or a few words set apart by commas ("The thing is, …").
 *
 * Where there is no sentence to hold it against it never says yes. Pure, and nothing
 * here counts for anything but the day this one comes round again (lib/say.ts afterTest).
 */

import { FILLER_WORDS } from "./metrics";
import { markIn } from "./say";
import { STOPWORDS } from "./thesaurus";

/** How much of the rest of the sentence has to be there. */
const MOST = 0.6;
/** As it is said, and as it is written down: Whisper does either. */
const RUN_TOGETHER: Record<string, string> = { kinda: "kind of", sorta: "sort of", lotta: "lot of", outta: "out of", gonna: "going to", wanna: "want to", gotta: "got to", dunno: "do not know", cause: "because", cuz: "because", em: "them" };
/** One by one: a filler of two words is two of these. */
const EMPTY: ReadonlySet<string> = new Set(FILLER_WORDS.flatMap((w) => w.split(" ")));
const small = (w: string) => STOPWORDS.has(w) || EMPTY.has(w);

/** Its words, opened out: "it's kinda" is "it is kind of", and so is what it is held against. */
function wordsOf(text: string): string[] {
  const open = text.toLowerCase().replace(/[‘’ʼ]/g, "'")
    .replace(/\bcan't\b/g, "can not").replace(/\bwon't\b/g, "will not").replace(/n't\b/g, " not")
    .replace(/'s\b/g, " is").replace(/'re\b/g, " are").replace(/'ll\b/g, " will").replace(/'ve\b/g, " have").replace(/'d\b/g, " would").replace(/'m\b/g, " am").replace(/in'(?![\p{L}])/gu, "ing");
  return (open.match(/[\p{L}\p{N}]+/gu) ?? []).flatMap((w) => (Object.prototype.hasOwnProperty.call(RUN_TOGETHER, w) ? RUN_TOGETHER[w].split(" ") : [w]));
}

/** The most words of `phrase` said one after another in `line`. */
function run(line: readonly string[], phrase: readonly string[]): number {
  let most = 0;
  for (let i = 0; i < line.length; i++) for (let k = 0; k < phrase.length; k++) {
    let n = 0;
    while (i + n < line.length && k + n < phrase.length && line[i + n] === phrase[k + n]) n++;
    most = Math.max(most, n);
  }
  return most;
}

/** The words of `rest` that are in `line` in the order they stand in it: as many as can be. */
function inOrder(rest: readonly string[], line: readonly string[]): string[] {
  const at = Array.from({ length: rest.length + 1 }, () => new Array<number>(line.length + 1).fill(0));
  for (let i = rest.length - 1; i >= 0; i--) for (let k = line.length - 1; k >= 0; k--) at[i][k] = rest[i] === line[k] ? at[i + 1][k + 1] + 1 : Math.max(at[i + 1][k], at[i][k + 1]);
  const out: string[] = [];
  for (let i = 0, k = 0; i < rest.length && k < line.length; ) {
    if (rest[i] === line[k]) { out.push(rest[i]); i++; k++; } else if (at[i + 1][k] >= at[i][k + 1]) i++; else k++;
  }
  return out;
}

export function anotherWay(heard: string, /** as much of it as they were shown */ sentence: string | null, /** what they said, which was to go */ said: string): boolean {
  const at = sentence ? markIn(sentence, said) : null;
  if (!at) return false;
  const [line, old, before, after] = [heard, said, at.before, at.after].map(wordsOf);
  if (run(line, old) * 2 > old.length) return false;
  const rest = [...before, ...after];
  const kept = inOrder(rest, line);
  const big = (words: readonly string[]) => words.filter((w) => !small(w));
  if (kept.length < rest.length * MOST || big(kept).length * 2 < big(rest).length) return false;
  if (![big(before).at(-1), big(after)[0]].some((w) => w && kept.includes(w))) return false;
  const apart = /(^|[,.;:!?…“"])\s*$/.test(at.before) && /^\s*,/.test(at.after);
  return apart || old.every((w) => EMPTY.has(w)) || line.some((w) => !small(w) && !rest.includes(w));
}
