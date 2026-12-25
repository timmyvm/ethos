/**
 * A recording that was sent with nobody watching, because the signal came back or the yes
 * came later, gets the same show as one they waited for: the count, the stars, the one
 * thing to do next time, the stripe. It used to come in as a line in the Log, and somebody
 * whose very first one went that way was asked for their name before they had been shown a
 * number at all.
 *
 * The answer is held here, with the sound, for as long as the app stays open and until it has
 * been looked at once. After that the recording opens as any other does. Never a round of a game
 * nor a boss: what came of those has pages of its own.
 *
 * One that waits for a press, a yes or "Send it", is not sent behind them at all: the press
 * goes to the recorder, and it is their wait again, words and all (`sendHref`).
 */

import { phoneAccount } from "./phone-session";
import { againHref } from "./rep-config";
import type { OutboxRep } from "./rep-outbox";

export interface Late {
  rep: OutboxRep;
  /** what the server said of it, as the recorder would have been told */
  answer: object;
  /** whose it is */
  me: string | null;
}

const MOST = 3;
const held = new Map<string, Late>();
const onItsOwn = (rep: OutboxRep): boolean => rep.fields.mode === "boss" || /^(game|boss|hostile-take|upload)\b/.test(rep.fields.lessonId ?? "");
const add = (href: string, q: string): string => `${href}${href.includes("?") ? "&" : "?"}${q}`;

export function holdLate(rep: OutboxRep, answer: unknown): void {
  const a = (answer ?? {}) as { repId?: unknown; metrics?: unknown; ethosIndex?: unknown; duplicate?: unknown };
  if (typeof a.repId !== "string" || !a.metrics || a.duplicate || typeof a.ethosIndex !== "number") return;
  if (onItsOwn(rep)) return;
  held.set(a.repId, { rep, answer: a, me: phoneAccount() });
  while (held.size > MOST) held.delete(held.keys().next().value!);
}

/** The show that is owed for one, if there is one and it is this account's. */
export function lateShow(id: string | null): Late | null {
  const it = id ? held.get(id) : undefined;
  return it && it.me === phoneAccount() ? it : null;
}

/** It has been seen, or it has been deleted; with no `id`, whoever they were has gone. */
export function lateSeen(id?: string): void {
  if (id === undefined) held.clear(); else held.delete(id);
}

/** Where a recording opens: its show, while one is owed, and otherwise its own page. */
export function recordingHref(id: string, from?: string): string {
  const it = lateShow(id);
  if (!it) return `/rep/${id}${from ? `?from=${from}` : ""}`;
  return add(againHref(it.rep.fields.lessonId), `late=${encodeURIComponent(id)}`);
}
/** The recorder, on the wait for one this phone still has to send. Null for the ones that have no show. */
export const sendHref = (rep: OutboxRep): string | null => (onItsOwn(rep) ? null : add(againHref(rep.fields.lessonId), `send=${encodeURIComponent(rep.id)}`));
/** An address that is a show: let through the gate, because what they said is seen before anything is asked of them. */
export const isLateShow = (here: string): boolean => /^\/rep\?(?:.*&)?late=[\w-]+/.test(here);
