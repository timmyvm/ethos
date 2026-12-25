"use client";

/**
 * The week's boss as a row: a dot for each of his points, on one floor, and him on them.
 *
 *   <BossRow of={5} tall={270} />                                       at rest: he stands on the floor behind them
 *   <BossRow of={5} up={[0, 2]} on={1} />                               the fight: a point that is covered is a green bar, and he is on one that is not
 *   <BossRow of={5} up={[0, 1, 2, 3, 4]} on="front" pose="beaten" />    all of them: he is sat on the floor in front
 *   <BossRow of={5} up={[0, 3]} on={2} pose="smug" />                   not beaten
 *
 * Change `on` and he hops there, 420 ms, and lands with a `detent`; change `up` and that dot
 * stands up. Every one of his points is as wide apart as the next, so he fits on each of them,
 * the first and the last too. `tall` is his own height, and any CSS length: where there is less
 * room it is he who gets smaller (`min(270px, 34cqh)`), and never the dots.
 *
 * `dots` is what holds the dots and nothing else, for a page that sends them somewhere (the
 * reading, where each becomes the mark of its own fact).
 */

import { useEffect, useLayoutEffect, useRef, type CSSProperties, type Ref } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { still } from "@/components/press/still";
import { haptic } from "@/lib/haptics";

/** from one of them to another */
export const HOP_MS = 420;
/** he is in the air for this much of it, and the rest is him landing */
const LANDS = 0.8;

/** behind them on their floor, in front of them on it, or on the one with this number */
export type BossAt = "behind" | "front" | number;

export function BossRow({ of, up = [], on = "behind", pose = "focused", tall = 150, felt = true, label, dots, className = "" }: {
  /** how many points there are */
  of: number;
  /** the ones that are covered */
  up?: readonly number[];
  on?: BossAt;
  pose?: DemosPose;
  tall?: number | string;
  /** a landing is felt: not where the page plays a haptic of its own at that moment */
  felt?: boolean;
  /** what it says, for somebody who cannot see it: without one it is a picture of what the page says already */
  label?: string;
  dots?: Ref<HTMLDivElement>;
  className?: string;
}) {
  const him = useRef<HTMLSpanElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const was = useRef<{ on: BossAt; box: DOMRect } | null>(null);
  const moves = useRef<Animation[]>([]);

  /* From where he is on the screen this moment, whether or not he had got there. */
  useLayoutEffect(() => {
    const el = him.current;
    if (!el) return;
    const before = was.current, going = el.getBoundingClientRect();
    moves.current.forEach((a) => a.cancel());
    moves.current = [];
    const to = el.getBoundingClientRect();
    was.current = { on, box: to };
    if (!before || before.on === on || still()) return;
    const k = to.width / (el.offsetWidth || 1) || 1;
    const [dx, dy] = [(before.box.left + going.left - 2 * to.left) / k, (before.box.bottom + going.bottom - 2 * to.bottom) / k];
    const all = el.firstElementChild as HTMLElement, over = Math.max(34, Math.min(76, 24 + Math.abs(dx) * 0.32));
    moves.current = [
      el.animate([{ translate: `${dx}px ${dy}px`, easing: "cubic-bezier(0.4, 0, 0.7, 1)" }, { translate: "0 0", offset: LANDS }, { translate: "0 0" }], { duration: HOP_MS }),
      all.animate([
        { transform: "scale(1.05, 0.93)", easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
        { transform: `translateY(${-over}px) scale(0.975, 1.035)`, offset: LANDS * 0.46, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)" },
        { transform: "none", offset: LANDS, easing: "ease-out" },
        { transform: "scale(1.07, 0.9)", offset: LANDS + 0.08 },
        { transform: "none" },
      ], { duration: HOP_MS }),
    ];
    /* what he comes down on gives */
    if (typeof on === "number") {
      const dot = row.current?.children[on];
      dot?.animate([{ transform: "none" }, { transform: "scale(1.2, 0.76)", offset: 0.3 }, { transform: "scale(0.96, 1.06)", offset: 0.68 }, { transform: "none" }], { duration: 240, delay: HOP_MS * LANDS, easing: "ease-out" });
    }
    const id = window.setTimeout(() => { if (felt) haptic("detent"); }, HOP_MS * LANDS);
    return () => window.clearTimeout(id);
  }, [on, felt]);
  /* a phone turned on its side is not him going anywhere */
  useEffect(() => {
    const look = () => { if (was.current && him.current) was.current = { on: was.current.on, box: him.current.getBoundingClientRect() }; };
    window.addEventListener("resize", look);
    return () => window.removeEventListener("resize", look);
  }, []);

  const at = typeof on === "number" ? "on" : on;
  return (
    <div className={`boss-row ${className}`} data-at={at} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ "--tall": typeof tall === "number" ? `${tall}px` : tall, "--of": of, "--on": typeof on === "number" ? on : on === "behind" ? (of - 1) / 2 : Math.floor((of - 1) / 2) } as CSSProperties}>
      <div ref={dots ? (el) => { row.current = el; if (typeof dots === "function") dots(el); else dots.current = el; } : row} className="boss-dots">
        {Array.from({ length: of }, (_, i) => <i key={i} data-up={up.includes(i) ? "" : undefined} />)}
      </div>
      <span ref={him} className="boss-row-him"><span><Demos pose={pose} size="100%" /></span></span>
    </div>
  );
}
