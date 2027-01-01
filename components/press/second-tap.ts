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
/** How long a red key has been there before a press in the same place as the last one is meant for it: long enough to have been read. */
export const RED_MS = 1000;
/** A key comes up a moment after its page does. One that was down for longer than this was waiting for something they did. */
const ARRIVING_MS = 1500;
/** This tap, the one before it, when what is under it came on the screen, and when it came up, where it was down to begin with. `least` is how long it has to have been up. */
export const isSecond = (tap: Tap, first: Tap, came: number, up = came, least = NEW_MS) => (came > first.at || (up > came && up - came < ARRIVING_MS)) && tap.at - up < least && tap.at - first.at < AGAIN_MS && Math.hypot(tap.x - first.x, tap.y - first.y) < NEAR;

let page = -Infinity;
/** Another page is on the screen (components/PageTransition.tsx). */
export const pageCame = (): void => { page = performance.now(); };

/**
 * Hears every tap, and before whatever was tapped does (PressRoot.tsx). What is on a page that has only just
 * come hears nothing of the second half of a double one, whatever it is: a key has a rule of its own, and a
 * link, a picture or a row had it only where somebody had thought of it. "Back to Today", pressed twice, opened
 * the week's boss, and only on a real build, where a page is there before a thumb has come up. The tabs are on
 * no page: they were there all along.
 */
export function watchTaps(): () => void {
  const hear = (e: MouseEvent) => {
    /* a keyboard's click has no detail, and is nobody's thumb */
    if (!e.detail) return;
    const tap = { x: e.clientX, y: e.clientY, at: performance.now() };
    if (isSecond(tap, last, page) && (e.target as Element | null)?.closest?.("[data-page]")) { e.preventDefault(); return e.stopImmediatePropagation(); }
    before = last;
    last = tap;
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
 *
 * A key is on its page before it can be pressed (`up`), so for a key it is counted from when
 * it comes up: Continue, pressed twice in a hurry, went clean past the one page worth reading,
 * because the advice's own had been there for half a second and up for a tenth of one.
 *
 * What cannot be taken back asks for longer (`least`, `RED_MS`): the question's red key comes up where the
 * thing that opened it was, and a slow double press on "Start over" threw a recording away.
 */
export function useSecondTap(here = true, up = true, least = NEW_MS): (e: { detail: number }) => boolean {
  const came = useRef(-Infinity), rose = useRef(-Infinity), was = useRef(true);
  useLayoutEffect(() => {
    if (here) came.current = rose.current = performance.now();
  }, [here]);
  useLayoutEffect(() => {
    if (up !== was.current) (up ? rose : came).current = performance.now();
    was.current = up;
  }, [up]);
  return (e) => e.detail > 0 && isSecond(last, before, came.current, rose.current, least);
}
