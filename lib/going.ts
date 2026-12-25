/**
 * Recordings somebody has deleted, from the moment they press it.
 *
 * Deleted is said at once and offered back for a few seconds, and only then is the server
 * asked (lib/recording-delete.ts). Between the two a phone is locked, a page is left, a
 * network goes; and the Log, opened straight after, had read the recording back before the
 * server had finished with it, and told them it was still there. So it is written down here
 * first: no read hands one to a screen (lib/client-data.ts, lib/held.ts), whatever the
 * server still says, and whatever is owed is finished the next time Ethos is open.
 *
 * Which, and whose, and nothing that was said. It waits for its own account: the server
 * answers the same for somebody else's recording as for one that has gone, so asked as
 * anybody else it would read as done (lib/what-is-kept.ts, `parked`).
 */

import { phoneAccount } from "./phone-session";
import { spend, unspend, type Used } from "./spent";
import { phoneStore } from "./store";

export const GOING_KEY = "ethos.going";
/** Said on the window when one has been taken off a screen, put back, or refused: whatever lists recordings reads again. */
export const GOING_EVENT = "ethos:going";

export interface Going {
  id: string;
  /** what this phone sent it under (lib/rep-outbox.ts), for a copy that is still waiting here */
  sent: string | null;
  /** whose it is; null where the phone could not say, and then it is whoever is here now */
  of: string | null;
  /** when they pressed it */
  at: number;
  /** it can still be taken back, on the page it was pressed on */
  offered: boolean;
}

/** Those the server has done, for as long as this page lives: a read that began before it did can still bring one. */
const gone = new Set<string>();
/** Those this page is offering back now, for as long as somebody rests on the offer. */
const offering = new Set<string>();
export const isOffering = (id: string): boolean => offering.has(id);

const isGoing = (v: unknown): v is Going => {
  const g = v as Going | null;
  return typeof g === "object" && g !== null && typeof g.id === "string" && (g.sent === null || typeof g.sent === "string") && (g.of === null || typeof g.of === "string") && typeof g.at === "number" && typeof g.offered === "boolean";
};

/** Every one still owed to the server, whoever's it is. */
export function going(): Going[] {
  try {
    const kept = JSON.parse(phoneStore.getItem(GOING_KEY) ?? "[]") as unknown;
    return Array.isArray(kept) ? kept.filter(isGoing) : [];
  } catch {
    return [];
  }
}

function keep(next: Going[]): void {
  const same = next.map((g) => g.id).join() === going().map((g) => g.id).join();
  if (next.length) phoneStore.setItem(GOING_KEY, JSON.stringify(next));
  else phoneStore.removeItem(GOING_KEY);
  if (!same) say();
}
const say = () => { try { window.dispatchEvent(new Event(GOING_EVENT)); } catch {} };

/** They pressed Delete: it is off every screen, and offered back. `was` is what it had used up, which stays used (lib/spent.ts). */
export function beginGoing(id: string, sent: string | null = null, was?: Used): void {
  if (was) spend([was]);
  keep([...without(id), { id, sent, of: phoneAccount(), at: Date.now(), offered: true }]);
  offering.add(id);
}

/** Still being offered back here, so no other tab finishes it under them (lib/recording-delete.ts OFFER_MS). Whose it is stays as it was: another account may have signed in beside it since. */
export function stillOffering(): void {
  const all = going();
  if (all.some((g) => offering.has(g.id))) keep(all.map((g) => (offering.has(g.id) ? { ...g, at: Date.now() } : g)));
}

/** The offer has gone, or they left it standing: it is the server's to do, and owed until it has. */
export function letGo(id: string): void {
  offering.delete(id);
  keep(going().map((g) => (g.id === id ? { ...g, offered: false } : g)));
}

const without = (id: string) => { offering.delete(id); return going().filter((g) => g.id !== id); };

/** Undo, or the server would not: it is back. */
export function stopGoing(id: string): void {
  unspend(id);
  keep(without(id));
}

/** The server has done it. */
export function hasGone(id: string): void {
  gone.add(id);
  keep(without(id));
}

let refused: string[] = [];
/** The server would not, and the page it was asked from has gone: it is back where it was, and the strip says so (components/DeleteOwed.tsx). */
export function refuse(id: string): void {
  refused = [...refused.filter((r) => r !== id), id];
  stopGoing(id);
  say();
}
export function takeRefused(): string[] {
  const out = refused;
  refused = [];
  return out;
}

/** A guest's recordings are the account's now (lib/bring.ts), and so is asking for the ones they had deleted: owed under the guest, they would have come along and been back. */
export const giveGoing = (from: string, to: string): void => keep(going().map((g) => (g.of === from ? { ...g, of: to } : g)));

/** Settings deleted all of them: nothing of theirs is owed. */
export function allGone(of: string | null): void {
  keep(going().filter((g) => g.of !== null && g.of !== of));
}

/** What a screen may draw: the rows, without any that somebody has deleted. The same array where there are none. */
export function withoutDeleted<R extends readonly { id: string }[]>(rows: R): R {
  const off = new Set([...gone, ...going().map((g) => g.id)]);
  return off.size && rows.some((r) => off.has(r.id)) ? (rows.filter((r) => !off.has(r.id)) as unknown as R) : rows;
}
export const isDeleted = (id: string): boolean => gone.has(id) || going().some((g) => g.id === id);

/** Tests only: a page that has just loaded. */
export function resetGoing(): void {
  gone.clear();
  offering.clear();
  refused = [];
}
