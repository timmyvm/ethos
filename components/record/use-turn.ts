"use client";

import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { still } from "@/components/press/parts";
import { haptic } from "@/lib/haptics";
import { playBlips } from "@/lib/sound";
import { TILT } from "@/lib/record";

/** how far a finger drifts before it is turning the record and no longer pressing it */
const DRIFT = 9;
/** how long the record runs on after you let go, in ms: the time constant of its slowing down */
const RUN_ON = 420;
const NOTCH = 30;

/**
 * A record can be turned with a finger, because it would be strange if it could not. The moment the
 * finger travels, the key comes back up under it, so you can see that letting go will not start anything.
 * It runs on with the speed you gave it and always stops the right way up.
 */
export function useTurn() {
  const s = useRef({ id: -1, cx: 0, cy: 0, x: 0, y: 0, last: 0, deg: 0, v: 0, t: 0, notch: 0, turning: false, raf: 0, spent: false });
  const el = useRef<HTMLElement | null>(null);

  const paint = useCallback(() => {
    const c = s.current;
    el.current?.style.setProperty("--spin", `${c.deg}deg`);
    const n = Math.round(c.deg / NOTCH);
    if (n === c.notch) return;
    c.notch = n;
    haptic("detent");
    const f = 170 + Math.min(260, Math.abs(c.v) * 240);
    playBlips([{ type: "triangle", freq: f, endFreq: f * 0.72, peak: 0.014, attackS: 0.002, decayS: 0.028, at: 0 }]);
  }, []);
  useEffect(() => () => cancelAnimationFrame(s.current.raf), []);

  /** Runs on at v degrees a millisecond, and stops upright. */
  const runOn = (v: number) => {
    const c = s.current;
    const from = c.deg;
    const to = Math.round((from + v * RUN_ON) / 360) * 360;
    const t0 = performance.now();
    const step = (now: number) => {
      const left = (to - from) * Math.exp(-(now - t0) / RUN_ON);
      c.v = left / RUN_ON;
      c.deg = to - left;
      if (Math.abs(left) > 0.25 && !still()) { paint(); c.raf = requestAnimationFrame(step); return; }
      c.deg = c.notch = 0;
      el.current?.style.removeProperty("--spin");
      el.current?.removeAttribute("data-turning");
    };
    step(t0);
  };

  const angle = (e: PointerEvent) => (Math.atan2((e.clientY - s.current.cy) / TILT, e.clientX - s.current.cx) * 180) / Math.PI;

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    /* A finger on a record that is still running stops it where it is, and it is a key again. */
    const c = s.current;
    cancelAnimationFrame(c.raf);
    el.current = e.currentTarget;
    e.currentTarget.removeAttribute("data-turning");
    const box = e.currentTarget.getBoundingClientRect();
    Object.assign(c, { id: e.pointerId, cx: box.left + box.width / 2, cy: box.top + box.height / 2, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, turning: false, spent: false });
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const c = s.current;
    if (e.pointerId !== c.id) return;
    const a = angle(e);
    if (!c.turning) {
      if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < DRIFT) return;
      c.turning = true;
      c.last = a;
      e.currentTarget.setAttribute("data-turning", "");
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    let d = a - c.last;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    c.v = c.v * 0.6 + (d / Math.max(1, e.timeStamp - c.t)) * 0.4;
    c.last = a;
    c.t = e.timeStamp;
    c.deg += d;
    paint();
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const c = s.current;
    if (e.pointerId !== c.id) return;
    c.id = -1;
    if (c.turning) { c.spent = true; runOn(e.timeStamp - c.t > 80 ? 0 : Math.max(-3.2, Math.min(3.2, c.v))); }
    else if (c.deg) runOn(0);
    c.turning = false;
  };
  /** The click that ends a turn is not a press, however late a slow phone delivers it. A keyboard's click never ends a turn. */
  const turned = (e: MouseEvent) => { const was = s.current.spent; s.current.spent = false; return was && e.detail > 0; };
  return { bind: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp }, turned };
}
