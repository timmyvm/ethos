/**
 * XP, paid and read (#485). One number decides what a recording pays,
 * and the server's save (lib/db.ts `saveRep`) and every screen that says
 * it read this one, so a line on You can never promise a figure the
 * server does not pay.
 *
 * What pays: every recording an account stores that earns a star,
 * Today's practice and a lesson's alike, pays `XP_PER_RECORDING` times
 * its multiplier: 1 for a plain take, more with difficulty turned up
 * (lib/stress-mods.ts), on a game's level (lib/games.ts) or the boss
 * (lib/boss.ts), capped at MAX_XP_MULTIPLIER. A take that earns no star
 * (#504: under 20 words, or one phrase on repeat) pays nothing (#510,
 * Timothy 18 Nov, on "a recording with no stars still earns 10 XP":
 * "drop it"), on every path that stores one: the daily, a lesson, the
 * boss, a game round, Hostile, an upload (`xpForTake`). A take sent with
 * no session is stored nowhere and pays nothing (app/api/analyze).
 *
 * Pure: no React, no network. The level curve is lib/level.ts.
 */

import { levelFromXp, xpForLevel } from "./level";

/** XP a plain recording pays, before any multiplier (DECISIONS #16). */
export const XP_PER_RECORDING = 10;

/** What a take with this multiplier pays when it pays: never under 1, as the server rounds it. */
export function xpPaid(multiplier = 1): number {
  const m = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
  return Math.max(1, Math.round(XP_PER_RECORDING * m));
}

/**
 * What one stored take pays (#510): nothing for a take that earned no
 * star, else `xpPaid` of its multiplier. The save (lib/db.ts `saveRep`)
 * pays through it and the server's answer carries what it paid, so the
 * results' "+20 XP" and You's level move by the same number. Stars
 * are the measured ones (lib/metrics.ts `starsFor`), never the stored
 * column, which says 1 for a 0 until migration 0035 is applied.
 */
export function xpForTake(stars: number, multiplier = 1): number {
  return Number.isFinite(stars) && stars >= 1 ? xpPaid(multiplier) : 0;
}

interface XpStanding {
  level: number;
  /** XP still to earn before the next level. */
  toNext: number;
  /** The next level's number. */
  next: number;
}

/** Where a total stands on the curve, the distance to the next level first. */
export function xpStanding(total: number): XpStanding {
  const t = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  const { level, intoLevel, forNext } = levelFromXp(t);
  return { level, toNext: forNext - intoLevel, next: level + 1 };
}

/**
 * What the next level takes, in XP ("10 XP to level 2"): You says it after the level
 * they are on. Timothy, 16 Nov, on "40 of 50 to level 2": somebody reading that for
 * the first time has to do the sum to know how far it is, so this is its answer.
 */
export function levelLine(total: number): string {
  const s = xpStanding(total);
  return `${s.toNext} XP to level ${s.next}`;
}

/** The same way as a line of so many places (components/press/Line.tsx): how many of them are up. Never all: a full one would be the next level. */
export function levelBars(total: number, places: number): number {
  const { level, toNext, next } = xpStanding(total);
  const span = xpForLevel(next) - xpForLevel(level);
  return Math.min(places - 1, Math.ceil((1 - toNext / span) * places));
}

/** XP earned since the start of `now`'s day, on the phone's own calendar. */
export function xpToday(rows: readonly { amount: number; created_at: string }[], now = new Date()): number {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return rows.filter((r) => new Date(r.created_at) >= start).reduce((a, r) => a + (Number(r.amount) || 0), 0);
}
