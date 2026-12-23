"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { VIEW_BOX, demosSvg, type DemosPose } from "./rig";
import { ROUND, STRIPE_MS, comeOut, moveTail } from "./tail";
import "./demos.css";

export type { DemosPose } from "./rig";

/** The frames his mouth walks while he talks. Never the same one twice, and it always ends closed. */
const TALK = ["open", "smile", "o", "open", "flat", "o"] as const;
const TALK_MS = 92;
/** a new pose: he shuts his eyes and ducks, the drawing changes while he is down, and he comes up in it */
const DUCK_MS = 100;
const RISE_MS = 230;
export interface DemosHandle {
  /** 0 to 1: how loud the person is. Written straight to the element, so a mic loop costs React nothing. */
  level(value: number): void;
  /** One beat of life in answer to something the person did: a nod, or a click of the counter. */
  beat(kind: "nod" | "click"): void;
}

/**
 * Demos on a screen. Decorative by default: what he says is in his bubble, so a
 * screen reader hears the words once and not the picture.
 */
export const Demos = forwardRef<
  DemosHandle,
  { pose?: DemosPose; /** width in px, or any CSS length */ size?: number | string; talking?: boolean; idle?: boolean; arrive?: boolean; label?: string; className?: string; /** the days in a row, worn as stripes (tail.ts); one more is seen coming out. -1 where the screen draws his tail itself. */ days?: number; /** what his counter says */ count?: number }
>(function Demos({ pose = "neutral", size = 160, talking = false, idle = true, arrive = false, label, className = "", days, count = 0 }, handle) {
  const el = useRef<HTMLSpanElement>(null);
  const uid = `d${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [worn, setWorn] = useState(pose);
  const html = useMemo(() => ({ __html: demosSvg(worn, uid, days) }), [worn, uid, days]);

  /* The count is one word in the drawing: writing it there leaves the rest of him alone. */
  useLayoutEffect(() => { const window_ = el.current?.querySelector(".d-count"); if (window_) window_.textContent = String(count); }, [count, html]);
  /* One day more than last time: the drawing has the whole tail in it already, so it starts short and comes out. */
  const had = useRef(days);
  useLayoutEffect(() => {
    const before = had.current;
    had.current = days;
    const node = el.current;
    if (!node || days === undefined || before === undefined || before < 0 || days - before !== 1) return;
    if (document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    moveTail(node, ROUND, before + 0.03, days);
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / STRIPE_MS));
      moveTail(node, ROUND, p < 1 ? before + Math.max(0.03, comeOut(p)) : days, days);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [days]);

  useEffect(() => {
    if (pose === worn) return;
    if (el.current) el.current.dataset.swap = "";
    const id = window.setTimeout(() => setWorn(pose), DUCK_MS);
    return () => window.clearTimeout(id);
  }, [pose, worn]);
  useEffect(() => {
    const id = window.setTimeout(() => { if (el.current) delete el.current.dataset.swap; }, RISE_MS);
    return () => window.clearTimeout(id);
  }, [worn]);

  useEffect(() => {
    const node = el.current;
    if (!node || !talking) return;
    let i = 0;
    const id = window.setInterval(() => {
      node.dataset.mouth = TALK[i++ % TALK.length];
    }, TALK_MS);
    return () => {
      window.clearInterval(id);
      delete node.dataset.mouth;
    };
  }, [talking]);

  useImperativeHandle(handle, () => ({
    level: (v) => el.current?.style.setProperty("--level", String(Math.max(0, Math.min(1, v)))),
    beat: (kind) => {
      const node = el.current;
      if (!node) return;
      delete node.dataset.beat;
      void node.offsetWidth;
      node.dataset.beat = kind;
    },
  }), []);

  return (
    <span
      ref={el}
      className={`demos ${className}`}
      data-demos=""
      data-pose={worn}
      data-idle={idle ? "" : undefined}
      data-arrive={arrive ? "" : undefined}
      style={{ width: size }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox={VIEW_BOX} focusable="false" dangerouslySetInnerHTML={html} />
    </span>
  );
});
