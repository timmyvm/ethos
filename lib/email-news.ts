/**
 * What has come of the email a guest gave, found out by the phone they gave it on.
 *
 * It happens somewhere else. The link opens in whatever browser their mail uses,
 * which out of the iPhone app is always Safari, and there they are confirmed and
 * pick a password. Nothing tells this phone, so each time it is looked at again it
 * asks the auth server who they are now (components/EmailWatch.tsx):
 *
 *  - "password": an account, and this session still works. Then nobody has picked a
 *    password, because picking one ends every session but the one that did it
 *    (supabase/auth, UpdatePassword). It is the last thing to do, and can be done here.
 *  - "signin": the session is over, so one has been picked. They sign in with it.
 *  - "gone": the same, found out by the auth client first: there is no session here.
 *  - null: not yet.
 *  - "unheard": nobody answered. That is none of the others, and changes nothing.
 *
 * On every road the recordings stay where they are. The account is the guest with a
 * name on it (lib/auth.ts), so nothing is moved and there is nothing to lose.
 */
import { sessionOver, signInAgain, withNext } from "./auth";
import { emailAsked, forgetEmailAsked, markEmailTold } from "./email-asked";
import { supabaseBrowser } from "./supabase-browser";

type News = "password" | "signin" | "gone";

export async function emailNews(): Promise<News | "unheard" | null> {
  const asked = emailAsked();
  const db = supabaseBrowser();
  if (!asked || !db) return null;
  const { data: held, error: unread } = await db.auth.getSession();
  if (!held.session) return unread && !sessionOver(unread) ? "unheard" : "gone";
  if (held.session.user.id !== asked.user) return nothingToWaitFor();
  const { data, error } = await db.auth.getUser();
  if (error) return sessionOver(error) ? "signin" : "unheard";
  if (data.user.is_anonymous) return null;
  /* Linked to Google or Apple since: they have their way in, and there is no password to pick. */
  if ((data.user.app_metadata?.providers ?? []).some((p: string) => p !== "email")) return nothingToWaitFor();
  /* What this phone holds still says guest. */
  if (held.session.user.is_anonymous && (await db.auth.refreshSession()).error) return "unheard";
  return asked.told ? null : "password";
}

function nothingToWaitFor(): null {
  forgetEmailAsked();
  return null;
}

/** The page that does the next thing. `next`: where they were going, or are. */
export async function followNews(news: News, next: string | null): Promise<string> {
  if (news !== "password") return signInAgain(next);
  markEmailTold();
  return withNext("/auth/reset?first=1", next);
}
