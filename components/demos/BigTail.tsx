"use client";

import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { still } from "@/components/press/still";
import { NONE_OUT, STRIPE_MS, beside, comeOut, endOf, lengthOf, moveTail, newest, runTail, side, tailMarkup } from "./tail";
import { stripeOf } from "./tail-lies";

const SWAY_MS = 1500;
/** he is on his way to the floor (components/press/carry.ts), and it comes out of him as he gets there */
const GROWS = { after: 220, ms: 480 } as const;
type Shape = ReturnType<typeof side>;
/** The gold edge of a stripe with nothing in it, as in the sheet his tail opens in (components/demos/tail-lies.ts). */
const edgeOf = (s: Shape) => Math.max(1, Math.min(3, s.stripe * 0.2));

/**
 * His tail when it is what the screen is about: along the floor behind him and up the side of
 * the phone. `days` are the stripes that are out, and one more shoots out of the end of it, the
 * whole of it swings with the weight, and settles. He is drawn over its root. `w` is how wide
 * what it lies in is, `feet` where the floor is, `k` his size against 186 and `cx` the middle
 * of him; it `grows` where he has only just come.
 */
export function BigTail({ days, w, feet, k, cx, grows = false, hollow }: { days: number; w: number; feet: number; k: number; cx: number; grows?: boolean; hollow?: readonly number[] }) {
  const lies = useMemo(() => side(w, feet, k, cx), [w, feet, k, cx]);
  const sways = useCallback((by: number) => side(w, feet, k, cx, by * 0.62 * k), [w, feet, k, cx]);
  return <Lies days={days} lies={lies} sways={sways} hollow={hollow} comes={grows ? GROWS : null} />;
}

/** Any other way it lies (components/demos/tail.ts `wound`), or that one. */
export function Lies({ days, lies, sways, hollow = [], comes = null, onEnd, onTurn, turns = [] }: {
  days: number;
  lies: Shape;
  /** the same, bent by so much as it swings; without it all of it nudges at once */
  sways?: (by: number) => Shape;
  /** the stripes that are only their gold edge: a day nobody spoke that something else covered */
  hollow?: readonly number[];
  /** it is not there yet. It comes out of him `after` so long, and takes `ms`. */
  comes?: { after: number; ms: number } | null;
  /** where the end of it is as it goes, for his eyes to follow */
  onEnd?: (x: number, y: number) => void;
  /** it has been round him once, or once more: at these lengths of it */
  onTurn?: () => void;
  turns?: readonly number[];
}) {
  const uid = `b${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const svg = useRef<SVGSVGElement>(null);
  const spark = useRef<HTMLSpanElement>(null);
  const had = useRef(days);
  const [first] = useState(days);
  const out = useRef(!comes);
  const says = useRef({ onEnd, onTurn });
  says.current = { onEnd, onTurn };
  const empty = hollow.join();
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const saved = empty ? empty.split(",").map(Number) : [];
    const ring = (s: Shape, i: number) => [stripeOf(s, i), stripeOf(s, i, edgeOf(s))];
    el.innerHTML = tailMarkup(lies, days, uid) + saved.map((i) => ring(lies, i).map((d, n) => `<path data-hollow="${i}" d="${d}" fill="${n ? "var(--ground)" : "#FFC21A"}"/>`).join("")).join("");
    const before = had.current;
    had.current = days;
    if (spark.current) { const [x, y, way] = newest(lies, days); spark.current.style.transform = `translate(${x}px, ${y}px) rotate(${way}deg) scale(${lies.wide / 68})`; }
    el.style.visibility = "";
    let raf = 0;
    const t0 = performance.now();
    /* somebody in a hurry brings the next stripe while it is still coming, and then all of it is out */
    if (!out.current && days === before && comes && !still()) {
      const shown = el.querySelectorAll<SVGPathElement>("[data-hollow]");
      let round = 0;
      const step = (t: number) => {
        const p = Math.min(1, Math.max(0, (t - t0 - comes.after) / comes.ms));
        /* off with a push, and slower as there is more of it to pull */
        const now = NONE_OUT + (days - NONE_OUT) * (1 - (1 - p) ** (sways ? 3 : 1.7));
        el.style.visibility = p ? "" : "hidden";
        if (sways) moveTail(el, lies, now, days, true);
        else runTail(el, lies, now, days);
        shown.forEach((s) => { s.style.display = Number(s.dataset.hollow) + 1 <= now ? "" : "none"; });
        const long = lengthOf(lies, now);
        while (round < turns.length && long >= turns[round]) { round++; says.current.onTurn?.(); }
        const [x, y] = endOf(lies, now);
        const box = el.getBoundingClientRect();
        says.current.onEnd?.(box.left + x, box.top + y);
        if (p < 1) raf = requestAnimationFrame(step);
        else out.current = true;
      };
      step(t0);
      return () => cancelAnimationFrame(raf);
    }
    out.current = true;
    if (days - before !== 1 || still()) return;
    const step = (t: number) => {
      const ms = Math.max(0, t - t0);
      const long = Math.min(1, ms / STRIPE_MS);
      const p = Math.min(1, ms / SWAY_MS);
      /* it swings back with the push, and dies away */
      const swing = Math.sin(p * Math.PI * 5) * (1 - p) ** 2;
      const now = long < 1 ? before + Math.max(0.03, comeOut(long)) : days;
      if (sways) {
        const bent = sways(swing);
        moveTail(el, bent, now, days, true);
        for (const i of saved) { const [a, b] = ring(bent, i); el.querySelectorAll(`[data-hollow="${i}"]`).forEach((path, n) => path.setAttribute("d", n ? b : a)); }
      } else {
        moveTail(el, lies, now, days);
        el.style.transform = p < 1 ? `rotate(${(swing * 1.6).toFixed(3)}deg)` : "";
      }
      if (p < 1) raf = requestAnimationFrame(step);
    };
    step(t0);
    return () => { cancelAnimationFrame(raf); el.style.transform = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, lies, empty, uid]);
  return (
    <>
      <svg ref={svg} width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transformOrigin: "50% 100%" }} aria-hidden="true" />
      <span ref={spark} key={days} className="d-spark" aria-hidden="true">{days && days !== first ? [-34, 0, 34, 146, 180, 214].map((a) => <i key={a} style={{ transform: `rotate(${a}deg)` }} />) : null}</span>
    </>
  );
}

/** Which day a stripe was, in the room there is inside the bend beside it. */
export function StripeDay({ lies, day, children }: { lies: Shape; day: number; children: string }) {
  const [x, y] = beside(lies, day, 24 + Math.max(0, children.length - 3) * 3.5);
  return <span className="stripe-day rise" style={{ left: x, top: y }}>{children}</span>;
}
