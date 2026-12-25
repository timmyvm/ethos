"use client";

/**
 * Every number behind a recording, as rows that fold: a name, what was counted, and one word
 * for how it went. Pressed, a row opens under itself and says what that comes to, why, and what
 * to do about it, and the one that was open closes. So the page is as long as its names, and
 * what somebody wants to know is one press away.
 *
 * The counts stand under each other and so do the words, whatever is in the other column.
 */

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { Disclosure } from "@/components/ui/Disclosure";
import { BAND_INK, BAND_WORD, type Band } from "@/lib/dimension-rows";
import type { FoldedRow } from "@/lib/numbers";
import type { Ink } from "@/lib/score-view";
import { curly } from "@/lib/typeset";
import { INK } from "./ink";

export interface Folds {
  key: string;
  name: string;
  count?: string | null;
  ink?: Ink;
  band?: Band | null;
  /** what it says once it is open */
  inside: ReactNode;
}

export function FoldRows({ rows }: { rows: readonly Folds[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return <div className="num-rows">{rows.map((r) => <One key={r.key} row={r} open={open === r.key} onOpen={() => setOpen((was) => (was === r.key ? null : r.key))} />)}</div>;
}

function One({ row, open, onOpen }: { row: Folds; open: boolean; onOpen: () => void }) {
  const id = useId();
  const { name, count = null, ink = "ink", band = null } = row;
  return (
    <section data-row={row.key} data-band={band ?? undefined}>
      <button type="button" className="go-row num-fold" aria-expanded={open} aria-controls={id} onClick={onOpen}>
        <span data-row-name="">{name}</span>
        {count === null ? null : <b style={{ "--num": INK[ink] } as CSSProperties}>{count}</b>}
        {band ? <span data-band-word="" style={{ color: BAND_INK[band] }}>{BAND_WORD[band]}</span> : null}
        <Disclosure open={open} />
      </button>
      <div id={id} className="folds" data-open={open ? "" : undefined} inert={!open}><div><div className="num-inside">{row.inside}</div></div></div>
    </section>
  );
}

const end = (s: string) => (/[.!?…]["”’']?$/.test(s) ? s : `${s}.`);

/** What a row that was measured says inside: what it comes to, why, and what to do about it. */
export const measured = (r: FoldedRow): Folds => ({
  ...r,
  inside: (
    <>
      {r.score === null ? null : <b>{r.score} out of 100</b>}
      <p>{curly(end(r.why))}</p>
      {r.how ? <p data-how="">{curly(end(r.how))}</p> : null}
      {r.also ? <p>{curly(r.also)}</p> : null}
    </>
  ),
});
