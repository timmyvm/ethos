/**
 * What the recorder says after Stop when a take did not come back scored
 * (the premium-states plan, S2: somebody always knows what just happened,
 * what is safe and what to do next). A mic test was once told it was "too
 * short to count", and "That recording didn't score" stood over every cause
 * there is, with "Score it again" under it whether or not that could work.
 *
 * Every outcome is a title that names the state or the cause, one line on what
 * happened and what is safe, one tap that can work now (or the time it will),
 * and the doors that are left. Every word is here, in the ledger's register
 * (COPY-RULES): no em dash, no full stop on a title, one negation at most,
 * "this device" since the web app runs on laptops, and never "didn't score"
 * about a take nobody scored.
 *
 * Two families:
 *   kept      the take sends again: offline, the server failing through
 *             the ladder, scoring down, a limit, signed out, no yes to
 *             the AI services, a guest's file over 4 MB. Title "Your 0:41
 *             is safe" when the outbox (lib/rep-outbox.ts) holds it.
 *             When it does not (`held` false: a private window, a full
 *             disk, Lockdown Mode refusing IndexedDB), the take is only
 *             in this screen's memory: the title says so, "Your 0:41 isn't
 *             sent yet", and the line what that means, with no clause that
 *             needs the outbox ("sends itself", "lands in your Log"). It is
 *             the recording itself on the screen, and it plays
 *             (components/rep/Kept.tsx).
 *   rejected  the server will never take it (400, an account's 413,
 *             422), so the outbox let it go; the audio is still in
 *             memory to play. There is nothing to look after, so it is the
 *             recorder again, and these words are where the clock is:
 *             trying again is pressing Record.
 *
 * Whose fault it was is said once and in two words, "My end": somebody who was only told
 * that it was tried again wondered whether it was theirs. How often it was tried is nothing
 * they can use, and "server" is a word of ours.
 *
 * Nothing says that it sends itself until it can. With no yes to the two AI services it waits
 * for them and not for a signal, so that is what it says, with a signal or without, and its key
 * is the way to it. `then` is what it is once they have said it and there is still no signal.
 *
 * Writing to somebody about a held one and deleting it are on its sheet in the
 * Log, and not on a page that is there to say it is safe. "Record a new one"
 * leaves a held take to send itself, and says so under Record; one only this
 * screen has goes for it, so there it is asked about first.
 */
import { problemMailto } from "@/content/settings-help";
import { backAt, clockTime, onKey } from "./time-label";
import { withEmail } from "./auth";
import { saidYes } from "./ai-consent";
import { ACCOUNT_WAY, GUEST_TOO_BIG_COPY } from "./account-way";

type TakeCause =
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
  /** There is nothing to press, only something to wait for, and these are the words for it: news, never drawn as a key. */
  disabled: boolean;
  /** The name a screen reader says when it differs from the words (a disabled tap says why). */
  ariaLabel?: string;
  href?: string;
}

/** What is under the tap, in quiet words, and there is never more than one of them. */
export interface TakeLink {
  /** delete: this one is let go for it (only where nothing but this screen holds it), behind the undo toast ("Recording deleted", Undo). */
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
  /** What its own key says, for as long as the audio is on this screen. */
  play: string;
  /** When a limit lets it send (the timer's moment); null otherwise. */
  sendsAt: Date | null;
  /** It waits for their yes, and this is what it is once it has it. */
  then?: TakeOutcome;
}

/** "Your 0:41 is safe": the title of one the phone holds, and of one it does not (IndexedDB blocked or full), which lives only as long as this screen. */
export const keptTitle = (seconds: number | undefined, held: boolean): string => `${seconds && seconds >= 1 ? `Your ${takeClock(seconds)}` : "Your recording"} ${held ? "is safe" : "isn’t sent yet"}`;
/** What there is to lose, and how not to. What gets it there comes after. */
export const ONLY_HERE = "It’s only on this screen, so keep it open";
/** Asked before one that only this screen has is let go. */
export const LET_IT_GO = { title: "Leave without this one?", line: "It’s only on this screen, so it goes.", action: "Let it go", keep: "Keep it" } as const;
/** The undo toast's line once it is deleted (components/ui/Toast.tsx UndoToast). */
export const TAKE_DELETED = "Recording deleted";
/** On the recorder once "Record a new one" leaves a held one behind, whatever it is that one waits for. */
export const FIRST_STILL_SENDS = { title: "Your last one is safe", line: "It’s on Today until it’s sent." } as const;
export const SEND_AGAIN = "Send it again";
const SEND_NOW = "Send it now";
export const RECORD_NEW = "Record a new one";
export const EMAIL_US = "Email us";
const PLAY_TAKE = "Play it";
export const WAITING_FOR_NETWORK = "Waiting for a signal";
/** Whose trouble it is, on the wait while it is tried again (components/rep/Reading.tsx) and here once it has been. */
export const MY_END = "My end is having trouble.";
/** An answer that never came may have been their signal as well as my end, so it is nobody's fault. */
export const NOT_THROUGH = "That didn’t go through.";
/** What it waits for where nobody has said yes to the two services, and the key that opens the question (components/AiConsentGate.tsx). */
const NEEDS_YES = "It needs your yes before it can go.";
const READ_AND_AGREE: TakeTap = { kind: "agree", label: "Read and agree", disabled: false };
/** Where the support mail says it came from (content/settings-help.ts problemMailto). */
const MAIL_WHERE = { unreadable: "the recorder, a recording that could not be read" } as const;

/** "0:06": a take's length, as the panel and the titles say it. */
export function takeClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "6 seconds", and "1:12" once it is a minute: how long nobody was heard for. */
function lengthOf(seconds: number): string {
  const s = Math.max(1, Math.round(seconds));
  return s < 60 ? `${s} second${s === 1 ? "" : "s"}` : takeClock(s);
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
  /** How many sends the ladder made. Nobody is told. */
  tries?: number;
  /** A 429's `retryAfterS` (read from the body). */
  retryAfterS?: number | null;
  now: Date;
  /** The take's length on this device, for "6 seconds of nothing". */
  seconds?: number;
  /** Where the page leaves for ("Today"), and its address. */
  leave?: { href: string; label: string };
  /** The address the session held, for Sign in's `?email=`. */
  email?: string | null;
  /** Says a time ("3:40 pm"; the padded form before mount). */
  clock?: (d: Date) => string;
  /** The outbox holds the take (outboxPut answered yes); false when only this screen's memory does. True by default. */
  held?: boolean;
  /** They have said yes to the two services. Asked of the phone where nobody says. */
  yes?: boolean;
}): TakeOutcome {
  const held = p.held !== false;
  const leave = p.leave ?? { href: "/", label: "Today" };
  const clock = p.clock ?? ((d: Date) => clockTime(d));
  const data = (p.data ?? null) as { unheard?: unknown; guestFull?: unknown; tooBig?: unknown; error?: unknown; retryAfterS?: unknown } | null;
  const send = (disabled = false, ariaLabel?: string): TakeTap => ({ kind: "send", label: SEND_NOW, disabled, ...(ariaLabel ? { ariaLabel } : {}) });
  /* one only this screen holds goes for a new one, and that is a thing to ask about */
  const recordNew: TakeLink = { kind: held ? "record" : "delete", label: RECORD_NEW };
  const email = (where: string): TakeLink => ({ kind: "email", label: EMAIL_US, href: problemMailto(where) });
  const kept = (cause: TakeCause, body: string, tap: TakeTap, links: TakeLink[], sendsAt: Date | null = null): TakeOutcome => ({
    cause,
    kept: true,
    held,
    title: keptTitle(p.seconds, held),
    body,
    tap,
    links,
    play: PLAY_TAKE,
    sendsAt,
  });
  /** Nothing of it goes without their yes, whatever else is in its way. */
  const onceAgreed = (o: TakeOutcome): TakeOutcome => ((p.yes ?? (typeof window === "undefined" || saidYes())) ? o : { ...kept("consent", held ? NEEDS_YES : `${ONLY_HERE}. ${NEEDS_YES}`, READ_AND_AGREE, []), then: o });
  const record: TakeTap = { kind: "record", label: "Record", disabled: false };
  /* Not held, a line ends on what this screen does with it, never on what a later open will. */
  const stay = `${ONLY_HERE} and send it again.`;
  const server = typeof data?.error === "string" ? data.error : null;

  /* Let go for good (lib/rep-outbox.ts isFinalReject): the audio is in memory only. */
  if (p.status === 422 && data?.unheard === true) {
    return {
      cause: "unheard",
      kept: false,
      held: false,
      title: `${lengthOf(p.seconds ?? 0)} of nothing`,
      body: "Is something covering the mic?",
      tap: record,
      links: [],
      play: PLAY_TAKE,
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
      title: "Too long to score",
      body: "It’s over 25 MB. Record a shorter one.",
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
      title: "This one can’t be scored",
      body: "It came through empty, or broken. Record it again.",
      tap: record,
      links: [email(MAIL_WHERE.unreadable)],
      play: PLAY_TAKE,
      sendsAt: null,
    };
  }

  if (!p.online) {
    return onceAgreed(kept(
      "offline",
      held ? "You’re offline. It sends itself when you’re online." : `${ONLY_HERE}. It sends when you’re online.`,
      { kind: "send", label: WAITING_FOR_NETWORK, disabled: true },
      [recordNew]
    ));
  }
  if (p.status === 401) {
    /* Sign in leaves this screen: a take only it holds goes with it. */
    return kept("signed-out", held ? "You’re signed out. This recording sends once you sign in again." : "You’re signed out. Sign in, then record it again.", {
      kind: "go",
      label: "Sign in",
      disabled: false,
      href: withEmail("/signin", p.email),
    }, []);
  }
  if (p.status === 428) return kept("consent", held ? NEEDS_YES : `${ONLY_HERE}. ${NEEDS_YES}`, READ_AND_AGREE, []);
  if (p.status === 429) {
    if (data?.guestFull === true) {
      const line = typeof data.error === "string" && data.error ? data.error : "Ethos is full of guests right now.";
      return kept("guest-full", line, { kind: "go", label: "Create an account", disabled: false, href: "/signup" }, []);
    }
    const s = typeof p.retryAfterS === "number" ? p.retryAfterS : typeof data?.retryAfterS === "number" ? data.retryAfterS : null;
    const at = reopensAt(s, p.now);
    const day = limitWindow(data) === "day";
    const lead = day ? "That’s today’s limit." : "That’s a lot of talking in one hour.";
    const when = at ? backAt(at, p.now, clock) : null;
    /* Every guest on one address used theirs (lib/rate-limit.ts addressLimitMessage): an account counts on its own. */
    const account = !!server && server.endsWith(ACCOUNT_WAY);
    const body = when
      ? held
        ? account ? `${lead} I can score again ${when}.` : lead
        : `${lead} ${ONLY_HERE}. It sends ${when}.`
      : held
        ? `${lead} It sends itself next time you open Ethos.`
        : `${lead} ${ONLY_HERE} and send it again later.`;
    /* A new take cannot score either, so there is no Record here, and the way out is the cross. */
    return kept(
      day ? "limit-day" : "limit-hour",
      account ? `${body} ${ACCOUNT_WAY}` : body,
      account
        ? { kind: "go", label: "Create an account", disabled: false, href: "/signup" }
        : when
          /* when is said once: on the news, which is the line they look at */
          ? { kind: "send", label: held ? `It sends itself ${when}` : `Sends ${onKey(when)}`, disabled: true }
          : send(held),
      [],
      at
    );
  }
  /* a 503 is scoring switched off, which to them is the same as a 5xx through the whole of the ladder */
  const why = p.status >= 500 ? MY_END : NOT_THROUGH;
  return onceAgreed(kept(p.status === 503 ? "down" : "server", held ? `${why} It sends itself next time you open Ethos.` : `${why} ${stay}`, send(), [recordNew]));
}
