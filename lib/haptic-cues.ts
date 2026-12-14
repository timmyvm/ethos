/**
 * The glance's haptics, worked out from its sounds (#505, #571): each
 * sound the glance plays has the moment it belongs to, at the same ms,
 * so a star is felt as its ding plays and its star lands. Pure, so the
 * table is tested without a phone.
 *
 *   the count passes your line ("line")   lineCross
 *   each star's ding ("star-1" to "-3")   starLand, light, medium, heavy
 *   the payout on three ("payout")        coinsPaid
 *   the take's top moment                 levelUp (a level, the boss), lessonDone, newBest, roundWon
 *
 * And three the sound kit leaves silent, because a haptic confirms a
 * landing without claiming a win: the count's stop on a take with no
 * star (`scoreSettle`), or 1 to 3 under your line (`nearMiss`, #49's
 * honest near miss: how close the number already is), and a comeback
 * (#535) where no bigger moment owns the glance. Reduced motion lands
 * everything at once, so it is one haptic: the biggest.
 */

import type { Moment } from "./haptics";
import { glanceCues, PAYOUT_LEAD_MS, topMoment, type Cue, type GlanceClock, type GlanceWin, type SoundId } from "./sound-recipes";

export type HapticCue = { moment: Moment; atMs: number; slot: string; step?: number };

/** The moment each of the glance's sounds is felt as. */
export const SOUND_HAPTIC: Partial<Record<SoundId, { moment: Moment; step?: number }>> = {
  line: { moment: "lineCross" },
  "star-1": { moment: "starLand", step: 0 },
  "star-2": { moment: "starLand", step: 1 },
  "star-3": { moment: "starLand", step: 2 },
  payout: { moment: "coinsPaid" },
  boss: { moment: "levelUp" },
  level: { moment: "levelUp" },
  lesson: { moment: "lessonDone" },
  best: { moment: "newBest" },
  round: { moment: "roundWon" },
};

/** Sound cues as haptic cues, slot for slot. */
export function hapticsForCues(cues: readonly Cue[]): HapticCue[] {
  const out: HapticCue[] = [];
  for (const c of cues) {
    const h = SOUND_HAPTIC[c.sound];
    if (h) out.push({ moment: h.moment, atMs: c.atMs, slot: c.slot, ...(h.step !== undefined ? { step: h.step } : {}) });
  }
  return out;
}

/** How far under your line still counts as close (#49: a near miss is surfaced, never hidden). */
export const NEAR_MISS_POINTS = 3;

export type GlanceFacts = {
  /** The take's Ethos number, or null when it has none. */
  score: number | null;
  /** Your line before this take (#532), or null. */
  line: number | null;
  /** A comeback take (#535). */
  comeback?: boolean;
};

/** Ranked, so reduced motion keeps the biggest. */
const WEIGHT: Partial<Record<Moment, number>> = {
  levelUp: 9,
  lessonDone: 8,
  newBest: 7,
  roundWon: 6,
  comeback: 5,
  coinsPaid: 4,
  starLand: 3,
  nearMiss: 2,
  scoreSettle: 1,
  lineCross: 0,
};

/**
 * Everything the glance is felt as, on its clock. The count's stop
 * (`clock.landAfter`) carries `scoreSettle` only on a take with no star:
 * otherwise the first star lands 60 ms after it and is that landing.
 */
export function glanceHaptics(win: GlanceWin, clock: GlanceClock, facts: GlanceFacts): HapticCue[] {
  const stars = Math.max(0, Math.min(3, Math.round(win.stars)));
  const land = clock.reduced ? 0 : clock.landAfter;
  const out = hapticsForCues(glanceCues(win, clock));
  const near =
    facts.score !== null && facts.line !== null && facts.line - facts.score >= 1 && facts.line - facts.score <= NEAR_MISS_POINTS;
  if (facts.score !== null) {
    if (near) out.push({ moment: "nearMiss", atMs: land, slot: "settle" });
    else if (stars === 0) out.push({ moment: "scoreSettle", atMs: land, slot: "settle" });
  }
  if (facts.comeback && topMoment(win) === null) {
    const done = land + Math.max(0, stars - 1) * clock.starStep + clock.starMs;
    const at = clock.reduced ? 0 : stars > 0 ? done + (stars === 3 ? PAYOUT_LEAD_MS : 0) : land + clock.starMs;
    out.push({ moment: "comeback", atMs: at, slot: "top" });
  }
  if (!clock.reduced || out.length <= 1) return out.sort((a, b) => a.atMs - b.atMs);
  const top = out.reduce((a, b) => ((WEIGHT[b.moment] ?? 0) > (WEIGHT[a.moment] ?? 0) || ((WEIGHT[b.moment] ?? 0) === (WEIGHT[a.moment] ?? 0) && (b.step ?? 0) > (a.step ?? 0)) ? b : a));
  return [{ ...top, atMs: 0, slot: "once" }];
}
