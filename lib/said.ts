/**
 * What they said, as pieces to draw: the words (lib/transcript-words.ts), and
 * every pause the score counted, in its place between two of them.
 */

import type { FillerHit, Pause, Word } from "./metrics";
import { HELD_MIN_S } from "./metrics";
import { transcriptPieces, type TranscriptPiece } from "./transcript-words";

interface SaidPause { kind: "pause"; t: number; len: number; /** the pause as it was judged */ pause: Pause }
/** Words left out between two pieces. */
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
