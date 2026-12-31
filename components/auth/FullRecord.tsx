"use client";

import { useMemo } from "react";
import type { TraitId } from "@/content/traits";
import { CUT } from "@/lib/groove";
import { PER_RECORD, R, lay, line, marks, swing } from "@/lib/record";
import { aRecord } from "@/lib/welcome-record";

/**
 * A full record as a picture: forty five grooves in the five skills' colours, each broken where
 * somebody paused and marked white at each um. It is what a record looks like, and a promise about
 * nobody (lib/welcome-record.ts): the first run shows it for what a minute a day comes to, and a
 * page about an account shows it for the recordings that are theirs once they are in. Its label
 * is whoever draws it's own, and it lies in a booth wherever it is, so its vinyl is a step under
 * the booth's own ink. `skill` is the one its first nine grooves are cut in.
 */
export function FullRecord({ skill = "fillers" }: { skill?: TraitId }) {
  const cut = useMemo(() => aRecord(skill), [skill]);
  const places = lay(PER_RECORD).at;
  return (
    <svg viewBox={`${200 - R.vinyl} ${200 - R.vinyl} ${R.vinyl * 2} ${R.vinyl * 2}`} aria-hidden="true" fill="none">
      <circle cx="200" cy="200" r={R.vinyl} fill="#141211" />
      {cut.map((g, i) => {
        const { r, wide } = places[i], { at } = swing(r);
        return <g key={i}><path d={line(g, r, at)} stroke={CUT[g.hue]} strokeWidth={wide} /><path d={marks(g, r, at)} stroke="#fff" strokeWidth="1.9" /></g>;
      })}
    </svg>
  );
}
