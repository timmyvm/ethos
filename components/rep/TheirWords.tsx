"use client";

/**
 * What they said, while it is being read. Before it is written down it is rows of dots, as
 * anything is that nobody has said yet; and as it comes the words stand up out of them, a
 * whole line at a time from the top. Nothing in it is marked. Then he goes through it once
 * more, on the way to the score (components/result/Score.tsx): the words go by as fast as he
 * does, and each filler is caught in its sentence as its pin lands on the line, the way the
 * first page of the app does it (components/press/Pitch.tsx). It is one thing on two screens,
 * so it is one part, and nobody sees it wiped and written again.
 *
 * It takes the room there is, and is cut between two lines and never through one.
 */

import { useLayoutEffect, useMemo, useRef } from "react";
import { still } from "@/components/press/still";
import { Skeleton } from "@/components/ui/Skeleton";
import type { FillerHit, Word } from "@/lib/metrics";
import { transcriptPieces } from "@/lib/transcript-words";
import { curly } from "@/lib/typeset";

export interface Spoken { transcript: string; words?: Word[] | null; fillers: FillerHit[] }

/** from one line to the next, and how long each takes to stand */
const LINE_MS = 80;
const STANDS_MS = 220;

export function TheirWords({ said, coming = false, caught = 0, pass = null }: {
  said: Spoken | null;
  /** they are still being written down: rows of dots, as long as lines of theirs will be */
  coming?: boolean;
  /** how many of the fillers he has got to */
  caught?: number;
  /** he is going through it: how long he takes, and how long they talked */
  pass?: { ms: number; seconds: number } | null;
}) {
  const pieces = useMemo(() => (said ? transcriptPieces(said.transcript.trim(), said.words, said.fillers) : []), [said]);
  const box = useRef<HTMLDivElement>(null);
  const [ms, seconds] = [pass?.ms, pass?.seconds];
  /* The line he is on is kept in the middle of what can be seen, from the first to the last. How much that is is known once whoever has it has made room for him (components/result/use-room.ts), so it is asked again when it changes, and he goes on from where he was. */
  useLayoutEffect(() => {
    const [el, text] = [box.current, box.current?.querySelector("p")];
    if (!ms || !seconds || !el || !text) return;
    const t0 = performance.now();
    let go: Animation | undefined;
    const through = () => {
      const line = parseFloat(getComputedStyle(text).lineHeight), shown = Math.floor(el.clientHeight / line) * line, over = text.offsetHeight - shown;
      go?.cancel();
      if (over <= 0 || shown <= 0) return;
      const up = (y: number) => ({ transform: `translateY(${-Math.min(over, Math.max(0, y))}px)` });
      const by = Array.from(text.children, (word, i) => ({ word: word as HTMLElement, piece: pieces[i] })).flatMap(({ word, piece }) => (piece?.kind === "word" && piece.start !== null && piece.start < seconds ? [{ offset: piece.start / seconds, ...up(word.offsetTop - text.offsetTop - (shown - line) / 2) }] : []));
      go = text.animate([{ offset: 0, ...up(0) }, ...by, { offset: 1, ...up(over) }], { duration: ms, fill: "both" });
      go.currentTime = performance.now() - t0;
    };
    through();
    let tall = el.clientHeight;
    const watch = new ResizeObserver(() => { if (el.clientHeight !== tall) { tall = el.clientHeight; through(); } });
    watch.observe(el);
    return () => { watch.disconnect(); go?.cancel(); };
  }, [pieces, ms, seconds]);

  /* They have just come. Each line stands up in the place of its dots, from as low as a dot, as a bar does. */
  const here = pieces.length > 0;
  const was = useRef(coming && !here);
  useLayoutEffect(() => {
    const waited = was.current;
    was.current = coming && !here;
    const [el, text] = [box.current, box.current?.querySelector("p")];
    if (!here || !waited || !el || !text || still()) return;
    const rows = lines(text);
    const tall = parseFloat(getComputedStyle(text).lineHeight) || 1;
    const many = Math.floor(text.offsetHeight / tall);
    const over = document.createElement("div");
    over.className = "words-stand";
    over.setAttribute("aria-hidden", "true");
    over.append(...rows.slice(0, many).map((say, i) => {
      const row = document.createElement("span"), dots = document.createElement("i"), words = document.createElement("b");
      words.textContent = say;
      dots.className = "skeleton";
      dots.style.width = `${ROWS[i % ROWS.length]}%`;
      dots.style.setProperty("--skeleton-wait", "0ms");
      row.append(dots, words);
      const at = { delay: i * LINE_MS, fill: "both" as const };
      dots.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 60, ...at });
      words.animate([{ transform: "scaleY(0.14)", opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: "scaleY(1.06)", offset: 0.72 }, { transform: "none", opacity: 1 }], { duration: STANDS_MS, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", ...at });
      return row;
    }));
    el.append(over);
    text.style.visibility = "hidden";
    const end = () => { over.remove(); text.style.visibility = ""; };
    const id = window.setTimeout(end, many * LINE_MS + STANDS_MS);
    return () => { window.clearTimeout(id); end(); };
  }, [here, coming, pieces]);

  let k = 0;
  return (
    <div ref={box} className="wait-words" data-pass={pass ? "" : undefined} aria-hidden={pass ? true : undefined}>
      {here ? (
        <p>
          {pass ? null : <span className="sr-only">You said: </span>}
          {pieces.map((p, i) => (p.kind === "word" && p.mark === "filler" ? <span key={i} className="catch" data-caught={k++ < caught ? "" : undefined}>{curly(p.text)}</span> : <span key={i}>{curly(p.text)}</span>))}
        </p>
      ) : coming ? <Skeleton type="wait-row" lines={ROWS.map((w) => `${w}%`)} className="wait-dots" /> : null}
    </div>
  );
}
/** a ragged right edge, as a paragraph has */
const ROWS = [94, 86, 97, 78, 91, 54, 88, 95, 70, 92, 84, 97, 62, 90, 81, 95, 73, 88];

/** The words of a paragraph as the lines they stand on. */
function lines(text: HTMLElement): string[] {
  const out: string[] = [];
  let top = -Infinity;
  for (const el of text.children) {
    if (!(el instanceof HTMLElement) || el.classList.contains("sr-only")) continue;
    if (el.offsetTop > top + 4) { out.push(""); top = el.offsetTop; }
    out[out.length - 1] += el.textContent ?? "";
  }
  return out;
}
