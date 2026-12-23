"use client";

import { useEffect, useRef, useState } from "react";
import { NEW_MS, still } from "./still";

/**
 * Moments in a row: how many of `at` (ms) have passed. A tap anywhere brings
 * them all now, because nobody should wait for a show they have already seen;
 * `on` hears each one that arrives in its own time, for its sound and its haptic.
 * The last moment is always the way on, and after a skip it still comes a breath
 * later, so the tap that hurries the show can never also be the one that leaves.
 */
export function useBeats(at: readonly number[], on?: (i: number) => void): number {
  const [n, setN] = useState(0);
  const heard = useRef(on);
  heard.current = on;
  const key = at.join();
  useEffect(() => {
    const times = key.split(",").map(Number);
    /* Motion off: it is all there at once, and it still sounds, in its own time. */
    if (still()) setN(times.length);
    const ids = times.map((ms, i) => window.setTimeout(() => { setN((x) => Math.max(x, i + 1)); heard.current?.(i); }, ms));
    let hurried = false;
    const born = performance.now();
    const all = () => {
      if (hurried || performance.now() - born < NEW_MS) return;
      hurried = true;
      ids.forEach((id) => window.clearTimeout(id));
      setN((x) => Math.max(x, times.length - 1));
      ids.push(window.setTimeout(() => setN(times.length), 340));
    };
    document.addEventListener("pointerdown", all, true);
    return () => { ids.forEach((id) => window.clearTimeout(id)); document.removeEventListener("pointerdown", all, true); };
  }, [key]);
  return n;
}
