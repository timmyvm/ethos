/**
 * This phone's session, over: signing out, whichever road it is by.
 *
 * The auth client ends it with the server and then takes it off the phone. Where the token
 * has run out and nobody answers to renew it, it tries for half a minute and then leaves the
 * session where it was: somebody who signed out with no signal, an hour after they last had
 * any, waited all that time and was in again at the next open. So it is given a moment, not
 * asked at all where that can come to nothing, and the session goes from here whatever came
 * of it.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { sessionStore } from "./left-guest";
import { withTimeout } from "./load";
import { phoneToken, sessionKey } from "./phone-session";

/** Longer than a server that is there takes to answer. */
const ANSWERS_MS = 3000;

export async function endSession(db: SupabaseClient | null): Promise<void> {
  if (!db) return;
  const nobody = typeof navigator !== "undefined" && navigator.onLine === false && !phoneToken();
  if (!nobody) await withTimeout(db.auth.signOut({ scope: "local" }), ANSWERS_MS).catch(() => {});
  const key = sessionKey();
  if (key) sessionStore.end(key);
}
