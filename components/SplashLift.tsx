"use client";

import { useEffect } from "react";
import { drawExpected, onDrawn } from "@/lib/first-draw";
import { SPLASH_LIFT_MS, SPLASH_WAIT_CAP_MS } from "@/lib/splash-timing";

/**
 * Lifts the way in (components/Splash.tsx) once React has hydrated, the line has been
 * said (`__said`, which the head's script keeps), the fonts are in and, on a screen that
 * says when its numbers are drawn (Today, lib/first-draw.ts), once they are: it lifts off
 * a drawn page and never off a skeleton (#508). What is waited for here is capped at
 * SPLASH_WAIT_CAP_MS from navigation start, so a slow read never holds it past that; the
 * line is not, or it would be cut off. Does nothing on an open the head script skipped,
 * or took it back from.
 */
export function SplashLift() {
  useEffect(() => {
    const root = document.documentElement;
    const up = () => root.getAttribute("data-splash") === "on";
    if (!up()) return;
    let done = false;
    const timers: number[] = [];
    const after = (ms: number) =>
      new Promise<void>((resolve) => timers.push(window.setTimeout(resolve, Math.max(0, ms - performance.now()))));
    let stopWaiting = () => {};
    const drawn = drawExpected() ? new Promise<void>((resolve) => { stopWaiting = onDrawn(resolve); }) : Promise.resolve();
    const under = Promise.race([Promise.all([drawn, document.fonts?.ready]), after(SPLASH_WAIT_CAP_MS)]);
    void Promise.all([(window as unknown as { __said?: Promise<void> }).__said, under]).then(() => {
      if (done || !up()) return;
      root.setAttribute("data-splash", "out");
      timers.push(window.setTimeout(() => root.removeAttribute("data-splash"), SPLASH_LIFT_MS));
    });
    return () => {
      done = true;
      stopWaiting();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);
  return null;
}
