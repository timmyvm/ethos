import type { CSSProperties } from "react";

/**
 * A number that rolls to the next one, a place at a time, like the wheels in a counter: under a
 * thumb on the Log's line there is another one every few hundredths of a second, so each wheel goes
 * from wherever it is and never starts again. What is not a figure (the point and the "s" of "5.0s")
 * is simply there or not.
 *
 * The figure that shows is the only one that is words: the rest of a wheel is drawn (app/globals.css),
 * so what is read off the page, by whoever reads it, is the number.
 *
 * It is set in Ethos Digits, as every figure that is held is (`.fig`): each of the ten on the widest
 * one's advance. So a wheel stands exactly where that figure stands in a pane, 662 here is the 662 on
 * Today, and no wheel's figure lies on the next one's. What is not a figure is Lexend's own, and as
 * wide as it is. A wheel goes to its place in the time it turns, which is a move the browser makes
 * without laying the page out again.
 */
const FIGURES = "0123456789";
/** One advance for all ten (scripts/build-digits.py: the nought's, at this weight). */
const FIGURE = 0.705;
const OTHER: Record<string, number> = { ".": 0.27, ":": 0.27, s: 0.502, " ": 0.24, o: 0.652, f: 0.393 };
const wide = (ch: string) => (FIGURES.includes(ch) ? FIGURE : OTHER[ch] ?? 0.6);
/** As many wheels as the longest there is ("4 of 5"), so one that is not needed is only shut. */
const WHEELS = 6;
/** A held figure stands this much nearer the next (`.fig`). */
const NEAR = -0.005;
const c3 = (n: number) => Math.round(n * 1000) / 1000;

export function Roll({ text, ms = 90 }: { text: string; /** how long it takes to get to the next one */ ms?: number }) {
  const said = [...text], many = Math.max(WHEELS, said.length);
  let along = 0;
  return (
    <span className="log-wheels" style={{ "--ms": `${ms}ms`, width: `${c3(said.reduce((n, ch) => n + wide(ch) + NEAR, 0))}em` } as CSSProperties}>
      {Array.from({ length: many }, (_, i) => {
        /* counted from the right, so the last figure is always the same wheel */
        const ch = said[said.length - (many - i)];
        const at = ch === undefined ? -1 : FIGURES.indexOf(ch);
        const x = along + ((ch === undefined ? 0 : wide(ch)) - 1) / 2;
        if (ch !== undefined) along += wide(ch) + NEAR;
        return (
          <span key={many - i} className="log-wheel" data-shut={ch === undefined ? "" : undefined} style={{ transform: `translateX(${c3(x)}em)` }}>
            <span className="log-turns" data-off={at < 0 ? "" : undefined} style={at < 0 ? undefined : { transform: `translateY(${-10 * at}%)` }}>{[...FIGURES].map((d) => <i key={d} data-d={d}>{d === ch ? d : null}</i>)}</span>
            {ch !== undefined && at < 0 ? <b>{ch}</b> : null}
          </span>
        );
      })}
    </span>
  );
}
