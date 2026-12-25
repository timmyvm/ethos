"use client";

import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { StreamPlan } from "@/lib/text-stream";

const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean);

/**
 * The words landed so far. A chunk of two ("hear you,") pops in together, and each
 * word is a box of its own. The line turns where the whole of it does (`turns`, the
 * words that begin a new line), and never by itself: half a sentence would have been
 * set another way, and every word that came would have moved the ones before it.
 */
function Landed({ plan, shown, turns }: { plan: StreamPlan; shown: number; turns: ReadonlySet<number> }) {
  let at = 0;
  return (
    <>
      {plan.chunks.slice(0, shown).map((c, i) => (
        <span key={i}>
          {wordsOf(c.text).map((w) => {
            const n = at++;
            return (
              <Fragment key={n}>
                {n > 0 ? " " : ""}{turns.has(n) ? <br /> : null}
                <span className="room-chunk">{w}</span>
              </Fragment>
            );
          })}
        </span>
      ))}
    </>
  );
}

/**
 * A box that grows to its words, a line at a time: its height follows them on a
 * short curve, so a line turning grows the bubble smoothly and nothing already
 * there moves.
 */
function Grow({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="room-grow" style={height === null ? undefined : { height }}>
      <div ref={inner}>{children}</div>
    </div>
  );
}

/** A line of his, and how much of it has landed. */
export type Line = { key: number; plan: StreamPlan; shown: number };

/**
 * His speech: a white bubble the art places over his head. Seen, not
 * read (the live region reads it). It is his and not Demos's, so it is a
 * white one in the light and in the dark: it is always dusk in there.
 *
 * It streams the way an AI chat does: the words arrive a chunk at a time, and the
 * bubble grows a line at a time upward as they turn. Before any of that the whole line
 * is set once, out of sight, with lines of a length so that no word is left alone on one.
 * Where it turns there is where it turns, and its longest line is how wide the bubble is
 * from the start: 240 at the most, and never wider than its words.
 *
 * Where it stands is CSS, from the art's two lengths: a bubble wider than
 * the room right of the anchor slides back left over his head by the
 * difference, its tail sliding the other way along its foot so it stays
 * on the anchor (`.room-bubble`). The art glides the anchor between his
 * poses and the slide glides with it.
 */
export function HisBubble({ line }: { line: Line }) {
  const bubble = useRef<HTMLDivElement>(null);
  const whole = useRef<HTMLParagraphElement>(null);
  const [turns, setTurns] = useState<ReadonlySet<number>>(new Set());
  const { text } = line.plan;
  useLayoutEffect(() => {
    const b = bubble.current, p = whole.current;
    if (!b || !p) return;
    let gone = false;
    const fit = () => {
      if (gone) return;
      b.style.width = "";
      /* where it is laid out and never where it is on the screen: it is still growing out of him */
      const words = [...p.children] as HTMLElement[];
      const left = Math.min(...words.map((w) => w.offsetLeft)), right = Math.max(...words.map((w) => w.offsetLeft + w.offsetWidth));
      setTurns(new Set(words.flatMap((w, i) => (i > 0 && w.offsetTop > words[i - 1].offsetTop ? [i] : []))));
      b.style.width = `${Math.ceil(right - left + 2 * parseFloat(getComputedStyle(p).paddingLeft)) + 1}px`;
      b.style.setProperty("--room-bubble-w", `${b.offsetWidth}px`);
    };
    fit();
    /* set in the wrong face, on the first open of all */
    if (document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(fit);
    return () => { gone = true; };
  }, [text]);
  return (
    <div className="room-bubble-shell" aria-hidden>
      <div ref={bubble} className="room-bubble" data-room-line={line.key}>
        <p ref={whole} className="room-bubble-ghost">{wordsOf(text).map((w, i) => <Fragment key={i}>{i ? " " : ""}<span>{w}</span></Fragment>)}</p>
        <Grow>
          <p className="room-bubble-text">
            <Landed plan={line.plan} shown={line.shown} turns={turns} />
          </p>
        </Grow>
      </div>
    </div>
  );
}
