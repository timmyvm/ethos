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
 * Lexend's figures are not all as wide as each other, and set as if they were a 1 stands in a hole.
 * So a wheel stands as far along as the ones before it are wide, and goes there in the time it turns.
 * Both are moves the browser makes without laying the page out again.
 */
const WIDE: Record<string, number> = { "0": 0.705, "1": 0.589, "2": 0.548, "3": 0.619, "4": 0.681, "5": 0.609, "6": 0.589, "7": 0.558, "8": 0.607, "9": 0.588, ".": 0.27, ":": 0.27, s: 0.502, " ": 0.24, o: 0.652, f: 0.393 };
const FIGURES = "0123456789";
/** As many wheels as the longest there is ("4 of 5"), so one that is not needed is only shut. */
const WHEELS = 6;
/** The letters of heavy Lexend stand this much nearer each other. */
const NEAR = -0.005;
const c3 = (n: number) => Math.round(n * 1000) / 1000;

export function Roll({ text, ms = 90 }: { text: string; /** how long it takes to get to the next one */ ms?: number }) {
  const said = [...text], many = Math.max(WHEELS, said.length);
  let along = 0;
  return (
    <span className="log-wheels" style={{ "--ms": `${ms}ms`, width: `${c3(said.reduce((n, ch) => n + (WIDE[ch] ?? 0.6) + NEAR, 0))}em` } as CSSProperties}>
      {Array.from({ length: many }, (_, i) => {
        /* counted from the right, so the last figure is always the same wheel */
        const ch = said[said.length - (many - i)];
        const at = ch === undefined ? -1 : FIGURES.indexOf(ch);
        const x = along + ((ch === undefined ? 0 : WIDE[ch] ?? 0.6) - 1) / 2;
        if (ch !== undefined) along += (WIDE[ch] ?? 0.6) + NEAR;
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
