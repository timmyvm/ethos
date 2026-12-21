// Small, deterministic motion helpers. Every scene is a pure function of its
// local time t (seconds since the scene's first frame), so any frame renders
// the same way in any order.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix3 = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] => [
  lerp(a[0], b[0], k),
  lerp(a[1], b[1], k),
  lerp(a[2], b[2], k),
];

/** 0 before a, 1 after b, linear between. */
export const seg = (t: number, a: number, b: number) => (b <= a ? (t >= a ? 1 : 0) : clamp((t - a) / (b - a)));

export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
export const easeIn = (k: number) => k * k * k;
export const smooth = (t: number, a: number, b: number) => easeInOut(seg(t, a, b));
export const out = (t: number, a: number, b: number) => easeOut(seg(t, a, b));

/** A springy 0 -> 1 with overshoot, starting at `at`, settling over `dur`. */
export const pop = (t: number, at: number, dur = 0.45) => {
  if (t <= at) return 0;
  const k = (t - at) / dur;
  if (k >= 1.6) return 1;
  return 1 - Math.exp(-5.2 * k) * Math.cos(8.5 * k);
};

/** 0 -> 1 -> 0, a quick hit centred a little after `at`. */
export const bump = (t: number, at: number, dur = 0.3) => {
  const k = (t - at) / dur;
  if (k <= 0 || k >= 1) return 0;
  return Math.sin(Math.PI * k);
};

/** A decaying shake for impacts: returns an offset in [-1, 1]. */
export const shake = (t: number, at: number, dur = 0.4, hz = 22) => {
  const k = (t - at) / dur;
  if (k <= 0 || k >= 1) return 0;
  return Math.sin((t - at) * hz * Math.PI * 2) * (1 - k) * (1 - k);
};

/** Deterministic pseudo-random in [0, 1) for a seed. */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export type Span = {s: number; e: number};

/** Mouth opening for lip flap: open while inside a spoken word, closed in gaps. */
export const talk = (t: number, words: Span[], rate = 9) => {
  for (const w of words) {
    if (t >= w.s - 0.02 && t <= w.e + 0.02) {
      const phase = (t - w.s) * rate;
      return 0.3 + 0.7 * Math.abs(Math.sin(phase * Math.PI));
    }
  }
  return 0;
};

/** A blink every few seconds: 1 = eyes shut. */
export const blink = (t: number, seed = 0) => {
  const period = 2.6 + rand(seed) * 1.4;
  const k = ((t + rand(seed + 1) * period) % period) / period;
  const d = (k - 0.96) / 0.04;
  return d > 0 ? Math.sin(Math.PI * d) : 0;
};

/** Walk / run cycle angles for limbs. */
export const stride = (t: number, hz: number, amp: number) => Math.sin(t * hz * Math.PI * 2) * amp;
