"use client";

import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { StreamPlan } from "@/lib/text-stream";

/**
 * The chunks landed so far, each popping in as it lands. Each word is its
 * own box, so a chunk of two ("hear you,") pops in together but wraps
 * between its words exactly as the plain line does: the whole line, set
 * invisibly, holds the bubble's room, and a chunk that would not break
 * where the line breaks wrapped a line further, past that room and, on
 * a 320 screen, over Next.
 */
function Chunks({ plan, shown }: { plan: StreamPlan; shown: number }) {
  return (
    <>
      {plan.chunks.slice(0, shown).map((c, i) => (
        <span key={i}>
          {c.text
            .trim()
            .split(/\s+/)
            .map((w, j) => (
              <Fragment key={j}>
                {(i > 0 || j > 0) && " "}
                <span className="room-chunk">{w}</span>
              </Fragment>
            ))}
        </span>
      ))}
    </>
  );
}

/**
 * A box that grows to its words, a line at a time: the words are laid
 * out at the box's width (which the whole line has already set), and its
 * height follows them on a short curve, so a line wrapping grows the
 * bubble smoothly and nothing already there moves.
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
 * It streams the way an AI chat does: the bubble opens at the width the
 * whole line will take (a hidden copy of the line sets it, so it never
 * slides or reflows while the words land), the words arrive a chunk at a
 * time, and the bubble grows a line at a time upward as they wrap.
 *
 * Where it stands is CSS, from the art's two lengths: a bubble wider than
 * the room right of the anchor slides back left over his head by the
 * difference, its tail sliding the other way along its foot so it stays
 * on the anchor (`.room-bubble`). The art glides the anchor between his
 * poses and the slide glides with it. Its own width is measured once,
 * here, because it is the one length the CSS cannot know.
 */
export function HisBubble({ line }: { line: Line }) {
  const bubble = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = bubble.current;
    if (!b) return;
    const measure = () => b.style.setProperty("--room-bubble-w", `${b.offsetWidth}px`);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="room-bubble-shell" aria-hidden>
      <div ref={bubble} className="room-bubble" data-room-line={line.key}>
        <p className="room-bubble-ghost">{line.plan.text}</p>
        <Grow>
          <p className="room-bubble-text">
            <Chunks plan={line.plan} shown={line.shown} />
          </p>
        </Grow>
      </div>
    </div>
  );
}
