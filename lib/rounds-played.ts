/**
 * A round is played once, whatever becomes of its recording. The free plan has one a day of
 * the day's Premium game, and it was counted from the recordings alone (lib/db.ts
 * `gameRoundsBetween`), so one deleted gave the round back.
 *
 * What stays of it is which game and when: no words and no number. It is a row in the table
 * the limiter keeps, as Hostile Q&A's rounds are, which deleting a recording does not touch,
 * which is swept after two days (0038), and which goes with the account.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { gameOfLessonId, needsPremium } from "./games";

const played = (gameId: string, userId: string) => `round:${gameId}:u:${userId}`;
/** The sweep's (0038). A day somewhere on earth is over well before it. */
const KEPT_MS = 2 * 86_400_000;

export interface PlayedRow {
  lesson_id: string | null;
  created_at: string;
}

/** These recordings are being deleted. A round that cannot be written down goes with its recording all the same: that is what they asked for, and it costs one round too many. */
export async function keepRounds(db: SupabaseClient, userId: string, rows: readonly PlayedRow[]): Promise<void> {
  const rounds = rows.flatMap((r) => {
    const game = gameOfLessonId(r.lesson_id);
    return game && needsPremium(game) && Date.parse(r.created_at) > Date.now() - KEPT_MS ? [{ subject: played(game.id, userId), at: r.created_at }] : [];
  });
  if (rounds.length === 0) return;
  const { error } = await db.from("rate_limits").insert(rounds);
  if (error) console.error("rounds not kept", error.message);
}

/** How many of one game's rounds between two instants have been deleted since. Unread is none: the ones still there are counted anyway. */
export async function deletedRounds(db: SupabaseClient, userId: string, gameId: string, from: Date, to: Date): Promise<number> {
  const { count } = await db
    .from("rate_limits")
    .select("id", { count: "exact", head: true })
    .eq("subject", played(gameId, userId))
    .gte("at", from.toISOString())
    .lt("at", to.toISOString());
  return count ?? 0;
}
