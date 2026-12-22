/**
 * What the recorder says after Stop when a take did not come back scored
 * (the premium-states plan, S2; Tim Gabe's "The Psychology of Premium
 * Apps": the user always knows what just happened, what is safe and
 * what to do next). Undertone's mic test was told it was "too short to
 * count, with nothing really to show for it", and our recorder said
 * "That recording didn't score" over every cause there is, with "Score it
 * again" under it whether or not scoring again could work.
 *
 * Every outcome is the take itself on screen (components/rep/TakeAtRest,
 * the wait's warm panel at rest), then a title that names the state or
 * the cause, one line on what happened and what is safe, one tap that can
 * work now (or the time it will), and the doors that are left. Every
 * word is here, in the ledger's register (COPY-RULES): no em dash, no
 * full stop on a title, one negation at most, "this device" since the web
 * app runs on laptops, and never "didn't score" about a take nobody
 * scored.
 *
 * Two families:
 *   kept      the take sends again: offline, the server failing through
 *             the ladder, scoring down, a limit, signed out, no yes to
 *             the AI services, a guest's file over 4 MB. Title "Saved on
 *             this device" when the outbox (lib/rep-outbox.ts) holds it.
 *             When it does not (`held` false: a private window, a full
 *             disk, Lockdown Mode refusing IndexedDB), the take is only
 *             in this screen's memory, and the title says so: "Only on
 *             this screen", with no clause that needs the outbox ("next
 *             time Ethos opens", "lands in your Log").
 *   rejected  the server will never take it (400, an account's 413,
 *             422), so the outbox let it go; the audio is still in
 *             memory to play.
 *
 * A kept take can be taken back (the video's second test): "Delete this
 * take" lets it go behind the undo toast, and "Record a new one", which
 * leaves a held take to send itself, says so under Record.
 */
import { problemMailto } from "@/content/settings-help";
import { clockTime, backAt } from "./time-label";
import { withEmail } from "./auth";
import { ACCOUNT_WAY, GUEST_TOO_BIG_COPY } from "./account-way";

export type TakeCause =
  | "offline"
  | "server"
  | "down"
  | "limit-day"
  | "limit-hour"
  | "guest-full"
  | "signed-out"
  | "consent"
  | "unheard"
  | "unreadable"
  /* A 413: a guest's file over 4 MB (kept, Create an account), or an account's over 25 MB (let go). */
  | "too-long";

/** The one tap: what it does, its words, and whether it can work now. */
export interface TakeTap {
  /** send: resend the held take; record: a new take; agree: the AI yes, then resend; go: a link. */
  kind: "send" | "record" | "agree" | "go";
  label: string;
  /** Cannot work yet: drawn as DISABLED_CLASS, aria-disabled, never pressed. */
  disabled: boolean;
  /** The name a screen reader says when it differs from the words (a disabled tap says why). */
  ariaLabel?: string;
  href?: string;
}

/** A door under the tap, as a `.text-link`. */
export interface TakeLink {
  /** delete: the take is let go, behind the undo toast ("Take deleted. Undo"). */
  kind: "record" | "email" | "leave" | "delete";
  label: string;
  href?: string;
}

export interface TakeOutcome {
  cause: TakeCause;
  /** Sends again (the kept family), or let go (the audio is only in memory). */
  kept: boolean;
  /** Kept in the outbox, so it outlives this screen; false when only this screen's memory holds it. */
  held: boolean;
  title: string;
  body: string;
  tap: TakeTap;
  links: TakeLink[];
  /** The panel's Play: the take, or "what the mic caught" when it could not be scored. */
  play: string;
  /** When a limit lets it send (the timer's moment); null otherwise. */
  sendsAt: Date | null;
}

export const KEPT_TITLE = "Saved on this device";
/** A kept take the outbox refused (IndexedDB blocked or full): it lives only as long as this screen. */
export const ONLY_HERE_TITLE = "Only on this screen";
/** Its line offline, and the stalled wait's (components/rep/ScoringStage.tsx), where "saved on this device" would be false. */
export const ONLY_HERE_OFFLINE = "Keep this screen open. It sends when you're back online.";
export const ONLY_HERE_WAIT = "Keep this screen open until it sends.";
/** The kept take's way to take it back. */
export const DELETE_TAKE = "Delete this take";
/** The undo toast's line once it is deleted (components/ui/Toast.tsx UndoToast). */
export const TAKE_DELETED = "Take deleted.";
/** Under Record once "Record a new one" leaves a held take to send itself (the recorder's line under Record). */
export const FIRST_STILL_SENDS = "Your first take still sends. It waits on Today until then.";
export const SEND_AGAIN = "Send it again";
export const RECORD_NEW = "Record a new one";
export const EMAIL_US = "Email us";
export const PLAY_TAKE = "Play";
export const PLAY_CAUGHT = "Play what the mic caught";
export const WAITING_FOR_NETWORK = "Waiting for a connection";
/** Where the support mail says it came from (content/settings-help.ts problemMailto). */
export const MAIL_WHERE = { failed: "the recorder, scoring failed", unreadable: "the recorder, a recording that could not be read" } as const;

/** "0:06": a take's length, as the panel and the titles say it. */
export function takeClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "4 times", "once": how many sends the ladder made. */
function times(n: number): string {
  return n === 1 ? "once" : `${n} times`;
}

/** A 429's window: the body's own when it says, else its words (lib/rate-limit.ts limitMessage). */
export function limitWindow(data: unknown): "day" | "hour" {
  const d = (data ?? {}) as { window?: unknown; error?: unknown };
  if (d.window === "day" || d.window === "hour") return d.window;
  return typeof d.error === "string" && /\btoday\b/i.test(d.error) ? "day" : "hour";
}

/**
 * When a refused window reopens: now plus the body's `retryAfterS`, up to
 * the next whole minute, so "opens again at 3:40 pm" is never a minute
 * early. Null without a number.
 */
export function reopensAt(retryAfterS: number | null | undefined, now: Date): Date | null {
  if (typeof retryAfterS !== "number" || !Number.isFinite(retryAfterS) || retryAfterS < 0) return null;
  return new Date(Math.ceil((now.getTime() + retryAfterS * 1000) / 60_000) * 60_000);
}

export function takeOutcome(p: {
  /** The answer's status; 0 for no answer (the network). */
  status: number;
  data: unknown;
  /** navigator.onLine at the moment it failed. */
  online: boolean;
  /** How many sends the ladder made. */
  tries: number;
  /** A 429's `retryAfterS` (read from the body). */
  retryAfterS?: number | null;
  now: Date;
  /** The take's length on this device, for "No speech heard in 0:06". */
  seconds?: number;
  /** Where the page leaves for ("Today"), and its address. */
  leave?: { href: string; label: string };
  /** The address the session held, for Sign in's `?email=`. */
  email?: string | null;
  /** Says a time ("3:40 pm"; the padded form before mount). */
  clock?: (d: Date) => string;
  /** The outbox holds the take (outboxPut answered yes); false when only this screen's memory does. True by default. */
  held?: boolean;
}): TakeOutcome {
  const held = p.held !== false;
  const leave = p.leave ?? { href: "/", label: "Today" };
  const clock = p.clock ?? ((d: Date) => clockTime(d));
  const data = (p.data ?? null) as { unheard?: unknown; guestFull?: unknown; tooBig?: unknown; error?: unknown; retryAfterS?: unknown } | null;
  const send = (disabled = false, ariaLabel?: string): TakeTap => ({ kind: "send", label: SEND_AGAIN, disabled, ...(ariaLabel ? { ariaLabel } : {}) });
  const recordNew: TakeLink = { kind: "record", label: RECORD_NEW };
  const email = (where: string): TakeLink => ({ kind: "email", label: EMAIL_US, href: problemMailto(where) });
  const back: TakeLink = { kind: "leave", label: `Back to ${leave.label}`, href: leave.href };
  const del: TakeLink = { kind: "delete", label: DELETE_TAKE };
  /*
   * A kept take, held or not. Every one can be deleted (with Undo). Not
   * held, "Record a new one" would let it go without a word, so it goes:
   * Delete this take is that door, said.
   */
  const kept = (cause: TakeCause, body: string, tap: TakeTap, links: TakeLink[], sendsAt: Date | null = null): TakeOutcome => ({
    cause,
    kept: true,
    held,
    title: held ? KEPT_TITLE : ONLY_HERE_TITLE,
    body,
    tap,
    links: [...(held ? links : links.filter((l) => l.kind !== "record")), del],
    play: PLAY_TAKE,
    sendsAt,
  });
  const record: TakeTap = { kind: "record", label: "Record", disabled: false };
  /* Not held, a line ends on what this screen does with it, never on what a later open will. */
  const stay = "Keep this screen open and send it again.";
  const server = typeof data?.error === "string" ? data.error : null;

  /* Let go for good (lib/rep-outbox.ts isFinalReject): the audio is in memory only. */
  if (p.status === 422 && data?.unheard === true) {
    return {
      cause: "unheard",
      kept: false,
      held: false,
      title: `No speech heard in ${takeClock(p.seconds ?? 0)}`,
      body: "Play it back. If it's silent here too, the mic may be muted or in use by another app.",
      tap: record,
      links: [],
      play: PLAY_CAUGHT,
      sendsAt: null,
    };
  }
  /*
   * A guest's file over 4 MB is kept (lib/rep-outbox.ts isFinalReject):
   * the server's own line says the way on, and once an account exists the
   * same take sends. An account's 413 is over the 25 MB a score reads,
   * and no resend changes that.
   */
  if (p.status === 413 && data?.tooBig === true) {
    return {
      ...kept("too-long", server ?? GUEST_TOO_BIG_COPY, { kind: "go", label: "Create an account", disabled: false, href: "/signup" }, [recordNew]),
      title: "Too long to send without an account",
    };
  }
  if (p.status === 413) {
    return {
      cause: "too-long",
      kept: false,
      held: false,
      title: "Over 25 MB, more than one score takes",
      body: "Play it back, then record a shorter take.",
      tap: { kind: "record", label: "Record a shorter one", disabled: false },
      links: [],
      play: PLAY_TAKE,
      sendsAt: null,
    };
  }
  if (p.status === 400 || p.status === 422) {
    return {
      cause: "unreadable",
      kept: false,
      held: false,
      title: "This one can't be scored",
      body: "The file arrived empty or unreadable. Record it again.",
      tap: record,
      links: [email(MAIL_WHERE.unreadable)],
      play: PLAY_CAUGHT,
      sendsAt: null,
    };
  }

  if (!p.online) {
    return kept(
      "offline",
      held ? "You're offline. It sends itself when you're back, then lands in your Log." : ONLY_HERE_OFFLINE,
      /* Its words are what it waits for, and its name starts with them
         (DESIGN.md rule 10), as Hostile's offline tap says it (lib/hostile.ts). */
      { kind: "send", label: WAITING_FOR_NETWORK, disabled: true },
      [recordNew]
    );
  }
  if (p.status === 401) {
    /* Sign in leaves this screen: a take only it holds goes with it. */
    return kept("signed-out", held ? "You're signed out. This recording sends once you sign in again." : "You're signed out. Sign in, then record it again.", {
      kind: "go",
      label: "Sign in",
      disabled: false,
      href: withEmail("/signin", p.email),
    }, []);
  }
  if (p.status === 428) {
    return kept(
      "consent",
      held
        ? "Ethos sends recordings to its AI services only with your yes. This one sends once you agree."
        : "Ethos sends recordings to its AI services only with your yes. Agree, and it sends from this screen.",
      { kind: "agree", label: "Agree", disabled: false },
      []
    );
  }
  if (p.status === 429) {
    if (data?.guestFull === true) {
      const line = typeof data.error === "string" && data.error ? data.error : "Recording without an account is full for now.";
      return kept("guest-full", line, { kind: "go", label: "Create an account", disabled: false, href: "/signup" }, [back]);
    }
    const s = typeof p.retryAfterS === "number" ? p.retryAfterS : typeof data?.retryAfterS === "number" ? data.retryAfterS : null;
    const at = reopensAt(s, p.now);
    const day = limitWindow(data) === "day";
    const lead = day ? "That's today's practice limit." : "That's a lot of practice in one hour.";
    const when = at ? backAt(at, p.now, clock) : null;
    /* Every guest on one address used theirs (lib/rate-limit.ts addressLimitMessage): an account counts on its own. */
    const account = !!server && server.endsWith(ACCOUNT_WAY);
    const body = when
      ? held
        ? `${lead} Scoring opens again ${when}.`
        : `${lead} Keep this screen open and it sends ${when}.`
      : held
        ? `${lead} It sends itself next time Ethos opens.`
        : `${lead} Keep this screen open and send it again later.`;
    /* A new take cannot score either, so there is no Record here: Back to Today. */
    return kept(
      day ? "limit-day" : "limit-hour",
      account ? `${body} ${ACCOUNT_WAY}` : body,
      account
        ? { kind: "go", label: "Create an account", disabled: false, href: "/signup" }
        : when
          ? { kind: "send", label: `Sends ${when}`, disabled: true }
          : send(held),
      [back],
      at
    );
  }
  if (p.status === 503) {
    return kept(
      "down",
      held ? "Scoring is down right now. Send it again, or it sends itself next time Ethos opens." : `Scoring is down right now. ${stay}`,
      send(),
      [recordNew, email(MAIL_WHERE.failed)]
    );
  }
  /* A 5xx through the ladder, an empty body, no answer while online, or any other refusal. */
  const n = Math.max(1, p.tries);
  const then = held ? "Send it again now, or it sends itself next time Ethos opens." : stay;
  const body =
    p.status === 0
      ? `Ethos couldn't reach the scoring server in ${n} ${n === 1 ? "try" : "tries"}. ${then}`
      : `The scoring server failed ${times(n)}. ${then}`;
  return kept("server", body, send(), [recordNew, email(MAIL_WHERE.failed)]);
}
