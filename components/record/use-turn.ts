"use client";

import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { still } from "@/components/press/parts";
import { haptic } from "@/lib/haptics";
import { playBlips } from "@/lib/sound";

/**
 * How far a finger drifts before it is turning the record and no longer
 * pressing it: as far as on every other key (SLACK, components/press/engine.ts).
 * This is the button that starts the day, and a sloppy thumb must not miss it.
 */
const DRIFT = 18;
/** how long the record runs on after you let go, in ms: the time constant of its slowing down */
const RUN_ON = 420;
const NOTCH = 30;

/** Turns what turns. Straight to the elements: a custom property on something above them restyles all of it, every frame. */
export const spin = (on: HTMLElement | null, deg: number | null) => on?.querySelectorAll<HTMLElement>(".rc-spin").forEach((x) => { x.style.transform = deg === null ? "" : `rotate(${deg.toFixed(2)}deg)`; });

/**
 * A record can be turned with a finger, because it would be strange if it could not. The moment the
 * finger travels, the key comes back up under it, so you can see that letting go will not start anything.
 * It runs on with the speed you gave it and stops where it stops: a record has no right way up. A finger
 * put down on it while it is running holds it still, and that is all it does.
 */
export function useTurn() {
  const s = useRef({ id: -1, cx: 0, cy: 0, half: 1, x: 0, y: 0, last: 0, deg: 0, v: 0, t: 0, notch: 0, turning: false, running: false, raf: 0, spent: false });
  const el = useRef<HTMLElement | null>(null);

  const paint = useCallback(() => {
    const c = s.current;
    spin(el.current, c.deg);
    const n = Math.round(c.deg / NOTCH);
    if (n === c.notch) return;
    c.notch = n;
    haptic("detent");
    const f = 170 + Math.min(260, Math.abs(c.v) * 240);
    playBlips([{ type: "triangle", freq: f, endFreq: f * 0.72, peak: 0.014, attackS: 0.002, decayS: 0.028, at: 0 }]);
  }, []);
  useEffect(() => () => cancelAnimationFrame(s.current.raf), []);

  const stop = () => {
    const c = s.current;
    cancelAnimationFrame(c.raf);
    c.running = false;
    el.current?.removeAttribute("data-turning");
  };
  /** Runs on at v degrees a millisecond, slower and slower. */
  const runOn = (v: number) => {
    const c = s.current;
    const to = c.deg + v * RUN_ON;
    const all = v * RUN_ON;
    const t0 = performance.now();
    c.running = true;
    const step = (now: number) => {
      const left = all * Math.exp(-(now - t0) / RUN_ON);
      c.v = left / RUN_ON;
      c.deg = to - left;
      paint();
      if (Math.abs(left) > 0.4 && !still()) c.raf = requestAnimationFrame(step);
      else stop();
    };
    step(t0);
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    const c = s.current;
    const caught = c.running;
    el.current = e.currentTarget;
    stop();
    /* what it lies in, and not the record: that is down under the finger now, and comes back up the moment it turns */
    const box = (e.currentTarget.parentElement ?? e.currentTarget).getBoundingClientRect();
    Object.assign(c, { id: e.pointerId, cx: box.left + box.width / 2, cy: box.top + box.width / 2, half: box.width / 2, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, turning: false, spent: caught });
  };
  const end = () => { s.current.id = -1; s.current.turning = false; stop(); };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const c = s.current;
    if (e.pointerId !== c.id) return;
    /* a mouse that was let go of somewhere else has let go */
    if (!e.buttons) return end();
    const a = (Math.atan2(e.clientY - c.cy, e.clientX - c.cx) * 180) / Math.PI;
    if (!c.turning) {
      if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < DRIFT) return;
      c.turning = true;
      c.last = a;
      c.t = e.timeStamp;
      e.currentTarget.setAttribute("data-turning", "");
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }
    let d = a - c.last;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    /* near the middle a finger has no purchase: a millimetre there is half a turn */
    d *= Math.min(1, Math.hypot(e.clientX - c.cx, e.clientY - c.cy) / (c.half * 0.55)) ** 2;
    c.v = c.v * 0.6 + (d / Math.max(1, e.timeStamp - c.t)) * 0.4;
    c.last = a;
    c.t = e.timeStamp;
    c.deg += d;
    paint();
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const c = s.current;
    if (e.pointerId !== c.id) return;
    const turned = c.turning;
    end();
    if (!turned) return;
    c.spent = true;
    /* held still before it was let go: it stays where it was put */
    if (e.timeStamp - c.t < 80) runOn(Math.max(-3.2, Math.min(3.2, c.v)));
  };
  /** The click that ends a turn, or stopped one, is not a press, however late a slow phone delivers it. A keyboard's click never is one. */
  const turned = (e: MouseEvent) => { const was = s.current.spent; s.current.spent = false; return was && e.detail > 0; };
  return { bind: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp }, turned };
}
