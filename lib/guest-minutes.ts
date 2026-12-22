/**
 * Whisper minutes, metered for guests (#549, docs/scale/audit.md ABUSE-1).
 *
 * The limiter counts calls (lib/rate-limit.ts), and one call can carry
 * far more than a take: a script choosing its bitrate fits about 90
 * minutes in 4 MB, about $0.53 of Whisper, so the guest ceiling's 300
 * calls a day could cost about $160. Timothy, 2 Dec: "i dont have money".
 * So a guest's audio is metered in the minutes Whisper heard, per guest
 * and for every guest together, against a day's budget, and a guest's
 * file is capped in size so no single call can run far past it.
 *
 * Minutes are kept as rows in rate_limits (one row a minute, under their
 * own subjects), so the sweep that trims the limiter trims them too
 * (0038), and nothing new is stored. Accounts are never metered here:
 * their room is the account's 30 scored calls a day.
 */

import { supabaseAdmin } from "./db";

/**
 * A day's Whisper minutes, at $0.006 a minute: 20 for one guest (about
 * thirteen 90-second takes), 240 for every guest together ($1.44 a day
 * at most). Raise them when guests outgrow them; the log line says when.
 */
export const GUEST_MINUTES = { perGuest: 20, all: 240 } as const;

/** A guest's file at most: a 90-second take is about 360 KB, so 4 MB is ten times a take. */
export const GUEST_MAX_BYTES = 4 * 1024 * 1024;

/* The 413's line, in a module the recorder can read too (lib/take-outcome.ts). */
export { GUEST_TOO_BIG_COPY } from "./account-way";

const ALL = "whispermin:guest:all";
const own = (subject: string) => `whispermin:${subject}`;

/** Minutes a take is charged: Whisper's own length, a started minute counted whole, never none. */
export function minutesOf(durationS: number): number {
  return Math.max(1, Math.ceil((Number.isFinite(durationS) ? durationS : 0) / 60));
}

/** Whether a guest may send another take, read from the day's minutes so far. */
export function minutesVerdict(usedGuest: number, usedAll: number): { allowed: boolean; full: "guest" | "all" | null } {
  if (usedAll >= GUEST_MINUTES.all) return { allowed: false, full: "all" };
  if (usedGuest >= GUEST_MINUTES.perGuest) return { allowed: false, full: "guest" };
  return { allowed: true, full: null };
}

async function usedToday(subject: string): Promise<number> {
  const db = supabaseAdmin();
  if (!db) return 0;
  const { count, error } = await db
    .from("rate_limits")
    .select("id", { count: "exact", head: true })
    .eq("subject", subject)
    .gte("at", new Date(Date.now() - 86_400_000).toISOString());
  if (error) throw error;
  return count ?? 0;
}

/**
 * Room for a guest's next take, before Whisper. Fail-open, as the limiter
 * is: a meter that cannot read never stops practice; the call ceiling and
 * the providers' hard limits stand behind it.
 */
export async function guestMinutesRoom(subject: string): Promise<{ allowed: boolean; full: "guest" | "all" | null }> {
  try {
    const [guest, all] = await Promise.all([usedToday(own(subject)), usedToday(ALL)]);
    return minutesVerdict(guest, all);
  } catch (e) {
    console.error("guest-minutes read failed", (e as { code?: string })?.code ?? "unknown");
    return { allowed: true, full: null };
  }
}

/** Charge what Whisper heard, to the guest and to every guest, once it has answered. */
export async function chargeGuestMinutes(subject: string, durationS: number): Promise<void> {
  try {
    const db = supabaseAdmin();
    if (!db) return;
    const n = minutesOf(durationS);
    const at = new Date().toISOString();
    const rows = [own(subject), ALL].flatMap((s) => Array.from({ length: n }, () => ({ subject: s, at })));
    const { error } = await db.from("rate_limits").insert(rows);
    if (error) console.error("guest-minutes charge failed", error.code ?? "unknown");
  } catch (e) {
    console.error("guest-minutes charge threw", (e as { code?: string })?.code ?? "unknown");
  }
}
