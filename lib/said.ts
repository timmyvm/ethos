/**
 * What they said, as pieces to draw: the words (lib/transcript-words.ts), and
 * every pause the score counted, in its place between two of them
 * (components/result/Words.tsx).
 *
 * The whole of it stands in Every number and on a stored recording. What he
 * heard has room for five lines, so it takes the sentences with something to
 * hear in them: `excerpt`.
 */

import type { FillerHit, Pause, Word } from "./metrics";
import { HELD_MIN_S } from "./metrics";
import { transcriptPieces, type TranscriptPiece, type TranscriptUnit } from "./transcript-words";

interface SaidPause { kind: "pause"; t: number; len: number; /** the pause as it was judged */ pause: Pause }
/** Words left out: only an excerpt has these. */
interface SaidCut { kind: "cut" }
export type SaidPiece = TranscriptPiece | SaidPause | SaidCut;

/** The words with their pauses. A pause goes after the last word that began before it; one with no timed word near it is left out, never guessed. */
export function said(p: { transcript: string; words?: Word[] | null; fillers?: FillerHit[] | null; pauses?: readonly Pause[] | null }): SaidPiece[] {
  const pieces = transcriptPieces(p.transcript, p.words, p.fillers ?? []);
  const held = [...(p.pauses ?? [])].filter((x) => x.kind !== "beat" && x.len >= HELD_MIN_S).sort((a, b) => a.t - b.t);
  if (!held.length) return pieces;
  const timed = pieces.flatMap((x, i) => (x.kind === "word" && x.start !== null ? [{ i, start: x.start }] : []));
  if (!timed.length) return pieces;
  const after = new Map<number, SaidPause[]>();
  for (const h of held) {
    let at = -1;
    for (const w of timed) if (w.start < h.t + 0.02) at = w.i; else break;
    /* a silence before the first word, or after the last, is not between two of them */
    if (at < 0 || at === timed[timed.length - 1].i) continue;
    /* its full stop and its closing quote belong to the word */
    if (pieces[at + 1]?.kind === "gap") at += 1;
    after.set(at, [...(after.get(at) ?? []), { kind: "pause", t: h.t, len: h.len, pause: h }]);
  }
  return pieces.flatMap((x, i): SaidPiece[] => [x, ...(after.get(i) ?? [])]);
}

const isWord = (p: SaidPiece): p is TranscriptUnit => p.kind === "word";

/** How much of a long sentence is kept either side of what is worth hearing in it. */
const BEFORE = 7;
const AFTER = 9;
/** How many words are kept after a pause that a sentence ended on: it was between two of them. */
const ONWARD = 3;

/**
 * The part of it with something to hear: every sentence that has a piece `want`
 * picks, in order, until there are about `room` words. A long sentence is cut to
 * the words round what is in it. With nothing to pick, it is how they began.
 */
export function excerpt(pieces: readonly SaidPiece[], want: (p: SaidPiece) => boolean, room = 32): SaidPiece[] {
  const total = pieces.filter(isWord).length;
  if (total <= room + 6) return [...pieces];

  /* sentences, as runs of pieces: a gap and a pause belong to the word before them */
  const runs: { from: number; to: number; words: number; hits: number[] }[] = [];
  let sentence: string | null = null;
  pieces.forEach((p, i) => {
    if (isWord(p) && (p.sentence !== sentence || !runs.length)) { sentence = p.sentence; runs.push({ from: i, to: i, words: 0, hits: [] }); }
    const run = runs[runs.length - 1];
    if (!run) return;
    run.to = i;
    if (isWord(p)) run.words++;
    if (want(p)) run.hits.push(i);
  });

  const cut = (from: number, to: number) => ({ from, to });
  const parts: { from: number; to: number }[] = [];
  let left = room;
  const hit = runs.filter((r) => r.hits.length);
  for (const r of hit.length ? hit : runs) {
    if (left <= 4) break;
    if (r.words <= Math.max(16, Math.min(24, left + 4))) { parts.push(cut(r.from, r.to)); left -= r.words; continue; }
    /* too long: the words round each thing in it, joined where they meet */
    const at = (i: number, by: number) => { let k = i, n = Math.abs(by); while (n > 0 && k + Math.sign(by) >= r.from && k + Math.sign(by) <= r.to) { k += Math.sign(by); if (isWord(pieces[k])) n--; } return k; };
    const hits = r.hits.length ? r.hits : [r.from];
    for (const h of hits) {
      if (left <= 4) break;
      const a = at(h, -BEFORE);
      const b = at(h, r.hits.length ? AFTER : Math.max(12, left));
      const last = parts[parts.length - 1];
      const joined = last && a <= last.to + 2;
      const from = joined ? last.to + 1 : a;
      left -= pieces.slice(from, b + 1).filter(isWord).length;
      if (joined) last.to = Math.max(last.to, b); else parts.push(cut(a, b));
    }
  }

  const end = pieces.reduce((n, p, i) => (isWord(p) ? i : n), 0);
  const start = pieces.findIndex(isWord);
  const kept: { from: number; to: number }[] = [];
  for (const p of parts) {
    const last = kept[kept.length - 1];
    if (last && p.from <= last.to + 1) last.to = Math.max(last.to, p.to); else kept.push({ ...p });
    const now = kept[kept.length - 1];
    let k = now.to;
    while (k > now.from && pieces[k].kind === "gap") k--;
    if (pieces[k].kind !== "pause" || !want(pieces[k])) continue;
    for (let n = ONWARD; n > 0 && now.to < end; ) if (isWord(pieces[++now.to])) n--;
  }

  const out: SaidPiece[] = [];
  kept.forEach((p, k) => {
    const before = kept[k - 1];
    if (!before ? p.from > start : p.from > before.to + 1) out.push({ kind: "cut" });
    out.push(...pieces.slice(p.from, p.to + 1));
  });
  if ((kept[kept.length - 1]?.to ?? end) < end) out.push({ kind: "cut" });
  return out;
}

/** The words with only their fillers marked: what else was vague, or said a lot, is for a recording that was about that, and for Every number. */
export const onlyFillers = (pieces: readonly SaidPiece[]): SaidPiece[] => pieces.map((p) => (isWord(p) && p.mark && p.mark !== "filler" ? { ...p, mark: null } : p));

/**
 * What can be done with their words, in one line over them. The marks need no key:
 * a filler is pink and is the filler, a pause is a chip that says its seconds. What
 * nobody could guess is that they play, and which words to start with: an underlined
 * one is vague, or was said three times or more.
 */
export function saidKey(pieces: readonly SaidPiece[], /** there is something to play them with */ sound: boolean): string {
  const some = (kind: "um" | "pause" | "lined") => pieces.some((p) => (kind === "pause" ? p.kind === "pause" : p.kind === "word" && (kind === "um" ? p.mark === "filler" && p.start !== null : p.mark === "vague" || p.mark === "repeat")));
  const plays = sound ? [some("um") ? "a filler" : null, some("pause") ? "a pause" : null].filter((x) => x !== null) : [];
  return `Press ${plays.length ? `${plays.join(" or ")} to hear it, or any` : "a"} word for a better one${some("lined") ? ", the underlined ones first" : ""}.`;
}
