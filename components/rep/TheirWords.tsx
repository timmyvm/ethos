"use client";

/**
 * What they said, while it is being read. The wait has it the moment it is written
 * down, with nothing in it marked. Then he goes through it once more, on the way to the
 * score (components/result/Score.tsx): the words go by as fast as he does, and each
 * filler is caught in its sentence as its pin lands on the line, the way the first page
 * of the app does it (components/press/Pitch.tsx). It is one thing on two screens, so it
 * is one part, and nobody sees it wiped and written again.
 *
 * It takes the room there is, and is cut between two lines and never through one.
 */

import { useLayoutEffect, useMemo, useRef } from "react";
import type { FillerHit, Word } from "@/lib/metrics";
import { transcriptPieces } from "@/lib/transcript-words";

export interface Spoken { transcript: string; words?: Word[] | null; fillers: FillerHit[] }

export function TheirWords({ said, coming = false, quiet = false, caught = 0, pass = null }: {
  said: Spoken | null;
  /** they are still being written down: the shape of them */
  coming?: boolean;
  /** and nothing is writing: the send has stopped */
  quiet?: boolean;
  /** how many of the fillers he has got to */
  caught?: number;
  /** he is going through it: how long he takes, and how long they talked */
  pass?: { ms: number; seconds: number } | null;
}) {
  const pieces = useMemo(() => (said ? transcriptPieces(said.transcript.trim(), said.words, said.fillers) : []), [said]);
  const box = useRef<HTMLDivElement>(null);
  const [ms, seconds] = [pass?.ms, pass?.seconds];
  /* The line he is on is kept in the middle of what can be seen, from the first to the last. */
  useLayoutEffect(() => {
    const [el, text] = [box.current, box.current?.firstElementChild as HTMLElement | null | undefined];
    if (!ms || !seconds || !el || !text) return;
    const line = parseFloat(getComputedStyle(text).lineHeight);
    const shown = Math.floor((el.clientHeight - parseFloat(getComputedStyle(el).paddingBottom)) / line) * line;
    el.style.clipPath = `inset(0 0 ${el.clientHeight - shown}px)`;
    const over = text.offsetHeight - shown;
    if (over <= 0) return;
    const up = (y: number) => ({ transform: `translateY(${-Math.min(over, Math.max(0, y))}px)` });
    const by = Array.from(text.children, (word, i) => ({ word: word as HTMLElement, piece: pieces[i] })).flatMap(({ word, piece }) => (piece?.kind === "word" && piece.start !== null && piece.start < seconds ? [{ offset: piece.start / seconds, ...up(word.offsetTop - text.offsetTop - (shown - line) / 2) }] : []));
    const go = text.animate([{ offset: 0, ...up(0) }, ...by, { offset: 1, ...up(over) }], { duration: ms, fill: "both" });
    return () => go.cancel();
  }, [pieces, ms, seconds]);

  let k = 0;
  return (
    <div ref={box} className="wait-words" data-quiet={quiet && coming ? "" : undefined} data-pass={pass ? "" : undefined} aria-hidden={pass ? true : undefined}>
      {pieces.length ? (
        <p className={pass ? undefined : "rise"}>
          {pass ? null : <span className="sr-only">You said: </span>}
          {pieces.map((p, i) => (p.kind === "word" && p.mark === "filler" ? <span key={i} className="catch" data-caught={k++ < caught ? "" : undefined}>{p.text}</span> : <span key={i}>{p.text}</span>))}
        </p>
      ) : coming ? (
        <div aria-hidden="true" className="bones">{BONES.map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}</div>
      ) : null}
    </div>
  );
}
/** a ragged right edge, as a paragraph has */
const BONES = [94, 86, 97, 78, 91, 54, 88, 95, 70, 92, 60];
