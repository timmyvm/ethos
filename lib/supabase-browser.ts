/**
 * Anonymous-first auth (DECISIONS #15): recording 1 happens BEFORE any signup.
 * On first use we mint an anonymous Supabase session so recordings persist and
 * the streak/history have an owner; the "save your progress" gate
 * (email OTP / OAuth) upgrades the same user later.
 *
 * Degrades gracefully: no env, or anonymous sign-ins disabled in the
 * project, and the recording simply scores unattributed.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { emailAsked } from "./email-asked";
import { noteAddress, sessionStore } from "./left-guest";

let client: SupabaseClient | null | undefined;

export function supabaseBrowser(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  noteAddress();
  /* The app's own store, so that where a browser will not remember, who is in is where the rest of the app looks for them (lib/phone-session.ts, lib/onboarding.ts). It keeps a guest's session aside as an account's is written over it (lib/left-guest.ts). */
  client = url && key ? createClient(url, key, { auth: { storage: sessionStore } }) : null;
  return client;
}

/**
 * The session this device holds right now, read without ever creating
 * one. A background job that only has a recording to send (the outbox
 * flush) uses this: minting a user to carry someone else's recording is
 * how a signed-out account's audio ended up in a stranger's Log.
 */
export async function currentSession(): Promise<{
  userId: string;
  token: string;
} | null> {
  const db = supabaseBrowser();
  if (!db) return null;
  try {
    const { data } = await db.auth.getSession();
    return data.session
      ? { userId: data.session.user.id, token: data.session.access_token }
      : null;
  } catch {
    return null;
  }
}

/**
 * The session's token, never minting one; refreshed first when `force`
 * (the server said the one it was sent had lapsed). The outbox flush
 * asks for this on every send.
 */
export async function sessionToken(force = false): Promise<string | null> {
  const db = supabaseBrowser();
  if (!db) return null;
  try {
    const { data } = force
      ? await db.auth.refreshSession()
      : await db.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

/**
 * Access token for the current (anonymous or real) session, and a guest's of its
 * own on a phone nobody is on.
 *
 * It rejects where somebody is and could not be read: their token had run out and
 * nobody answered to renew it, or a guest's session has ended because their account
 * is theirs now (lib/email-news.ts). A guest made then was written over an account,
 * and what they had just recorded went to a stranger. Whoever sends counts it as a
 * try that failed, and the recording is kept.
 */
export async function ensureSession(): Promise<string | null> {
  const db = supabaseBrowser();
  if (!db) return null;
  const { data, error: unread } = await db.auth.getSession();
  if (data.session) return data.session.access_token;
  if (unread) throw unread;
  if (emailAsked()) throw new Error("signed out");
  try {
    const { data: anon, error } = await db.auth.signInAnonymously();
    if (error) return null; // provider disabled — score unattributed
    return anon.session?.access_token ?? null;
  } catch {
    return null;
  }
}
