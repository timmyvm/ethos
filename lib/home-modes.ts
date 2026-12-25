/**
 * What two or three screens share about a recording that is not scored yet, and the boss's
 * name. What each of them says of one that waits is its own: Today's row is lib/home.ts, and
 * the Log's box lib/waiting-takes.ts.
 */

/** The weekly boss's one name (#494), as /boss, Games, the Log and the tab's title say it. */
export const BOSS_NAME = "Weekly boss";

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
