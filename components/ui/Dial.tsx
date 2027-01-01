"use client";

import type { CSSProperties, ReactNode } from "react";

/**
 * The dial: a score out of 1000 as an instrument (DESIGN.md, section 5).
 *
 * A sweep of ticks over 270 degrees, open at the foot. Ticks up to the score
 * are lit in the page's own ink, never orange: a score is read, not pressed.
 * Their best is one gold tick, their usual one dot outside the sweep. What
 * stands in the middle is the caller's: the number, and the words that say
 * what it is.
 *
 * `size` is how wide it is drawn. Small ones have fewer, thicker ticks, so
 * one at 56 still reads as a dial and not as a smudge.
 */
const SWEEP = 270;
const at = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return [100 + r * Math.sin(a), 100 - r * Math.cos(a)] as const;
};
const fix = (n: number) => Math.round(n * 100) / 100;

export function Dial({ value, max = 1000, usual, best, size = 200, arrives = false, label, children }: {
  /** the score, or null where there is none yet: then no tick is lit */
  value: number | null;
  max?: number;
  usual?: number | null;
  best?: number | null;
  size?: number;
  /** the ticks light one after another, once */
  arrives?: boolean;
  /** what a screen reader is told it is */
  label?: string;
  children?: ReactNode;
}) {
  const n = size >= 160 ? 54 : size >= 96 ? 40 : 24;
  const [inner, outer, width] = size >= 160 ? [74, 90, 3] : size >= 96 ? [70, 90, 4.4] : [62, 90, 7.5];
  const share = (v: number) => Math.max(0, Math.min(1, v / max));
  const lit = value === null ? 0 : Math.round(share(value) * n);
  const bestAt = best === null || best === undefined ? -1 : Math.min(n - 1, Math.max(0, Math.round(share(best) * n) - 1));
  const deg = (i: number) => -SWEEP / 2 + (i * SWEEP) / (n - 1);
  const dot = usual === null || usual === undefined ? null : at(-SWEEP / 2 + share(usual) * SWEEP, 97);
  return (
    <span className="dial" style={{ "--size": `${size}px` } as CSSProperties} data-arrives={arrives ? "" : undefined} role={label ? "img" : undefined} aria-label={label}>
      <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
        {Array.from({ length: n }, (_, i) => {
          const [x1, y1] = at(deg(i), inner);
          const [x2, y2] = at(deg(i), i === bestAt ? outer + 4 : outer);
          return <line key={i} className="dial-tick" data-on={i < lit ? "" : undefined} data-best={i === bestAt ? "" : undefined} style={i < lit ? ({ "--i": i } as CSSProperties) : undefined} x1={fix(x1)} y1={fix(y1)} x2={fix(x2)} y2={fix(y2)} strokeWidth={width} />;
        })}
        {dot ? <circle className="dial-usual" cx={fix(dot[0])} cy={fix(dot[1])} r={size >= 160 ? 2.6 : 3.4} /> : null}
      </svg>
      {children ? <span className="dial-in">{children}</span> : null}
    </span>
  );
}
