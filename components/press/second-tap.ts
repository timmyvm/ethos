"use client";

import { useLayoutEffect, useRef } from "react";
import { NEW_MS } from "./still";

/**
 * Is this click the second half of a double tap on the screen before? Not now, pressed
 * twice at the speed of a thumb, came home and then opened the tab that was under it.
 * So for its first NEW_MS on the screen (`here`) nothing answers a finger. A keyboard's
 * click has no detail and always means it. So does a press as a cold page wakes up, which
 * has been there to be read all along: `__press` is not set until the page is awake
 * (PressRoot.tsx).
 */
export function useSecondTap(here = true): (e: { detail: number }) => boolean {
  const came = useRef(-Infinity);
  useLayoutEffect(() => {
    if (here && (window as unknown as { __press?: boolean }).__press) came.current = performance.now();
  }, [here]);
  return (e) => e.detail > 0 && performance.now() - came.current < NEW_MS;
}
