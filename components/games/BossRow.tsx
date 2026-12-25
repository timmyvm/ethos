"use client";

/**
 * How the fight went, as a row on one floor: a dot for each of the boss's points, one they covered
 * stood up as a green bar, and him beside the one that decided it. He has a place of his own in the
 * row, so he never stands on a point or in front of one.
 *
 *   <BossRow of={5} up={[0, 2]} at={1} />                      beside the second of five
 *   <BossRow of={5} up={[0, 1, 2, 3, 4]} pose="beaten" />      at the end of them, sat down
 *   <BossRow of={0} pose="neutral" tall="40cqh" />             nobody checked them, so there is only him
 *
 * Change `at` and he hops there, 420 ms, and lands with a `detent`, and what he goes over makes
 * room behind him; change `up` and that dot stands up. `tall` is his own height, and any CSS length.
 */

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { still } from "@/components/press/still";
import { haptic } from "@/lib/haptics";

/** from beside one of them to beside another */
const HOP_MS = 420;
/** he is in the air for this much of it, and the rest is him landing */
const LANDS = 0.8;

export function BossRow({ of, up = [], at = of - 1, pose = "focused", tall = 150, felt = true }: {
  /** how many points there are, or none where nobody could check them */
  of: number;
  /** the ones that are covered */
  up?: readonly number[];
  /** the one he stands to the right of: the last of them, without it */
  at?: number;
  pose?: DemosPose;
  tall?: number | string;
  /** a landing is felt: not where the page plays a haptic of its own at that moment */
  felt?: boolean;
}) {
  const him = useRef<HTMLSpanElement>(null);
  const was = useRef<{ at: number; box: DOMRect } | null>(null);
  const moves = useRef<Animation[]>([]);

  /* From where he is on the screen this moment, whether or not he had got there. */
  useLayoutEffect(() => {
    const el = him.current;
    if (!el) return;
    const before = was.current, going = el.getBoundingClientRect();
    moves.current.forEach((a) => a.cancel());
    moves.current = [];
    const to = el.getBoundingClientRect();
    was.current = { at, box: to };
    if (!before || before.at === at || still()) return;
    /* a phone may be drawn smaller than it is laid out */
    const k = to.width / (el.offsetWidth || 1) || 1;
    const dx = (before.box.left + going.left - 2 * to.left) / k;
    const all = el.firstElementChild as HTMLElement, over = Math.max(34, Math.min(76, 24 + Math.abs(dx) * 0.32));
    moves.current = [
      el.animate([{ translate: `${dx}px 0`, easing: "cubic-bezier(0.4, 0, 0.7, 1)" }, { translate: "0 0", offset: LANDS }, { translate: "0 0" }], { duration: HOP_MS }),
      all.animate([
        { transform: "scale(1.05, 0.93)", easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
        { transform: `translateY(${-over}px) scale(0.975, 1.035)`, offset: LANDS * 0.46, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)" },
        { transform: "none", offset: LANDS, easing: "ease-out" },
        { transform: "scale(1.07, 0.9)", offset: LANDS + 0.08 },
        { transform: "none" },
      ], { duration: HOP_MS }),
    ];
    const id = window.setTimeout(() => { if (felt) haptic("detent"); }, HOP_MS * LANDS);
    return () => window.clearTimeout(id);
  }, [at, felt]);
  /* a phone turned on its side is not him going anywhere */
  useEffect(() => {
    const look = () => { if (was.current && him.current) was.current = { at: was.current.at, box: him.current.getBoundingClientRect() }; };
    window.addEventListener("resize", look);
    return () => window.removeEventListener("resize", look);
  }, []);

  return (
    <div className="bout-row" data-alone={of ? undefined : ""} aria-hidden="true" style={{ "--tall": typeof tall === "number" ? `${tall}px` : tall, "--of": Math.max(1, of), "--at": at } as CSSProperties}>
      <div className="bout-dots">
        {Array.from({ length: of }, (_, i) => <i key={i} data-up={up.includes(i) ? "" : undefined} style={{ "--i": i, "--past": i > at ? 1 : 0 } as CSSProperties} />)}
      </div>
      <span ref={him} className="bout-him"><span><Demos pose={pose} size="100%" /></span></span>
    </div>
  );
}
