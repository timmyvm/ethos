"use client";

import { useEffect, useRef, useState } from "react";
import { NEW_MS, still } from "./still";

export interface Shown { /** how many have come */ n: number; /** a tap brought the rest of them */ hurried: boolean }

/**
 * Moments in a row: how many of `at` (ms) have passed. A tap anywhere brings
 * them all now, because nobody should wait for a show they have already seen;
 * `on` hears each one that arrives in its own time, for its sound and its haptic.
 * The last moment is always the way on, and after a skip it still comes a breath
 * later, so the tap that hurries the show can never also be the one that leaves.
 * Null until it starts.
 */
export function useShow(at: readonly number[] | null, on?: (i: number) => void): Shown {
  const [shown, setShown] = useState<Shown>({ n: 0, hurried: false });
  const heard = useRef(on);
  heard.current = on;
  const key = at?.join() ?? "";
  useEffect(() => {
    if (!key) return;
    const to = (n: number, hurried = false) => setShown((x) => ({ n: Math.max(x.n, n), hurried: x.hurried || hurried }));
    const times = key.split(",").map(Number);
    /* Motion off: it is all there at once, and it still sounds, in its own time. */
    if (still()) to(times.length);
    let came = 0;
    const ids = times.map((ms, i) => window.setTimeout(() => { came = i + 1; to(came); heard.current?.(i); }, ms));
    let hurried = false;
    const born = performance.now();
    const all = () => {
      if (hurried || came >= times.length || performance.now() - born < NEW_MS) return;
      hurried = true;
      ids.forEach((id) => window.clearTimeout(id));
      /* with only the way on still to come, there is nothing left to hurry past */
      to(times.length - 1, came < times.length - 1);
      ids.push(window.setTimeout(() => to(times.length), 340));
    };
    document.addEventListener("pointerdown", all, true);
    return () => { ids.forEach((id) => window.clearTimeout(id)); document.removeEventListener("pointerdown", all, true); };
  }, [key]);
  return shown;
}

/** The same, where nothing turns on whether they waited for it. */
export const useBeats = (at: readonly number[] | null, on?: (i: number) => void): number => useShow(at, on).n;
