"use client";

/**
 * The line. A row of dots is a minute nobody has spoken yet; as somebody talks,
 * each dot stands up into a bar as tall as they were loud, and where they went
 * quiet it stays a dot.
 *
 * It is one object everywhere: how far through the introduction you are, the
 * minute on the recorder, the recording on the score, what you would leave
 * behind on the way out. So nothing in Ethos needs a progress bar that could
 * belong to anybody else.
 */

import { forwardRef, useEffect, useRef, type CSSProperties } from "react";

export const SLOTS = 48;

/** A sentence, for a line that is not a recording: phrases with a breath between them. */
export const SENTENCE: readonly number[] = Array.from({ length: SLOTS }, (_, i) => ([10, 11, 21, 22, 23, 34, 35, 43].includes(i) ? 0 : 0.26 + 0.44 * Math.abs(Math.sin(i * 1.7)) + 0.3 * Math.abs(Math.sin(i * 0.63 + 1))));

export const Line = forwardRef<HTMLDivElement, {
  /** how loud each slot was, 0 to 1 */
  bars?: readonly number[];
  /** how many of them have been spoken */
  to?: number;
  /** which slots are ums. They turn pink; with `counted` each wears its number. */
  ums?: readonly number[];
  counted?: boolean;
  height?: number | string;
  /** the width of a bar, and so the size of a dot */
  dot?: number;
  /** a token or a colour for what has been spoken */
  tone?: string;
  /** a mic is open: the bars keep up with it, and are written straight to the page by whoever holds the ref */
  live?: boolean;
  label?: string;
  progress?: number;
  className?: string;
  style?: CSSProperties;
}>(function Line({ bars = SENTENCE, to = SLOTS, ums = [], counted = false, height = 92, dot = 5, tone, live = false, label, progress, className = "", style }, ref) {
  /* What is new stands up one after another, from where the line had got to. */
  const was = useRef(to);
  const from = was.current;
  useEffect(() => { was.current = to; }, [to]);
  const told = progress !== undefined
    ? { role: "progressbar", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(progress * 100) }
    : label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <div ref={ref} className={`line ${className}`} data-live={live ? "" : undefined} {...told} style={{ height, "--dot": `${dot}px`, ...(tone ? { "--bar": tone } : null), ...style } as CSSProperties}>
      {Array.from({ length: SLOTS }, (_, i) => {
        const k = ums.indexOf(i);
        return <i key={i} data-up={i < to ? "" : undefined} data-um={k < 0 ? undefined : ""} style={{ "--h": Math.round((bars[i] ?? 0) * 1000) / 1000, "--k": Math.max(0, i - from) } as CSSProperties}>{k >= 0 && counted && i < to ? <b>{k + 1}</b> : null}</i>;
      })}
    </div>
  );
});
