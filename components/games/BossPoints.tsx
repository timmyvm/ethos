"use client";

/**
 * The boss, point by point, in the very words that were read. What they left out is first, because
 * the one thing anybody wants to know is which one it was; then the ones they had, each with what
 * they said that did it, and what was wrong under the point it was about. It is on the result
 * (BossRound.tsx) and in the first row of a boss's own page, and there is no second place for any
 * of it.
 *
 * While the points are being counted (`up`) they stand in the order they were read. When that is
 * done they are sorted, and each goes from where it stood to where it stands.
 */

import { useLayoutEffect, useRef } from "react";
import { boxOf, type Box } from "@/components/press/carry";
import { Tick } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { brief } from "@/lib/boss-fight";
import { LEFT_OUT, leftOutFirst } from "@/lib/boss-page";
import { NOT_SURE, type ListedPoint, type WrongPoint } from "@/lib/result-boss";
import { curly } from "@/lib/typeset";

const Cross = () => <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><path d="m1.5 1.5 8 8M9.5 1.5l-8 8" /></svg>;

const Wrong = ({ it }: { it: WrongPoint }) => <p className="bout-wrong"><Cross /><span><span className="sr-only">Wrong: </span>“{curly(it.quote)}” {curly(it.why)}{it.hedged ? ` ${NOT_SURE}` : ""}</span></p>;

export function BossPoints({ points, other = [], up, short }: { points: readonly ListedPoint[]; /** what was wrong and is about none of them */ other?: readonly WrongPoint[]; /** which of them have been counted by now; without it all of them have, and they are sorted */ up?: ReadonlySet<number>; /** so many letters of each of their quotes and no more, where there is not room for all of it */ short?: number }) {
  const sorted = !up;
  const { missed, had } = leftOutFirst(points);
  const list = useRef<HTMLUListElement>(null);
  /* where each of them stood the last time the page was drawn */
  const stood = useRef<{ sorted: boolean; at: Map<string, Box> } | null>(null);
  useLayoutEffect(() => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>(":scope > [data-point]") ?? [])];
    const now = new Map(all.map((el) => [el.dataset.point!, boxOf(el)]));
    const was = stood.current;
    stood.current = { sorted, at: now };
    if (!was || was.sorted === sorted || still()) return;
    const moves = all.flatMap((el) => {
      const from = was.at.get(el.dataset.point!), to = now.get(el.dataset.point!)!;
      return from && Math.abs(from.top - to.top) > 1 ? [el.animate([{ transform: `translateY(${from.top - to.top}px)` }, { transform: "none" }], { duration: 400, easing: "cubic-bezier(0.32, 0.72, 0, 1)" })] : [];
    });
    return () => moves.forEach((m) => m.cancel());
  });
  const one = (i: number) => {
    const p = points[i], has = p.covered && (sorted || up.has(i));
    return (
      <li key={i} data-point={i} data-covered={has ? "" : undefined} data-missed={sorted && !p.covered ? "" : undefined}>
        <i aria-hidden="true">{has ? <Tick size={13} /> : null}</i>
        <div className="min-w-0">
          <p>{curly(p.truth)}<span className="sr-only">{p.covered ? ", covered" : ", not covered"}</span></p>
          {p.said ? <p className="bout-said" style={has ? undefined : { visibility: "hidden" }}>“{curly(short ? brief(p.said, short) : p.said)}”</p> : null}
          {p.wrong.map((w, k) => <Wrong key={k} it={w} />)}
        </div>
      </li>
    );
  };
  return (
    <ul ref={list} className="bout-points">
      {sorted && missed.length ? <li key="head" className="bout-head rise" role="presentation">{LEFT_OUT}</li> : null}
      {(sorted ? [...missed, ...had] : points.map((_, i) => i)).map(one)}
      {other.map((w, i) => <li key={`w${i}`} data-other=""><i aria-hidden="true" /><div className="min-w-0"><Wrong it={w} /></div></li>)}
    </ul>
  );
}
