"use client";

import { useLayoutEffect, useRef } from "react";
import { NEW_MS } from "./still";

/** Where a thumb landed, and when. */
interface Tap { x: number; y: number; at: number }
const NONE: Tap = { x: 0, y: 0, at: -Infinity };
/** A thumb that comes down twice comes down in one place, near enough. */
const NEAR = 44;
/** And it is the same press said again, however long the page took to come, for about as long as anybody waits. */
const AGAIN_MS = 2000;
let before = NONE;
let last = NONE;
/** This tap, the one before it, and when what is under it came on the screen. */
export const isSecond = (tap: Tap, first: Tap, came: number) => came > first.at && tap.at - came < NEW_MS && tap.at - first.at < AGAIN_MS && Math.hypot(tap.x - first.x, tap.y - first.y) < NEAR;

/** Hears every tap, and before whatever was tapped does (PressRoot.tsx). */
export function watchTaps(): () => void {
  const hear = (e: MouseEvent) => {
    /* a keyboard's click has no detail, and is nobody's thumb */
    if (!e.detail) return;
    before = last;
    last = { x: e.clientX, y: e.clientY, at: performance.now() };
  };
  window.addEventListener("click", hear, true);
  return () => window.removeEventListener("click", hear, true);
}

/**
 * Is this click the second half of a double tap on the screen before? Not now, pressed
 * twice at the speed of a thumb, came home and then opened the tab that was under it. And
 * a page that is slow to come is pressed for again just as it does. So nothing that has
 * come on the screen (`here`) since the last tap answers another in the same place, until
 * it has been there long enough to be seen.
 *
 * In the same place: somebody quick who presses something else on the new page means it,
 * and a row that went down and then opened nothing was worse than what this is for. And a
 * keyboard's click always means it, and so does a press on what has been there all along.
 */
export function useSecondTap(here = true): (e: { detail: number }) => boolean {
  const came = useRef(-Infinity);
  useLayoutEffect(() => {
    if (here) came.current = performance.now();
  }, [here]);
  return (e) => e.detail > 0 && isSecond(last, before, came.current);
}
