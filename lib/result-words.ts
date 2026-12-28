/**
 * What they said, as it stands on a recording's own page (components/result/Words.tsx):
 * every word with the second it was said, so that it can be pressed and heard and lights as it
 * is said; the ums; the restarts, every one that was counted, round the words as they were said the
 * second time; the pauses that did their job, as long as they were; and three words, at the most,
 * that may have a better one to hand. What did not earn a mark is only a word.
 *
 * A restart costs a star, so it is here to be checked like an um: two people looked for theirs and
 * could not find them (25 December). What counts as one is lib/metrics.ts `restartsIn`, and nothing
 * here thinks about whether it should have.
 */

import { normalizeWord, restartsIn, type Word } from "./metrics";
import { RESTART_RULES, restartsOf, type Restart } from "./restarts";
import { landedPause } from "./pause-mark";
import type { UmClip } from "./result-ums";
import type { SaidPiece } from "./said";
import { wordKey } from "./thesaurus";
import { stem, type TranscriptUnit } from "./transcript-words";
import type { WordAnswer } from "./words";

/** how many are underlined, and no more */
export const BETTER = 3;

/** Something of theirs with a better way to say it: the word that was pressed, and the answer where it is here already. */
export interface Better { unit: TranscriptUnit; known: WordAnswer | null }

export type Spoken =
  | { kind: "text"; text: string }
  | { kind: "word"; text: string; /** the comma or the full stop after it, which is said with it and is no part of it */ stop: string; at: number | null; /** when the next one begins */ until: number | null; better: Better | null }
  | { kind: "um"; text: string; at: number | null; clip: UmClip | null }
  | { kind: "again"; text: string; at: number | null; /** when the first try began, and when these words were over */ from: number | null; until: number | null }
  | { kind: "pause"; at: number; until: number; len: number };

type Pair = { original: string; upgrade: string } | null | undefined;

const EXACT: ReadonlySet<string> = new Set(
  ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion first second third half quarter dozen " +
    "minute hour day week weekend month year today tomorrow yesterday tonight morning afternoon evening night monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december").split(" ")
);
/** The only word there is for it, however often it was said: a number, a day, so much of something, somebody's name. Nobody has a better one to hand for those. */
export const isExact = (u: Pick<TranscriptUnit, "key" | "display">): boolean => /\d/.test(u.key) || EXACT.has(stem(u.key)) || /^\p{Lu}/u.test(u.display);
const isWord = (p: SaidPiece): p is TranscriptUnit => p.kind === "word";

/** Where the coach's own phrase stands among the words, first to last: null where it cannot be found word for word. */
function phraseAt(pieces: readonly SaidPiece[], phrase: string): [number, number] | null {
  const want = wordKey(phrase).split(" ").filter(Boolean);
  const words = pieces.flatMap((p, i) => (isWord(p) ? wordKey(p.text).split(" ").filter(Boolean).map((key) => ({ i, key })) : []));
  if (!want.length) return null;
  for (let a = 0; a + want.length <= words.length; a++) if (want.every((w, k) => words[a + k].key === w)) return [words[a].i, words[a + want.length - 1].i];
  return null;
}

/** The words of a run-up are this many at the most, as they are counted (lib/metrics.ts). */
const RUN_UP = 4;
/** Every restart that was counted, in the order they were said: the words of the second try, and when each of the two began. By the rules that counted it: a recording from before lib/restarts.ts is marked with what was counted then, off the bare list, and an old one that kept no list is read from its text. */
export function restartsSaid(words: readonly Word[] | null | undefined, text = "", rules = 0): Restart[] {
  if (rules >= RESTART_RULES && words?.length) return restartsOf(words, text);
  const timed = words?.length ? words.filter((w) => normalizeWord(w.word)) : null;
  const all = timed ?? (text.match(/\S+/g) ?? []).filter((w) => normalizeWord(w)).map((word) => ({ word, start: null, end: null }));
  const keys = all.map((w) => normalizeWord(w.word));
  return restartsIn(keys).map(({ from, again }) => {
    let run = 1;
    while (run < Math.min(RUN_UP, again - from) && keys[from + run] !== undefined && keys[from + run] === keys[again + run]) run++;
    return { from: all[from].start, at: all[again].start, until: all[again + run - 1].end, said: keys.slice(again, again + run).join(" "), first: again, last: again + run - 1 };
  }).sort((a, b) => a.first - b.first);
}

/** The same, among the pieces of what they said: which of them are the words of a second try. One whose words cannot be found there is left out, never guessed. */
function agains(pieces: readonly SaidPiece[], restarts: ReturnType<typeof restartsSaid>): { from: number; to: number; it: (typeof restarts)[number] }[] {
  const units = pieces.flatMap((p, i) => (isWord(p) && normalizeWord(p.text) ? [{ i, p }] : []));
  return restarts.flatMap((it) => {
    const near = it.at === null ? units.slice(it.first, it.last + 1) : units.filter(({ p }) => p.start !== null && p.start > it.at! - 0.06 && p.start < it.until! - 0.01);
    /* an um in the middle of them is an um, and has a chip of its own */
    const own = near.filter(({ p }, k) => !near.slice(0, k + 1).some((x) => x.p.mark === "filler") && p.mark !== "filler");
    return own.length ? [{ from: own[0].i, to: own[own.length - 1].i, it }] : [];
  });
}

/** The ones that are underlined: his own pair first, because it is here already, then the vague ones, then what was said most. Each word once. */
export function betterOnes(pieces: readonly SaidPiece[], pair: Pair, /** what has a mark of its own already */ taken: readonly { from: number; to: number }[] = []): { from: number; to: number; it: Better }[] {
  const out: { from: number; to: number; it: Better }[] = [];
  const has = (from: number, to: number) => taken.some((x) => from <= x.to && to >= x.from);
  const phrase = pair ? phraseAt(pieces, pair.original) : null;
  if (pair && phrase && !has(...phrase)) {
    const [from, to] = phrase;
    const first = pieces[from] as TranscriptUnit;
    const text = pieces.slice(from, to + 1).map((p) => ("text" in p ? p.text : " ")).join("").replace(/\s+/g, " ").trim();
    out.push({ from, to, it: { unit: { ...first, text, display: from === to ? first.display : text, mark: null, small: false }, known: { verdict: "swap", replaces: text, alternatives: [pair.upgrade], note: "" } } });
  }
  const inPhrase = (i: number) => out.some((x) => i >= x.from && i <= x.to);
  const seen = new Set<string>();
  const add = (list: { p: TranscriptUnit; i: number }[]) => {
    for (const { p, i } of list) {
      if (out.length >= BETTER) return;
      if (seen.has(p.key) || inPhrase(i) || has(i, i)) continue;
      seen.add(p.key);
      out.push({ from: i, to: i, it: { unit: p, known: null } });
    }
  };
  const all = pieces.flatMap((p, i) => (isWord(p) ? [{ p, i }] : []));
  add(all.filter(({ p }) => p.mark === "vague"));
  add(all.filter(({ p }) => p.mark === "repeat" && !isExact(p)).sort((a, b) => (b.p.times ?? 0) - (a.p.times ?? 0) || a.i - b.i));
  return out.sort((a, b) => a.from - b.from);
}

/** What is right after a word is its comma or its full stop: it goes with the word, on the chip where that is an um, and what is left goes on after it. */
const STOPS = /^[,.;:!?…]+["”’)]*/;

/** The whole of it, in order. A pause that did not do its job is not drawn, and is counted in its row. */
export function spoken(pieces: readonly SaidPiece[], { pair = null, clips = [], restarts = [] }: { /** his better way to put something they said */ pair?: Pair; /** the ums, as something to play (lib/result-ums.ts) */ clips?: readonly UmClip[]; /** the restarts that were counted */ restarts?: ReturnType<typeof restartsSaid> } = {}): Spoken[] {
  const again = agains(pieces, restarts);
  const better = betterOnes(pieces, pair, again);
  const starts = pieces.flatMap((p) => (isWord(p) && p.start !== null ? [p.start] : p.kind === "pause" ? [p.t] : [])).sort((a, b) => a - b);
  const after = (t: number | null) => (t === null ? null : (starts.find((s) => s > t + 0.01) ?? null));
  const out: Spoken[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if (p.kind === "gap") {
      const last = out[out.length - 1];
      const stop = last?.kind === "um" || last?.kind === "again" || last?.kind === "word" ? (STOPS.exec(p.text)?.[0] ?? "") : "";
      if (last?.kind === "um" || last?.kind === "again") last.text += stop;
      if (last?.kind === "word") last.stop = stop;
      if (p.text.length > stop.length) out.push({ kind: "text", text: p.text.slice(stop.length) });
    }
    else if (p.kind === "cut") out.push({ kind: "text", text: " … " });
    else if (p.kind === "pause") { if (landedPause(p.pause)) out.push({ kind: "pause", at: p.t, until: p.t + p.len, len: p.len }); }
    else if (again.some((x) => x.from === i)) {
      const { to, it } = again.find((x) => x.from === i)!;
      out.push({ kind: "again", text: pieces.slice(i, to + 1).map((x) => ("text" in x ? x.text : " ")).join("").replace(/\s+/g, " ").trim(), at: p.start, from: it.from, until: it.until });
      i = to;
    }
    else {
      const b = better.find((x) => x.from === i);
      const last = b ? pieces[b.to] : p;
      const until = after(isWord(last) ? last.start : p.start);
      if (b) { out.push({ kind: "word", text: b.it.unit.text, stop: "", at: p.start, until, better: b.it }); i = b.to; }
      else if (p.mark === "filler") out.push({ kind: "um", text: p.text, at: p.start, clip: clips.find((c) => p.start !== null && Math.abs(c.t - p.start) < 0.06) ?? null });
      else out.push({ kind: "word", text: p.text, stop: "", at: p.start, until, better: null });
    }
  }
  return out;
}

/** What stretch of the recording a press on it plays: an um and a pause in their moment, a restart from its first try to the end of the second, a word with a better one alone, and any other from there on. */
export function heardFrom(s: Spoken, end: number): { from: number; until?: number } | null {
  if (s.kind === "text" || s.at === null) return null;
  if (s.kind === "pause") return { from: Math.max(0, s.at - 0.7), until: Math.min(end, s.until + 0.5) };
  if (s.kind === "again") return { from: Math.max(0, (s.from ?? s.at) - 0.12), until: Math.min(end, (s.until ?? s.at + 0.6) + 0.2) };
  if (s.kind === "um") return s.clip ? { from: s.clip.from, until: s.clip.until } : { from: Math.max(0, s.at - 0.35), until: Math.min(end, s.at + 0.55) };
  if (!s.better) return { from: Math.max(0, s.at - 0.05) };
  /* a word is over before the next one starts, and never longer than anybody says one */
  return { from: Math.max(0, s.at - 0.08), until: Math.min(end, s.at + 2.4, Math.max(s.at + 0.35, (s.until ?? s.at + 0.7) + 0.05)) };
}

/** Which of them began last at this second: -1 before the first. They are in the order they were said. */
export function lastBefore(all: readonly { t: number }[], t: number): number {
  let [a, b] = [0, all.length];
  while (a < b) { const m = (a + b) >> 1; if (all[m].t <= t) a = m + 1; else b = m; }
  return a - 1;
}

/** Said as if it began with a vowel, near enough: "an hour", "a unit", "a one off". */
const takesAn = (word: string): boolean => /^(?:[aeiou]|hour|hones|honou?r|heir)/i.test(word) && !/^(?:uni|use|usu|uti|eu|one\b|once\b)/i.test(word);
/** A better word where theirs was: with a capital if theirs had one, and after the a or the an that goes with it. */
export function inPlaceOf(before: string, was: string, better: string): { before: string; word: string } {
  const capital = /^\p{Lu}/u.test(was) && !/^I\b/.test(was) && !/\S/.test(before);
  const article = /\b(an?)(\s+)$/i.exec(before);
  return {
    word: capital ? better[0].toUpperCase() + better.slice(1) : better,
    before: article ? `${before.slice(0, article.index)}${article[1][0]}${takesAn(better) ? "n" : ""}${article[2]}` : before,
  };
}
