"use client";

/**
 * "An easy one first, or a real one?": the two of them as big as the page allows, each
 * with its time, that much of the line in dots, what it is about, and what it asks of you.
 * The line on one is the line they are about to stand up: on the one they pick it is what
 * rolls into the recorder's (components/press/carry.ts `.walk-line`).
 *
 * What there is to know before anybody talks stands under them from the first frame.
 */

import type { ReactNode } from "react";
import { SLOTS } from "@/components/press/sentence";
import type { StartId } from "@/lib/answers";
import { clock } from "@/lib/glance";
import { useRovingRadio } from "@/lib/use-roving-radio";
import type { startsFor } from "@/lib/welcome-steps";

const BOTH = ["easy", "real"] as const;
/** a whole minute is the whole width of one */
const WHOLE = 60;

export function Posters({ label, starts, his, picked, onPick, children }: { label: string; starts: ReturnType<typeof startsFor>; /** the one he would pick, and he says so */ his: StartId; picked: StartId | null; onPick: (start: StartId) => void; children: ReactNode }) {
  const { getItemProps } = useRovingRadio({ values: [...BOTH], value: picked, onChange: (v) => onPick(v as StartId) });
  return (
    <div className="posters">
      <div role="radiogroup" aria-label={label} className="posters-two">
        {BOTH.map((s, i) => {
          const { seconds, label: topic, note } = starts[s];
          return (
            <button key={s} type="button" role="radio" aria-checked={picked === s} {...getItemProps(i)} className="choice poster" onClick={() => onPick(s)}>
              <span className="poster-time">{clock(seconds)}{his === s ? <span className="aside" data-his="">my pick</span> : null}</span>
              <span className={`poster-line ${picked === s ? "walk-line" : ""}`} aria-hidden="true" style={{ width: `${(seconds / WHOLE) * 100}%` }}>{Array.from({ length: Math.round((SLOTS * seconds) / WHOLE) }, (_, d) => <i key={d} />)}</span>
              <span className="poster-topic">{topic}</span>
              <small>{note}</small>
            </button>
          );
        })}
      </div>
      <div className="posters-note">{children}</div>
    </div>
  );
}
