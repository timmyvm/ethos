/**
 * What "Under 16" takes with it, besides the answers (lib/age-gate.ts, app/welcome/FirstRun.tsx).
 *
 * Somebody can be signed in by the time they say it: an account that is new is sent through
 * the questions, a sign-in on a phone that has stopped makes one where there was none, and a
 * few words sent to be scored make a guest's session. So whoever this phone is on is asked
 * about, each time the stop is up:
 *
 *  - an account made in this sitting with nothing on it, or a guest with nothing scored, is
 *    deleted. The server says whether it is one (lib/account-delete.ts `madeInThisSitting`), and
 *    never this phone, because on a phone two people share it could be a parent's;
 *  - anything a guest said here that has not been sent is never sent;
 *  - a reminder they said yes to before they went back to their age goes with them: nothing
 *    calls them back to what is shut. One that belongs to an account that stays, stays.
 *
 * With no network the account stays until the stop is next up. Nothing records meanwhile.
 */

import { ONLY_IF_NEW } from "./age-gate";
import { signOut } from "./auth";
import { clearTakes } from "./clear-phone";
import { isNativeApp } from "./native";
import { readPrefs, writePrefs } from "./prefs";
import { disarmPush, readyRegistration } from "./reminders";
import { stillTheOutbox } from "./rep-outbox";
import { supabaseBrowser } from "./supabase-browser";

async function neverKnock(): Promise<void> {
  if (readPrefs().reminderHour === null) return;
  writePrefs({ reminderHour: null });
  if (isNativeApp()) return (await import("./native-reminders")).cancelNative();
  if (await readyRegistration()) await disarmPush();
}

export async function keepNothing(): Promise<void> {
  /* nothing sets off from this phone while it is done, and what had is over first: it would land after the rest had gone */
  const over = await stillTheOutbox();
  try { await keepNone(); } finally { over(); }
}

async function keepNone(): Promise<void> {
  const session = (await supabaseBrowser()?.auth.getSession().catch(() => null))?.data.session ?? null;
  const me = session?.user ?? null;
  if (!me || me.is_anonymous) {
    await neverKnock().catch(() => {});
    await clearTakes({ of: me?.id ?? null });
  }
  if (!session || !me) return;
  const res = await fetch("/api/account", { method: "DELETE", headers: { Authorization: `Bearer ${session.access_token}`, [ONLY_IF_NEW]: "1" } }).catch(() => null);
  if (!res?.ok) return;
  await neverKnock().catch(() => {});
  await clearTakes({ of: me.id });
  await signOut().catch(() => {});
}
