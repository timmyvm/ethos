/**
 * The quiet half of the outbox (lib/rep-outbox.ts): on app load and on
 * every return to the network, re-send any recording the server never
 * confirmed. Mounted by components/OutboxRetry.tsx. Since the
 * premium-states plan (S4) it is no longer silent about what it did: each
 * take that lands is reported (`reportLanded`, `ethos:outbox-landed`
 * with its recording, length and Ethos score), so Today and the Log say
 * so once, and a take the server will never take is reported as let go.
 * The take waiting is on screen meanwhile (lib/waiting-takes.ts), so
 * nothing the recording screen called safe ever leaves view unsaid.
 *
 * A recording younger than 20s is skipped: it belongs to a live upload
 * on the recording screen, not to the resume path. It is not forgotten,
 * though: `comingOfAge` says when each such take is old enough, and the
 * mount (components/OutboxRetry.tsx) flushes again then, so a take left
 * offline at Stop whose network is back inside 20 s still sends itself,
 * as its row on Today says it will.
 */

import { waitsForYes } from "./ai-consent";
import { SCORED_LEFT_KEY, keepScoredLeft, type JudgedReply } from "./scored-left";
import { onSeenAgain } from "./seen-again";
import { holdLate } from "./late-show";
import { phoneStore } from "./store";
import { phoneAccount } from "./phone-session";
import { currentSession, ensureSession, sessionToken } from "./supabase-browser";
import {
  clearInFlight,
  isInFlight,
  ladder,
  markInFlight,
  outboxAll,
  outboxDelete,
  isFinalReject,
  isOnScreen,
  isOutboxStill,
  outboxNote,
  outboxOne,
  ownedBy,
  replayForm,
  reportDropped,
  reportLanded,
  sendWithRetry,
  type OutboxRep,
} from "./rep-outbox";

export const MIN_AGE_MS = 20_000;
/** How far past MIN_AGE_MS the next flush waits, so the take is plainly old enough when it runs. */
const OF_AGE_SLACK_MS = 500;

/**
 * The waits (ms from `now`) after which each held take a flush skipped
 * for its age is old enough to send: one per take still too young and
 * not in flight. Empty when there is none.
 */
export function comingOfAge(
  takes: readonly Pick<OutboxRep, "id" | "createdAt">[],
  now: number,
  inFlight: (id: string) => boolean = isInFlight
): number[] {
  return takes
    .filter((r) => !inFlight(r.id) && now - r.createdAt <= MIN_AGE_MS)
    .map((r) => Math.max(0, MIN_AGE_MS - (now - r.createdAt)) + OF_AGE_SLACK_MS)
    .sort((a, b) => a - b);
}
/** A recording that failed waits this long before its next try. */
const RETRY_AFTER_MS = 3_600_000;
/** How often what still waits is looked for while somebody is looking at Ethos. */
export const AGAIN_MS = 5 * 60_000;
/** And how soon after the last time a look may be one. */
export const LOOK_MS = 60_000;
/** An answer that every one of them would get (no server, a limit, scoring switched off) stands this long, or as long as it says. */
const QUIET_MS = 15 * 60_000;

/**
 * When what waits is tried again, beside the opening of the app and the signal coming back:
 * as Ethos is looked at again, and every five minutes while it is. "It sends itself next time
 * you open Ethos" was only so for a page that loads, and an iPhone keeps the app as it was: to
 * somebody who comes back to it from another one, that is opening it. Never with no signal,
 * and a recording that failed is still sent once an hour at the most (RETRY_AFTER_MS).
 */
export function keepTrying(run: () => void): () => void {
  let last = Date.now();
  const go = () => { if (navigator.onLine === false || Date.now() - last < LOOK_MS) return; last = Date.now(); run(); };
  const off = onSeenAgain(go);
  const tick = setInterval(() => { if (document.visibilityState === "visible") go(); }, AGAIN_MS);
  return () => { off(); clearInterval(tick); };
}
/** A recording still failing after this many tries and this long is let go. */
const GIVE_UP_ATTEMPTS = 5;
const GIVE_UP_AGE_MS = 7 * 86_400_000;

/**
 * What one send of a held take came to:
 *  - `landed`: stored, out of the outbox, reported;
 *  - `dropped`: the server will never take it (empty, unreadable, too
 *    large, no speech heard): out of the outbox, reported;
 *  - `consent`: the yes to the AI services is missing (428): it waits;
 *  - `stop`: offline, rate-limited or scoring switched off: every take
 *    behind it would get the same answer;
 *  - `failed`: this take's own trouble (a 5xx, stored but unconfirmed).
 */
type HeldSend = "landed" | "dropped" | "consent" | "stop" | "failed";

/**
 * One that lands quietly spends one of the day's scored recordings as any other does, so what
 * is left is known before anybody hears that it landed. An answer that does not say (the server
 * already had it) leaves the phone's count one behind: that count goes, and the recordings
 * themselves are counted (lib/scored-left.ts).
 */
async function countScored(form: FormData, data: unknown): Promise<void> {
  const judged = (data as { judged?: JudgedReply } | null)?.judged;
  const me = await currentSession();
  if (keepScoredLeft({ uid: me?.userId, at: new Date(Number(form.get("recordedAt"))), judged })) return;
  phoneStore.removeItem(SCORED_LEFT_KEY);
}

/**
 * One send of a held take, inside markInFlight and clearInFlight, with
 * the outbox kept and the landing reported. The background flush and
 * Today's "Send it now" both go through here.
 */
async function sendHeld(rep: OutboxRep): Promise<{ kind: HeldSend; status: number; waitMs?: number }> {
  markInFlight(rep.id);
  try {
    const form = replayForm(rep);
    // One send. The ladder of four belongs to the recording screen,
    // where someone is waiting; here every try spends a rate-limit
    // slot, and the next visit is the retry.
    // The token is asked for per send, so a queue of recordings never
    // runs on one that lapsed partway (a 401 refreshes it once).
    const outcome = await sendWithRetry(form, sessionToken, undefined, 1);
    if (outcome.ok && outcome.settled) {
      await outboxDelete(rep.id);
      await countScored(form, outcome.data);
      holdLate(rep, outcome.data);
      reportLanded(form, outcome.data);
      return { kind: "landed", status: outcome.status };
    }
    // The server will never take this file: let it go, and say so.
    if (isFinalReject(outcome.status, outcome.data)) {
      await outboxDelete(rep.id);
      reportDropped(form, outcome.data);
      return { kind: "dropped", status: outcome.status };
    }
    if (outcome.status === 428) return { kind: "consent", status: 428 };
    if (outcome.status === 0 || outcome.status === 429 || outcome.status === 503) {
      const { retryAfterS } = (outcome.data ?? {}) as { retryAfterS?: unknown };
      return { kind: "stop", status: outcome.status, waitMs: Math.max(QUIET_MS, typeof retryAfterS === "number" ? retryAfterS * 1000 : 0) };
    }
    return { kind: "failed", status: outcome.status };
  } finally {
    clearInFlight(rep.id);
  }
}

/**
 * Today's and the Log's tap on a waiting take: send it now. A take the
 * recording screen is still sending is already on its ladder, so the tap
 * is its Send now (the ladder's wait ends and the next try goes at once).
 * Null when the take is not here (it landed meanwhile) or is another
 * account's.
 */
export async function sendWaiting(id: string): Promise<{ kind: HeldSend | "sending"; status: number } | null> {
  if (isInFlight(id)) {
    ladder.skip();
    return { kind: "sending", status: 0 };
  }
  const rep = (await outboxAll()).find((r) => r.id === id);
  if (!rep) return null;
  const me = phoneAccount();
  if (ownedBy([rep], me).length === 0) return null;
  // A take made with no session at all goes to whoever this device is.
  if (!me) await ensureSession();
  return sendHeld(rep);
}

/** Not before this, for a try nobody asked for. */
let quietUntil = 0;

/**
 * `again` is one that nothing called for but somebody looking at Ethos (`keepTrying`): it is
 * left out while the last answer still stands, or a phone at a limit would send the same
 * minute up again at every look, to be told the same.
 */
export async function flushOutbox(again = false): Promise<void> {
  if (again && (Date.now() < quietUntil || (typeof navigator !== "undefined" && navigator.onLine === false))) return;
  const reps = await outboxAll();
  const due = reps.filter(
    (r) => !isInFlight(r.id) && !isOnScreen(r.id) && Date.now() - r.createdAt > MIN_AGE_MS
  );
  if (due.length === 0) return;
  // A flush is never a reason to create a user: after a sign-out it
  // would mint a throwaway and file the account's recording under it.
  const me = phoneAccount();
  const mine = ownedBy(due, me);
  if (mine.length === 0) return;
  // Without a session, only recordings made with no session at all are
  // here; this device's session, made now, is the only owner they had.
  if (!me) await ensureSession();
  // They have been told that nothing goes until they agree, so nothing is
  // sent to be refused. A yes said with no signal is put on the account here.
  if (await waitsForYes()) return;
  for (const { id } of mine) {
    if (isOutboxStill()) break;
    if (isInFlight(id) || isOnScreen(id)) continue;
    /* As it is now, and not as it was when this began: the ones before it took as long as scoring takes, and somebody may have deleted it since. */
    const rep = await outboxOne(id);
    if (!rep || isInFlight(id)) continue;
    // Tried within the hour and failed: its turn comes on a later visit.
    if (rep.lastTriedAt && Date.now() - rep.lastTriedAt < RETRY_AFTER_MS) continue;
    const { kind, waitMs } = await sendHeld(rep);
    if (kind === "landed" || kind === "dropped") continue;
    // Offline, rate-limited, scoring switched off, or no yes yet to the
    // AI services (428, lib/ai-consent.ts): every recording behind this
    // one would get the same answer. Stop for now, and count no try, so
    // a take waiting for that yes is never let go for waiting.
    if (kind === "stop") quietUntil = Date.now() + (waitMs ?? QUIET_MS);
    if (kind === "stop" || kind === "consent") break;
    // Anything else (a 5xx, or stored-but-unconfirmed) is this
    // recording's own trouble: note the try and move on to the next,
    // so one bad recording never holds the rest back.
    const attempts = (rep.attempts ?? 0) + 1;
    if (attempts >= GIVE_UP_ATTEMPTS && Date.now() - rep.createdAt > GIVE_UP_AGE_MS) {
      await outboxDelete(rep.id);
    } else {
      await outboxNote(rep.id, { attempts, lastTriedAt: Date.now() });
    }
  }
}
