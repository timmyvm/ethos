/**
 * GET /api/active: who is active (#431), for Timothy alone.
 *
 * The one place another person's activity leaves the database, so the
 * gate comes before any read and says nothing to anyone else:
 *
 *   1. A session (the Authorization header, as every route takes it).
 *      None, or one that does not resolve: 401.
 *   2. The account is the founder's: a confirmed email on ADMIN_EMAILS,
 *      read here on the server (lib/active.ts `isFounder`). Anyone else,
 *      and everyone while the variable is unset: 404, as if there were
 *      no such route.
 *   3. Then, with the service role, only what the page draws: the
 *      testers rows, each recording's owner and time, the times the app
 *      was opened (a device open or a return to it, tester_events), the
 *      reminder rows' hour and zone, and the freeze days. Never a
 *      transcript, a file, a score, a name or an address. Read only.
 *   4. The reminder clock's last two days of ticks (lib/push-clock.ts),
 *      so a clock that stopped shows here rather than nowhere. A failed
 *      read of it is null, never the page's failure.
 *
 * The answer is the aggregate (lib/active.ts `activeView`) and is never
 * cached. The guest login's accounts (docs/guest-login.md) are in none
 * of it: its testers and its north star are real people
 * (lib/guest-accounts.ts `guestAccountIds`, every page of them). When
 * that list cannot be read, `guests` says "unread" and the page says its
 * counts may hold guest accounts. The take log keeps their takes, since
 * it times the server's work and holds no account.
 */

import { northStar, type StarWeek } from "@/lib/north-star";
import { TEST } from "@/content/tester";
import { TAKE_LOG_DAYS, takeDays, type TakeDay, type TakeLogRow } from "@/lib/take-log";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/db";
import { ACTIVE_DAYS, activeView, isFounder, type ActiveInput } from "@/lib/active";
import { clockView, TICK_KEEP_HOURS, TICK_PREFIX, type ClockView } from "@/lib/push-clock";
import { guestAccountIds } from "@/lib/guest-accounts";
import { withoutGuestAccounts } from "@/lib/guest-address";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: NO_STORE });

/** PostgREST answers at most 1000 rows a request; every read pages. */
const PAGE = 1000;
/** Far enough back for a streak that began before the test. */
const STREAK_DAYS = 120;

type Db = NonNullable<ReturnType<typeof supabaseAdmin>>;

async function paged<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data as T[] | null) ?? [];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

export async function GET(req: NextRequest) {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return json({ error: "Sign in." }, 401);
  const db = supabaseAdmin();
  if (!db) return json({ error: "Not configured." }, 503);

  const { data: auth, error: authError } = await db.auth.getUser(header.slice(7)).catch(() => ({
    data: { user: null },
    error: { status: 503 },
  }));
  const user = auth?.user;
  if (!user) {
    const status = (authError as { status?: number } | null)?.status ?? 0;
    return status >= 500 ? json({ error: "Try again." }, 503) : json({ error: "Sign in." }, 401);
  }
  const who = {
    email: user.email ?? null,
    anonymous: user.is_anonymous ?? false,
    confirmed: Boolean(user.email_confirmed_at),
  };
  /* ADMIN_EMAILS on the server, or the database's own list (0028), which
     needs no hosting setting: a confirmed, non-anonymous email either way. */
  const founder =
    isFounder(who, process.env.ADMIN_EMAILS) ||
    (!who.anonymous && who.confirmed && !!who.email && (await founderInDb(db, who.email)));
  if (!founder) return json({ error: "Not found." }, 404);

  try {
    const now = new Date();
    const guests = await guestAccountIds(db);
    const [view, clock, takes, star] = await Promise.all([
      read(db, user.id, now, guests),
      readClock(db, now),
      readTakes(db, now),
      readNorthStar(db, user.id, now, guests),
    ]);
    /* "unread": the guest list could not be read, so the counts may hold
       guest accounts, and the page says so (lib/guest-accounts.ts). */
    return json({ view, clock, takes, star, guests: guests === null ? "unread" : "left-out" });
  } catch (e) {
    console.error("active: read failed", (e as { message?: string })?.message);
    return json({ error: "Read failed." }, 502);
  }
}

/** The database's founder list (0028), asked by the service role; any failure is no. */
async function founderInDb(db: Db, email: string): Promise<boolean> {
  try {
    const { data, error } = await (db as unknown as {
      rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
    }).rpc("is_founder_email", { addr: email.trim().toLowerCase() });
    return !error && data === true;
  } catch {
    return false;
  }
}

async function read(db: Db, viewerId: string, now: Date, guests: ReadonlySet<string> | null) {
  const testers = withoutGuestAccounts(
    await paged<ActiveInput["testers"][number]>((from, to) =>
      db
        .from("testers")
        .select("user_id, created_at, stopped_at, carried_from")
        .order("created_at", { ascending: true })
        .order("user_id", { ascending: true })
        .range(from, to)
    ),
    guests
  );
  const current = testers.filter((t) => t.stopped_at === null).map((t) => t.user_id);
  const owners = [
    ...new Set(testers.filter((t) => t.stopped_at === null).flatMap((t) => [t.user_id, ...(t.carried_from ?? [])])),
  ];
  if (current.length === 0) {
    return activeView({ testers, reps: [], events: [], pushes: [], freezes: [], viewerId, now });
  }

  /* A day either side of the strip, for the zones east and west of the
     page's own calendar. */
  const stripFrom = new Date(now.getTime() - (ACTIVE_DAYS + 1) * 86_400_000).toISOString();
  const streakFrom = new Date(now.getTime() - STREAK_DAYS * 86_400_000);

  const [reps, events, pushes, freezes] = await Promise.all([
    paged<ActiveInput["reps"][number]>((from, to) =>
      db
        .from("reps")
        /* Each take's numbers for its outcome class (#540): never its words or audio. */
        .select("user_id, created_at, ethos_index, stars, mode, duration_s, filler_count, fillers, pauses, anchors:dimensions->anchors")
        .in("user_id", owners)
        .gte("created_at", streakFrom.toISOString())
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    ),
    /* An open of the app: the device snapshot each load sends, or the
       return to an app already loaded. Taps and screens say nothing more
       about whether it was opened, and there are far more of them. */
    paged<ActiveInput["events"][number]>((from, to) =>
      db
        .from("tester_events")
        .select("user_id, at")
        .in("user_id", current)
        .gte("at", stripFrom)
        .or("kind.eq.device,name.eq.shown")
        .order("id", { ascending: true })
        .range(from, to)
    ),
    paged<ActiveInput["pushes"][number]>((from, to) =>
      db
        .from("push_subscriptions")
        .select("user_id, reminder_hour, tz, created_at")
        .in("user_id", current)
        .order("endpoint", { ascending: true })
        .range(from, to)
    ),
    paged<ActiveInput["freezes"][number]>((from, to) =>
      db
        .from("streak_freezes")
        .select("user_id, used_on")
        .in("user_id", owners)
        .gte("used_on", streakFrom.toISOString().slice(0, 10))
        .order("used_on", { ascending: true })
        .order("user_id", { ascending: true })
        .range(from, to)
    ),
  ]);

  return activeView({ testers, reps, events, pushes, freezes, viewerId, now });
}

/**
 * The take log's last week (#546): each take's stage times and coach
 * tokens, nothing personal in the rows. A failed read (or a database
 * before 0040) says so on the page and never fails the rest of it.
 */
async function readTakes(db: Db, now: Date): Promise<TakeDay[] | null> {
  try {
    const rows = await paged<TakeLogRow & { at: string }>((from, to) =>
      db
        .from("take_log")
        .select(
          "at, status, duplicate, mode, region, audio_kb, take_s, upload_ms, gate_ms, whisper_ms, coach_ms, coach_attempts, coach_in_tok, coach_cache_read_tok, coach_cache_write_tok, coach_out_tok, coach_error, save_ms, total_ms"
        )
        .gte("at", new Date(now.getTime() - (TAKE_LOG_DAYS + 1) * 86_400_000).toISOString())
        .order("id", { ascending: true })
        .range(from, to)
    );
    return takeDays(rows, now, TEST.zone);
  } catch (e) {
    console.error("active: take log read failed", (e as { code?: string })?.code ?? "unknown");
    return null;
  }
}

/**
 * The north star (#550): every account's recordings, who and when only,
 * for day-14 retention by the week each account started. Read whole,
 * since a first recording can be any age; at today's size that is a few
 * pages. Past about 50,000 recordings it belongs in one SQL aggregate.
 * A failed read says so on the page and never fails the rest of it.
 */
async function readNorthStar(
  db: Db,
  viewerId: string,
  now: Date,
  guests: ReadonlySet<string> | null
): Promise<StarWeek[] | null> {
  try {
    const rows = await paged<{ user_id: string; created_at: string }>((from, to) =>
      db
        .from("reps")
        .select("user_id, created_at")
        .not("user_id", "is", null)
        .order("id", { ascending: true })
        .range(from, to)
    );
    return northStar(withoutGuestAccounts(rows, guests), now, TEST.zone, { viewerId });
  } catch (e) {
    console.error("active: north star read failed", (e as { code?: string })?.code ?? "unknown");
    return null;
  }
}

/** The reminder clock's ticks: when, which secret, who called. Nothing else is in those rows. */
async function readClock(db: Db, now: Date): Promise<ClockView | null> {
  try {
    const rows = await paged<{ subject: string; at: string }>((from, to) =>
      db
        .from("rate_limits")
        .select("subject, at")
        .like("subject", `${TICK_PREFIX}%`)
        .gte("at", new Date(now.getTime() - TICK_KEEP_HOURS * 3_600_000).toISOString())
        .order("at", { ascending: false })
        .range(from, to)
    );
    return clockView(rows, now);
  } catch (e) {
    console.error("active: clock read failed", (e as { message?: string })?.message);
    return null;
  }
}
