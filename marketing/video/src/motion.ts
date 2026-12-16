import type {CSSProperties} from 'react';
import {H} from './tokens';

// One physics for the whole video, as the reference keeps it: arrivals
// decelerate (blur, fade, a small rise), scene changes are the same short
// blur dissolve, big moves settle on the app's own springs.

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const easeInOutCubic = (x: number) => {
  const p = clamp01(x);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};

/**
 * lib/spring.ts, Apple's two numbers. Critically damped (damping 1) is the
 * house default; `launch` is the starting speed toward the target in
 * starting distances per second (SHEET_LAUNCH there is 0.6 of w0).
 */
export function springProgress(
  t: number,
  {damping = 1, response = 0.42, launch = 0}: {damping?: number; response?: number; launch?: number} = {},
): number {
  if (t <= 0) return 0;
  const w0 = (2 * Math.PI) / response;
  if (damping >= 1) return 1 - (1 + (w0 - launch) * t) * Math.exp(-w0 * t);
  const wd = w0 * Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * w0 * t) * (Math.cos(wd * t) + ((damping * w0 - launch) / wd) * Math.sin(wd * t));
}

/** SPRING.sheet with the app's launch: a sheet or a page, fast then slow. */
export const sheet = (t: number) => springProgress(t, {response: 0.42, launch: 0.6 * ((2 * Math.PI) / 0.42)});
/** SPRING.base: a push, an arrival. */
export const base = (t: number) => springProgress(t, {response: 0.35});

type ArriveOpts = {dur?: number; blur?: number; scale?: number; rise?: number};

/**
 * The arrival every new thing makes (reference: about 200 to 270 ms, blur
 * to 0, opacity up in the first 60%, scale 0.96 to 1, a 0.7% H rise).
 */
export function arrive(t: number, t0: number, o: ArriveOpts = {}) {
  const {dur = 0.24, blur = 14, scale = 0.96, rise = H * 0.007} = o;
  const x = (t - t0) / dur;
  if (x <= 0) return {opacity: 0, blur, scale, dy: rise};
  const p = easeOutCubic(x);
  return {opacity: clamp01(x / 0.6), blur: blur * (1 - p), scale: lerp(scale, 1, p), dy: rise * (1 - p)};
}

/** The exit half of the scene change: blur up while fading (about 150 ms). */
export function leave(t: number, t1: number, {dur = 0.16, blur = 24} = {}) {
  const x = (t - t1) / dur;
  if (x <= 0) return {opacity: 1, blur: 0};
  const p = clamp01(x);
  return {opacity: 1 - p, blur: blur * p};
}

/** Arrival and exit together, as one style. */
export function inOut(t: number, t0: number, t1: number, a: ArriveOpts = {}, l: {dur?: number; blur?: number} = {}) {
  const A = arrive(t, t0, a);
  const L = leave(t, t1, l);
  const blur = A.blur + L.blur;
  const style: CSSProperties = {
    opacity: A.opacity * L.opacity,
    transform: `translateY(${A.dy}px) scale(${A.scale})`,
    filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
  };
  return {style, visible: t >= t0 && L.opacity > 0};
}
