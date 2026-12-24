"use client";

import { Fragment, type ReactNode } from "react";
import { Said } from "@/components/rep/Minute";
import { cueClock, cueTitle, warmupPieces, warmupSentence, type Cue } from "@/lib/carried-cue";

/**
 * Yesterday's word, tried once before Record (#477): where the clock is, on the
 * day's first recording. The topic's own line has the number and what to do
 * instead; this is one sentence to say it with, their own where there was one,
 * and where the pause goes it has the line's dots. Nothing is recorded, scored or
 * sent, Record works from the first frame, and Skip puts the clock back.
 */
export function Warmup({ cue, onSkip }: { cue: Cue; onSkip: () => void }) {
  const at = cue.line?.at;
  return (
    <section data-warmup="" aria-label={cueTitle(cue)} className="flex min-w-0" style={{ flex: 1 }}>
      <Said title={<span data-warmup-line="">“{said(cue)}”</span>}>
        {typeof at === "number" ? <span className="warm-at">You at {cueClock(at)}. </span> : null}Say it twice, out loud.{" "}
        <button type="button" onClick={onSkip} className="text-link">Skip</button>
      </Said>
    </section>
  );
}

/** The sentence with its pause drawn. The pause is held to the word after it, so a line never ends on one. */
function said(cue: Cue): ReactNode[] {
  const pieces = warmupPieces(warmupSentence(cue));
  const out: ReactNode[] = [];
  pieces.forEach((p, i) => {
    if (p.kind === "words") {
      if (pieces[i - 1]?.kind !== "pause") out.push(<span key={i}>{p.text}</span>);
      return;
    }
    const next = pieces[i + 1];
    const [, head = "", rest = ""] = (next?.kind === "words" ? next.text : "").match(/^(\S*)(.*)$/s) ?? [];
    out.push(
      <Fragment key={i}>
        {i > 0 ? " " : ""}
        <span className="whitespace-nowrap"><span className="hush" role="img" aria-label="pause"><i /><i /><i /></span>{head ? ` ${head}` : ""}</span>
        {rest}
        {pieces[i + 2] ? " " : ""}
      </Fragment>,
    );
  });
  return out;
}
