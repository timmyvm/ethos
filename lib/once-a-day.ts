/**
 * Something Today says once a day and then leaves alone: that the week's boss is
 * open. It takes the row under the record (lib/home.ts ROW_ORDER), and that row is
 * the door to the lessons, so once it has been seen that day it goes back to being
 * the door.
 *
 * Kept on this phone. One that will not store it says it again, which costs nothing.
 */
import { localDay } from "./home";
import { phoneStore } from "./store";

export const ONCE_KEY = "ethos.today.once";

function read(now: Date): string[] {
  try {
    const p = JSON.parse(phoneStore.getItem(ONCE_KEY) ?? "null") as { day?: unknown; said?: unknown } | null;
    return p?.day === localDay(now) && Array.isArray(p.said) ? p.said.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}
export const saidToday = (what: string, now: Date): boolean => read(now).includes(what);
export function sayToday(what: string, now: Date): void {
  const said = read(now);
  if (said.includes(what)) return;
  phoneStore.setItem(ONCE_KEY, JSON.stringify({ day: localDay(now), said: [...said, what] }));
}
