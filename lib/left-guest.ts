/**
 * A guest's session, kept aside as an account's is written over it.
 *
 * Everybody records before they have an account, so a phone that signs in to one has often
 * been a guest's until that moment, and the guest's session is the only thing there is that
 * opens what they said. Every road to an account ends in the auth client writing the new
 * session where the old one was: a password, Google, Apple, the guest login, a link. So it is
 * kept here, by the store that is written to, and no road can forget to. What they recorded
 * follows them from there (lib/bring.ts).
 *
 * One road is not taken at its word. A session can come in a page's own address, and anybody
 * can send somebody a link. One that came that way, and is not Google answering a person who
 * went there from this tab, is kept aside all the same and goes nowhere until they have been
 * asked (`sure`, components/BringGuest.tsx). Without that, a link with a stranger's account in
 * it would be handed what had been said on this phone.
 *
 * Plain on purpose: the auth client needs it before anything else is here.
 */

import { phoneStore, tabStore } from "./store";

export const LEFT_KEY = "ethos.bring";

export interface Left {
  /** who the guest was, and what opens their session */
  id: string;
  access: string;
  refresh: string;
  /** the account that took its place, and the only one it goes to */
  to: string;
  /** they signed in to that one here, and not by a link */
  sure: boolean;
}

const isLeft = (v: unknown): v is Left => {
  const l = v as Left | null;
  return typeof l === "object" && l !== null && [l.id, l.access, l.refresh, l.to].every((x) => typeof x === "string" && x !== "") && typeof l.sure === "boolean";
};

/** Every guest this phone has left for an account, whoever's that is, until all of theirs has followed. */
export function leftBehind(): Left[] {
  try {
    const kept = JSON.parse(phoneStore.getItem(LEFT_KEY) ?? "[]") as unknown;
    return Array.isArray(kept) ? kept.filter(isLeft) : [];
  } catch {
    return [];
  }
}
function keep(all: Left[]): void {
  if (all.length) phoneStore.setItem(LEFT_KEY, JSON.stringify(all));
  else phoneStore.removeItem(LEFT_KEY);
}
/** One of them, as it is now. */
export const keepLeft = (l: Left): void => keep([...leftBehind().filter((x) => x.id !== l.id), l]);
export const forgetLeft = (id: string): void => keep(leftBehind().filter((x) => x.id !== id));

/* ------------------------------------------------ where a session came from */

/** The access token in this page's own address. The auth client takes it out as it reads it, so it is noted just before (lib/supabase-browser.ts). */
let inAddress: string | null = null;
export function noteAddress(): void {
  try {
    inAddress = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("access_token");
  } catch {
    inAddress = null;
  }
}

/** Somebody went to Google from this tab, and lately (lib/auth.ts `rememberOAuthAttempt`): what comes back in the address is their answer. */
export const WENT_KEY = "ethos.oauth";
export const WENT_MS = 30 * 60_000;
function wentFromHere(now = Date.now()): boolean {
  try {
    const at = (JSON.parse(tabStore.getItem(WENT_KEY) ?? "null") as { at?: unknown } | null)?.at;
    return typeof at === "number" && now - at < WENT_MS;
  } catch {
    return false;
  }
}

/* ------------------------------------------------ the store the session is in */

type Session = { access_token?: unknown; refresh_token?: unknown; user?: { id?: unknown; is_anonymous?: unknown } | null } | null;
const session = (raw: string | null): Session => {
  try {
    return JSON.parse(raw ?? "null") as Session;
  } catch {
    return null;
  }
};

/** The session a token belongs to, which it keeps however often it is renewed. Signing in again is another. */
const sessionOf = (s: Session): string | null => {
  try {
    const it = (JSON.parse(atob(String(s?.access_token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { session_id?: unknown }).session_id;
    return typeof it === "string" ? it : null;
  } catch {
    return null;
  }
};
const ended = new Set<string>();

/** The phone's own store, for the auth client: where a guest's session is written over by an account's, the guest's is kept aside first. */
export const sessionStore = {
  getItem: (key: string): string | null => phoneStore.getItem(key),
  removeItem: (key: string): void => phoneStore.removeItem(key),
  /** Off the phone for good (lib/end-session.ts). The auth client may be half way through renewing it, and would write it back once the signal is. */
  end(key: string): void {
    const it = sessionOf(session(phoneStore.getItem(key)));
    if (it) ended.add(it);
    phoneStore.removeItem(key);
  },
  setItem(key: string, value: string): void {
    const [was, now] = [session(phoneStore.getItem(key)), session(value)];
    if (ended.has(sessionOf(now) ?? "")) return;
    if (was?.user?.is_anonymous === true && now?.user && now.user.is_anonymous !== true && now.user.id !== was.user.id) {
      const left = { id: was.user.id, access: was.access_token, refresh: was.refresh_token, to: now.user.id, sure: inAddress === null || now.access_token !== inAddress || wentFromHere() };
      if (isLeft(left)) keepLeft(left);
    }
    phoneStore.setItem(key, value);
  },
};
