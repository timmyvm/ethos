/**
 * What Today says once and then leaves alone: that the day is lit (components/record/Disc.tsx),
 * and that there is a new boss. He has the row under the record (lib/home.ts ROW_ORDER) on the
 * first day they open Today in his week, whichever that is, and on every other day it is the
 * lessons'.
 *
 * Kept on this phone: the last day it said anything, and what. One that will not store it says it
 * again, which costs nothing.
 */
import { localDay } from "./home";
import { weekStart } from "./level";
import { phoneStore } from "./store";

export const ONCE_KEY = "ethos.today.once";
/** What is said once. `week`: it is the first day they have opened Today in this week. */
type Once = "lit" | "week";

function kept(): { day: string; said: string[] } | null {
  try {
    const p = JSON.parse(phoneStore.getItem(ONCE_KEY) ?? "null") as { day?: unknown; said?: unknown } | null;
    return typeof p?.day === "string" && Array.isArray(p.said) ? { day: p.day, said: p.said.filter((k): k is string => typeof k === "string") } : null;
  } catch {
    return null;
  }
}
const onDay = (now: Date): string[] => { const p = kept(); return p?.day === localDay(now) ? p.said : []; };

export const saidToday = (what: Once, now: Date): boolean => onDay(now).includes(what);
export function sayToday(what: Once, now: Date): void {
  const said = onDay(now);
  /* a page left open says yesterday's as it lets go of it, and by then it is today */
  if (said.includes(what) || (kept()?.day ?? "") > localDay(now)) return;
  phoneStore.setItem(ONCE_KEY, JSON.stringify({ day: localDay(now), said: [...said, what] }));
}

/** Whether this is the first day of theirs in this boss's week: Today has said nothing since the Monday he came, or only today. */
export function bossIsNew(now: Date): boolean {
  const p = kept();
  return p?.day === localDay(now) ? p.said.includes("week") : !p || p.day < localDay(weekStart(now));
}
