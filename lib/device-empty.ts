/**
 * This phone, emptied of Ethos: what is left on it once its account is
 * deleted (Delete my account, app/settings/data) or once a guest login's
 * account is wiped (lib/auth.ts `signOutGuest`, `guestSignIn`). The
 * reminder this tab would ring, every `ethos` key in localStorage and
 * the outbox's database. The auth client's own key is not an `ethos`
 * one, so a session set right after is untouched.
 */

import { cancelReminder } from "./reminders";

export function emptyDevice(): void {
  cancelReminder();
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("ethos"))
      .forEach((k) => localStorage.removeItem(k));
  } catch {}
  try {
    indexedDB.deleteDatabase("ethos-outbox");
  } catch {}
}
