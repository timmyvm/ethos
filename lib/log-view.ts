/**
 * The Log's switch (#486): Daily, the Log as it was, and Games, the
 * games and the weekly boss (components/log/GamesList.tsx).
 *
 * Which side shows: the address first (`?view=games`, so Practice can
 * link there), then what this phone last chose (`ethos.log.view`), then
 * Daily. The choice is kept per phone, never on the account.
 */

import { phoneStore } from "./store";

export type LogView = "daily" | "games";

/** Where this phone keeps the last side chosen. */
export const LOG_VIEW_KEY = "ethos.log.view";

const isView = (v: unknown): v is LogView => v === "daily" || v === "games";

/** The recording the list is asked to open at (`/history?at=<id>`): from one of the full records on Today, the last one that is on it. */
export const askedFor = (search: string): string | null => new URLSearchParams(search).get("at") || null;

/** The side to show, from the address's query and the phone's memory. Every recording is on Daily, so one that is asked for is there. */
export function readLogView(search: string, stored: string | null): LogView {
  const asked = new URLSearchParams(search).get("view");
  if (isView(asked)) return asked;
  return isView(stored) && !askedFor(search) ? stored : "daily";
}

/**
 * The address for a side, keeping every other part of the query but the recording it was
 * opened at, which is said once: Daily is the Log's own address with no `view`, Games adds
 * `view=games`.
 */
export function logViewSearch(search: string, view: LogView): string {
  const q = new URLSearchParams(search);
  q.delete("at");
  if (view === "daily") q.delete("view");
  else q.set("view", view);
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** The Log's Games side, for a link from elsewhere (Practice). */
export const GAMES_LOG_HREF = "/history?view=games";

/**
 * The way there's words, wherever a game is finished or browsed (#491).
 * One name for one place, the Log's own "Games" in it.
 */
export const GAMES_LOG_LABEL = "Your game scores";

/** The phone's memory, read safely: storage can be missing or refuse. */
export function storedLogView(): string | null {
  return phoneStore.getItem(LOG_VIEW_KEY);
}

/** Keep the side chosen on this phone; a refused write is no error. */
export function storeLogView(view: LogView): void {
  phoneStore.setItem(LOG_VIEW_KEY, view);
}
