/**
 * This phone, emptied of Ethos: what is left on it once its account is
 * deleted (Delete my account, app/settings/data), once a guest login's
 * account is wiped (lib/auth.ts `signOutGuest`), or once the guest login
 * puts any other account's device in a fresh account (`guestSignIn`).
 * The reminder this tab would ring, every `ethos` key in localStorage and
 * the outbox's database. The auth client's own key is not an `ethos`
 * one, so a session set right after is untouched.
 *
 * `keepOutbox` keeps the held recordings for an account that still
 * exists: each is parked for its own account (lib/rep-outbox.ts
 * `ownedBy`), never sent as whoever signs in next, and goes when that
 * account is back on this phone.
 */

import { cancelReminder } from "./reminders";

export function emptyDevice({ keepOutbox = false }: { keepOutbox?: boolean } = {}): void {
  cancelReminder();
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("ethos"))
      .forEach((k) => localStorage.removeItem(k));
  } catch {}
  if (keepOutbox) return;
  try {
    indexedDB.deleteDatabase("ethos-outbox");
  } catch {}
}
