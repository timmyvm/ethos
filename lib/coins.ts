/**
 * Coins: what a day spoken pays, and what is held (decisions 11 Aug, §4).
 *
 * What earns one is a DAY YOU SPOKE. Not opening the app (§5: that rewards the easy
 * part), not a day covered by a day off, and not each recording: three on a Sunday
 * is one coin, the same as one.
 *
 * The ledger is only ever added to, never a number somebody can overwrite, so what a
 * day pays can change later and nobody's history has to. Everything here is pure;
 * the writes are in lib/coin-sync.ts, and what things cost is in lib/shop.ts.
 */

import { dayKey } from "./days";

/** One coin per day you actually spoke. */
export const COIN_PER_STREAK_DAY = 1;

export interface CoinRow {
  id: string;
  kind: "earned" | "spent";
  amount: number;
  reason: string;
  earned_on: string | null;
  created_at: string;
}

/** Earned minus spent. Never derived from a counter someone can drift. */
export function balance(ledger: CoinRow[]): number {
  return ledger.reduce(
    (n, r) => n + (r.kind === "earned" ? r.amount : -r.amount),
    0
  );
}

/**
 * Local days with a recording in them that haven't been paid yet, oldest
 * first. Re-running is a no-op, which is the property that lets this be
 * called on every screen load without bookkeeping.
 */
export function unpaidDays(repDates: Date[], ledger: CoinRow[]): string[] {
  const paid = new Set(
    ledger
      .filter((r) => r.reason === "streak_day" && r.earned_on)
      .map((r) => r.earned_on as string)
  );
  const days = new Set(repDates.map(dayKey));
  return [...days].filter((d) => !paid.has(d)).sort();
}

/*
 * The first day they speak after a day they did not pays 3 coins, not 1: the day's
 * coin and these 2 (#535). It pays the recording, never the absence, so nothing
 * comes for opening the app, and a day off that covered the gap changes nothing.
 * The first day ever is a start, not a return.
 *
 * Paid from the day it shipped and never for earlier gaps: a long account would
 * have opened on a pile of coins the Shop's prices were never set against.
 */
export const COMEBACK_BONUS = 2;
export const COMEBACK_COINS = COIN_PER_STREAK_DAY + COMEBACK_BONUS;
const COMEBACK_FROM = "2026-12-02";

function dayBefore(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}

/** Local days that came back after a day with no recording, oldest first. */
export function comebackDays(repDates: Date[]): string[] {
  const spoke = new Set(repDates.map(dayKey));
  const days = [...spoke].sort();
  return days.filter((d, i) => i > 0 && !spoke.has(dayBefore(d)) && d >= COMEBACK_FROM);
}

/** Comeback days not yet paid. Re-running is a no-op, as `unpaidDays`. */
export function unpaidComebacks(repDates: Date[], ledger: CoinRow[]): string[] {
  const paid = new Set(
    ledger.filter((r) => r.reason === "comeback" && r.earned_on).map((r) => r.earned_on as string)
  );
  return comebackDays(repDates).filter((d) => !paid.has(d));
}

/**
 * Is a take recorded at `now` the comeback, read from the recordings
 * before it: the day's first, after a day with none, and not your first
 * day. On a repair day (#518) that is the first of the two recordings.
 */
export function isComebackTake(before: readonly { created_at: string }[], now: Date): boolean {
  const today = dayKey(now);
  if (today < COMEBACK_FROM) return false;
  const days = new Set(before.map((r) => dayKey(new Date(r.created_at))));
  if (days.has(today) || days.has(dayBefore(today))) return false;
  return [...days].some((d) => d < today);
}
