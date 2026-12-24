/**
 * Earned spin (#539, docs/growth/casinos.md feature 8): the reel as a
 * reward for a real event. Three stars on a take this week, or a comeback
 * day this week (#535), earns one more spin of the boss wheel on top of a
 * free account's two (#181). It pays a topic, never coins, XP or a
 * number. One a week, however many it is earned by.
 */

import { comebackDays } from "./coins";
import { dayKey } from "./days";
import { weekStart } from "./level";

export type SpinEarned = "stars" | "comeback";

/** What earned this week's extra spin, read from the recordings, or null. */
export function earnedSpin(
  reps: readonly { created_at: string; stars: number; mode?: string | null }[],
  now: Date = new Date()
): SpinEarned | null {
  const from = weekStart(now).getTime();
  const to = from + 7 * 86_400_000;
  const inWeek = (at: number) => at >= from && at < to;
  if (reps.some((r) => r.mode !== "boss" && r.stars >= 3 && inWeek(Date.parse(r.created_at)))) return "stars";
  const monday = dayKey(new Date(from));
  const sunday = dayKey(new Date(to - 1));
  if (comebackDays(reps.map((r) => new Date(r.created_at))).some((d) => d >= monday && d <= sunday)) return "comeback";
  return null;
}

/** The counter's reason while the earned spin is unspent: "one for three stars". */
export function spinReason(earned: SpinEarned): string {
  return earned === "stars" ? "one for three stars" : "one for coming back";
}
