/**
 * How many minutes somebody said they would talk each day: 1, 2 or 3 (the first
 * run's sixth question; "Each day" in You). It is a promise to themselves and
 * nothing is taken away for missing it. Today reads it ("0:31 of 2:00 today"),
 * and so does every number worked out from it.
 *
 * On this phone, like the rest of the first run's answers, and with them on the
 * account (lib/onboarding.ts).
 */
export type Daily = 1 | 2 | 3;
export const DAILY_KEY = "ethos.daily";
export const DAILY_DEFAULT: Daily = 1;

export function readDaily(): Daily {
  try {
    const n = Number(localStorage.getItem(DAILY_KEY));
    return n === 1 || n === 2 || n === 3 ? n : DAILY_DEFAULT;
  } catch {
    return DAILY_DEFAULT;
  }
}
export function writeDaily(n: Daily): void {
  try { localStorage.setItem(DAILY_KEY, String(n)); } catch {}
}
