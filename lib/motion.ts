/**
 * The durations and curves JavaScript drives: a fade, and the reel. What a finger
 * drags runs on lib/spring.ts, and what moves by itself rides `--move`
 * (app/globals.css).
 *
 * The same numbers stand in app/globals.css as `--duration-*` and `--ease-*`, and
 * lib/motion.test.ts holds the two together. Anything that reads one from here has to
 * honour `prefersReducedMotion()` (lib/prefs.ts) as well: on the CSS side that is
 * `data-motion="reduce"` on <html>.
 */

export const DURATION = {
  /** A fade, in or out. */
  base: 200,
} as const;

/** ease-out-quart — quick off the mark, gentle landing. The default. */
export const EASE_OUT = "cubic-bezier(0.25, 1, 0.5, 1)";

/** Symmetric, for something that has to come back the way it went. */
export const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";

/**
 * The spin: another topic for the weekly boss (components/Reel.tsx). It runs far past
 * everything else here on purpose: at 300ms the draw was over before anybody saw it was
 * one, and a first-time user asked for longer.
 *
 * The shape is a function of time (`spinAt`), not a cubic-bezier, because one bezier
 * cannot do both halves: it slows at a steady rate, so the last few candidates pass
 * visibly late, and it reaches the landing still MOVING, so the swing past is a bounce
 * and not a hold with the first line clipped.
 */
export const SPIN = {
  /** Tap to hand-back: the travel, the bounce and the pop. */
  ms: 2200,
  /** Candidates that go past before the one it lands on. */
  lead: 18,
  /** Share of `ms` spent reaching the landing. That moment is the stop:
      the tick and the pop. */
  travel: 0.84,
  /** Share of the travel run at the speed it lands with, so it arrives
      moving; the rest brakes at a steady rate. */
  carry: 0.2,
  /** The bounce past the landing and back, in ms. */
  bounce: 140,
  /** The landed prompt's pop, from the stop, in ms. */
  pop: 320,
} as const;

type Spin = { [K in keyof typeof SPIN]: number };

/**
 * The same reel where another one is only another one, and people press for one after
 * another: today's topic, a claim to argue about. Six go past in 520ms, it gives a little
 * as it stops, and there is nothing to celebrate.
 */
export const QUICK: Spin = { ms: 640, lead: 5, travel: 520 / 640, carry: 0.34, bounce: 90, pop: 0 };

/** The ms from the tap at which the reel reaches the landing. */
export function spinStop(spec: Spin = SPIN): number {
  return spec.ms * spec.travel;
}

/**
 * Where the reel is, in cells, `t` ms after the tap. `landing` is the
 * cell it stops on. Up to the stop: steady braking from about eighteen
 * cells a second, arriving at `carry` of its average speed. After: a
 * damped swing that leaves the landing at that speed, peaks a few
 * pixels past inside a tenth of a second and is back by `bounce` (a
 * sub-pixel dip after that, then exactly home).
 */
export function spinAt(t: number, landing: number, spec: Spin = SPIN): number {
  const stop = spinStop(spec);
  if (t <= 0) return 0;
  if (t < stop) {
    const left = 1 - t / stop;
    return landing * (1 - spec.carry * left - (1 - spec.carry) * left * left);
  }
  const speed = (landing * spec.carry) / stop;
  const w = Math.PI / spec.bounce;
  const since = t - stop;
  if (since >= spec.bounce * 2) return landing;
  return landing + (speed / w) * Math.exp((-2 * since) / spec.bounce) * Math.sin(w * since);
}

/** When what it lands on takes the window, half a cell in: from here it comes up from dim, and is full at the stop. */
export function spinArrives(landing: number, spec: Spin = SPIN): number {
  let t = 0;
  while (spinAt(t, landing, spec) < landing - 0.5) t += 4;
  return t;
}
