/**
 * The shake that makes the pact (#528): a jolt is a change in the phone's
 * acceleration bigger than JOLT between two readings, at least GAP_MS
 * after the last jolt; each one moves the promise STEP closer, and it
 * drains a little while the phone is still. Pure, so the numbers are
 * tested (lib/shake.test.ts) and the component only wires events to it.
 */

export type Vec = { x: number; y: number; z: number };

/** m/s² of change between two readings: a firm flick, not a walk. */
export const JOLT = 14;
/** Two readings this close are one shake, not two. */
export const GAP_MS = 110;
/** About seven shakes from nothing to a promise. */
export const STEP = 0.15;
/** Per second, while nothing shakes. */
export const DRAIN = 0.12;

export type ShakeState = { progress: number; lastJolt: number; prev: Vec | null };

export const START: ShakeState = { progress: 0, lastJolt: -Infinity, prev: null };

/** One motion reading in; the new state, and whether it was a jolt. */
export function onReading(s: ShakeState, a: Vec, now: number): { state: ShakeState; jolt: boolean } {
  const jolt =
    s.prev !== null && now - s.lastJolt >= GAP_MS && Math.hypot(a.x - s.prev.x, a.y - s.prev.y, a.z - s.prev.z) > JOLT;
  return {
    jolt,
    state: {
      prev: a,
      lastJolt: jolt ? now : s.lastJolt,
      progress: jolt ? Math.min(1, s.progress + STEP) : s.progress,
    },
  };
}

/** The drain over `dt` ms, never below zero, and never once it is made. */
export function drain(progress: number, dt: number): number {
  return progress >= 1 ? 1 : Math.max(0, progress - (DRAIN * dt) / 1000);
}
