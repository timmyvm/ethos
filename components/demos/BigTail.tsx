"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { NONE_OUT, STRIPE_MS, comeOut, moveTail, newest, side, tailMarkup } from "./tail";

const SWAY_MS = 1500;
/** `grows`: he is on his way to the floor (components/press/carry.ts), and it comes out of him as he gets there. */
const LANDS_MS = 220;
const GROWS_MS = 480;
const isStill = () => document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * His tail when it is what the screen is about: along the floor behind him and
 * up the side of the phone. One more day shoots out of the end of it, the whole
 * of it swings with the weight, and settles. He is drawn over its root.
 */
export function BigTail({ days, w, feet, k, cx, grows = false }: { grows?: boolean; days: number; /** the width of what it lies in, and where the floor is */ w: number; feet: number; /** his size against 186, and the middle of him */ k: number; cx: number }) {
  const uid = `b${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const svg = useRef<SVGSVGElement>(null);
  const spark = useRef<HTMLSpanElement>(null);
  const had = useRef(days);
  const [first] = useState(days);
  const out = useRef(!grows);
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const rest = side(w, feet, k, cx);
    el.innerHTML = tailMarkup(rest, days, uid);
    const before = had.current;
    had.current = days;
    if (spark.current) { const [x, y, way] = newest(rest, days); spark.current.style.transform = `translate(${x}px, ${y}px) rotate(${way}deg) scale(${k})`; }
    el.style.visibility = "";
    let raf = 0;
    const t0 = performance.now();
    if (!out.current && days === before && !isStill()) {
      const grow = (t: number) => {
        const p = Math.min(1, Math.max(0, (t - t0 - LANDS_MS) / GROWS_MS));
        el.style.visibility = p ? "" : "hidden";
        moveTail(el, rest, NONE_OUT + (days - NONE_OUT) * (1 - (1 - p) ** 3), days, true);
        if (p < 1) raf = requestAnimationFrame(grow);
        else out.current = true;
      };
      grow(t0);
      return () => cancelAnimationFrame(raf);
    }
    out.current = true;
    if (days - before !== 1 || isStill()) return;
    const step = (t: number) => {
      const ms = Math.max(0, t - t0);
      const out = Math.min(1, ms / STRIPE_MS);
      const p = Math.min(1, ms / SWAY_MS);
      /* it swings back with the push, and dies away */
      const sway = Math.sin(p * Math.PI * 5) * (1 - p) ** 2 * 0.62 * k;
      moveTail(el, side(w, feet, k, cx, sway), out < 1 ? before + Math.max(0.03, comeOut(out)) : days, days, true);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    step(t0);
    return () => cancelAnimationFrame(raf);
  }, [days, w, feet, k, cx, uid]);
  return (
    <>
      <svg ref={svg} width={w} height={feet + 60} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden="true" />
      <span ref={spark} key={days} className="d-spark" aria-hidden="true">{days && days !== first ? [-34, 0, 34, 146, 180, 214].map((a) => <i key={a} style={{ transform: `rotate(${a}deg)` }} />) : null}</span>
    </>
  );
}
