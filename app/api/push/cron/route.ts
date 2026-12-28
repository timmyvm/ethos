/**
 * GET /api/push/cron — the hourly send (DECISIONS #186, #430).
 *
 * Called by two schedulers with a bearer secret (lib/cron-auth.ts): the
 * database's pg_cron job at minute 1 of every hour (PUSH_TICK_SECRET,
 * supabase/migrations/0027_push_tick.sql), and GitHub's best-effort
 * backup (CRON_SECRET; Vercel Hobby crons are daily-only). Each tick:
 * pick the subscriptions whose local day has reached their chosen hour
 * and not yet quiet hours (lib/push.ts shouldSend), drop anyone whose
 * local day already has practice in it (#143, answered by the recordings
 * table, not a guess), claim the day on the row before sending so two
 * callers in the same minute cannot both ring, send one push each, and
 * hand the claim back if the push service failed. A 404 or 410 means
 * the browser revoked the endpoint: the row is deleted, not retried.
 *
 * The answer says why nothing went, not only that nothing did: how many
 * rows were read, how many were due, how many had already practised, how
 * many another tick had claimed, and what was sent, failed or dropped.
 *
 * Each tick that passes the gate is noted (when, which secret, who
 * called: lib/cron-auth.ts `tickCaller`) so /active shows whether the
 * hourly clock is alive; a dead clock used to be silent (#430 review).
 * Each push carries a TTL that runs out at quiet hours or midnight, so a
 * phone that was off never gets yesterday's reminder at 2 am.
 *
 * The same tick sweeps the guest login's accounts older than 7 days
 * (lib/guest-accounts.ts, docs/guest-login.md), up to ten a tick, each
 * through Delete my account's path; `guests` in the answer says how many.
 * It starts as soon as the secret matches, before the push keys are
 * checked, so a deployment without them still sweeps.
 */

import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { supabaseAdmin } from "@/lib/db";
import { SUBSTANCE_SELECT, missingSubstanceColumn, withTranscripts } from "@/lib/rep-substance";
import { PUSH_SEND_TIMEOUT_MS, pushEndpointOk } from "@/lib/push-endpoint";
import { dbTickMatches, matchedSecret, namedTickSecrets, tickCaller, type TickCaller, type TickSecretName } from "@/lib/cron-auth";
import { TICK_KEEP_HOURS, tickSubject } from "@/lib/push-clock";
import {
  localClock,
  localDayKey,
  localDayStartIn,
  onTime,
  PUSH_TOPIC,
  sendTtl,
  shouldSend,
  tzOffsetAt,
} from "@/lib/push";
import { lastTake, reminderCopy } from "@/lib/reminder-copy";
import { firstsByDay, HISTORY_DAYS, sendHour, windowHours } from "@/lib/send-time";
import { missingCueColumn, parseCueState, reminderCue, type CueState } from "@/lib/carried-cue";
import { todayHrefOn, type Who } from "@/lib/home";
import type { Filed } from "@/lib/life";
import { GOALS } from "@/content/portfolio";
import { focusOf, weakestFirst } from "@/lib/next-practice";
import { poolForRow } from "@/lib/pool";
import { measured, readTraitsFromRow } from "@/lib/trait-readings";
import { inLanes } from "@/lib/lanes";
import { sweepGuestAccounts } from "@/lib/guest-accounts";

export const runtime = "nodejs";
export const maxDuration = 60;

/** At most the server's max_rows, so a full page reliably means "maybe more". */
const SUB_PAGE = 1000;
/**
 * Reminders in flight at once (docs/scale/audit.md DB-4). One at a time,
 * each one's four reads and its push took about a quarter second, so a
 * tick served about 240 before the minute ran out, and pg_net gives up on
 * the call at 30 s: about 1,000 subscriptions in the busiest hour. Sixteen
 * lanes serve about sixteen times that. Order never mattered: each row's
 * day is claimed by one atomic update before it is sent, so two lanes, or
 * two ticks, can never ring the same person twice.
 */
const SEND_AT_ONCE = 16;

interface SubRow {
  endpoint: string;
  user_id: string;
  p256dh: string;
  auth: string;
  reminder_hour: number | null;
  tz_offset: number;
  /** The device's IANA zone (0019); null on rows armed before it. */
  tz?: string | null;
  quiet_from: number;
  quiet_to: number;
  last_sent_on: string | null;
}

export async function GET(req: NextRequest) {
  const authorization = req.headers.get("authorization");
  let secret: TickSecretName | null = matchedSecret(authorization, namedTickSecrets());
  /* The database clock's secret lives only in the database (0028): ask it. */
  if (!secret) {
    const admin = supabaseAdmin();
    if (admin && (await dbTickMatches(admin, authorization))) secret = "PUSH_TICK_SECRET";
  }
  if (!secret) {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  }

  const db = supabaseAdmin();
  /* The guest login's accounts past 7 days (docs/guest-login.md), first
     and beside the sends: it needs no push keys, so a deployment without
     them still sweeps, and the hour's reminders never wait on it. Every
     caller's tick sweeps; an account two ticks reach at once is simply
     gone for the second. Every answer below waits for it. */
  const sweeping = db ? sweepGuestAccounts(db).catch(() => null) : Promise.resolve(null);
  const guests = async () => {
    const swept = await sweeping;
    return swept && { swept: swept.swept, failed: swept.failed };
  };

  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    return NextResponse.json(
      { error: "VAPID keys aren’t configured.", guests: await guests() },
      { status: 503 }
    );
  }
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:hello@speakethos.com",
    pub,
    priv
  );

  if (!db) {
    return NextResponse.json({ error: "No database." }, { status: 503 });
  }
  await noteTick(db, secret, tickCaller(req.headers.get("user-agent")), new Date());

  /*
   * Every subscription, paged. One read answered at most PostgREST's
   * max_rows (1000) with no error, so past 1000 devices the rest were
   * never considered. Keyset on the primary key, not offsets: the loop
   * below deletes and updates rows, which would shift an offset.
   */
  const subs: SubRow[] = [];
  for (let after: string | null = null; ; ) {
    let q = db
      .from("push_subscriptions")
      .select("*")
      .not("reminder_hour", "is", null)
      .order("endpoint", { ascending: true })
      .limit(SUB_PAGE);
    if (after !== null) q = q.gt("endpoint", after);
    const { data, error } = await q;
    if (error) {
      console.error("push cron: read failed", error.message);
      return NextResponse.json({ error: "Read failed.", guests: await guests() }, { status: 502 });
    }
    const page = (data ?? []) as SubRow[];
    subs.push(...page);
    if (page.length < SUB_PAGE) break;
    after = page[page.length - 1].endpoint;
  }

  const now = new Date();
  /* Why a tick sent what it sent (#430): GitHub's log and pg_net's
     net._http_response both keep this body. */
  const report = {
    subs: subs.length,
    /** At or past their hour today, before quiet hours, not yet sent. */
    due: 0,
    /** Due, but today already has practice in it (#143). */
    done: 0,
    /** Due, but the done-today check could not answer: skipped. */
    unsure: 0,
    /** Due, but another tick claimed the day first. */
    taken: 0,
    sent: 0,
    failed: 0,
    dropped: 0,
  };

  /** One subscription: due or not, practised or not, claimed, sent. Never throws past its catch below. */
  const serve = async (sub: SubRow): Promise<void> => {
    if (!db) return;
    if (sub.reminder_hour === null) return;
    // The zone's offset at this tick, so a daylight-saving change since
    // the device armed moves nothing; the stored offset only for rows
    // that never sent a zone.
    const off = (sub.tz ? tzOffsetAt(now, sub.tz) : null) ?? sub.tz_offset;
    const win = {
      reminderHour: sub.reminder_hour,
      tzOffset: off,
      quietFrom: sub.quiet_from,
      quietTo: sub.quiet_to,
      lastSentOn: sub.last_sent_on,
    };

    // Cheap gates first; the DB check only runs for real candidates.
    // A row saved before the endpoint list (lib/push-endpoint.ts) that is
    // not a push service's is never called.
    if (!pushEndpointOk(sub.endpoint)) return;
    if (!shouldSend(win, false, now)) return;

    /* Inside the window, the hour they are most likely home (#529,
       lib/send-time.ts): the first recording of each of their last 28
       days, else where most people are at that hour. A history read that
       fails leaves the people's hour, never no reminder. */
    const hours = windowHours(sub.reminder_hour, sub.quiet_from, sub.quiet_to);
    if (hours.length === 0) return;
    const { data: hist, error: histErr } = await db
      .from("reps")
      .select("created_at, duration_s")
      .eq("user_id", sub.user_id)
      .gte("created_at", new Date(now.getTime() - (HISTORY_DAYS + 1) * 86_400_000).toISOString())
      .limit(500);
    const starts = histErr
      ? []
      : ((hist ?? []) as { created_at: string; duration_s?: number | string | null }[]).map(
          (r) => new Date(Date.parse(r.created_at) - (Number(r.duration_s) || 0) * 1000)
        );
    const weekday = localClock(now, off).getUTCDay();
    const at = sendHour(hours, weekday === 0 || weekday === 6, firstsByDay(starts, off, now));
    const planned = { ...win, reminderHour: at };
    if (!shouldSend(planned, false, now)) return;
    report.due++;

    // Midnight at the offset in force then, not at this tick: on a day the
    // clocks change the two differ by an hour (#430 review).
    const dayStart = localDayStartIn(now, off, sub.tz).toISOString();
    const { count, error: doneErr } = await db
      .from("reps")
      .select("id", { count: "exact", head: true })
      .eq("user_id", sub.user_id)
      .gte("created_at", dayStart);
    // A check that could not answer is not "not done": postgrest hands a
    // failure back as count null, which read as zero and rang on a day
    // already practised. Skip; a wrong reminder costs more than a missed
    // one (#143).
    if (doneErr) {
      console.error("push cron: done-today check failed", doneErr.message);
      report.unsure++;
      return;
    }
    if ((count ?? 0) > 0) {
      report.done++; // #143: today is already done.
      return;
    }

    /* Claim the day before sending (#430): the update only lands on a row
       not already stamped today, so of two ticks in the same minute (the
       database's and GitHub's) exactly one gets the row back. */
    const today = localDayKey(now, off);
    const { data: claimed, error: claimErr } = await db
      .from("push_subscriptions")
      .update({ last_sent_on: today })
      .eq("endpoint", sub.endpoint)
      .or(`last_sent_on.is.null,last_sent_on.neq.${today}`)
      .select("endpoint");
    if (claimErr) {
      console.error("push cron: claim failed", claimErr.message);
      report.failed++;
      return;
    }
    if (!claimed || claimed.length === 0) {
      report.taken++;
      return;
    }

    // The body (lib/reminder-copy.ts): the cue today's warm-up rehearses,
    // word for word, while its number is the newest take's (the psych
    // review: a take after the cue's own never touches it), or one number
    // from their own last take. A takes read that fails proves nothing.
    const [{ data: recent, error: recentErr }, state] = await Promise.all([
      db
        .from("reps")
        .select("filler_count, duration_s, created_at")
        .eq("user_id", sub.user_id)
        .order("created_at", { ascending: false })
        .limit(5),
      carriedCue(db, sub.user_id),
    ]);
    const takes = recentErr
      ? []
      : ((recent ?? []) as { filler_count?: number | null; duration_s?: number | string | null; created_at?: string | null }[]);
    const copy = reminderCopy({
      hour: at,
      onTime: onTime(planned, now),
      last: lastTake(takes),
      cue: reminderCue(state, today, takes[0]?.created_at),
      day: today,
    });

    // Today's own topic, ready to record (#431).
    const url = await practiceUrl(db, sub.user_id, now, off);

    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify({ ...copy, url }),
        // Held for a phone that is off only until quiet hours or midnight,
        // whichever is first; one topic, so a newer reminder replaces it.
        { TTL: sendTtl(win, now), urgency: "normal", topic: PUSH_TOPIC, timeout: PUSH_SEND_TIMEOUT_MS }
      );
      report.sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await db
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", sub.endpoint);
        report.dropped++;
      } else {
        console.error("push cron: send failed", status, sub.endpoint.slice(0, 40));
        report.failed++;
        // Hand the day back, so a later tick before quiet hours retries.
        // Only this tick's own claim: a row stamped otherwise is left be.
        await db
          .from("push_subscriptions")
          .update({ last_sent_on: sub.last_sent_on })
          .eq("endpoint", sub.endpoint)
          .eq("last_sent_on", today);
      }
    }
  };

  await inLanes(subs, SEND_AT_ONCE, async (sub) => {
    try {
      await serve(sub);
    } catch (e) {
      // One row's surprise is that row's: the others still go out.
      console.error("push cron: a row failed", (e as Error).message);
      report.failed++;
    }
  });

  return NextResponse.json({ ok: true, ...report, guests: await guests() });
}

/**
 * Where the reminder opens: the same recording the record on Today would start
 * (lib/home.ts `todayHref`), on the subscriber's own calendar. That is the next
 * practice of the skill they are on, and it is worked out from every recording they
 * have made (lib/life.ts), a few columns each, from what they said when they
 * started, and, for whoever has just finished a skill, from which one their newest
 * recording says needs most. Recordings that cannot be read open Today, which
 * knows for itself.
 */
const FILED = "id, created_at, lesson_id, scorable";
const PAGE = 1000;
const PRACTICE_COLUMNS = `id, created_at, duration_s, wpm, filler_count, fillers, pauses, dimensions, ${SUBSTANCE_SELECT}`;
const PRACTICE_COLUMNS_BEFORE_0037 = "id, created_at, duration_s, transcript, wpm, filler_count, fillers, pauses, dimensions";
type Db = NonNullable<ReturnType<typeof supabaseAdmin>>;

/** Every recording they have made, as much of each as says what is next; null when it could not be read. */
async function filedBy(db: Db, userId: string): Promise<Filed[] | null> {
  const out: Filed[] = [];
  let columns = FILED;
  for (let from = 0; ; ) {
    const { data, error } = await db.from("reps").select(columns).eq("user_id", userId).order("created_at", { ascending: true }).range(from, from + PAGE - 1);
    if (columns === FILED && missingSubstanceColumn(error)) {
      columns = FILED.replace(", scorable", "");
      continue;
    }
    if (error || !data) return null;
    const page = data as unknown as Filed[];
    out.push(...page);
    if (page.length < PAGE) return out;
    from += PAGE;
  }
}

/** The skills from the one that needs most, off their newest recording that measured something; none when that cannot be read. */
async function weakestOf(db: Db, userId: string): Promise<Who["weakest"]> {
  type Row = Parameters<typeof readTraitsFromRow>[0] & { id: string };
  const read = (columns: string) =>
    db.from("reps").select(columns).eq("user_id", userId).order("created_at", { ascending: false }).limit(30);
  const first = await read(PRACTICE_COLUMNS);
  const { data, error } = missingSubstanceColumn(first.error) ? await read(PRACTICE_COLUMNS_BEFORE_0037) : first;
  if (error || !data) return [];
  const rows = await withTranscripts(data as unknown as Row[], async (ids) => {
    const got = await db.from("reps").select("id, transcript").in("id", ids);
    if (got.error) throw got.error;
    return (got.data as { id: string; transcript: string | null }[] | null) ?? [];
  }).catch(() => [] as Row[]);
  const last = rows.find(measured);
  return last ? weakestFirst(readTraitsFromRow(last)) : [];
}

async function practiceUrl(db: Db, userId: string, now: Date, tzOffset: number): Promise<string> {
  // The day is already claimed (#430): an address that cannot be worked
  // out opens Today rather than costing the person their reminder.
  try {
    const [rows, who, weakest] = await Promise.all([filedBy(db, userId), whoIs(db, userId), weakestOf(db, userId)]);
    return rows ? todayHrefOn(rows, now, tzOffset, { ...who, weakest }) : "/";
  } catch (e) {
    console.error("push cron: practice address failed", (e as Error).message);
    return "/";
  }
}

/**
 * The cue the account carries (#477):
 * `profiles.carried_cue` (0034). The body says it through
 * lib/carried-cue.ts `reminderCue`: the rule the ready recorder warms up
 * on (`warmsUp`: given on an earlier day, not answered today), on the
 * subscriber's own calendar day, and only while no take is newer than the
 * one that wrote it, so the reminder says the warm-up's two lines and the
 * screen it opens leads with them. A read that fails, a row that does not
 * parse, or a database without the column (42703 or PGRST204) is no cue,
 * and the body stays the last take's line. Only the account's copy: a
 * phone's newer copy that never reached the account is the phone's own
 * (lib/cue-store.ts).
 */
async function carriedCue(
  db: NonNullable<ReturnType<typeof supabaseAdmin>>,
  userId: string
): Promise<CueState | null> {
  try {
    const { data, error } = await db.from("profiles").select("carried_cue").eq("user_id", userId).maybeSingle();
    if (error) {
      if (!missingCueColumn(error)) console.error("push cron: cue read failed", error.message);
      return null;
    }
    return parseCueState((data as { carried_cue?: unknown } | null)?.carried_cue ?? null);
  } catch (e) {
    console.error("push cron: cue read failed", (e as Error).message);
    return null;
  }
}

/**
 * What they said when they started, from the account (`onboarding`, 0009), read
 * through the same rules the phone reads its own copy through: which topics fit
 * them (#489, lib/pool.ts), which skill comes first (lib/next-practice.ts
 * `focusOf`), and what they want to be able to do, which is what they are asked
 * to talk about on their first days (`cameFor`): the reminder opens the same
 * recording Today would. No row, an age never given, or a read that failed is an unknown
 * age, which is the school pool unless the place is Work: a prompt about a job
 * is never sent to someone who may be under 18.
 */
async function whoIs(db: Db, userId: string): Promise<Pick<Who, "pool" | "focus" | "goal">> {
  type Row = { age_band: unknown; context: unknown; pains?: unknown; goal?: unknown };
  let row: Row | null = null;
  try {
    const { data, error } = await db.from("onboarding").select("age_band, context, pains, goal").eq("user_id", userId).maybeSingle();
    if (error) console.error("push cron: answers read failed", error.message);
    else row = data as Row | null;
  } catch (e) {
    console.error("push cron: answers read failed", (e as Error).message);
  }
  return { pool: poolForRow(row), focus: focusOf(Array.isArray(row?.pains) ? row.pains : null), goal: GOALS.find((g) => g.id === row?.goal)?.id ?? null };
}

/**
 * The tick's note (#430 review): one row in rate_limits (0006, already on
 * production, closed to the API) under `push-tick:<secret>:<caller>`, and
 * anything older than two days swept. A note that fails is logged and the
 * tick goes on: the reminders matter more than the record of them.
 *
 * Since the 11 Nov audit the sweep takes every subject's old rows, not
 * only the ticks'. The limiter clears a subject's rows only when that
 * subject comes back (0006), so an address or a guest seen once left
 * its rows for good and the table could only grow. No limit looks back
 * further than a day, so a row two days old counts for nothing.
 */
async function noteTick(
  db: NonNullable<ReturnType<typeof supabaseAdmin>>,
  secret: TickSecretName,
  caller: TickCaller,
  now: Date
): Promise<void> {
  try {
    const { error } = await db.from("rate_limits").insert({ subject: tickSubject(secret, caller), at: now.toISOString() });
    if (error) console.error("push cron: tick note failed", error.message);
    await db
      .from("rate_limits")
      .delete()
      .lt("at", new Date(now.getTime() - TICK_KEEP_HOURS * 3_600_000).toISOString());
  } catch (e) {
    console.error("push cron: tick note failed", (e as Error).message);
  }
}
