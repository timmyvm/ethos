"use client";

/**
 * What made a score, as rows that fold: a name, what was counted, and a bar as long as what it brought
 * to the score, on a track as long as what it can bring ("72 of 100"). One scale for all nine of them,
 * so a bar is as long as its points whichever row it is in, and together they are the score. It was a
 * grey word a row, seven of them "Okay", and nobody could see where the 665 came from. Only the two
 * ends of how it went are words now; where there is no bar (nothing was scored, or the parts of an old
 * score do not add up to it) the word is all there is, and it says all three.
 *
 * Pressed, a row opens under itself and says what it is, what was heard, what to do about it and how
 * much of the score it was, and the one that was open closes. So the page is as long as its names, and
 * what somebody wants to know is one press away.
 *
 * The ones to work on are first (lib/numbers.ts). Each of the five that are counted has its number
 * in its own skill's colour, the same one it has everywhere, whether it went well or not, and so has
 * its bar; and what it opens to say is held in that skill's tint. The four the coach judges are ink.
 *
 * What is pressed stays under the finger while the one over it shuts, and what it opens to say is
 * all on the screen: the page goes up with it as it unfolds, as far as it has to.
 */

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Disclosure } from "@/components/ui/Disclosure";
import { BAND_WORD, type Band } from "@/lib/dimension-rows";
import { INDEX_WEIGHTS } from "@/lib/index-score";
import { SKILLS } from "@/lib/life";
import type { FoldedRow } from "@/lib/numbers";
import type { Ink } from "@/lib/score-view";
import { curly } from "@/lib/typeset";
import { INK } from "./ink";

export interface Folds {
  key: string;
  name: string;
  count?: string | null;
  /** it is a mark, and says what it is out of */
  mark?: boolean;
  ink?: Ink;
  band?: Band | null;
  /** how much of the score it brought, and how much it can: null where there is no score, or none that these add up to */
  share?: { got: number; of: number } | null;
  /** what it says once it is open */
  inside: ReactNode;
}

/** The most that any one of them can bring: that is a whole track. */
const MOST = Math.max(...Object.values(INDEX_WEIGHTS));

export function FoldRows({ rows }: { rows: readonly Folds[] }) {
  const [open, setOpen] = useState<string | null>(null);
  /* in a list that has bars every row is laid out as those are, also one that brought nothing to the score of its own (the boss's points) */
  const bars = rows.some((r) => r.share);
  /* "Work on this" is twice as wide as "Strong", and has its room only where a row says it */
  return <div className="num-rows" data-works={rows.some((r) => r.band === "work") ? "" : undefined}>{rows.map((r) => <One key={r.key} row={r} bars={bars} open={open === r.key} onOpen={() => setOpen((was) => (was === r.key ? null : r.key))} />)}</div>;
}

/** ms: one has shut and the other is open (app/globals.css, .folds) */
const UNFOLDS_MS = 280;
/** between the end of what it says and the edge of the screen */
const CLEAR_PX = 12;
/** the bar over a page one step in, which the row must not go under */
const BAR_PX = 104;

/** Holds a row that has just been pressed where it is, and lifts it as far as what it opens needs. It is over in the time that takes, or as soon as they touch the page themselves. */
function holds(row: HTMLElement): () => void {
  let box = row.parentElement;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  const page = box ?? document.scrollingElement ?? document.documentElement;
  const edges = () => {
    if (box) { const r = box.getBoundingClientRect(); return [r.top, r.bottom]; }
    const tabs = document.querySelector("nav.tabs")?.getBoundingClientRect();
    return [BAR_PX, tabs && tabs.top > window.innerHeight / 2 ? tabs.top : window.innerHeight];
  };
  const was = row.getBoundingClientRect().top, until = performance.now() + UNFOLDS_MS;
  let raf = 0;
  const done = () => { cancelAnimationFrame(raf); for (const e of ["pointerdown", "touchstart", "wheel"]) window.removeEventListener(e, done, true); };
  const step = () => {
    const [top, foot] = edges(), r = row.getBoundingClientRect();
    page.scrollTop += r.top - Math.max(top, Math.min(was, foot - CLEAR_PX - r.height));
    if (performance.now() < until) raf = requestAnimationFrame(step); else done();
  };
  raf = requestAnimationFrame(step);
  for (const e of ["pointerdown", "touchstart", "wheel"]) window.addEventListener(e, done, { capture: true, passive: true });
  return done;
}

function One({ row, bars, open, onOpen }: { row: Folds; bars: boolean; open: boolean; onOpen: () => void }) {
  const id = useId();
  const all = useRef<HTMLElement>(null);
  const letGo = useRef<(() => void) | null>(null);
  useEffect(() => () => letGo.current?.(), []);
  const { name, count = null, mark = false, ink = "ink", band = null, share = null } = row;
  return (
    <section ref={all} data-row={row.key} data-band={band ?? undefined}>
      <button type="button" className="go-row num-fold" data-shares={bars ? "" : undefined} aria-expanded={open} aria-controls={id} onClick={() => { if (!open && all.current) letGo.current = holds(all.current); onOpen(); }}>
        <span data-row-name="">{name}</span>
        {count === null ? null : <b style={{ "--num": INK[ink] } as CSSProperties}>{count}{mark ? <small><span aria-hidden="true">/</span><span className="sr-only"> out of </span>100</small> : null}</b>}
        {band && !(share && band === "okay") ? <span data-band-word="">{BAND_WORD[band]}</span> : null}
        {share ? <span className="num-share" style={{ "--got": share.got / MOST, "--can": share.of / MOST, "--bar": ink === "ink" ? "var(--ink)" : `var(--dot-${ink})` } as CSSProperties}><i aria-hidden="true" /><span><b>{share.got}</b> of {share.of}<span className="sr-only"> points</span></span></span> : null}
        <Disclosure open={open} />
      </button>
      <div id={id} className="folds" data-open={open ? "" : undefined} inert={!open}><div><div className="num-inside pane" data-hue={ink === "ink" ? undefined : ink}>{row.inside}</div></div></div>
    </section>
  );
}

const end = (s: string) => (/[.!?…]["”’']?$/.test(s) ? s : `${s}.`);

/** The five that are counted, each by its skill's own colour (lib/life.ts): a skill's number is in its colour whether it is a good one or not. */
const HUE = new Map<string, Ink>(SKILLS.map((k) => [k.id, k.hue]));

/** What a row that was measured says inside: what it is, what was heard, what to do about it, and how much of the score that was. One of the five counted skills has its own colour wherever something is said of how it went: where nothing is (one too short, or after words the support line came up for) it is plain ink. */
export const measured = (score: number | null) => (r: FoldedRow): Folds => ({
  ...r,
  /* what is judged is its mark and nothing else, and its share is that mark again: said once */
  count: r.mark && r.worth !== null ? null : r.count,
  share: r.worth === null ? null : { got: r.worth, of: INDEX_WEIGHTS[r.key] },
  ink: r.band ? (HUE.get(r.key) ?? r.ink) : r.ink,
  inside: (
    <>
      <b>{end(r.what)}</b>
      <p>{curly(end(r.why))}</p>
      {r.how ? <p data-how="">{curly(end(r.how))}</p> : null}
      {r.also ? <p>{curly(r.also)}</p> : null}
      {r.worth === null ? null : <p data-worth="">{r.worth ? `${r.worth} of your ${score} came from this.` : `None of your ${score} came from this.`}</p>}
    </>
  ),
});
