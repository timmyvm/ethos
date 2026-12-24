/**
 * What a deleted recording had used up. The free plan has a round a day of the day's Premium
 * game, a boss a week and three rounds of Hostile Q&A a day, and the phone counts them from
 * the recordings in the Log: so one deleted gave its round back, and the day's game was free
 * for as long as somebody cared to delete it. What stays is which it was and when, for as
 * long as a week needs: nothing that was said in it, and no number. The server has its own
 * (lib/rounds-played.ts), and this is the phone not offering what it would not count.
 */

import { phoneAccount } from "./phone-session";
import { phoneStore } from "./store";

export const SPENT_KEY = "ethos.spent";
/** A boss is the week's, and its Monday can be seven days gone. */
const KEPT_MS = 8 * 86_400_000;

interface Spent {
  id: string;
  lesson_id: string;
  created_at: string;
  /** whose it was; null where the phone could not say */
  of: string | null;
}
/** As much of a recording as says what it used. */
export interface Used {
  id: string;
  lesson_id: string | null;
  created_at: string;
  ethos_index?: number | null;
}

/** A round of a game, a Hostile Q&A opening, and a boss that was scored: one too short never took the week (lib/boss.ts). */
const uses = (r: Used): boolean => /^game:|^hostile-take$/.test(r.lesson_id ?? "") || ((r.lesson_id ?? "").startsWith("boss:") && typeof r.ethos_index === "number");

function kept(): Spent[] {
  try {
    const all = JSON.parse(phoneStore.getItem(SPENT_KEY) ?? "[]") as unknown;
    return Array.isArray(all) ? (all as Spent[]).filter((s) => typeof s?.id === "string" && typeof s.lesson_id === "string" && Date.parse(s.created_at) > Date.now() - KEPT_MS) : [];
  } catch {
    return [];
  }
}
function keep(all: Spent[]): void {
  if (all.length) phoneStore.setItem(SPENT_KEY, JSON.stringify(all));
  else phoneStore.removeItem(SPENT_KEY);
}

/** These are being deleted: what each had used stays used. */
export function spend(rows: readonly Used[], of: string | null = phoneAccount()): void {
  const more = rows.filter(uses).map((r) => ({ id: r.id, lesson_id: r.lesson_id!, created_at: r.created_at, of }));
  if (more.length) keep([...kept().filter((s) => !more.some((m) => m.id === s.id)), ...more]);
}

/** It was not deleted after all, so it counts for itself. */
export function unspend(id: string): void {
  const all = kept();
  if (all.some((s) => s.id === id)) keep(all.filter((s) => s.id !== id));
}

/** Theirs, as the rows an allowance is counted from: with no id, because there is nothing behind one to open. */
export function spent(): { lesson_id: string; created_at: string }[] {
  const all = kept();
  if (all.length === 0) return [];
  const me = phoneAccount();
  return all.filter((s) => s.of === null || s.of === me).map(({ lesson_id, created_at }) => ({ lesson_id, created_at }));
}
