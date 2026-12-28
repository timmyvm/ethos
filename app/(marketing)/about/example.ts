import { BAND, PER_RECORD, grooveOf, seeded, type Groove, type Hue } from "@/lib/record";

/**
 * What About shows people: one recording, and the forty four before it. All of
 * it is acted, and the page says so. It is in the shape a real one is kept in,
 * so it is drawn by the real parts and not by pictures of them.
 */

/** One recording: when they said um, where they went quiet, and how loud each forty eighth of it was, 0 to 100 (lib/envelope.ts keeps the same). */
export const TAKE = {
  seconds: 62,
  pace: 148,
  score: 612,
  ums: [0.6, 4.4, 22],
  quiet: [[9, 11.4], [17, 18.8], [30, 32.8], [44, 46.2]],
  loud: [52, 61, 83, 52, 34, 23, 36, 0, 0, 36, 89, 35, 44, 0, 0, 37, 71, 52, 78, 40, 34, 37, 44, 0, 0, 14, 28, 53, 69, 56, 43, 56, 46, 18, 0, 0, 28, 22, 54, 31, 61, 56, 42, 27, 72, 67, 31, 14],
} as const;
export const VOICE: readonly number[] = TAKE.loud.map((v) => v / 100);
/** the slots of the line its ums fall in */
export const UM_SLOTS: readonly number[] = TAKE.ums.map((u) => Math.floor((u / TAKE.seconds) * TAKE.loud.length));

const HUES: readonly Hue[] = ["pink", "blue", "amber", "teal", "violet"];
/** A record of them, nine of each skill, with fewer ums in it as it goes. The first is the one on the line above it. */
export function aRecord(): Groove[] {
  return Array.from({ length: PER_RECORD }, (_, i) => {
    const hue = HUES[Math.floor(i / BAND)];
    if (!i) return grooveOf({ seconds: TAKE.seconds, ums: TAKE.ums, pauses: TAKE.quiet.map(([a, b]) => ({ t: a, len: b - a })), loud: VOICE }, i, hue);
    const r = seeded(i + 5);
    const seconds = 42 + r() * 40;
    const phrases = 3 + Math.floor(r() * 3);
    const pauses = Array.from({ length: phrases - 1 }, (_, k) => ({ t: ((k + 1) / phrases + (r() - 0.5) * 0.12) * seconds, len: 1.2 + r() * 2.2 }));
    const ums = Array.from({ length: Math.max(0, Math.round(7 * Math.exp(-i / 16) + (r() - 0.62) * 2.6)) }, () => (0.02 + 0.95 * r() ** 1.5) * seconds);
    return grooveOf({ seconds, pauses, ums }, i + 101, hue);
  });
}
