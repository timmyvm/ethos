"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { STRIPE_MS, comeOut, moveTail, newest, side, tailMarkup } from "./tail";

const SWAY_MS = 1500;

/**
 * His tail when it is what the screen is about: along the floor behind him and
 * up the side of the phone. One more day shoots out of the end of it, the whole
 * of it swings with the weight, and settles. He is drawn over its root.
 */
export function BigTail({ days, w, feet, k, cx }: { days: number; /** the width of what it lies in, and where the floor is */ w: number; feet: number; /** his size against 186, and the middle of him */ k: number; cx: number }) {
  const uid = `b${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const svg = useRef<SVGSVGElement>(null);
  const spark = useRef<HTMLSpanElement>(null);
  const had = useRef(days);
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const rest = side(w, feet, k, cx);
    el.innerHTML = tailMarkup(rest, days, uid);
    const before = had.current;
    had.current = days;
    if (spark.current) { const [x, y, way] = newest(rest, days); spark.current.style.transform = `translate(${x}px, ${y}px) rotate(${way}deg) scale(${k})`; }
    if (days - before !== 1 || document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t0 = performance.now();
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
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [days, w, feet, k, cx, uid]);
  return (
    <>
      <svg ref={svg} width={w} height={feet + 60} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden="true" />
      <span ref={spark} key={days} className="d-spark" aria-hidden="true">{days ? [-34, 0, 34, 146, 180, 214].map((a) => <i key={a} style={{ transform: `rotate(${a}deg)` }} />) : null}</span>
    </>
  );
}
