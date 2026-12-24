"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** As small as a name on a label is ever written: 12 where it starts at 20. One longer than that has its end left off, with dots to say so. */
const LEAST = 0.6;

/**
 * How much smaller a name has to be written to stand whole on the line it is on
 * (`room`), 1 for one that fits. Measured, because eleven letters are anything from
 * "Lilli" twice over to "Wilhelmina". It is a share and not a size: a field written
 * in under 16px makes an iPhone zoom the whole page in on it, so the blank is scaled
 * (app/globals.css, .blank).
 */
export function useFit<T extends HTMLElement>(words: string): { room: RefObject<T | null>; k: number } {
  const room = useRef<T>(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const el = room.current;
    if (!el) return;
    const pen = document.createElement("canvas").getContext("2d");
    const measure = () => {
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(el.parentElement ?? el);
      if (!pen || !el.clientWidth) return;
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const wide = pen.measureText(words).width + 2;
      setK(Math.max(LEAST, Math.min(1, el.clientWidth / wide)));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    void document.fonts?.ready.then(measure);
    return () => watch.disconnect();
  }, [words]);
  return { room, k };
}
