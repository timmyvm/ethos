/**
 * This phone, emptied of Ethos: what is left on it once its account is
 * deleted (Delete my account, lib/auth.ts `deleteAccount`), once a guest
 * login's account is wiped (`signOutGuest`), or once the guest login puts any
 * other account's device in a fresh account (`guestSignIn`). The reminder this
 * tab would ring, and everything lib/what-is-kept.ts names (lib/clear-phone.ts).
 * The auth client's own key is its own, so a session set right after is
 * untouched.
 *
 * `keepParked` is for an account that still exists: the recordings this phone
 * holds for it, and the ones it has deleted that the server has not heard of
 * yet, name whose they are. They are never sent as whoever signs in next, and
 * go when that account is back on this phone.
 */

import { clearPhone } from "./clear-phone";
import { cancelReminder } from "./reminders";

export function emptyDevice({ keepParked = false }: { keepParked?: boolean } = {}): void {
  cancelReminder();
  clearPhone(keepParked ? "replaced" : "account");
}
