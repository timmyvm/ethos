"use client";

import type { CSSProperties, ReactNode } from "react";
import { Line } from "./Line";

/** What stands under one end of the line: its number, and when it was: "9.3 on day 1". */
export interface End { n: string | null; at: string }

/**
 * A number and every one there has been before it, in a booth, laid out as the top of the Log is
 * (components/log/LogTop.tsx): the skill's sheet on You, and Since day one. At the left the number,
 * in the skill's own ink, and what it is a number of; at the right how far it has come since day 1,
 * in green, and only where it has come the right way; and under them the line of all of them, a bar
 * a recording on a floor, with what the first was and what the last is written under its two ends.
 * So nobody is ever left to work out whether a tall bar is a good one: the bars agree with the
 * number (lib/trait-sheet.ts `barsOf`), and both ends say which number they are.
 *
 * The last bar is the number, and is in its ink; the ones before it are in the skill's own colour. A
 * dot with nothing after it is one nobody has made yet, and a dot in the skill's colour is a
 * recording that had none at all. How big the number is and how tall the line are the page's
 * (`--fig`, `--plot`, app/look/lessons.css).
 */
export function SoFar({ hue, figure, of, gain, since, bars, to = bars?.length ?? 0, slots, dot = "min(8px, 2.2vw)", ends, label, said, style }: {
  /** the skill's, or null for what has no colour of its own: a score, one of the coach's four */
  hue: string | null;
  figure: ReactNode;
  /** what it is a number of */
  of: ReactNode;
  /** "−6.5", and the same as a sentence for somebody who hears it. Neither, where it is no better. */
  gain?: string | null;
  since?: string | null;
  /** how tall each is, the oldest first, or null while they are read */
  bars: readonly number[] | null;
  /** how many of them have stood up */
  to?: number;
  /** how many places the line has: past the last of them it is dots */
  slots: number;
  dot?: string;
  /** null until they are known, and their place is kept */
  ends: readonly End[] | null;
  /** all of the line in words */
  label?: string;
  /** all of it in one sentence: then that is what is heard, and nothing else of it is */
  said?: string;
  style?: CSSProperties;
}) {
  const n = bars?.length ?? 0;
  const inks = hue ? { "--hue-ink": `var(--${hue}-ink)`, "--before": `var(--dot-${hue})` } : { "--hue-ink": "var(--ink)", "--before": "var(--ink-3)" };
  return (
    <div className="so-far booth" data-dark="" style={{ ...inks, ...style } as CSSProperties}>
      {said ? <p className="sr-only">{said}</p> : null}
      <div className="so-far-top" aria-hidden={said ? true : undefined}>
        <b className="fig">{figure}</b>
        {gain ? <b className="fig" data-gain="" aria-hidden="true">{gain}</b> : null}
        <span className="cap">{of}</span>
        {gain ? <span className="cap" data-gain="" aria-hidden="true">since day{"\u00a0"}1</span> : null}
        {gain && since ? <span className="sr-only">{since}</span> : null}
      </div>
      <div className="so-far-plot">
        <Line stands bars={bars ?? []} to={Math.min(to, n)} height="100%" slots={slots} dot={dot} tone="var(--before)" hues={n ? new Map([[n - 1, "var(--hue-ink)"]]) : undefined} label={label} />
      </div>
      <p className="so-far-ends cap" aria-hidden="true" style={{ "--last": Math.max(0, n - 1), "--slots": Math.max(1, slots - 1), "--dot": dot } as CSSProperties}>
        {ends ? ends.map((e, i) => <span key={i}>{e.n ? <><b>{e.n}</b> </> : null}{e.at}</span>) : "\u00a0"}
      </p>
    </div>
  );
}
