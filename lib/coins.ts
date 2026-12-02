/**
 * Coins — the currency, without a shop (decisions 11 Aug, §4).
 *
 * Coins ship now and there is deliberately nothing to spend them on yet.
 * That creates one specific hazard: by the time a sink exists, everyone
 * has a huge balance and whatever it sells is instantly affordable. The
 * fix is to price the first shop item BEFORE building it and set the earn
 * rate backwards from that — a first item worth about two weeks of
 * practice, at one coin per streak day, prices at 14.
 *
 * What earns a coin is a DAY YOU SPOKE. Not opening the app (§5 kills
 * sign-in gifts for exactly this reason: it rewards the easy part), not a
 * day a freeze rescued (a freeze protected you, it didn't train you), and
 * not per rep — three reps on Sunday is one coin, the same as one.
 *
 * The store is an append-only ledger rather than a mutable integer, so
 * the rate can be re-tuned or retro-adjusted later without corrupting
 * history. Everything in this file is pure; the writes live in
 * `coin-sync.ts`.
 */

/** One coin per day you actually spoke. */
export const COIN_PER_STREAK_DAY = 1;

/**
 * One coin for a week you closed the daily challenge on five days
 * (DECISIONS #281).
 *
 * Weekly rather than daily, and that is an economy decision rather than
 * a taste one. The streak-day coin already fires for the same recording
 * that closes a challenge, so a daily one would be two rows for one
 * act; and it would double the earn rate that `FIRST_SHOP_ITEM_PRICE`
 * was set backwards from, which is the one number holding the shop's
 * pricing together. Deterministic, printed, never variable: there is no
 * randomness anywhere in this economy on purpose.
 */
export const COIN_PER_CHALLENGE_WEEK = 1;
export const CLOSES_PER_WEEK_COIN = 5;

/**
 * The anchor. Not built, not decided as a feature — decided as a PRICE,
 * which is the only part the earn rate needs today. Two weeks of practice
 * for the first thing worth buying.
 */
export const FIRST_SHOP_ITEM_PRICE = 14;

export interface CoinRow {
  id: string;
  kind: "earned" | "spent";
  amount: number;
  reason: string;
  earned_on: string | null;
  created_at: string;
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

/** Earned minus spent. Never derived from a counter someone can drift. */
export function balance(ledger: CoinRow[]): number {
  return ledger.reduce(
    (n, r) => n + (r.kind === "earned" ? r.amount : -r.amount),
    0
  );
}

export function totalEarned(ledger: CoinRow[]): number {
  return ledger
    .filter((r) => r.kind === "earned")
    .reduce((n, r) => n + r.amount, 0);
}

/**
 * Local days with a rep in them that haven't been paid yet, oldest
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

/**
 * Progress toward the first thing worth buying. Written when the shop
 * was still deferred, to keep the balance from being a pile with no
 * meaning; it survives the shop opening because the framing was never
 * about the shop's absence — a number going somewhere named beats a
 * number going nowhere either way.
 */
export function towardFirstItem(current: number): {
  price: number;
  toGo: number;
  fraction: number;
} {
  const toGo = Math.max(0, FIRST_SHOP_ITEM_PRICE - current);
  return {
    price: FIRST_SHOP_ITEM_PRICE,
    toGo,
    fraction: Math.min(1, current / FIRST_SHOP_ITEM_PRICE),
  };
}

/**
 * Weeks that earned the challenge coin and have not been paid, oldest
 * first. Same no-op-on-rerun shape as `unpaidDays`, for the same
 * reason: it is called on load and must never double-pay.
 *
 * `closes` is one entry per week (its Monday, and how many days in it
 * closed), computed from the recordings by lib/challenge.ts. Nothing
 * about this is stored anywhere but the ledger.
 */
export function unpaidChallengeWeeks(
  closes: { week: string; closed: number }[],
  ledger: CoinRow[]
): string[] {
  const paid = new Set(
    ledger
      .filter((r) => r.reason === "challenge_week" && r.earned_on)
      .map((r) => r.earned_on as string)
  );
  return closes
    .filter((c) => c.closed >= CLOSES_PER_WEEK_COIN && !paid.has(c.week))
    .map((c) => c.week)
    .sort();
}

/** Did today already pay out? Drives the "+1" on the results screen. */
export function earnedToday(ledger: CoinRow[], now = new Date()): boolean {
  const today = dayKey(now);
  return ledger.some((r) => r.reason === "streak_day" && r.earned_on === today);
}

/*
 * Comeback pays most (#535, docs/growth/casinos.md feature 6). The first
 * day you speak after a day you didn't pays 3 coins instead of 1: the
 * day's coin and these 2. It pays the recording, never the absence: no
 * "we miss you", nothing for opening the app (§5), and a freeze that
 * covered the missed day changes nothing, because the day was still not
 * spoken. Your first day ever is a start, not a comeback.
 *
 * Paid from the day it shipped, never backfilled: a long-time account
 * opening this build would otherwise find a pile of coins for every
 * gap it ever had, and the shop's prices were set against the earn
 * rate (FIRST_SHOP_ITEM_PRICE).
 */
export const COMEBACK_BONUS = 2;
export const COMEBACK_COINS = COIN_PER_STREAK_DAY + COMEBACK_BONUS;
export const COMEBACK_FROM = "2026-12-02";
/** The one line beside the take's number, its count from the constants above. */
export const COMEBACK_LINE = `${COMEBACK_COINS} coins for coming back`;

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
