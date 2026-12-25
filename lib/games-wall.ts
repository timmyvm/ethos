/**
 * Somebody with no account has one recording, and a game is a recording. Once they have had
 * it, every key in Games but the one that keeps nothing leads to "Put your name on it"
 * (app/welcome/name), and it says so before it is pressed.
 *
 * Who that is, is the gate's to say (lib/account-gate.ts), so it is asked about the very page
 * a key goes to. It answers from what is on this phone, so the first frame knows.
 */

import { NAME_PAGE, accountState, gateTo, readGuest, resting } from "./account-gate";
import { EMAIL_ASKED_KEY } from "./email-asked";
import { phoneAccount, phoneUser } from "./phone-session";
import { phoneStore } from "./store";
import { authHref } from "./use-paywall-return";

/** Where a game at `href` would take them instead, or null where it would start. `spoken` is whether something of theirs is on the record, as far as the page has read. */
export function wallAt(href: string, { spoken, online }: { spoken: boolean; online: boolean }): string | null {
  /* the support line has just come up: nothing is asked of them, here either */
  if (resting()) return null;
  const id = phoneAccount(), user = phoneUser();
  const state = accountState({ data: { session: id && user ? { user: { id, is_anonymous: user.is_anonymous } } : null }, error: null }, phoneStore.getItem(EMAIL_ASKED_KEY));
  if (!state?.anonymous) return null;
  const guest = readGuest(state), to = gateTo(state, href, false, { ...guest, scored: guest.scored || spoken }, online);
  return to?.startsWith(NAME_PAGE) ? to : null;
}

/** "Put your name on it", and then back here. */
export const signFrom = (here: string): string => authHref("signup", here).replace(/^\/signup/, NAME_PAGE);
