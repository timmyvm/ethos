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
 *
 * A bar that is a moment of a voice goes up and down from the middle, as a voice
 * does. A bar that is a whole recording `stands` on a floor, a bar a recording: how
 * far somebody has come is something they climb, and it must not look like a voice
 * note waiting to be played.
 */

import { forwardRef, useEffect, useRef, type CSSProperties } from "react";
import { SENTENCE, SLOTS } from "./sentence";

export { SENTENCE, SLOTS };

export const Line = forwardRef<HTMLDivElement, {
  /** how loud each slot was, 0 to 1 */
  bars?: readonly number[];
  /** how many of them have been spoken */
  to?: number;
  /** which slots are ums. They turn pink; with `counted` each wears its number, or only the slots in it, each so many px to one side, where two would stand on each other. */
  ums?: readonly number[];
  counted?: boolean | ReadonlyMap<number, number>;
  /** from this far along, 0 to 1, he stands on it: a number there hangs under its bar */
  hang?: number;
  height?: number | string;
  /** the width of a bar, and so the size of a dot */
  dot?: number | string;
  /** fewer places across, where it stands beside words: a row on You */
  slots?: number;
  /** a token or a colour for what has been spoken */
  tone?: string;
  /** a mic is open: the bars keep up with it, and are written straight to the page by whoever holds the ref */
  live?: boolean;
  /** a bar is a recording, not a moment of one: they stand on a floor (the Log, You, Since day one) */
  stands?: boolean;
  /** from this far along, 0 to 1, the dots nobody has said yet are where to finish (Interview's last half minute) */
  mark?: number;
  /** the slot that is the best of them, in gold (the Log's line, a bar a recording) */
  best?: number | null;
  /** how many of them, from the first, are the minute that was asked for and reached: gold, and what came after it is not */
  gold?: number;
  /** slots with a colour of their own, whether they are a dot or a bar: a quiet worth looking at, where the better words were said */
  hues?: ReadonlyMap<number, string>;
  label?: string;
  progress?: number;
  className?: string;
  style?: CSSProperties;
}>(function Line({ bars = SENTENCE, to = SLOTS, ums = [], counted = false, hang, height = 92, dot = 5, slots = SLOTS, tone, live = false, stands = false, mark, best, gold = 0, hues, label, progress, className = "", style }, ref) {
  /* What is new stands up one after another, from where the line had got to. */
  const was = useRef(to);
  const from = was.current;
  useEffect(() => { was.current = to; }, [to]);
  const told = progress !== undefined
    ? { role: "progressbar", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(progress * 100) }
    : label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <div ref={ref} className={`line ${className}`} data-live={live ? "" : undefined} data-stands={stands ? "" : undefined} {...told} style={{ height, "--dot": typeof dot === "number" ? `${dot}px` : dot, ...(hang === undefined ? null : { "--tall": typeof height === "number" ? `${height}px` : height }), ...(tone ? { "--bar": tone } : null), ...style } as CSSProperties}>
      {Array.from({ length: slots }, (_, i) => {
        const k = ums.indexOf(i);
        return <i key={i} data-up={i < to ? "" : undefined} data-um={k < 0 ? undefined : ""} data-mark={mark !== undefined && i >= Math.round(mark * slots) ? "" : undefined} data-best={best === i ? "" : undefined} data-got={i < gold && i < to && k < 0 ? "" : undefined} style={{ "--h": Math.round((bars[i] ?? 0) * 1000) / 1000, "--k": Math.max(0, i - from), background: i < to ? hues?.get(i) : undefined } as CSSProperties}>{k >= 0 && i < to && (typeof counted === "boolean" ? counted : counted.has(i)) ? <b data-under={hang !== undefined && i >= hang * slots ? "" : undefined} style={typeof counted === "boolean" || !counted.get(i) ? undefined : { translate: `${counted.get(i)}px` }}>{k + 1}</b> : null}</i>;
      })}
    </div>
  );
});
