"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { still } from "@/components/press/still";
import type { StageSet } from ".";

/**
 * What is the clock in a room (sand, the hand of the clock on the wall) goes by itself, from
 * the second it is to the last one there is, as evenly as time does: one move the phone makes
 * without being told again, because a mic is open. It is also written on the page once a
 * second, so that it is right wherever nothing moves by itself: with less motion asked for,
 * under a sheet, and in the copy of the page that goes when they stop.
 *
 * `at` is where it is at a second, as a transform, and `of` what it is worked out from besides.
 */
export function useTimed(el: RefObject<HTMLElement | SVGElement | null>, at: (second: number) => string, { state, seconds, cap, held }: StageSet, of: string) {
  const live = state === "live";
  const run = useRef<Animation | null>(null);
  const where = useRef(at);
  where.current = at;
  const now = live ? seconds : 0;
  useLayoutEffect(() => { if (el.current) el.current.style.transform = where.current(now); }, [el, now, of]);
  useLayoutEffect(() => {
    const node = el.current;
    if (!node || !live || held || still()) return;
    const frames = Array.from({ length: cap + 1 }, (_, s) => ({ transform: where.current(s) }));
    const move = node.animate(frames, { duration: cap * 1000, easing: "linear", fill: "forwards" });
    move.currentTime = now * 1000;
    run.current = move;
    return () => { run.current = null; move.cancel(); };
    // `now` is only where it sets out from
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [el, live, held, cap, of]);
  /* the page's own clock is the one that counts: put right wherever the two have come apart by more than anybody could see */
  useEffect(() => {
    const move = run.current, is = Number(move?.currentTime ?? 0) / 1000;
    if (move && (is < now - 0.3 || is > now + 1.3)) move.currentTime = now * 1000;
  }, [now]);
}

/** What this was a moment ago, for as long as it takes to go. */
export function useGoing<T>(now: T | null, ms: number): T | null {
  const [was, setWas] = useState<T | null>(now);
  useEffect(() => {
    if (now !== null) return setWas(now);
    if (still()) return setWas(null);
    const id = window.setTimeout(() => setWas(null), ms);
    return () => window.clearTimeout(id);
  }, [now, ms]);
  return now ?? was;
}
