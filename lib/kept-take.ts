/**
 * A recording kept (#551, docs/closure.md row 10, resumption scaled to
 * how far they got). Someone who leaves a take mid-way has spoken for
 * it; it used to be thrown away with the screen. Now it is kept on this
 * device until their midnight and offered on Today as one row that
 * scores it in one tap. Since the premium-states plan (L1-18) the cut is
 * 10 seconds, not 30: a take left at 0:20 is something said, and losing
 * it was the "nothing instead of anything" the plan names. Under 10
 * seconds it goes, as before, with nothing said.
 *
 * Never pushed, never a notification, never a badge: an unforced route
 * back, where they already are (Ghibellini and Meier 2025: about two in
 * three interrupted tasks are resumed when the way back is there).
 *
 * Its own store, apart from the outbox (lib/rep-outbox.ts): anything in
 * the outbox is sent on the next open without a tap, and a kept take is
 * scored only when the person asks. One a day: a newer one replaces it.
 */

import type { OutboxRep } from "./rep-outbox";

/** Seconds a take must run to be kept: 10 since L1-18 (it was the closure table's ~30 of 60). */
export const KEEP_FROM_S = 10;

export interface KeptTake {
  id: string;
  /** The recording screen it was spoken on, with its own query, so the tap opens the same practice. */
  href: string;
  /** What the practice is called on Today's row: "Today's practice", a lesson's name. */
  name: string;
  /** How long it ran, as the screen's clock had it. */
  seconds: number;
  /** The local day it was spoken, "YYYY-MM-DD": it is kept until that day's midnight. */
  keptOn: string;
  /** The take, ready to score: the outbox's own record, minus nothing. */
  rep: OutboxRep;
}

/** Whether a take left at `seconds` is kept: a daily or lesson take past the cut point, never a game's round or the boss. */
export function keepable(p: { seconds: number; game: boolean; boss: boolean }): boolean {
  return p.seconds >= KEEP_FROM_S && !p.game && !p.boss;
}

/** The kept take still good today, or null; one from an earlier day is past its midnight. */
export function keptToday(takes: readonly KeptTake[], today: string): KeptTake | null {
  const fresh = takes.filter((t) => t.keptOn === today).sort((a, b) => b.rep.createdAt - a.rep.createdAt);
  return fresh[0] ?? null;
}

/** "0:34": the take's length as the recording screen's clock shows it. */
export function keptClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const DB_NAME = "ethos-kept";
const STORE = "takes";

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, 1);
    } catch {
      resolve(null);
      return;
    }
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
}

function done(tx: IDBTransaction): Promise<boolean> {
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
    tx.onabort = () => resolve(false);
  });
}

/**
 * Said on the window once a take is kept: the screen that was left writes
 * it as Today opens, so Today may have read before it landed, and reads
 * again on this.
 */
export const KEPT_EVENT = "ethos:kept";

/** Keep a take, in place of any kept before it: one a day. */
export async function keepTake(take: KeptTake): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  try {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    store.clear();
    store.put(take);
    const ok = await done(tx);
    db.close();
    if (ok && typeof window !== "undefined") window.dispatchEvent(new Event(KEPT_EVENT));
    return ok;
  } catch {
    db.close();
    return false;
  }
}

/** Every kept take on this phone (one, or none). */
export async function keptTakes(): Promise<KeptTake[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    const rows = await new Promise<KeptTake[]>((resolve) => {
      req.onsuccess = () => resolve((req.result as KeptTake[]) ?? []);
      req.onerror = () => resolve([]);
    });
    db.close();
    return rows;
  } catch {
    db.close();
    return [];
  }
}

/** Let a kept take go: scored, or past its midnight. */
export async function dropKept(id?: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, "readwrite");
    if (id) tx.objectStore(STORE).delete(id);
    else tx.objectStore(STORE).clear();
    await done(tx);
  } catch {
    // A take not let go is offered again until its midnight, then dropped.
  }
  db.close();
}
