/**
 * The glance's haptics, worked out from its sounds (#505, #571, the YAY
 * wave): each sound the glance plays has the moment it is felt as, at
 * the same ms, so a star is felt as its ding plays and its star stamps.
 * The moment's own score then puts each pulse on that sound's hit
 * (lib/haptics.ts). Pure, so the table and the budget are tested without
 * a phone.
 *
 *   the count passes your line ("line")      lineCross
 *   each star ("star-1" to "-3")             starLand, steps 0 to 2
 *   three stars ("three")                    threeStars
 *   the take's top moment                    bossBeaten, mastered, levelUp, lessonDone,
 *                                            newBest, recordSet, roundWon, comeback
 *   a credited coin ("coin")                 coinsCredited, one per coin
 *
 * Nothing on a loss, in any channel (plan section 4): no near miss, no
 * settle on a take with no star; a take with no star has no sound, so it
 * has no haptic. One top moment, the one the sound picked (`topMoment`).
 * Reduced motion stills the picture only: the haptics keep their sounds'
 * times (the stars at 110, 230 and 350, `glanceCues`), so the stars are
 * still counted in the hand.
 */

import { HAPTIC_BUDGET, renderingFor, type Moment } from "./haptics";
import { glanceCues, type GlanceClock, type GlanceWin } from "./sound-recipes";

export type HapticCue = { moment: Moment; atMs: number; slot: string; step?: number };

/** A sound cue as any version of the kit writes it. */
type SoundCue = { sound: string; atMs: number; slot: string };

/** The moment each sound is felt as. A sound not named here is not felt (a count's ticks). */
export const SOUND_HAPTIC: Readonly<Record<string, { moment: Moment; step?: number }>> = {
  line: { moment: "lineCross" },
  "star-1": { moment: "starLand", step: 0 },
  "star-2": { moment: "starLand", step: 1 },
  "star-3": { moment: "starLand", step: 2 },
  three: { moment: "threeStars" },
  /* LAND STEP: delete with WP1's "payout" (three replaces it); until then today's kit still plays it. */
  payout: { moment: "threeStars" },
  round: { moment: "roundWon" },
  record: { moment: "recordSet" },
  best: { moment: "newBest" },
  lesson: { moment: "lessonDone" },
  level: { moment: "levelUp" },
  boss: { moment: "bossBeaten" },
  mastered: { moment: "mastered" },
  coin: { moment: "coinsCredited" },
  comeback: { moment: "comeback" },
  ding: { moment: "ding" },
  close: { moment: "ringClose" },
  pact: { moment: "pactKept" },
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

/** The ms between two coin pings (plan 5.1 `coinCues`). */
export const COIN_STEP_MS = 120;

/**
 * The header's "+N" as sound cues: one ping per coin the ledger wrote,
 * 120 ms apart, and the comeback's three as its own sound.
 * LAND STEP: swap for `coinCues` from lib/sound-recipes.ts (WP1, plan 5.1),
 * which this mirrors.
 */
export function coinPings(n: number, atMs: number): SoundCue[] {
  const count = Math.max(0, Math.floor(n));
  if (count === 3) return [{ sound: "comeback", atMs, slot: "coin-1" }];
  return Array.from({ length: count }, (_, k) => ({ sound: "coin", atMs: atMs + k * COIN_STEP_MS, slot: `coin-${k + 1}` }));
}

export type GlanceFacts = {
  /**
   * The coins the ledger credited on this glance that its sounds do not
   * already carry (a comeback in the top slot is a sound of its own), and
   * when the header's "+N" pops: the glance's last land + 300, or the
   * sync's answer if later (RepResult). Silent on a glance with no star.
   */
  coins?: { n: number; atMs: number } | null;
  /** Read before the plan, now ignored: a near miss, a starless settle and the comeback's own guess are gone (the comeback is the sound's top moment). */
  score?: number | null;
  line?: number | null;
  comeback?: boolean;
};

/** The transients one cue is felt as, on the glance's clock, through the plugin's score (the old app's calls where a moment has none). */
export function transientsOf(c: HapticCue): { at: number; i: number; s: number; land: boolean }[] {
  const r = renderingFor(c.moment, c.step);
  if (r.score) return r.score.transients.map((t) => ({ at: c.atMs + t.at, i: t.i, s: t.s, land: !!t.land }));
  return r.native.map((s) => ({ at: c.atMs + s.at, i: 0.5, s: 0.5, land: false }));
}

const countTransients = (cues: readonly HapticCue[]) => cues.reduce((n, c) => n + transientsOf(c).length, 0);

/**
 * Everything the glance is felt as, on its clock: its sounds' moments,
 * then the credited coins. A glance past the budget's 12 taps (three
 * stars, a huge top and a comeback's three coins) feels its trailing
 * coins as one tap on the first ping; the sound still counts each.
 */
export function glanceHaptics(win: GlanceWin, clock: GlanceClock, facts: GlanceFacts = {}): HapticCue[] {
  const stars = Math.max(0, Math.min(3, Math.round(win.stars)));
  if (stars === 0) return [];
  const out = hapticsForCues(glanceCues(win, clock));
  const coins = facts.coins;
  if (coins && coins.n > 0) {
    const felt = hapticsForCues(coinPings(coins.n, coins.atMs));
    if (felt.length && countTransients(out) + countTransients(felt) > HAPTIC_BUDGET.perGlance) {
      out.push({ moment: "coinsCredited", atMs: felt[0].atMs, slot: "coin-1" });
    } else out.push(...felt);
  }
  return out.sort((a, b) => a.atMs - b.atMs);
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
