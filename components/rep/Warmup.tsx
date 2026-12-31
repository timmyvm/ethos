import { Fragment, type ReactNode } from "react";
import { PauseChip } from "@/components/press/Player";
import { Before } from "@/components/rep/Minute";
import { warmupPieces, warmupSentence, type Cue } from "@/lib/carried-cue";
import { playedLine, type PlayedWord } from "@/lib/player-line";
import { curly } from "@/lib/typeset";

/** How long the pause in it is held: the shortest that is heard as one, and the easiest to count. */
const HOLD_S = 1;

/**
 * What came out of the last recording, tried once before the next one (#477), on the
 * day's first: one sentence, their own where there was one, with a pause where the word
 * was. It has the page to itself, and the topic comes after it. Nothing is recorded,
 * scored or sent.
 */
export const Warmup = ({ cue }: { cue: Cue }) => <Before says="Say this once first">{said(cue)}</Before>;

/**
 * The shape of it on the line under it (components/rep/Stage.tsx `shape`), drawn from its words as
 * anything is that nobody has heard yet (lib/player-line.ts): a hump a word, as long as it takes
 * to say, and the pause as long as it is held.
 */
export function shapeOf(cue: Cue): { bars: readonly number[]; quiets: ReadonlySet<number> } {
  const words: PlayedWord[] = [];
  let at = 0;
  for (const p of warmupPieces(warmupSentence(cue))) {
    if (p.kind === "pause") { words.push({ text: "", at, len: HOLD_S, kind: "quiet" }); at += HOLD_S; continue; }
    for (const text of p.text.split(/\s+/)) { const len = 0.14 + text.length * 0.05; words.push({ text, at, len }); at += len + 0.05; }
  }
  return playedLine({ seconds: at, words });
}

/** The sentence, with its pause as the chip a pause is everywhere. The chip holds on to the word before it, so a line never begins with one. */
function said(cue: Cue): ReactNode[] {
  const pieces = warmupPieces(warmupSentence(cue));
  return pieces.map((p, i) => (p.kind === "pause" ? <PauseChip key={i} len={HOLD_S} first={i === 0} /> : <Fragment key={i}>{i ? " " : ""}{curly(p.text)}</Fragment>));
}
