/**
 * What a sound is felt as (#505, #571, the YAY wave): each sound of the score
 * (lib/score-show.ts) has the moment it is felt as, at the same ms, so a star is
 * felt as its ding plays and it lands. The moment's own score then puts each pulse
 * on that sound's hit (lib/haptics.ts). Pure, so the table and the budget are
 * tested without a phone.
 *
 *   each star ("star-1" to "-3")             starLand, steps 0 to 2
 *   three stars ("three")                    threeStars
 *   the number ("ding")                      ding
 *   the recording's top moment               bossBeaten, newBest, roundWon
 *   its groove landing                       ding, roundWon, lessonDone, levelUp, mastered
 *
 * Nothing on a loss, in any channel (plan section 4): a recording with no star has
 * no sound, so it has no haptic. One top moment, the one the sound picked
 * (`topMoment`).
 */

import { HAPTIC_BUDGET, renderingFor, type Moment } from "./haptics";

export type HapticCue = { moment: Moment; atMs: number; slot: string; step?: number };

/** A sound cue as any version of the kit writes it. */
type SoundCue = { sound: string; atMs: number; slot: string };

/** The moment each sound is felt as. A sound not named here is not felt (a tick). */
export const SOUND_HAPTIC: Readonly<Record<string, { moment: Moment; step?: number }>> = {
  "star-1": { moment: "starLand", step: 0 },
  "star-2": { moment: "starLand", step: 1 },
  "star-3": { moment: "starLand", step: 2 },
  three: { moment: "threeStars" },
  round: { moment: "roundWon" },
  best: { moment: "newBest" },
  lesson: { moment: "lessonDone" },
  level: { moment: "levelUp" },
  boss: { moment: "bossBeaten" },
  mastered: { moment: "mastered" },
  ding: { moment: "ding" },
  streak: { moment: "streakDay" },
  "streak-best": { moment: "streakBest" },
  "streak-milestone": { moment: "streakMilestone" },
  "streak-century": { moment: "streakCentury" },
  "streak-year": { moment: "streakYear" },
};

/** Sound cues as haptic cues, slot for slot. */
export function hapticsForCues(cues: readonly SoundCue[]): HapticCue[] {
  const out: HapticCue[] = [];
  for (const c of cues) {
    const h = SOUND_HAPTIC[c.sound];
    if (h) out.push({ moment: h.moment, atMs: c.atMs, slot: c.slot, ...(h.step !== undefined ? { step: h.step } : {}) });
  }
  return out;
}

/** The transients one cue is felt as, on the score's clock, through the plugin's score (the old app's calls where a moment has none). */
export function transientsOf(c: HapticCue): { at: number; i: number; s: number; land: boolean }[] {
  const r = renderingFor(c.moment, c.step);
  if (r.score) return r.score.transients.map((t) => ({ at: c.atMs + t.at, i: t.i, s: t.s, land: !!t.land }));
  return r.native.map((s) => ({ at: c.atMs + s.at, i: 0.5, s: 0.5, land: false }));
}

/**
 * What is wrong with a laid-out sequence against the budget (plan 2D):
 * empty when it keeps it. `top` names the slot of the top moment.
 */
export function glanceFindings(cues: readonly HapticCue[], top = "top"): string[] {
  const B = HAPTIC_BUDGET;
  const out: string[] = [];
  const all = cues
    .flatMap((c) => transientsOf(c).map((t) => ({ ...t, slot: c.slot, moment: c.moment })))
    .sort((a, b) => a.at - b.at);
  for (let k = 1; k < all.length; k++) {
    if (all[k].at - all[k - 1].at < B.gapMs) out.push(`${all[k - 1].moment}@${all[k - 1].at} and ${all[k].moment}@${all[k].at} closer than ${B.gapMs} ms`);
  }
  if (all.length > B.perGlance) out.push(`${all.length} transients, over ${B.perGlance}`);
  for (const t of all) {
    const n = all.filter((u) => u.at >= t.at && u.at < t.at + 1000).length;
    if (n > B.perSecond) {
      out.push(`${n} transients in the second from ${t.at}`);
      break;
    }
  }
  const topCue = cues.find((c) => c.slot === top);
  if (topCue) {
    const own = transientsOf(topCue);
    const first = Math.min(...own.map((t) => t.at));
    const before = all.filter((t) => t.slot !== top && t.at < first);
    const last = before.length ? Math.max(...before.map((t) => t.at)) : -Infinity;
    if (first - last < B.quietBeforeTopMs) out.push(`only ${first - last} ms of quiet before the top (${topCue.moment})`);
    const between = all.filter((t) => t.slot !== top && t.at >= first && t.at <= Math.max(...own.map((u) => u.at)));
    if (between.length) out.push(`${between.map((t) => t.moment).join(", ")} inside the top's own pattern`);
  }
  /* No continuous event under the stars. */
  const stars = all.filter((t) => t.moment === "starLand");
  for (const c of cues) {
    const sc = renderingFor(c.moment, c.step).score?.continuous;
    if (!sc) continue;
    const from = c.atMs + sc.at;
    const to = from + sc.ms;
    if (stars.some((t) => t.at >= from && t.at <= to)) out.push(`${c.moment}'s continuous event runs under a star`);
  }
  return out;
}
