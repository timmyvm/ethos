/**
 * Whose session is on this phone, read straight from the auth client's own storage: the key
 * supabase-js keeps it under for this project. No network, no wait and no client to load, so
 * anything may ask. It says what to draw, what to ask for, and whose a recording is, which
 * is written down before anything else happens to it; who somebody is, is the server's to say.
 */

import { phoneStore } from "./store";

type Session = { user?: { id?: unknown; is_anonymous?: unknown; email?: unknown }; access_token?: unknown; expires_at?: unknown };

/** What the auth client calls it. */
export const sessionKey = (url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): string | null => (url ? `sb-${new URL(url).hostname.split(".")[0]}-auth-token` : null);

function session(url: string | undefined): Session | null {
  try {
    const raw = phoneStore.getItem(sessionKey(url) ?? "");
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

/** The account it names, or null without one. */
export function phoneAccount(url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): string | null {
  const id = session(url)?.user?.id;
  return typeof id === "string" && id.length > 0 ? id : null;
}

/** Who it says they are. For a session the auth client will not hand over, because its token has run out and nobody answered to renew it: they have not gone anywhere. */
export function phoneUser(url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): { is_anonymous: boolean; email: string | undefined } | null {
  const u = session(url)?.user;
  return typeof u?.id === "string" && u.id ? { is_anonymous: u.is_anonymous === true, email: typeof u.email === "string" ? u.email : undefined } : null;
}

/** Its token, while it still has a while to run: for a request made as a page is being left, which does not live to wait for one. */
export function phoneToken(url: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL, now = Date.now()): string | null {
  const s = session(url);
  return typeof s?.access_token === "string" && typeof s.expires_at === "number" && s.expires_at * 1000 > now + 15_000 ? s.access_token : null;
}
