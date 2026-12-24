/**
 * What the phone heard, as the line draws it (components/press/Line.tsx): each
 * of its places is a bar as tall as they were loud in it, and a dot where they
 * were quiet.
 *
 * It is read off the loudness the recorder keeps anyway (lib/envelope.ts, twenty
 * a second), against this take's own room and this take's own voice, so a quiet
 * talker on a tram and a loud one in a kitchen both fill the line. The recorder
 * draws it while they talk and the wait draws it after, from the same numbers by
 * the same rule, so nothing about it changes when they press stop.
 */

import { ENVELOPE_RATE, VOICED_THRESHOLD, calibrate } from "./envelope";

/** the room, and how far above it this person's voice stands */
export interface Ear { room: number; voice: number }

/**
 * The least a voice can stand above its room, in the envelope's own units (four
 * times the RMS). A mic somebody's thumb is over hears nothing but the room
 * breathing: measured against itself that would be a loud take, and it is a row
 * of dots.
 */
const LEAST = 0.08;
/** how much of a place has to be talking for it to stand up */
const SAID = 0.4;
/** a bar is never as low as a dot */
const LOW = 0.18;

export function earOf(levels: number[]): Ear {
  const { noise, speech } = calibrate({ levels, rate: ENVELOPE_RATE });
  return { room: noise, voice: Math.max(LEAST, speech - noise) };
}

/** One place on the line, from the samples in it: 0 for a dot, or how tall its bar is, up to 1. */
export function place(levels: readonly number[], from: number, to: number, ear: Ear): number {
  const a = Math.max(0, Math.floor(from));
  const b = Math.min(levels.length, Math.max(a + 1, Math.floor(to)));
  let heard = 0;
  let said = 0;
  let loud = 0;
  for (let i = a; i < b; i++) {
    /* a sample the phone never heard says nothing, not even that it was quiet */
    if (!Number.isFinite(levels[i])) continue;
    heard++;
    const up = Math.min(1, Math.max(0, (levels[i] - ear.room) / ear.voice));
    if (up < VOICED_THRESHOLD) continue;
    said++;
    loud += up;
  }
  if (!heard || said / heard < SAID) return 0;
  /* how loud they were while they were talking, and how much of it was talking */
  return Math.min(1, LOW + (1 - LOW) * (loud / said) ** 1.15 * (0.5 + 0.5 * (said / heard)));
}

/** A whole recording across the line, first word to last. */
export function lineOf(levels: number[], places = 48): number[] {
  if (levels.length === 0) return Array(places).fill(0);
  const ear = earOf(levels);
  const each = levels.length / places;
  return Array.from({ length: places }, (_, i) => place(levels, i * each, (i + 1) * each, ear));
}
