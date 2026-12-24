"use client";

import { useEffect, useRef } from "react";
import { Demos } from "@/components/demos/Demos";
import { still } from "@/components/press/still";
import { Segmented } from "@/components/ui/Segmented";
import { SIDES, otherSide, type Side } from "@/lib/hostile-view";

/** how long he takes to get to the other one, and the air under him on the way */
const HOP_MS = 420;
const HOP = [{ transform: "none" }, { transform: "scale(1.06, 0.93)", offset: 0.14 }, { transform: "translateY(-13%) scale(0.97, 1.04) rotate(-3deg)", offset: 0.5 }, { transform: "scale(1.07, 0.92)", offset: 0.86 }, { transform: "none" }];

/** One paw over the edge of whatever he leans on. */
const Paw = () => <svg viewBox="0 0 30 24" aria-hidden="true"><ellipse cx="15.8" cy="12.8" rx="14" ry="11" fill="var(--demos-dark-lo, #561A10)" /><ellipse cx="15" cy="11" rx="13.6" ry="10.6" fill="var(--demos-dark, #6E2518)" /><path d="M10.4 15.2v4.6M19 15.5V20" stroke="var(--demos-dark-lo, #561A10)" strokeWidth="2.4" strokeLinecap="round" /></svg>;

/**
 * For, or against. He is across the table with a paw on each of them, and the
 * moment they take one he hops over and takes hold of the other: what the game is,
 * done and not explained.
 */
export function Sides({ side, onPick, talking = false, here = false }: { side: Side | null; onPick: (side: Side) => void; /** he is saying what they are about to argue about */ talking?: boolean; /** he was on the screen already and is on his way over (components/press/carry.ts), so only the two keys arrive */ here?: boolean }) {
  const feet = useRef<HTMLSpanElement>(null);
  const was = useRef(side);
  useEffect(() => {
    if (was.current === side) return;
    was.current = side;
    if (!still()) feet.current?.animate(HOP, { duration: HOP_MS, easing: "ease-in-out" });
  }, [side]);
  return (
    <div className="sides" data-his={side ? otherSide(side) : undefined} data-here={here ? "" : undefined}>
      <div className="relative">
        <span className="sides-him" aria-hidden="true"><span ref={feet} className={here ? "block" : "rise block"} style={{ transformOrigin: "50% 80%" }}><Demos pose="focused" size="100%" talking={talking} /></span></span>
        <div className="rise"><Segmented label="Your side" size="lg" options={SIDES} value={side} onChange={onPick} /></div>
        <span key={side ?? "both"} className="sides-paws" aria-hidden="true"><Paw /><Paw /></span>
      </div>
    </div>
  );
}
