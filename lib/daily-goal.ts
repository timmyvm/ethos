/**
 * How many minutes somebody said they would talk each day: 1, 2 or 3 (the first
 * run's fifth question; "Each day" in Settings). It is a promise to themselves
 * and nothing is taken away for missing it. Today reads it ("0:31 of 2:00
 * today"), and so does every number worked out from it.
 *
 * It lives on this phone, like the rest of the first run's answers, and goes to
 * the account with them (lib/answers-sync.ts), inside the plan that row already
 * keeps, so no table had to change. Somebody from before it was asked, on any
 * phone, reads 1: a minute a day is what Ethos has always been.
 */
import { readOnboarding, writeOnboarding } from "./answers";
import { phoneStore } from "./store";

export type Daily = 1 | 2 | 3;
export const DAILY_KEY = "ethos.daily";
export const DAILY_DEFAULT: Daily = 1;

/** A number of minutes that is one of the three, or null. */
export function cleanDaily(v: unknown): Daily | null {
  const n = typeof v === "string" ? Number(v) : v;
  return n === 1 || n === 2 || n === 3 ? n : null;
}

/** What they picked on this phone, or null when they have never been asked. */
export const chosenDaily = (): Daily | null => cleanDaily(phoneStore.getItem(DAILY_KEY));

/** What to reckon with: their pick, or one. */
export function readDaily(): Daily {
  return chosenDaily() ?? DAILY_DEFAULT;
}

/** On this phone only. Changing it for good is `saveDaily`. */
export const writeDaily = (n: Daily): void => phoneStore.setItem(DAILY_KEY, String(n));

/** Picked, or changed: kept here, and owed to the account until it has heard (`syncOnboarding`). */
export function saveDaily(n: Daily): void {
  writeDaily(n);
  const { done, owed } = readOnboarding();
  if (done) writeOnboarding({ synced: false, owed: [...owed, "daily"] });
}

/** Nothing said: the answer of somebody who turns out to be under 16 is not kept either. */
export const forgetDaily = (): void => phoneStore.removeItem(DAILY_KEY);

/** The minutes an account's stored plan carries, or null on one from before they were asked. */
export function dailyIn(plan: unknown): Daily | null {
  return plan && typeof plan === "object" ? cleanDaily((plan as { daily?: unknown }).daily) : null;
}
