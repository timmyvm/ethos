/**
 * The words two or three screens share about a recording that is not scored yet, and
 * about the week's boss: the row under the record on Today (lib/home.ts), the Log and
 * Games. One name for each thing, here.
 *
 * (Today's own two rows for Hostile Q&A and the boss were here until Games got its
 * tab. Those are in Games now, and the boss has Today's row on the day it opens.)
 */

import { keptClock } from "./kept-take";

/** The weekly boss's one name (#494), as /boss, Games, the Log and the tab's title say it. */
export const BOSS_NAME = "Weekly boss";
/** What it asks. No time frame and no days left (#486: "they don't need to know any time frame"). */
export const BOSS_ASK_LINE = "Read it, explain it";

/**
 * One they left part way (#551, lib/kept-take.ts): the screen it was said on, which
 * scores it as if Stop had been pressed. Here until its midnight, and not once there
 * is a newer recording that day.
 */
export const keptHref = (take: { id: string; href: string }): string => `${take.href}${take.href.includes("?") ? "&" : "?"}kept=${encodeURIComponent(take.id)}`;

/** What a recording waiting to be sent is doing (the premium-states plan, S4). */
export type WaitingState = "send" | "offline" | "consent" | "sending" | "failed";

/**
 * Which that is: the hold for the yes first (no network sends it without that),
 * then the network (nothing is going while offline, whatever is still open), then a
 * send in flight, then a press that failed, else there is nothing in its way.
 */
export function waitingState(p: { sending: boolean; consent: boolean; online: boolean; failed: boolean }): WaitingState {
  if (p.consent) return "consent";
  if (!p.online) return "offline";
  if (p.sending) return "sending";
  if (p.failed) return "failed";
  return "send";
}

/**
 * One that is still to be sent, as Today and the Log both have it: what is so, on the
 * line, and what can be done about it, on the key beside it. Neither says the other.
 */
export function heldWords(state: WaitingState): { line: string; key: string; /** false: nothing would come of pressing it */ can: boolean } {
  switch (state) {
    case "send": return { line: "Not sent yet", key: "Send it", can: true };
    /* it is still here, and so is the key */
    case "failed": return { line: "Didn’t go through", key: "Send again", can: true };
    /* the server refuses it until the yes to the AI services, and the key asks for that */
    case "consent": return { line: "Needs your yes first", key: "Agree", can: true };
    case "sending": return { line: "Sending now", key: "Send it", can: true };
    /* the outbox sends it on the next return to the network (components/OutboxRetry.tsx) */
    case "offline": return { line: "Sends itself when you’re online", key: "Send it", can: false };
  }
}

/** That key by what it does, for somebody who cannot see what it stands beside: "Send it, 0:12 of Your first sentence". */
export const waitingAction = (take: { name: string; seconds: number | null }, key: string): string => `${key}, ${take.seconds !== null ? `${keptClock(take.seconds)} of ` : ""}${take.name}`;

/** The way to take one back: in the Log, and on the recorder's outcome (lib/take-outcome.ts DELETE_TAKE). */
export const WAITING_DELETE = "Delete";
