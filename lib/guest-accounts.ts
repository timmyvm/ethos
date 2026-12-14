/**
 * The guest login's accounts, removed (docs/guest-login.md): the one a
 * device is in when it signs in with the guest login again, and every
 * one past 7 days, swept on the hourly reminder tick
 * (app/api/push/cron), and the one a guest signs out of (DELETE
 * /api/guest, asked by lib/auth.ts `signOutGuest`).
 *
 * Each goes through Delete my account's own path
 * (lib/account-delete.ts): the rows, the stored audio and the photo, a
 * plan if one was bought, then the auth user. And each only once the auth
 * server's own record says the guest login made it (lib/guest-address.ts
 * `isGuestAccount`: app_metadata's flag, which only the service role can
 * write, and the address naming the account's id). An account whose
 * user_metadata claims to be a guest is never touched.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteAccountEverything } from "./account-delete";
import { isGuestAccount } from "./guest-address";

/** How long a guest account is kept when nobody signs out of it. */
export const GUEST_KEEP_DAYS = 7;

/**
 * Accounts one tick removes at most. Each is several calls; the tick also
 * sends the hour's reminders. At the default ceiling of 40 a day, the 24
 * ticks a day have room for ten times that.
 */
export const SWEEP_PER_TICK = 10;

export type Wipe = "wiped" | "not-guest" | "young" | "gone" | "failed";

/**
 * Remove the account when, and only when, the auth server says the guest
 * login made it (and, with `madeBefore`, that it was made before then).
 * `gone`: there is no such account. `failed`: it is still there.
 */
export async function wipeGuestAccount(
  db: SupabaseClient,
  userId: string,
  opts: { madeBefore?: Date } = {}
): Promise<Wipe> {
  let found: Awaited<ReturnType<SupabaseClient["auth"]["admin"]["getUserById"]>>;
  try {
    found = await db.auth.admin.getUserById(userId);
  } catch (e) {
    console.error("guest wipe: account unread", (e as Error).message);
    return "failed";
  }
  const user = found.data?.user ?? null;
  if (!user) {
    const status = (found.error as { status?: number } | null)?.status;
    const missing = !found.error || status === 404 || /not found/i.test(found.error.message);
    return missing ? "gone" : "failed";
  }
  if (!isGuestAccount(user)) return "not-guest";
  if (opts.madeBefore) {
    const made = Date.parse(user.created_at ?? "");
    if (!Number.isFinite(made) || made >= opts.madeBefore.getTime()) return "young";
  }
  const gone = await deleteAccountEverything(db, userId);
  if (!gone.ok) {
    console.error("guest wipe: deletion stopped", gone.error);
    return "failed";
  }
  return "wiped";
}

export interface SweepReport {
  /** The list of guest accounts past 7 days was read. */
  read: boolean;
  swept: number;
  failed: number;
}

/**
 * Every guest account made more than 7 days ago, up to `limit` a call.
 * The list is the database's (0041 `guest_accounts`: the flag and the
 * address, oldest first); each one is checked again against the auth
 * server, flag, address and age, before it goes. A list that cannot be
 * read (0041 not applied) sweeps nothing and says so.
 */
export async function sweepGuestAccounts(
  db: SupabaseClient,
  now: Date = new Date(),
  limit: number = SWEEP_PER_TICK
): Promise<SweepReport> {
  const report: SweepReport = { read: false, swept: 0, failed: 0 };
  let ids: string[];
  try {
    const { data, error } = await db.rpc("guest_accounts", {
      p_older_than_hours: GUEST_KEEP_DAYS * 24,
      p_limit: limit,
    });
    if (error) {
      console.error("guest sweep: list unread", error.message);
      return report;
    }
    ids = ((data as { id?: unknown }[] | null) ?? [])
      .map((r) => r?.id)
      .filter((id): id is string => typeof id === "string")
      .slice(0, limit);
  } catch (e) {
    console.error("guest sweep: list unread", (e as Error).message);
    return report;
  }
  report.read = true;
  const madeBefore = new Date(now.getTime() - GUEST_KEEP_DAYS * 86_400_000);
  for (const id of ids) {
    const r = await wipeGuestAccount(db, id, { madeBefore });
    if (r === "wiped") report.swept++;
    else if (r === "failed") report.failed++;
  }
  return report;
}

/** A page of guest ids: guest_account_page()'s own size, and PostgREST's max_rows. */
export const GUEST_IDS_PAGE = 1000;

/** More pages than this is a list that never ends: a hundred thousand guest accounts. */
const GUEST_IDS_MAX_PAGES = 100;

/** The database has no guest_account_page() (0041 not applied): PostgREST's PGRST202, Postgres's 42883. */
function noSuchFunction(error: { code?: string } | null): boolean {
  return error?.code === "PGRST202" || error?.code === "42883";
}

/**
 * The ids of every guest account, for the counts that leave them out
 * (/active's testers and north star): every page of them, keyset on the
 * list's own order (0041 `guest_account_page`: created_at, then id), so a
 * sweep that fell behind never lets the thousand-and-first into the
 * counts. A database before 0041 has no guest accounts, so its missing
 * function is an empty list. Null for anything else, logged: the page
 * then says its counts may hold guest accounts.
 */
export async function guestAccountIds(db: SupabaseClient): Promise<Set<string> | null> {
  type Row = { id?: unknown; created_at?: unknown };
  const ids = new Set<string>();
  /** The last row of the page before: the next page starts after it. */
  let afterAt: string | null = null;
  let afterId: string | null = null;
  try {
    for (let page = 0; page < GUEST_IDS_MAX_PAGES; page++) {
      const args: Record<string, string> = afterAt && afterId ? { p_after_created: afterAt, p_after_id: afterId } : {};
      const read: { data: unknown; error: { code?: string; message: string } | null } = await db.rpc("guest_account_page", args);
      if (read.error) {
        if (page === 0 && noSuchFunction(read.error)) return ids;
        console.error("guest ids: list unread", read.error.code ?? read.error.message);
        return null;
      }
      const rows: Row[] = (read.data as Row[] | null) ?? [];
      for (const r of rows) if (typeof r?.id === "string") ids.add(r.id);
      if (rows.length < GUEST_IDS_PAGE) return ids;
      const last: Row = rows[rows.length - 1];
      if (typeof last?.id !== "string" || typeof last.created_at !== "string" || last.id === afterId) {
        console.error("guest ids: a full page with no way past it");
        return null;
      }
      afterAt = last.created_at;
      afterId = last.id;
    }
    console.error("guest ids: more pages than", GUEST_IDS_MAX_PAGES);
    return null;
  } catch (e) {
    console.error("guest ids: list unread", (e as Error).message);
    return null;
  }
}
