"use client";

/** The tilt: read from the phone, smoothed, and handed to the art every frame, so only the art is drawn again. */

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { inScreen, pointerTilt, springStep, TiltTracker, ZERO, type Axis, type Tilt } from "@/lib/room-tilt";
import RoomArt, { type RoomArtProps } from "./RoomArt";

/**
 * Where the tilt counts as landed, on the -1 to 1 scale: 0.04 of a degree,
 * a tenth of a pixel on the pen, the deepest layer. Closer than this the
 * frame loop stops rather than redraw a room nobody can see move.
 */
const TILT_REST = 0.002;

type TiltStore = {
  get: () => Tilt;
  set: (t: Tilt) => void;
  subscribe: (f: () => void) => () => void;
};

export function createTiltStore(): TiltStore {
  let value: Tilt = ZERO;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(next) {
      if (Math.abs(next.x - value.x) < 0.0004 && Math.abs(next.y - value.y) < 0.0004) return;
      value = next;
      subs.forEach((f) => f());
    },
    subscribe(f) {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
  };
}

function screenAngle(): number {
  try {
    const a = window.screen?.orientation?.angle;
    if (typeof a === "number") return a;
    const legacy = (window as unknown as { orientation?: number }).orientation;
    return typeof legacy === "number" ? legacy : 0;
  } catch {
    return 0;
  }
}

/**
 * Reads the phone's tilt (or, with no motion, a mouse), and every frame
 * moves the smoothed value a critically damped step toward it. The art
 * subscribes to the store, so only the art redraws each frame; the
 * values also land on the host as `--room-tilt-x` and `--room-tilt-y`.
 *
 * The frame loop runs only while the room is moving: once the spring has
 * landed on where the phone points it stops, and the next reading that
 * moves the room wakes it. A hidden page stops it outright; back in
 * front, the centre is how the phone is held then. Leaving the page
 * stops it with everything else.
 */
export function useRoomTilt(store: TiltStore, host: React.RefObject<HTMLElement | null>, reduced: boolean) {
  const tracker = useRef(new TiltTracker());
  useEffect(() => {
    if (reduced) {
      store.set(ZERO);
      return;
    }
    let target: Tilt = ZERO;
    let motion = false;
    let sx: Axis = { p: 0, v: 0 };
    let sy: Axis = { p: 0, v: 0 };
    let last = 0;
    let raf = 0;
    const hidden = () => document.visibilityState === "hidden";
    const settled = () =>
      Math.abs(sx.p - target.x) < TILT_REST &&
      Math.abs(sy.p - target.y) < TILT_REST &&
      Math.abs(sx.v) < TILT_REST * 10 &&
      Math.abs(sy.v) < TILT_REST * 10;
    const draw = () => {
      store.set({ x: sx.p, y: sy.p });
      const el = host.current;
      if (el) {
        el.style.setProperty("--room-tilt-x", sx.p.toFixed(4));
        el.style.setProperty("--room-tilt-y", sy.p.toFixed(4));
      }
    };
    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      sx = springStep(sx, target.x, dt);
      sy = springStep(sy, target.y, dt);
      const rest = settled();
      if (rest) {
        sx = { p: target.x, v: 0 };
        sy = { p: target.y, v: 0 };
      }
      draw();
      if (!rest && !hidden()) raf = requestAnimationFrame(tick);
    };
    /* A new place to go: the loop runs again, if it had stopped. */
    const aim = (t: Tilt) => {
      target = t;
      if (raf || hidden() || settled()) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const onOrient = (e: DeviceOrientationEvent) => {
      if (typeof e.beta !== "number" || typeof e.gamma !== "number") return;
      motion = true;
      aim(tracker.current.update(inScreen({ beta: e.beta, gamma: e.gamma }, screenAngle()), performance.now()));
    };
    const onMove = (e: PointerEvent) => {
      if (motion || e.pointerType !== "mouse") return;
      const r = host.current?.getBoundingClientRect();
      if (!r) return;
      aim(pointerTilt(e.clientX - r.left, e.clientY - r.top, r.width, r.height));
    };
    const onLeave = () => {
      if (!motion) aim(ZERO);
    };
    const onShow = () => {
      if (hidden()) {
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      /* Back in front: the centre is how the phone is held now. */
      tracker.current.reset();
      aim(ZERO);
    };
    window.addEventListener("deviceorientation", onOrient);
    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      window.removeEventListener("deviceorientation", onOrient);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [store, host, reduced]);
  /* The centre is how the phone is held when the scene begins. */
  return useCallback(() => tracker.current.reset(), []);
}

/** The art, redrawn on its own each frame the tilt moves. */
export function TiltedArt({ store, ...rest }: Omit<RoomArtProps, "tilt"> & { store: TiltStore }) {
  const tilt = useSyncExternalStore(store.subscribe, store.get, () => ZERO);
  return <RoomArt tilt={tilt} {...rest} />;
}
