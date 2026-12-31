/**
 * What this phone has counted of somebody's recordings: what is earned and on which of
 * them (lib/achievements.ts `Earned`), and each skill all the way (lib/trait-sheet.ts
 * `Ways`).
 *
 * Past ninety recordings that takes a read of all of them, so it is done once, and what
 * is recorded after that is added to it. And what was won stays won: a recording that is
 * deleted takes neither the date nor the number with it.
 *
 * Ids, dates and numbers, never a word that was said. It names the account it is of, so
 * nobody else on this phone is ever shown it. What goes when is lib/clear-phone.ts.
 *
 * Beside them, and with them or without, is whether they have a boss's score to beat
 * (`boss`): a yes, and never the score.
 */

import type { Earned, Won } from "./achievements";
import type { Way, Ways } from "./trait-sheet";
import { phoneStore } from "./store";

export interface Count extends Earned {
  ways: Ways;
}

export const COUNT_KEY = "ethos.count";
/** Its shape. A new shape is a new number, and the recordings are counted again. */
const VERSION = 1;

/** This visit's own, for a phone that keeps nothing: a private window would read all of them on every look at You. */
let mine: { uid: string | null; count: Count } | null = null;

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isDate = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isWon = (v: unknown): v is Won => isObject(v) && typeof v.rep === "string" && isDate(v.at) && isNumber(v.n);
const isWay = (v: unknown): v is Way => isObject(v) && isDate(v.at) && Array.isArray(v.n) && v.n.every(isNumber);

/** Read back only in exactly that shape; anything else is nothing kept. */
export function countOf(raw: unknown): Count | null {
  if (!isObject(raw)) return null;
  const { to, of, longest, slips, rate, between, held, zone, won, ways } = raw;
  if (!isDate(to) || ![of, between, held, zone].every(isNumber) || ![longest, slips, rate].every((n) => n === null || isNumber(n))) return null;
  if (!isObject(won) || !Object.values(won).every(isWon) || !isObject(ways) || !Object.values(ways).every(isWay)) return null;
  return { to, of, longest, slips, rate, between, held, zone, won, ways } as Count;
}

/** What this phone has of this account, as it was put there. */
function keptOf(uid: string | null): { boss?: unknown } | null {
  try {
    const kept = JSON.parse(phoneStore.getItem(COUNT_KEY) ?? "null") as { v?: unknown; uid?: unknown; boss?: unknown } | null;
    return kept?.v === VERSION && kept.uid === uid ? kept : null;
  } catch {
    return null;
  }
}
/** What was counted for this account, or null: nothing was, or it was somebody else's. */
export function keptCount(uid: string | null): Count | null {
  return mine?.uid === uid ? mine.count : countOf(keptOf(uid));
}

/**
 * Whether there is a score to beat, as far as this phone knows. The poster in Games keeps its place for one while it is
 * read, and only then: for everybody else the key beside it is as wide in the first frame as it stays (app/games/page.tsx).
 */
export const keptBoss = (uid: string | null): boolean => keptOf(uid)?.boss === true;
/** Once they are read: there is one, or there is none (any more). */
export function keepBoss(uid: string | null, has: boolean): void {
  if (uid === null || has === keptBoss(uid)) return;
  const { boss: _, ...rest } = keptOf(uid) ?? {};
  phoneStore.setItem(COUNT_KEY, JSON.stringify({ v: VERSION, uid, ...rest, ...(has ? { boss: true } : null) }));
}

export function keepCount(uid: string | null, { to, of, longest, slips, rate, between, held, zone, won, ways }: Count): void {
  const count = { to, of, longest, slips, rate, between, held, zone, won, ways }, boss = keptBoss(uid);
  mine = { uid, count };
  phoneStore.setItem(COUNT_KEY, JSON.stringify({ v: VERSION, uid, ...count, ...(boss ? { boss } : null) }));
}

const NOTHING = { to: new Date(0).toISOString(), of: 0, longest: null, slips: null, rate: null, between: 0, held: 0, zone: 0, ways: {} };
/** One of them has been deleted, so its numbers go from here too, and all but what was won is counted again the next time it is wanted. */
export function countAgain(uid: string | null): void {
  const had = keptCount(uid);
  if (had) keepCount(uid, { ...NOTHING, won: had.won });
}

export function forgetCount(): void {
  mine = null;
  phoneStore.removeItem(COUNT_KEY);
}
