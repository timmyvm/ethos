import { loadKit } from "@/components/SoundUnlock";

/**
 * What the Log's line sounds like under a thumb: one soft note a bar, as high as the bar is tall.
 * There are only five of them to an octave, so whatever somebody's recordings are, running along
 * them is in tune, and a climb is heard as one. The best has its own octave on top.
 *
 * Silent with sounds off, and while a recording sounds (lib/sound.ts).
 */
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const LOWEST_HZ = 330;
/** closer than this together they are a noise and not notes */
const APART_MS = 34;

/** The note for a bar that is `h` tall, from a third to one. */
export function noteFor(h: number): number {
  const up = Math.min(1, Math.max(0, (h - 1 / 3) / (2 / 3)));
  return LOWEST_HZ * 2 ** (STEPS[Math.round(up * (STEPS.length - 1))] / 12);
}

let last = -Infinity;
export function playNote(h: number, best = false): void {
  const now = performance.now();
  if (now - last < APART_MS) return;
  last = now;
  const freq = noteFor(h);
  const note = (f: number, peak: number, ms: number) => ({ type: "sine" as const, freq: f, endFreq: f, peak, attackS: 0.004, decayS: ms / 1000, at: 0 });
  void loadKit().then((kit) => kit.playBlips(best ? [note(freq, 0.04, 90), note(freq * 2, 0.018, 150)] : [note(freq, 0.04, 70)]), () => {});
}
