/**
 * Settings' account page (#479): change the email, change or set the
 * password, link Google, sign out of every device. Each needs a signed-in
 * account with an email; a guest session is asked to save its progress
 * instead (the account ask on You), and nothing here runs for one.
 *
 * Every action is Supabase Auth's own (updateUser, linkIdentity, signOut
 * with the global scope), and every answer comes back as an AuthResult
 * in the auth screens' register, its failures through lib/auth.ts
 * `humanise`.
 */

import {
  ONE_A_MINUTE,
  SETTINGS_ACCOUNT,
  SLOW_EMAIL_NOTE,
  emailProblem,
  emailTimedOut,
  GOOGLE_DIDNT_OPEN,
  forgetOAuthAttempt,
  SIGN_IN_FAILED,
  humanise,
  linkJustSent,
  passwordProblem,
  rememberOAuthAttempt,
  markFromApp,
  sessionOver,
  siteUrl,
  withNext,
  type AuthResult,
} from "./auth";
import { clearPhone } from "./clear-phone";
import { endSession } from "./end-session";
import { supabaseBrowser } from "./supabase-browser";
import { isNativeApp } from "./native";
import { RESERVED_LINE, isGuestAccount, reservedEmail } from "./guest-address";
import { appleMayRenew, type AppleSubscriptionRow } from "./apple-plan";

/** The parts of an auth user this page reads (Supabase's `User`). */
interface AccountUser {
  id?: string | null;
  email?: string | null;
  new_email?: string | null;
  email_change_sent_at?: string | null;
  is_anonymous?: boolean | null;
  identities?: { provider?: string | null }[] | null;
  app_metadata?: { provider?: string | null; providers?: unknown; guest_login?: unknown } | null;
  user_metadata?: Record<string, unknown> | null;
}

export interface AccountView {
  /** `account`: signed in with an email. `guest`: an anonymous session. `none`: no session. */
  kind: "account" | "guest" | "none";
  email: string | null;
  /** An email change waiting on its link (`new_email`), and when its letter went (ms). */
  pendingEmail: string | null;
  pendingSince: number | null;
  /** Google is a way in. */
  google: boolean;
  /** Sign in with Apple is a way in (plan C2). */
  apple: boolean;
  /** A password is a way in. */
  password: boolean;
  /**
   * The guest login made this account for this device
   * (docs/guest-login.md): signing out deletes it, and it has no email,
   * password or Google of its own to change.
   */
  guestLogin: boolean;
}

/**
 * What the account holds, read off the auth user. A password is known
 * three ways: the email identity (a sign-up with one), the flag this page
 * sets when it gives a Google or Apple account one (`password_set`), or
 * neither Google nor Apple, since a password is then the only way the
 * account signs in. An account made with Apple has no password until it
 * sets one (plan C2): it read "On" before Apple was counted.
 */
export function accountView(user: AccountUser | null | undefined): AccountView {
  const nobody = { email: null, pendingEmail: null, pendingSince: null, google: false, apple: false, password: false, guestLogin: false };
  if (!user) return { kind: "none", ...nobody };
  if (user.is_anonymous) return { kind: "guest", ...nobody };
  const providers = new Set<string>();
  for (const i of user.identities ?? []) if (i?.provider) providers.add(i.provider);
  const listed = user.app_metadata?.providers;
  if (Array.isArray(listed)) for (const p of listed) if (typeof p === "string") providers.add(p);
  if (user.app_metadata?.provider) providers.add(user.app_metadata.provider);
  const google = providers.has("google");
  const apple = providers.has("apple");
  const password = providers.has("email") || user.user_metadata?.password_set === true || (!google && !apple);
  return {
    kind: user.email ? "account" : "guest",
    email: user.email ?? null,
    pendingEmail: user.new_email && user.new_email !== user.email ? user.new_email : null,
    pendingSince: Date.parse(user.email_change_sent_at ?? "") || null,
    google,
    apple,
    password,
    guestLogin: isGuestAccount(user),
  };
}

/** How a set-up account signs in now, by name, for the page where it gets its first password. */
export function waysNow(view: Pick<AccountView, "google" | "apple">): string {
  return view.apple && view.google ? "Apple and Google" : view.apple ? "Apple" : "Google";
}

/** How long the link in a letter works (Supabase, Email OTP Expiration; lib/auth-words.ts LINK_LASTS). */
export const LINK_LIVES_MS = 60 * 60_000;

/**
 * What an App Store plan means for leaving (plan C10; [DEL]: "notify
 * them that billing will continue through Apple"). Ethos cannot cancel
 * it: only the Apple Account's own subscriptions can.
 */
export const APPLE_BILLING = {
  /** Under a guest login's Sign out, after its own line. */
  guest: "Its App Store plan keeps billing until you cancel it with Apple.",
  /** Under Delete your account, and in what it asks (Settings, Your account). */
  account: "Your App Store plan keeps billing until you cancel it with Apple.",
  /** Apple's own subscriptions, where the plan is cancelled. */
  manage: "Manage subscription",
} as const;

/** Apple's subscriptions page, for a phone where the store's own sheet cannot open (one address, lib/plan-view.ts). */
export { APPLE_SUBSCRIPTIONS_URL } from "./plan-view";

/**
 * Whether one of these App Store plans still bills: Apple may renew it
 * (lib/apple-plan.ts `appleMayRenew`, #811). It renews, and Apple runs
 * it (running, in its grace period, or retrying a declined renewal), or
 * it is past its end inside its backstop with the renewal's notice on
 * its way, which Settings, Plan draws as Apple's to manage (#809).
 * Refunded, set not to renew, or expired past its backstop, it bills no
 * more.
 */
export function appleStillBills(
  rows: readonly Pick<AppleSubscriptionRow, "expires_at" | "grace_until" | "billing_retry" | "revoked_at" | "auto_renew">[],
  now: Date = new Date()
): boolean {
  return rows.some((r) => appleMayRenew(r, now));
}

/**
 * What `appleStillBills` reads: 0042's columns only. A trial bills once
 * it renews, which these already say (auto-renew on, a period running),
 * so the warning never asks for 0043's trial columns, and a database
 * without them answers it whole (paywall v2 plan 5.3).
 */
const APPLE_BILLING_COLUMNS = "expires_at, grace_until, billing_retry, revoked_at, auto_renew";

/**
 * Whether the account signed in here has an App Store plan that still
 * bills (migration 0042 lets a session read its own rows). False when it
 * has none, when the table is not there yet, or when nothing can be read:
 * the line only ever adds a warning, and its absence blocks nothing.
 *
 * Rows that cannot be read are asked of the profile, as the plan
 * surfaces ask it (lib/client-data.ts `fetchApplePlan`'s "billed"):
 * Premium the App Store wrote, still on, is Apple's to manage on
 * Settings, Plan, so it bills here too (#813).
 */
export async function readAppleBilling(): Promise<boolean> {
  const db = supabaseBrowser();
  if (!db) return false;
  try {
    const { data, error } = await db.from("apple_subscriptions").select(APPLE_BILLING_COLUMNS);
    if (error) {
      const { data: p, error: profileError } = await db
        .from("profiles")
        .select("premium, premium_until, premium_source")
        .maybeSingle();
      const wrote = p as { premium?: unknown; premium_until?: unknown; premium_source?: unknown } | null;
      if (profileError || wrote?.premium_source !== "apple" || wrote.premium !== true) return false;
      const until = typeof wrote.premium_until === "string" ? Date.parse(wrote.premium_until) : null;
      return until === null || until > Date.now();
    }
    if (!Array.isArray(data)) return false;
    return appleStillBills(data as unknown as AppleSubscriptionRow[]);
  } catch {
    return false;
  }
}

/** The account as the server has it now; null when it cannot be read. */
export async function readAccount(): Promise<AccountView | null> {
  const db = supabaseBrowser();
  if (!db) return accountView(null);
  try {
    const { data: s } = await db.auth.getSession();
    if (!s.session) return accountView(null);
    const { data, error } = await db.auth.getUser();
    // A failed server read keeps the session's own copy of the user.
    return accountView(error ? s.session.user : data.user);
  } catch {
    return null;
  }
}

const NOT_SET_UP: AuthResult = { ok: false, error: "Accounts aren’t configured yet." };

/**
 * A new email. Supabase keeps the old one until the link it sends is
 * opened (both links, with "Secure email change" on), so nothing changes
 * here yet; the link lands on /auth/callback, which says which step it was.
 */
export async function changeEmail(next: string, current: string | null): Promise<AuthResult> {
  const problem = emailProblem(next);
  if (problem) return { ok: false, error: problem, field: "email" };
  const email = next.trim();
  // The guest login's addresses are no account's to move to (docs/guest-login.md).
  if (reservedEmail(email)) return { ok: false, error: RESERVED_LINE, field: "email" };
  if (current && email.toLowerCase() === current.toLowerCase()) {
    return { ok: false, error: "That’s the email you have now.", field: "email" };
  }
  const db = supabaseBrowser();
  if (!db) return NOT_SET_UP;
  const { error } = await db.auth.updateUser(
    { email },
    { emailRedirectTo: `${siteUrl()}${markFromApp(withNext("/auth/callback?changed=email", SETTINGS_ACCOUNT), isNativeApp())}` }
  );
  if (error) {
    if (emailTimedOut(error.message)) return { ok: true, checkInbox: true, note: SLOW_EMAIL_NOTE };
    /* a mistyped one put right at once: nothing has gone to this one, and nobody was signing in */
    if (linkJustSent(error)) return { ok: false, error: ONE_A_MINUTE };
    const m = error.message.toLowerCase();
    if (m.includes("already been registered") || m.includes("already registered") || m.includes("email address is taken") || m.includes("email_exists")) {
      return { ok: false, error: "Another Ethos account has that email.", field: "email" };
    }
    return { ok: false, error: humanise(error.message) };
  }
  return { ok: true, checkInbox: true };
}

/** What the change-password form sends: the password now and the new one. */
interface PasswordChange {
  email: string;
  /** The password now; absent when the account has none (Google only). */
  current?: string;
  next: string;
}

/** What the password form's result can point at. */
type PasswordResult = Omit<AuthResult, "field"> & { field?: "current" | "password" };

/**
 * Change the password, or give a Google-only account its first one. The
 * password now is checked first, by signing in with it (the same
 * account, so the session stays this person's), so a phone left
 * unlocked cannot take the account. Then the new one is set, and the
 * account is marked as holding one.
 */
export async function changePassword({ email, current, next }: PasswordChange): Promise<PasswordResult> {
  if (current !== undefined && !current) {
    return { ok: false, error: "Enter the password you have now.", field: "current" };
  }
  const problem = passwordProblem(next, email);
  if (problem) return { ok: false, error: problem, field: "password" };
  if (current !== undefined && current === next) {
    return { ok: false, error: "That’s the password you have now. Pick a new one.", field: "password" };
  }
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: NOT_SET_UP.error };
  if (current !== undefined) {
    const { error: wrong } = await db.auth.signInWithPassword({ email, password: current });
    if (wrong) {
      return /invalid login credentials/i.test(wrong.message)
        ? { ok: false, error: "That isn’t the password you have now.", field: "current" }
        : { ok: false, error: humanise(wrong.message) };
    }
  }
  const { error } = await db.auth.updateUser({ password: next, data: { password_set: true } });
  if (error) return { ok: false, error: humanise(error.message) };
  return { ok: true };
}

/** Sign-in's words for a refusal, but never "couldn't sign you in" to somebody who is signed in: a reason nobody knows is that Google didn't open. */
function linkWords(message: string): string {
  const said = humanise(message);
  return said === SIGN_IN_FAILED ? GOOGLE_DIDNT_OPEN : said;
}

/** The same for Apple, whose words say why and what to do after the sentence that is not true here (lib/apple-auth.ts). */
export function appleLinkWords(line: string): string {
  return line.replace(/^Apple didn’t sign you in\./, "Apple didn’t link.");
}

/**
 * Add Google as a way into this account. The browser goes to Google and
 * comes back to /auth/callback marked `linked=google`, then on to this
 * page. A Google account that already has its own Ethos account is
 * refused by the server, and the callback says so.
 */
export async function linkGoogle(): Promise<AuthResult> {
  const db = supabaseBrowser();
  if (!db) return NOT_SET_UP;
  rememberOAuthAttempt("signin", SETTINGS_ACCOUNT);
  const redirectTo = `${siteUrl()}${withNext("/auth/callback?linked=google", SETTINGS_ACCOUNT)}`;
  // The iPhone app opens Google in the system browser's sheet (#570,
  // lib/native-oauth.ts, loaded in the app only).
  const native = isNativeApp();
  const app = native ? await import("./native-oauth").catch(() => null) : null;
  // In the app, on its own PKCE client: the return carries a code only
  // this web view can use (lib/native-oauth.ts).
  const oauth = app ? app.nativeAuthClient() : native ? null : db;
  if (!oauth) {
    forgetOAuthAttempt();
    return { ok: false, error: GOOGLE_DIDNT_OPEN };
  }
  try {
    const { data, error } = await oauth.auth.linkIdentity({
      provider: "google",
      options: app ? app.oauthOptions(redirectTo, true) : { redirectTo },
    });
    if (error) {
      forgetOAuthAttempt();
      // humanise's line for this one is the guest's ("save with your
      // email instead"); this account already has its email.
      return {
        ok: false,
        error: /manual linking/i.test(error.message) ? "Ethos can’t link Google yet." : linkWords(error.message),
      };
    }
    if (app) await app.openOAuthSheet(data?.url, redirectTo);
    return { ok: true };
  } catch {
    forgetOAuthAttempt();
    return { ok: false, error: GOOGLE_DIDNT_OPEN };
  }
}

const STILL_IN: AuthResult = { ok: false, error: "That didn’t go through, so you’re still signed in. Try again." };

/**
 * Sign out on every phone and browser this account is signed in on, this one
 * included. The server is asked by itself first: auth-js's own sign-out takes
 * the session off this phone even when the server failed, so "you're still
 * signed in" was false, and a second press found nothing to end the others with
 * and went to sign-in as if it had. A lost phone stayed in.
 *
 * `out`: this phone's session was over already (signed out in another tab, or
 * ended from another device), so nothing here could end the others, and they may
 * still be in. That is never passed off as having worked.
 */
export async function signOutEverywhere(): Promise<AuthResult & { out?: true }> {
  const db = supabaseBrowser();
  if (!db) return NOT_SET_UP;
  try {
    const { data, error: unread } = await db.auth.getSession();
    const token = data.session?.access_token;
    const { error } = token ? await db.auth.admin.signOut(token, "global") : { error: unread };
    /* None to read is over too, but for one that ran out while the server is down: auth-js keeps that and tries again. */
    const out = token ? !!error && sessionOver(error) : unread?.name !== "AuthRetryableFetchError";
    if (error && !out) return STILL_IN;
    await endSession(db);
    /* What this phone kept for the account goes with it, as on a plain
       sign-out (lib/auth.ts `signOut`): the page leaves for /signin, where
       nothing would have cleared it. */
    clearPhone("signOut");
    return out ? { ok: false, out } : { ok: true };
  } catch {
    return STILL_IN;
  }
}
