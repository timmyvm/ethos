import type { CSSProperties } from "react";
import { Line } from "@/components/press/Line";
import { lineSaid, type LogLine } from "@/lib/log";

const css = (o: Record<string, string | number>) => o as CSSProperties;

/**
 * The top of the Log: their Ethos number, and under it the line of it all, a bar
 * a recording, each as tall as its number and the best of them in gold. It is the
 * same object as one recording's own line (components/press/Line.tsx), so it has
 * no axes and no legend, but these stand on a floor: it is a climb and not a voice.
 * The dots after the last bar are the ones to come. Once there are more than it has
 * places for, a bar is a few of them, and it is still the whole way from day 1.
 *
 * The two ends say their numbers, and so does the best one, over its bar. One bar
 * says nothing: its number is the one over it. How far up is said in words, and only
 * when it is up (lib/home.ts headOf, as on Today).
 *
 * With no `line` it is still being read: a row of dots with nobody on it yet, and
 * the bars stand up out of those same dots when it is there. One that lands while
 * they look at it stands up in its place.
 */
export function LogTop({ line, up = 0 }: { line: LogLine | null; up?: number }) {
  const n = line?.bars.length ?? 0;
  /* a best that is also an end is said once, at that end, in gold */
  const over = line && line.best !== null && line.best > 0 && line.best < n - 1 ? line.best : null;
  const gold = (i: number) => (line?.best === i ? "" : undefined);
  return (
    <section aria-label={line ? "Your Ethos number" : undefined} aria-hidden={line ? undefined : true} data-look="log-top" className="log-top">
      {line ? (
        <p>
          <span className="huge text-go">{line.last}</span>
          <span className="log-said">Your Ethos number, {up > 0 ? <><b>up {up}</b> since your first</> : "out of 1000"}</span>
        </p>
      ) : (
        <p>
          <span className="log-ghost-number"><i className="skeleton" /></span>
          <span className="log-said log-ghost-said"><i className="skeleton" /></span>
        </p>
      )}
      <div className="log-line" role={line ? "img" : undefined} aria-label={line ? lineSaid(line) : undefined}>
        <Line stands bars={line?.bars ?? []} to={n} best={line?.best} height="var(--log-tall)" />
        {line && over !== null ? <b className="log-best" style={css({ "--at": over, "--h": line.bars[over] })}>{line.top}</b> : null}
        {/* as wide as the bars are, so each number stands under its own; a few of them make room for two */}
        <p className="log-ends" style={css({ "--last": Math.max(0, n - 1) })}>
          <b data-best={gold(0)}>{line && n > 1 ? line.first : "\u00a0"}</b>
          {line && line.of > n ? <span>Day 1 to today</span> : null}
          {line && n > 1 ? <b data-best={gold(n - 1)}>{line.last}</b> : null}
        </p>
      </div>
    </section>
  );
}
