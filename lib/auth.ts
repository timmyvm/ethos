/**
 * Accounts (decisions 11 Aug, §0.1–§0.2).
 *
 * Anonymous-first, as already specced: rep 1 happens with no account,
 * and the account is offered once the product has visibly worked. The
 * whole job of this module is the promise attached to that — anonymous
 * progress SURVIVES the upgrade. No lost reps, no lost streak.
 *
 * The mechanism is that there is no migration: `updateUser` attaches an
 * email to the SAME auth user the anonymous session already had, so
 * every rep, XP event, freeze and coin keeps pointing at the same id.
 * Nothing is copied, so nothing can be dropped in the copy.
 *
 * The password comes LAST, on the page the confirmation link lands on
 * (DECISIONS #142): GoTrue refuses to put a password on an anonymous
 * user with no email, so the order isn't a style choice — attach email,
 * prove ownership from the inbox, then set the password on an identity
 * that can carry it.
 *
 * Email + password, plus Google (27 Aug, Timothy's call — the provider
 * is configured in the Supabase dashboard). The anonymous promise holds
 * on the Google path too: an anonymous session with recordings LINKS the
 * Google identity to the same auth user rather than signing into a new
 * one, so nothing migrates and nothing can be lost migrating.
 */

import { rememberEmailAsked } from "./account-gate";
import { forgetCarriedCue } from "./cue-keys";
import { forget as forgetHeld } from "./held";
import { forgetSayCopy } from "./say-keys";
import { forgetScoredLeft } from "./scored-left";
import { supabaseBrowser } from "./supabase-browser";
import { isNativeApp } from "./native";
import { carryTesting, keepCarryForLink, stashTesterCarry, testerCarryToken } from "./tester-client";
import { safeNextPath } from "./use-paywall-return";
import { COMMON_LINE, MIN_PASSWORD, commonPassword } from "./password";
import { GUEST_LOGIN_EMAIL, RESERVED_LINE, isGuestAccount, isGuestLoginEmail, reservedEmail } from "./guest-address";
import { emptyDevice } from "./device-empty";
import { walkForLink, withWalk } from "./walk-carry";
import { firstTouchForAccount } from "./first-touch";
import { testerNote } from "./tester-signal";

/** Where confirmation and reset links come back to. */
export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "https://speakethos.com";
}

export { MIN_PASSWORD } from "./password";

/**
 * `path` with the page to come back to after the account is made, when
 * there is a safe one (lib/use-paywall-return.ts `safeNextPath`): the
 * paywall's account ask sends its page plus `paywall=1`, and the link in
 * the inbox or the round trip through Google lands on a page that reads
 * it and offers the way back. Anything unsafe is dropped, never sent.
 */
export function withNext(path: string, next: string | null | undefined): string {
  const safe = next ? safeNextPath(next) : null;
  if (!safe) return path;
  return `${path}${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(safe)}`;
}

/**
 * `href` with the address typed so far, so the page it opens has it
 * filled (#426): Forgot? from a sign-up that met an account, and the
 * inbox screen's Sign in. A malformed address is left off.
 */
export function withEmail(href: string, email: string | null | undefined): string {
  const e = email?.trim() ?? "";
  if (!e || emailProblem(e) || e.length > 254) return href;
  return `${href}${href.includes("?") ? "&" : "?"}email=${encodeURIComponent(e)}`;
}

/** The address a `withEmail` link carries, or null for none or a malformed one. */
export function emailFrom(search: string | null | undefined): string | null {
  let e: string | null = null;
  try {
    e = new URLSearchParams(search ?? "").get("email");
  } catch {
    return null;
  }
  e = e?.trim() ?? "";
  return e && !emailProblem(e) && e.length <= 254 ? e : null;
}

/**
 * The address an auth form opens with: sign-in's only (#426, review).
 * A sign-up never takes one from its link. A guest's sign-up asks for
 * the email alone, and its one tap sends the link that confirms THIS
 * guest's user to that address, so whoever opens it sets the password
 * and owns everything the guest recorded: a crafted /signup?email= would
 * hand the guest to the address in it. Nothing in the app sends a
 * sign-up an address; the inbox's Sign in does, and Forgot? fills
 * /auth/forgot, whose mail goes only to that address's owner.
 */
export function carriedEmail(
  mode: "signup" | "signin",
  search: string | null | undefined
): string | null {
  return mode === "signin" ? emailFrom(search) : null;
}

/**
 * Where the link an unconfirmed account gets again lands (#426, review):
 * the callback, marked, so it says only that the email is confirmed (the
 * guest's recordings stay on the guest, as every sign-in leaves them)
 * and carries the testing the guest kept for it (`carryKeptForLink`).
 */
export const RESENT_LANDING = "/auth/callback?resent=1";

/** True when the callback was opened from that resent link. */
export function resentLink(search: string | null | undefined): boolean {
  try {
    return new URLSearchParams(search ?? "").get("resent") === "1";
  } catch {
    return false;
  }
}

/**
 * A confirmation link sent from the iPhone app (audit S2, plan C2). Mail
 * opens it in Safari, never in the app (there are no Universal Links
 * before 1.1), so the link carries `from=app` and /auth/callback, opened
 * outside the app, confirms and then says to open the app and sign in
 * there, instead of carrying on in Safari.
 */
export const FROM_APP = "from=app";

/** `path` marked as sent from the app, when it was (`native`). */
export function markFromApp(path: string, native: boolean): string {
  if (!native) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${FROM_APP}`;
}

/** True when the callback was opened from a link the app sent. */
export function fromAppLink(search: string | null | undefined): boolean {
  try {
    return new URLSearchParams(search ?? "").get("from") === "app";
  } catch {
    return false;
  }
}

/** What Safari says once a link the app sent has confirmed the account. */
export const FROM_APP_COPY = {
  title: "You're confirmed",
  line: "Now open the Ethos app and sign in.",
} as const;

/** Settings' account page, where its round trips come back to (#479). */
export const SETTINGS_ACCOUNT = "/settings/account";

/**
 * Where a Settings round trip lands on /auth/callback (#479): the link an
 * email change sends carries `changed=email`, Google's return from
 * linking carries `linked=google`. With the server's "Secure email
 * change" on, both the old and the new address get a link, and the
 * first one opened answers with a message naming the other: that is
 * `half`, one more link to open. Null for every other callback.
 */
export type SettingsLanding = { kind: "email"; step: "half" | "done" } | { kind: "google" } | null;

export function settingsLanding(href: string): SettingsLanding {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.searchParams.get("changed") === "email") {
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    const message = hash.get("message") ?? url.searchParams.get("message") ?? "";
    return { kind: "email", step: /other email/i.test(message) ? "half" : "done" };
  }
  if (url.searchParams.get("linked") === "google") return { kind: "google" };
  return null;
}

const CAME_WITH_YOU = "Everything you've already recorded came with you.";

/**
 * What /auth/callback says once signed in, under "You're in" (#497):
 * whether this is an account just made or one that was there already,
 * once, in plain words (Timothy, 17 Nov: "Say signing into account or
 * account exists after u sign in").
 *
 *  - An account made just now: "Account created." A Google sign-up
 *    linked to the guest took its recordings with it, and says so.
 *  - A sign-up that met an account (the switch, #414, or a Google
 *    sign-up the auth server signed in): "That Google account already
 *    has Ethos, so you're signed in."
 *  - A sign-in: "Signed in to your account as <email>."
 *  - A sign-up's confirmation link: "Account created for <email>." Its
 *    sign-up had no guest (a guest's link goes to /auth/reset?first=1),
 *    so nothing recorded came along to be claimed.
 *  - The link an account that never confirmed got again (#426): only
 *    that the email is confirmed.
 *
 * A sign-in, the switch's included, and a resent link leave the guest's
 * recordings on the guest, so they say nothing of them.
 */
export function callbackWelcome({
  email,
  google,
  resent,
  fresh = false,
  switched = false,
}: {
  email: string | null;
  /** The Google attempt this return answers, or null for an email link. */
  google: { mode: "signup" | "signin" } | null;
  resent: boolean;
  /** The account was made just now (`freshAccount`). */
  fresh?: boolean;
  /** A Google sign-up was switched to that account's sign-in (#414). */
  switched?: boolean;
}): string {
  if (resent) return email ? `${email} is confirmed.` : "Your email is confirmed.";
  const created = email ? `Account created for ${email}.` : "Account created.";
  if (!google) return created;
  if (fresh && !switched) return google.mode === "signup" ? `${created} ${CAME_WITH_YOU}` : created;
  if (switched || google.mode === "signup") return "That Google account already has Ethos, so you're signed in.";
  return email ? `Signed in to your account as ${email}.` : "Signed in to your account.";
}

/** How recently a way in was made for the account to count as made now. */
export const FRESH_MS = 15 * 60_000;

/**
 * The account was made by this round trip (#497): every way into it was
 * made in the last few minutes (a guest that linked Google, a new Google
 * account), where an account that was there already has an older one,
 * even when the auth server has just added Google beside its email.
 * Without identities to read, the user's own age. Either way of the
 * device's clock, since it need not agree with the server's.
 */
export function freshAccount(
  user: { created_at?: string; identities?: { created_at?: string }[] | null } | null | undefined,
  now = Date.now()
): boolean {
  if (!user) return false;
  const recent = (at: string | undefined) => {
    const t = at ? Date.parse(at) : NaN;
    return Number.isFinite(t) && Math.abs(now - t) < FRESH_MS;
  };
  const ways = user.identities ?? [];
  if (ways.length > 0) return ways.every((w) => recent(w.created_at));
  return recent(user.created_at);
}

/**
 * The kind of email link the callback opened from, as the auth server's
 * redirect names it in the hash (`signup`, `magiclink`, `recovery`,
 * `invite`, `email_change`), or null where it names none: a Google
 * return, a code exchange, a bare address.
 */
export function linkType(href: string): string | null {
  try {
    return new URLSearchParams(new URL(href).hash.replace(/^#/, "")).get("type");
  } catch {
    return null;
  }
}

/**
 * The access token an email link's redirect puts in the hash (the
 * implicit flow this web client uses), or null where there is none: a
 * code exchange, a bare address.
 */
export function linkAccessToken(href: string): string | null {
  try {
    return new URLSearchParams(new URL(href).hash.replace(/^#/, "")).get("access_token") || null;
  } catch {
    return null;
  }
}

/**
 * The session in use is the one this link brought (review R3-1): its
 * access token is the hash's own. Anything else in the address proves
 * nothing: auth-js keeps the session already stored when the token in
 * the address fails, and reads no address with `?code=` and no verifier
 * of its own, so a crafted link would run against whoever is signed in.
 * A session refreshed before this read (a device clock an hour or more
 * ahead of the auth server's) has another token and counts as not the
 * link's, which only costs that browser the carried walk.
 */
export function sessionFromLink(href: string, session: { access_token?: string | null } | null | undefined): boolean {
  const token = linkAccessToken(href);
  return token !== null && session?.access_token === token;
}

/**
 * When the auth server issued a JWT (its `iat`, in ms), read without
 * checking the signature, or null. Only for a token the session already
 * holds (`sessionFromLink`), which the auth server has accepted.
 */
export function tokenIssuedAt(token: string | null | undefined): number | null {
  const part = token?.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const claims: unknown = JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
    const iat = claims && typeof claims === "object" ? (claims as { iat?: unknown }).iat : undefined;
    return typeof iat === "number" && Number.isFinite(iat) ? iat * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * This link has just confirmed a sign-up (review R2-1, R3-1). The
 * redirect says `type=signup`; or, where it names no type, the account's
 * email was confirmed within FRESH_MS of the moment the auth server
 * issued the link's token, both stamped by the auth server's clock, so
 * the device's own clock plays no part. Never the account's age
 * (`freshAccount`): an email identity is made at sign-up, and its link
 * can be opened an hour later from a slow inbox. A link of another kind
 * (a magic link, a recovery, an email change) is never a sign-up's.
 * The address says all of this, so it counts only beside
 * `sessionFromLink`, which says the session is that link's.
 */
export function confirmsSignUp(
  href: string,
  user: { email_confirmed_at?: string | null; confirmed_at?: string | null } | null | undefined
): boolean {
  const type = linkType(href);
  if (type !== null) return type === "signup";
  const at = user?.email_confirmed_at ?? user?.confirmed_at;
  const t = at ? Date.parse(at) : NaN;
  const issued = tokenIssuedAt(linkAccessToken(href));
  return Number.isFinite(t) && issued !== null && Math.abs(issued - t) < FRESH_MS;
}

export interface AuthResult {
  ok: boolean;
  /** Shown to the user verbatim. Plain, never blaming. */
  error?: string;
  /** True when the next step is in their inbox rather than on screen. */
  checkInbox?: boolean;
  /** Quiet caveat under the check-inbox headline (slow email server). */
  note?: string;
  /**
   * The confirmed account is then signed in to by hand: a sign-up with
   * no guest session makes no session, so the floor would only ask for
   * an account again.
   */
  thenSignIn?: boolean;
  /**
   * The field the error is about, when it is one field's fault: the
   * form marks it invalid, ties the message to it and puts the cursor
   * back in it (auth-19). Absent for anything the server said.
   */
  field?: "email" | "password";
  /**
   * The email already has an Ethos account (#426). The sign-up form
   * becomes that account's sign-in where it stands: the email kept, its
   * password asked for, Sign in the tap. With `error` when a password
   * was tried and is not that account's.
   */
  existing?: boolean;
  /**
   * Signed in, and to which: an account that was there already (a
   * sign-in, or a sign-up that met one, #426), one this sign-up just
   * made, or a new account the guest login made for this device
   * (docs/guest-login.md). The page it lands on says which, once (#497,
   * lib/auth-landing.ts).
   */
  account?: "existing" | "new" | "guest";
  /**
   * The inbox is for an account that signed up with this email and
   * never confirmed it: its link went again (#426).
   */
  resent?: boolean;
}

/**
 * What the sign-up form says when the email it was given already has an
 * account (#426). `ask`: a guest's form had no password field, so it
 * asks for one. `mismatch`: the password typed is not that account's.
 */
export const EXISTING_COPY = {
  /** The form's title once it is that account's sign-in: /signin's own. */
  title: "Welcome back",
  /* Most testers made their account with Google, so it has no password
     to type: both lines point at Continue with Google, which stays on
     the card above (7 Nov). */
  ask: "That email has an account. Sign in with its password or Google.",
  mismatch: "This password doesn't match that account. Try Google if you used it.",
} as const;

/**
 * The same two lines in another app's browser (review R3-2), where the
 * card has no Google key (lib/in-app.ts) and GOOGLE_IN_BROWSER under it
 * says where Google works: without their own Google clause, which would
 * point at a key that is not there. The shell under fallback A keeps
 * EXISTING_COPY as it was.
 */
export const EXISTING_IN_APP = {
  ask: "That email has an account. Sign in with its password.",
  mismatch: "This password doesn't match that account.",
} as const;

/** The line a sign-up that met an account shows: EXISTING_IN_APP's in another app's browser, else as given. */
export function existingLine(line: string, inAnotherApp: boolean): string {
  if (!inAnotherApp) return line;
  if (line === EXISTING_COPY.ask) return EXISTING_IN_APP.ask;
  if (line === EXISTING_COPY.mismatch) return EXISTING_IN_APP.mismatch;
  return line;
}

/** What the auth server answered with, as much of it as these checks read. */
type AuthError = { message: string; code?: string; status?: number };

/**
 * The email belongs to an account already. A guest's `updateUser` hears
 * `email_exists` ("A user with this email address has already been
 * registered", 422); a sign-up with confirmations off hears
 * `user_already_exists` ("User already registered"). Read by code, and
 * by the words for an auth server that sends none.
 */
function emailTaken(error: AuthError): boolean {
  if (error.code === "email_exists" || error.code === "user_already_exists") return true;
  const m = error.message.toLowerCase();
  return (
    m.includes("already been registered") ||
    m.includes("already registered") ||
    m.includes("user already exists") ||
    m.includes("email address is taken")
  );
}

function wrongPassword(error: AuthError): boolean {
  return error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message);
}

function notConfirmed(error: AuthError): boolean {
  return error.code === "email_not_confirmed" || /email not confirmed/i.test(error.message);
}

/**
 * A link went to this address under a minute ago, so the auth server
 * will not send another yet ("For security purposes, you can only
 * request this after 42 seconds."). Not the project-wide "email rate
 * limit exceeded", which sent nothing.
 */
function linkJustSent(error: AuthError): boolean {
  return /only request this after/i.test(error.message);
}

/**
 * A sign-up for an email that is confirmed already, with confirmations
 * on: GoTrue answers 200 with a made-up user, no identities and no
 * session, so nobody can learn who has an account. No mail is sent, so
 * the inbox screen would wait for good.
 */
function obfuscatedUser(
  user: { identities?: unknown[] | null } | null | undefined,
  session: unknown
): boolean {
  return !!user && !session && Array.isArray(user.identities) && user.identities.length === 0;
}

/**
 * Longer than any one sign-up takes to make its user and send its link,
 * and longer than the minute GoTrue makes an address wait between links.
 */
const EARLIER_MS = 60_000;

/**
 * A sign-up for an email that signed up before and never confirmed:
 * GoTrue sends that account's link again and answers with its real user,
 * made well before the link it just sent. A new account's user is made
 * in the same request as its link.
 */
function resentToEarlier(
  user: { created_at?: string; confirmation_sent_at?: string } | null | undefined
): boolean {
  if (!user?.created_at || !user.confirmation_sent_at) return false;
  const made = Date.parse(user.created_at);
  const sent = Date.parse(user.confirmation_sent_at);
  return Number.isFinite(made) && Number.isFinite(sent) && sent - made > EARLIER_MS;
}

/**
 * The auth server sends confirmation mail synchronously, and a hung
 * SMTP connection eats its whole 10s budget before returning 504
 * (measured 12 Aug, BUILT.md). The send usually completes AFTER the
 * error, so a timeout is routed to the check-inbox screen with this
 * caveat instead of stranding the user on the form. The real fix is
 * the dashboard's SMTP settings; this is the honest handling of the
 * failure until then, and the console line is what makes it visible.
 */
export const SLOW_EMAIL_NOTE =
  "The email server was slow, so the mail may take a few minutes. Nothing there after that? Send it again.";

export function emailTimedOut(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("deadline") ||
    m.includes("timed out") ||
    m.includes("timeout") ||
    m.includes("504") ||
    m.includes("gateway")
  );
}

/**
 * Password rules, stated up front rather than enforced by a red border
 * after the fact. One rule: length. Composition rules ("one symbol, one
 * digit") measurably push people toward `Password1!` and we'd rather
 * have a long simple one. And not one of the few everyone tries first
 * (#462, lib/password.ts), which the field has already said as it was
 * typed; the email is passed where there is one, so it is not that either.
 */
export function passwordProblem(password: string, email = ""): string | null {
  if (password.length < MIN_PASSWORD) {
    return `Use ${MIN_PASSWORD} characters or more.`;
  }
  if (commonPassword(password, email)) return COMMON_LINE;
  return null;
}

export function emailProblem(email: string): string | null {
  return /^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(email.trim())
    ? null
    : "That doesn't look like an email address.";
}

export interface SessionState {
  /** There is a session at all. */
  signedIn: boolean;
  /** …and it's the throwaway kind, holding progress nobody owns yet. */
  anonymous: boolean;
  email: string | null;
}

export async function sessionState(): Promise<SessionState> {
  const db = supabaseBrowser();
  if (!db) return { signedIn: false, anonymous: false, email: null };
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user) return { signedIn: false, anonymous: false, email: null };
  return {
    signedIn: true,
    anonymous: user.is_anonymous ?? false,
    email: user.email ?? null,
  };
}

/**
 * The same answer from the session this phone holds, with no call to the
 * auth server (#508): what a screen needs to know whether to show a
 * guest's line. `sessionState` asks the auth server, a round trip (two
 * on mobile data, with its preflight) before You could draw; the guest
 * flag is in the session's own user, kept fresh by the auth client on
 * every sign-in, upgrade and refresh. Anything that decides more than a
 * line on screen asks `sessionState`.
 */
export async function localSessionState(): Promise<SessionState> {
  const db = supabaseBrowser();
  if (!db) return { signedIn: false, anonymous: false, email: null };
  const { data } = await db.auth.getSession();
  const user = data.session?.user;
  if (!user) return { signedIn: false, anonymous: false, email: null };
  return {
    signedIn: true,
    anonymous: user.is_anonymous ?? false,
    email: user.email ?? null,
  };
}

/**
 * Turn the current anonymous session into a real account, or create one
 * from scratch if there isn't a session to upgrade.
 *
 * The upgrade path is the one that matters and it is deliberately NOT
 * "sign up, then move the data across": the password and the email are
 * attached to the existing user, so the reps were never anywhere else.
 *
 * An email that already has an account is never "sign in instead"
 * (#426): with a password typed it signs in to that account here
 * (`signInExisting`); a guest's form, which asked for none, comes back
 * `existing` and asks for it in place.
 */
export async function createAccount(
  email: string,
  password: string,
  /** Where the confirmation link's page sends them on (`withNext`). */
  next?: string | null
): Promise<AuthResult> {
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: "Accounts aren't configured yet." };

  const { data } = await db.auth.getUser();
  const anonymous = data.user?.is_anonymous ?? false;

  if (anonymous) {
    /*
     * Email only — no password is collected on this path (#142). The
     * original order set the password first ("so a failed confirmation
     * still leaves credentials"), and GoTrue rejected it every single
     * time: a password cannot attach to an anonymous user with no
     * email. The upgrade therefore never worked until 12 Aug. This is
     * Supabase's documented convert sequence instead: attach the
     * email, prove ownership via the inbox, and the landing page
     * (/auth/reset?first=1 — straight there, no callback race, #82)
     * collects the password once there's an identity to hang it on.
     */
    const problem = emailProblem(email);
    if (problem) return { ok: false, error: problem, field: "email" };
    /* The guest login is an account's sign-in here, as an email that has
       one is (#426): its password is asked for, and signInExisting signs
       in with it. No other reserved address is ever sent a link. */
    if (isGuestLoginEmail(email)) return { ok: false, existing: true, field: "password" };
    if (reservedEmail(email)) return { ok: false, error: RESERVED_LINE, field: "email" };

    const upgrade = await db.auth.updateUser(
      { email: email.trim() },
      { emailRedirectTo: `${siteUrl()}${withNext("/auth/reset?first=1", next)}` }
    );
    if (upgrade.error) {
      if (emailTimedOut(upgrade.error.message)) {
        console.error(
          "auth: email attach timed out (SMTP misconfig, BUILT.md):",
          upgrade.error.message
        );
        // The session never learns the address, so the account gate is
        // told the link is on its way (lib/account-gate.ts).
        if (data.user) rememberEmailAsked(data.user.id);
        return { ok: true, checkInbox: true, note: SLOW_EMAIL_NOTE };
      }
      /* The email has an account already (#426). The person meant
         "sign me in", and this form asked for no password: it asks for
         that account's now, where it stands. The guest is never signed
         up again, and nothing is signed in to but the account this
         email names. */
      if (emailTaken(upgrade.error)) return { ok: false, existing: true, field: "password" };
      return { ok: false, error: humanise(upgrade.error) };
    }
    return { ok: true, checkInbox: true };
  }

  const emailWrong = emailProblem(email);
  if (emailWrong) return { ok: false, error: emailWrong, field: "email" };
  /* A sign-up with the guest login signs in with it, as a sign-up that
     meets an account does (#426); nothing is ever signed up with it. */
  if (isGuestLoginEmail(email)) return guestSignIn(password);
  if (reservedEmail(email)) return { ok: false, error: RESERVED_LINE, field: "email" };
  const passwordWrong = passwordProblem(password, email);
  if (passwordWrong) {
    return { ok: false, error: passwordWrong, field: "password" };
  }

  const native = isNativeApp();
  const { data: signedUp, error } = await db.auth.signUp({
    email: email.trim(),
    password,
    options: {
      /* From the app, the link says so: Mail opens it in Safari (FROM_APP).
         From a browser it carries the finished walk, so the browser that
         opens it lands on the first recording, not the room again
         (lib/walk-carry.ts, site audit F2). */
      emailRedirectTo: `${siteUrl()}${withWalk(markFromApp(withNext("/auth/callback", next), native), native ? null : walkForLink())}`,
      /* Where this browser came from, kept with the account: web only,
         never in the shell (lib/first-touch.ts, site audit F3). */
      data: firstTouchForAccount(typeof navigator === "undefined" ? null : navigator.userAgent, native),
    },
  });
  if (error) {
    if (emailTimedOut(error.message)) {
      console.error("auth: signup email timed out:", error.message);
      return { ok: true, checkInbox: true, note: SLOW_EMAIL_NOTE, thenSignIn: true };
    }
    // The account exists and confirmations are off: sign in to it (#426).
    if (emailTaken(error)) return signInExisting(email, password, next);
    // This address signed up under a minute ago: its link is on its way.
    if (linkJustSent(error)) return { ok: true, checkInbox: true, thenSignIn: true, resent: true };
    return { ok: false, error: humanise(error) };
  }
  // A confirmed account, and confirmations on: no mail is coming (#426).
  if (obfuscatedUser(signedUp?.user, signedUp?.session)) return signInExisting(email, password, next);
  // Confirmations off: the new account is signed in already.
  if (signedUp?.session) return { ok: true, account: "new" };
  // Signed up before and never confirmed: its link went again.
  if (resentToEarlier(signedUp?.user)) return { ok: true, checkInbox: true, thenSignIn: true, resent: true };
  return { ok: true, checkInbox: true, thenSignIn: true };
}

/**
 * Sign-up met an account that already has this email (#426, Timothy:
 * "If i try sign up instead of sign in just sign me in instead of
 * sending me back"): sign in to it here, with the email and password
 * typed, exactly as /signin does, testing carried (`carried_from`). It
 * never makes a second account and never signs in to any account but
 * the one this email names.
 *
 * - The password matches: `{ ok: true }`, and the form goes where a
 *   sign-in goes.
 * - It does not: `existing` with the mismatch line, so the form stays a
 *   sign-in for this email with the password cleared and Forgot? on it.
 * - The account never confirmed its email: its link goes again and the
 *   inbox screen says so, with Sign in under it, rather than a form
 *   that can only fail again.
 */
export async function signInExisting(
  email: string,
  password: string,
  /** Where that account's confirmation link sends them on (`withNext`). */
  next?: string | null
): Promise<AuthResult> {
  const emailWrong = emailProblem(email);
  if (emailWrong) return { ok: false, error: emailWrong, field: "email" };
  if (!password) {
    return { ok: false, existing: true, error: "Enter your password.", field: "password" };
  }
  if (isGuestLoginEmail(email)) {
    const guest = await guestSignIn(password);
    return guest.ok ? guest : { ...guest, existing: true };
  }
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: "Accounts aren't configured yet." };
  const error = await passwordSignIn(email, password);
  if (!error) return { ok: true, account: "existing" };
  if (wrongPassword(error)) {
    return { ok: false, existing: true, error: EXISTING_COPY.mismatch, field: "password" };
  }
  if (notConfirmed(error)) {
    /*
     * The link makes this device that account when it is opened, most
     * often in a new tab from the mail app, where this tab's session and
     * sessionStorage are not: testing joined on the guest waits for it in
     * localStorage, and the link lands marked, so the callback carries
     * it and never says the guest's recordings came along (#426, review).
     */
    const carry = await testerCarryToken();
    const sent = await db.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${siteUrl()}${markFromApp(withNext(RESENT_LANDING, next), isNativeApp())}` },
    });
    if (!sent.error || linkJustSent(sent.error)) {
      keepCarryForLink(carry);
      return { ok: true, checkInbox: true, thenSignIn: true, resent: true };
    }
    if (emailTimedOut(sent.error.message)) {
      console.error("auth: confirmation resend timed out:", sent.error.message);
      keepCarryForLink(carry);
      return { ok: true, checkInbox: true, thenSignIn: true, resent: true, note: SLOW_EMAIL_NOTE };
    }
    return { ok: false, existing: true, error: humanise(sent.error) };
  }
  return { ok: false, existing: true, error: humanise(error) };
}

/**
 * The one email-and-password sign-in, /signin's and sign-up's (#426):
 * a phone that joined testing on its anonymous session takes that
 * testing into the account (docs/testers.md), so the token is read
 * before the sign-in swaps the session out. The auth server's error, or
 * null once signed in.
 */
async function passwordSignIn(email: string, password: string): Promise<AuthError | null> {
  const db = supabaseBrowser();
  if (!db) return { message: "Accounts aren't configured yet." };
  const carry = await testerCarryToken();
  const { error } = await db.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) return error;
  await carryTesting(carry);
  return null;
}

/** The app's sign-in sheet would not open (#570); the line Settings' Link Google already says. */
export const GOOGLE_DIDNT_OPEN = "Google didn't open. Try again.";

/**
 * Google, both jobs. On /signup an anonymous session with progress
 * LINKS the Google identity to the user its reps already point at —
 * signing in fresh there would orphan them. On /signin the intent is
 * "get into my existing account", so it's a plain OAuth sign-in and the
 * form's warning about this device's recordings covers the trade.
 *
 * Both calls navigate away to Google on success, so `ok: true` here
 * means "the redirect is happening", not "signed in".
 */
export async function signInWithGoogle(
  mode: "signup" | "signin",
  /** Where the callback sends them on once they are in (`withNext`). */
  next?: string | null,
  /**
   * Where the attempt began, when that is not this page: a sign-up the
   * auth server turned back (#414) signs in from /auth/callback, and its
   * attempt still began where the person tapped Google (#426).
   */
  from?: string,
  /**
   * The recordings this guest holds (the sign-up form's tile). A sign-up
   * that meets a Google account with Ethos then says what signing in
   * leaves before it signs in (#426, review; lib/google-taken.ts).
   */
  recordings?: number
): Promise<AuthResult> {
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: "Accounts aren't configured yet." };

  // Before leaving: where they started, so a cancel at Google can send
  // them straight back there (app/auth/callback). Written before the
  // call because a successful call is already navigating; every failure
  // below takes it back, so a call that never left leaves no attempt
  // behind to mislabel a later /auth/callback visit.
  rememberOAuthAttempt(mode, from, recordings);
  /* Its own lines (GOOGLE_DIDNT_OPEN) as they are; the server's through humanise. */
  const failed = (line: string): AuthResult => {
    forgetOAuthAttempt();
    return { ok: false, error: line };
  };
  const redirectTo = `${siteUrl()}${withNext("/auth/callback", next)}`;
  /* Inside the iPhone app Google opens in the system browser's sheet and
     comes back to the app's scheme (#570, lib/native-oauth.ts, loaded in
     the app only); a browser gets exactly the options it always had. */
  const native = isNativeApp();
  const app = native ? await import("./native-oauth").catch(() => null) : null;
  /* The app starts Google on its own client, on PKCE, so the address
     that comes back carries a code only this web view can use. */
  const oauth = app ? app.nativeAuthClient() : native ? null : db;
  if (!oauth) return failed(GOOGLE_DIDNT_OPEN);
  const options = app ? app.oauthOptions(redirectTo, true) : { redirectTo };
  /** The app's sheet, opened on the address Supabase made; null once it is up. */
  const sheet = async (url: string | null | undefined): Promise<AuthResult | null> => {
    try {
      await app?.openOAuthSheet(url, redirectTo);
      return null;
    } catch {
      return failed(GOOGLE_DIDNT_OPEN);
    }
  };
  try {
    if (mode === "signup") {
      const { data } = await db.auth.getUser();
      if (data.user?.is_anonymous) {
        const { data: link, error } = await oauth.auth.linkIdentity({
          provider: "google",
          options,
        });
        if (error) return failed(humanise(error));
        if (native) return (await sheet(link?.url)) ?? { ok: true };
        return { ok: true };
      }
    }

    // A plain sign-in swaps the session: testing joined on it rides the
    // round trip and /auth/callback hands it to the account.
    stashTesterCarry(await testerCarryToken());
    const { data: started, error } = await oauth.auth.signInWithOAuth({
      provider: "google",
      options,
    });
    if (error) {
      stashTesterCarry(null);
      return failed(humanise(error));
    }
    if (native) {
      const stuck = await sheet(started?.url);
      if (stuck) {
        stashTesterCarry(null);
        return stuck;
      }
    }
    return { ok: true };
  } catch (e) {
    forgetOAuthAttempt();
    throw e;
  }
}

/*
 * ---- The Google round trip, coming back ------------------------------
 *
 * Tapping Google hands the page to Google, and there are three ways
 * back that are not "signed in": the OAuth sheet is dismissed (an
 * installed PWA or iOS shows the same live page again), the browser's
 * back button restores the page from the back/forward cache, or the
 * person says no AT Google and Supabase lands them on /auth/callback
 * with `error=access_denied`. The first two used to leave the button
 * disabled for good, the third read "That link has already been used."
 * These are the pieces both ends share.
 */

/** sessionStorage, so it rides the same tab's round trip and nothing else. */
export const OAUTH_KEY = "ethos.oauth";
/** An attempt older than this is not the one that just came back. */
export const OAUTH_TTL_MS = 30 * 60_000;
/**
 * How long a Google tap holds its button before giving it back even if
 * no return signal ever fires. Long enough to stop a double tap, short
 * enough that a dismissed sheet never strands anyone.
 */
export const GOOGLE_PENDING_MS = 5000;

export interface OAuthAttempt {
  /** The path the attempt started from, e.g. "/signup" or "/welcome". */
  from: string;
  mode: "signup" | "signin";
  at: number;
  /**
   * A sign-up begun by a guest holding this many recordings (#426,
   * review): what a sign-in to a Google account that has Ethos would
   * leave on the guest. Absent for none, and for a sign-in.
   */
  recordings?: number;
}

/**
 * A path this app may send somebody back to: same-origin, absolute,
 * and not the callback itself (which would loop).
 */
export function safeReturnPath(path: unknown): string | null {
  if (typeof path !== "string") return null;
  // A backslash or a control character anywhere: a browser drops a tab
  // and reads "/\t/host" as another site.
  if (/[\\\u0000-\u001f\u007f]/.test(path)) return null;
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (path.startsWith("/auth/")) return null;
  return path;
}

export function parseOAuthAttempt(
  raw: string | null,
  now: number = Date.now()
): OAuthAttempt | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<OAuthAttempt>;
    const from = safeReturnPath(p.from);
    if (!from) return null;
    if (p.mode !== "signup" && p.mode !== "signin") return null;
    if (typeof p.at !== "number" || now - p.at > OAUTH_TTL_MS || p.at > now + 60_000) {
      return null;
    }
    const held =
      p.mode === "signup" && typeof p.recordings === "number" && Number.isInteger(p.recordings) && p.recordings > 0
        ? p.recordings
        : 0;
    return { from, mode: p.mode, at: p.at, ...(held ? { recordings: held } : {}) };
  } catch {
    return null;
  }
}

export function rememberOAuthAttempt(
  mode: "signup" | "signin",
  began?: string,
  recordings?: number
): void {
  if (typeof window === "undefined") return;
  const from = safeReturnPath(began ?? window.location.pathname + window.location.search);
  if (!from) return;
  const held = mode === "signup" && recordings && recordings > 0 ? Math.floor(recordings) : 0;
  try {
    sessionStorage.setItem(
      OAUTH_KEY,
      JSON.stringify({
        from,
        mode,
        at: Date.now(),
        ...(held ? { recordings: held } : {}),
      } satisfies OAuthAttempt)
    );
  } catch {}
}

export function readOAuthAttempt(): OAuthAttempt | null {
  try {
    return parseOAuthAttempt(sessionStorage.getItem(OAUTH_KEY));
  } catch {
    return null;
  }
}

/**
 * True when the attempt started on `path` (its own page, any query).
 * The introduction uses it to reopen on its account ask when somebody
 * comes back from Google without an account: a browser that reloads on
 * back, rather than restoring, would otherwise land them on the plan
 * with no Google button in sight (review of 25 Sep).
 */
export function attemptStartedOn(
  attempt: OAuthAttempt | null,
  path: string
): boolean {
  if (!attempt) return false;
  const [pathname] = attempt.from.split(/[?#]/);
  return pathname === path;
}

export function forgetOAuthAttempt(): void {
  try {
    sessionStorage.removeItem(OAUTH_KEY);
  } catch {}
}

/**
 * What an /auth/callback URL says went wrong, read the way Supabase
 * reads it: the fragment and the query both, the query winning.
 *
 * - `link`: an email link that expired or was already used.
 * - `taken`: the Google account already belongs to another user, so the
 *   anonymous session could not be linked to it.
 * - `google`: anything else, which from the person's side is one thing:
 *   Google did not finish signing them in (most often, they said no).
 */
export type CallbackProblem =
  | { kind: "none" }
  | { kind: "link" }
  | { kind: "taken"; message: string }
  | { kind: "google" };

export function callbackProblem(href: string): CallbackProblem {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return { kind: "none" };
  }
  const params = new URLSearchParams(url.hash.replace(/^#/, ""));
  url.searchParams.forEach((v, k) => params.set(k, v));
  const error = params.get("error");
  const code = params.get("error_code");
  const description = params.get("error_description") ?? "";
  if (!error && !code && !description) return { kind: "none" };
  if (code === "otp_expired" || /email link|otp/i.test(description)) {
    return { kind: "link" };
  }
  if (
    code === "identity_already_exists" ||
    /already linked|already exists/i.test(description)
  ) {
    return { kind: "taken", message: humanise("identity is already linked") };
  }
  return { kind: "google" };
}

/**
 * The screen /auth/callback shows at once for an error in its URL, or
 * null to wait for the session. A taken Google account always has its
 * screen: GoogleTakenSwitch covers it while it signs in with that
 * account (#414), and it is what is left when the switch lets go or has
 * already run for this attempt. Waiting there instead was "Signing you
 * in…" for good, with nothing to tap.
 */
export function callbackScreen(problem: CallbackProblem): "google" | "taken" | "stale" | null {
  switch (problem.kind) {
    case "google":
      return "google";
    case "taken":
      return "taken";
    case "link":
      return "stale";
    case "none":
      return null;
  }
}

/**
 * Whether /auth/reset shows the password form. The reset flow needs a
 * full account. The first-password flow (`first`, after a save link)
 * trusts the server over the anonymous flag, since a stale flag must not
 * block the happy path, EXCEPT when the link itself came back dead: the
 * device that started the save still holds its anonymous session then
 * (auth-js keeps it on a failed URL login), and that session is not a
 * confirmed email, so the expired-link screen and its new link show.
 */
export function resetReady(
  s: SessionState,
  first: boolean,
  href: string
): boolean {
  if (!s.signedIn) return false;
  if (!first) return !s.anonymous;
  const dead = callbackProblem(href).kind !== "none";
  return !(dead && s.anonymous);
}

/** True when the URL is carrying a session in (tokens or a PKCE code). */
export function callbackCarriesSession(href: string): boolean {
  try {
    const url = new URL(href);
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    return hash.has("access_token") || url.searchParams.has("code");
  } catch {
    return false;
  }
}

const SIGNED_OUT: SessionState = { signedIn: false, anonymous: false, email: null };

/**
 * Wait for a real (non-anonymous) account, bounded. The client reads the
 * session out of the URL as it initialises, and `getUser` already waits
 * for that, so this usually resolves on the first read; the listener and
 * the deadline cover a slow exchange without a fixed sleep.
 */
export async function waitForAccount(timeoutMs = 5000): Promise<SessionState> {
  const db = supabaseBrowser();
  if (!db) return SIGNED_OUT;
  await db.auth.initialize().catch(() => {});
  const first = await sessionState().catch(() => SIGNED_OUT);
  if ((first.signedIn && !first.anonymous) || timeoutMs <= 0) return first;
  return new Promise((resolve) => {
    let done = false;
    let unsubscribe = () => {};
    const finish = (s: SessionState) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      unsubscribe();
      resolve(s);
    };
    const timer = setTimeout(() => {
      sessionState().then(finish, () => finish(first));
    }, timeoutMs);
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (user && !user.is_anonymous) {
        finish({ signedIn: true, anonymous: false, email: user.email ?? null });
      }
    });
    unsubscribe = () => data.subscription.unsubscribe();
    if (done) unsubscribe();
  });
}

export async function signIn(
  email: string,
  password: string
): Promise<AuthResult> {
  /* Checked here, before Supabase, as createAccount and sendReset do:
     the form is noValidate (auth-19), so this is the only thing between
     an empty field and a developer's error message. */
  const emailWrong = emailProblem(email);
  if (emailWrong) return { ok: false, error: emailWrong, field: "email" };
  if (!password) {
    return { ok: false, error: "Enter your password.", field: "password" };
  }
  /* The guest login never reaches the auth server: it makes this device
     an account of its own (docs/guest-login.md). */
  if (isGuestLoginEmail(email)) return guestSignIn(password);
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: "Accounts aren't configured yet." };
  const error = await passwordSignIn(email, password);
  if (error) return { ok: false, error: humanise(error) };
  return { ok: true, account: "existing" };
}

/**
 * The guest login (docs/guest-login.md): guest@speakethos.com and its
 * password go to app/api/guest, never to the auth server, and come back
 * as a brand-new account for this device, whose session is set here as
 * the auth client's own: the browser and the iPhone app's web view are
 * then signed in exactly as after any sign-in, and the auth client
 * refreshes it as it refreshes every other.
 *
 * A device already in a guest account sends that session along, and the
 * server deletes that account first. Any other session is never sent,
 * and its account is left on the server as every sign-in leaves it.
 *
 * Whatever account the device was in, it now belongs to a fresh one, so
 * the phone is emptied of the last one before the new session is set
 * (`forgetAccountCopies`, `emptyDevice`): its held numbers, carried cue
 * (a sentence of that person's own words), answers and settings are
 * never the new guest account's to show. Only a guest's held recordings
 * go with it, since its account is gone; any other account's stay
 * parked for it (lib/rep-outbox.ts `ownedBy`), never sent as the guest.
 */
export async function guestSignIn(password: string): Promise<AuthResult> {
  if (!password) return { ok: false, error: "Enter your password.", field: "password" };
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: "Accounts aren't configured yet." };
  const { data: held } = await db.auth.getSession().catch(() => ({ data: { session: null } }));
  const replacing = held.session ?? null;
  const prior = replacing && isGuestAccount(replacing.user) ? replacing : null;
  let res: Response;
  try {
    res = await fetch("/api/guest", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(prior ? { Authorization: `Bearer ${prior.access_token}` } : {}),
      },
      body: JSON.stringify({ email: GUEST_LOGIN_EMAIL, password }),
    });
  } catch {
    return { ok: false, error: "The server didn't answer. Try again." };
  }
  const body = (await res.json().catch(() => null)) as {
    error?: string;
    session?: { access_token?: string; refresh_token?: string };
  } | null;
  const tokens = body?.session;
  if (!res.ok || !tokens?.access_token || !tokens.refresh_token) {
    return {
      ok: false,
      error: body?.error ?? "That didn't go through. Try again.",
      ...(res.status === 401 ? { field: "password" as const } : {}),
    };
  }
  if (replacing) {
    forgetAccountCopies();
    emptyDevice({ keepOutbox: !prior });
  }
  const set = await db.auth.setSession({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
  });
  if (set.error || !set.data.session) return { ok: false, error: "That didn't go through. Try again." };
  return { ok: true, account: "guest" };
}

export async function sendReset(email: string): Promise<AuthResult> {
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: "Accounts aren't configured yet." };
  const problem = emailProblem(email);
  if (problem) return { ok: false, error: problem, field: "email" };
  // No reset mail ever goes to the guest login or a guest account's address.
  if (reservedEmail(email)) return { ok: false, error: RESERVED_LINE, field: "email" };
  const { error } = await db.auth.resetPasswordForEmail(email.trim(), {
    // Straight to the form. Nothing to detect on arrival, so there's no
    // race between the link being read and the page deciding what it is.
    redirectTo: `${siteUrl()}/auth/reset`,
  });
  if (error) {
    if (emailTimedOut(error.message)) {
      console.error("auth: reset email timed out:", error.message);
      return { ok: true, checkInbox: true, note: SLOW_EMAIL_NOTE };
    }
    return { ok: false, error: humanise(error) };
  }
  return { ok: true, checkInbox: true };
}

export async function setNewPassword(password: string, email = ""): Promise<AuthResult> {
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: "Accounts aren't configured yet." };
  const problem = passwordProblem(password, email);
  if (problem) return { ok: false, error: problem, field: "password" };
  const { error } = await db.auth.updateUser({ password });
  if (error) return { ok: false, error: humanise(error) };
  return { ok: true };
}

/** A failed delete with no word from the server, for an account with a plan. */
const PLAN_MAY_HAVE_ENDED = "Your account is still here, but your plan may have ended. Try again.";

/** What this phone keeps of the account it is signed in to, forgotten as it leaves. */
function forgetAccountCopies(): void {
  /* The carried cue's copy holds a sentence of this person's own words (#477 review). */
  forgetCarriedCue();
  /* And the numbers kept between opens (lib/held.ts, #508) are this account's. */
  forgetHeld();
  /* So is Say it better's copy of its test (lib/say-keys.ts, #507). */
  forgetSayCopy();
  /* And what the meter last said of today's scored recordings (lib/scored-left.ts). */
  forgetScoredLeft();
}

export async function signOut(): Promise<void> {
  await supabaseBrowser()?.auth.signOut();
  forgetAccountCopies();
}

/** Settings' line under Sign out, for a guest login's account only (docs/guest-login.md). */
export const GUEST_SIGN_OUT_LINE = "Signing out deletes this guest account and its recordings.";

/**
 * Signing out of a guest login's account is deleting it (docs/guest-login.md):
 * DELETE /api/guest, which deletes the account its session names, rows,
 * stored audio and all, through Delete my account's path, and only when
 * the auth server says the guest login made it. Then this phone is
 * emptied as it is after Delete my account (`emptyDevice`).
 *
 * The session is the one this browser holds at the tap, never the one a
 * page drew: another tab's sign-in, a refresh or an OAuth return can have
 * put a real account here since. A real account is only signed out,
 * whether this phone sees it first or the server answers 409, and its
 * phone is left as a sign-out leaves it. A delete that does not go
 * through still signs the guest account out: nobody can sign in to it
 * again, and the hourly sweep deletes it within 7 days.
 */
export async function signOutGuest(): Promise<void> {
  const db = supabaseBrowser();
  if (!db) return;
  const { data } = await db.auth.getSession().catch(() => ({ data: { session: null } }));
  const held = data.session;
  if (!held || !isGuestAccount(held.user)) {
    await signOut().catch(() => {});
    return;
  }
  let status = 0;
  try {
    const res = await fetch("/api/guest", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${held.access_token}` },
    });
    status = res.status;
  } catch {}
  if (status === 409) {
    await signOut().catch(() => {});
    return;
  }
  /* Only the guest account's own session is ended here: one another tab
     signed in to in the meantime is that tab's, and is left be. */
  const { data: now } = await db.auth.getSession().catch(() => ({ data: { session: null } }));
  if (now.session && now.session.user.id !== held.user.id) return;
  await db.auth.signOut().catch(() => {});
  forgetAccountCopies();
  emptyDevice();
}

/**
 * The end of the road: /api/account deletes the audio, every row and
 * the auth user itself (in that order, so a partial failure strands
 * nothing). Anonymous sessions qualify too; their token authorises
 * deleting exactly themselves. On success the local session is signed
 * out here; the caller clears the rest of the device.
 *
 * The server cancels a plan before it deletes anything, and its own
 * errors after that start "Your plan is cancelled, but…". When there is
 * no sentence from it (the network dropped, a gateway answered), a
 * person with a plan (`plan`) is never told that nothing happened: the
 * account is still here, and the plan may already have ended.
 */
export async function deleteAccount({ plan = false }: { plan?: boolean } = {}): Promise<AuthResult> {
  const db = supabaseBrowser();
  if (!db) return { ok: false, error: "Accounts aren't configured yet." };
  const { data } = await db.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    return { ok: false, error: "There's no signed-in session to delete." };
  }
  let res: Response;
  try {
    res = await fetch("/api/account", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return {
      ok: false,
      error: plan
        ? `The server didn't answer. ${PLAN_MAY_HAVE_ENDED}`
        : "The server didn't answer. Nothing was deleted; try again.",
    };
  }
  const body = (await res.json().catch(() => null)) as {
    error?: string;
  } | null;
  if (!res.ok) {
    return {
      ok: false,
      error: body?.error ?? (plan ? `That didn't go through. ${PLAN_MAY_HAVE_ENDED}` : "That didn't go through. Nothing was deleted."),
    };
  }
  await db.auth.signOut().catch(() => {});
  /* What this phone kept for the account, as a sign-out forgets it; the
     caller then empties the rest of the device. */
  forgetAccountCopies();
  return { ok: true };
}

/**
 * What Sign in with Apple's failures say (plan C2; lib/apple-auth.ts).
 * The ledger's register: what happened, then the way on.
 */
export const APPLE_LINES = {
  /** That Apple Account is another Ethos account's way in. */
  taken: "That Apple Account already belongs to another Ethos account. Sign in with it instead.",
  /** linkIdentity needs the dashboard's manual-linking toggle (a guest's sign-up). */
  manualLinking: "Apple can't attach to this device's recordings yet. Save with your email instead.",
  /** The auth server has no Apple provider for this app (Supabase, T10). */
  notSetUp: "Sign in with Apple isn't ready yet. Use your email for now.",
  /** The server never answered. */
  offline: "The server didn't answer. Try again.",
  /** Anything else Apple's token met on the way in. */
  failed: "Apple didn't sign you in. Try again.",
} as const;

/**
 * Sign-in's failures where the auth server's own words were all there
 * was (the premium-states plan, P4; the B06 finding): humanise used to
 * hand any message it didn't know to the screen ("Failed to fetch",
 * "Database error querying schema"). What happened is now said in
 * Ethos's words, and the raw message goes to the tester log only
 * (lib/tester-signal.ts `testerNote`, a no-op for everyone else).
 */
/** Anything humanise doesn't know. AuthForm draws "email us" as the mailto link (content/settings-help.ts problemMailto). */
export const SIGN_IN_FAILED = "Ethos couldn't sign you in. Try again, or email us.";
/** The request never reached the server, and the phone says it is offline (`navigator.onLine`). */
export const AUTH_OFFLINE = "You're offline. Connect, then try again.";
/**
 * The request never reached the server while the phone says it is
 * online (a captive Wi-Fi, a server down): "You're offline" would be a
 * guess, so it says what is known.
 */
export const AUTH_NO_ANSWER = "Ethos's sign-in server didn't answer. Try again in a minute.";
/** The auth server answered with a 5xx: its failure, said as one. */
export const AUTH_SERVER_FAILED = "Ethos's sign-in server failed. Try again in a minute.";

/** What the auth server or the network answered, as much of it as humanise reads (supabase-js's AuthError). */
export type AuthFailure = { message: string; name?: string; status?: number; code?: string };

/** A fetch that never got an answer: the browser's own words, or supabase-js's retryable error with no status. */
function neverAnswered(m: string, e: AuthFailure): boolean {
  if (e.name === "AuthRetryableFetchError" && !(e.status && e.status >= 500)) return true;
  return m.includes("failed to fetch") || m.includes("load failed") || m.includes("network");
}

/** The raw message, for a tester's report only (lib/tester-signal.ts): never on screen. */
function noteRaw(e: AuthFailure): void {
  testerNote(`Sign-in: ${e.status ? `${e.status} ` : ""}${e.message}`.slice(0, 200));
}

/**
 * Supabase's messages are written for developers. These are the ones a
 * user can actually hit, in the register the rest of the app uses:
 * short, specific, no apology, no blame. Settings' account page reads
 * it too (lib/account-settings.ts, #479). `provider` is the identity the
 * message is about where it names one: Google's round trip, or Apple's
 * identity token (lib/apple-auth.ts). It takes the error itself where
 * it has one (its name and status tell a 5xx and a lost connection
 * apart), or its message. It never returns its input unchanged: what it
 * doesn't know is `SIGN_IN_FAILED`.
 */
export function humanise(error: string | AuthFailure, provider: "google" | "apple" = "google"): string {
  const e: AuthFailure = typeof error === "string" ? { message: error } : error;
  const message = e.message ?? "";
  const m = message.toLowerCase();
  if (provider === "apple") {
    if (m.includes("identity is already linked") || m.includes("identity_already_exists") || m.includes("already linked")) {
      return APPLE_LINES.taken;
    }
    if (m.includes("manual linking")) return APPLE_LINES.manualLinking;
    if (
      m.includes("provider is not enabled") ||
      m.includes("unsupported provider") ||
      m.includes("unacceptable audience") ||
      m.includes("custom oidc provider")
    ) {
      return APPLE_LINES.notSetUp;
    }
    if (m.includes("failed to fetch") || m.includes("network") || m.includes("load failed")) return APPLE_LINES.offline;
    if (m.includes("rate limit") || m.includes("too many")) return "Too many tries in a row. Give it a minute.";
    return APPLE_LINES.failed;
  }
  if (m.includes("different from the old password")) {
    return "That's the password you have now. Pick a new one.";
  }
  if (m.includes("reauthentication")) {
    // Secure password change: the session is older than the server allows.
    return "Sign out and back in, then change it.";
  }
  if (m.includes("invalid login credentials")) {
    // "Forgot?" sits on the password row, above this line (auth-16).
    return "That email and password don't match. Try again or reset it.";
  }
  if (m.includes("email not confirmed")) {
    return "Confirm the link in your inbox first. Then this will work.";
  }
  if (m.includes("already registered") || m.includes("already been registered")) {
    return "That email already has an Ethos account. Sign in instead.";
  }
  if (m.includes("user already exists") || m.includes("email address is taken")) {
    return "That email already has an Ethos account. Sign in instead.";
  }
  if (m.includes("rate limit") || m.includes("too many")) {
    return "Too many tries in a row. Give it a minute.";
  }
  if (m.includes("manual linking")) {
    // linkIdentity needs the dashboard's manual-linking toggle. The
    // person on this screen can't flip it, so offer the path that works.
    return "Google can't attach to this device's recordings yet. Save with your email instead.";
  }
  if (m.includes("identity is already linked")) {
    return "That Google account already belongs to another Ethos account. Sign in with it instead.";
  }
  if (m.includes("anonymous user")) {
    // Only reachable if a password update runs before the email is
    // confirmed — the exact wall #142 exists to route around.
    return "Confirm your email first. The link in your inbox does it.";
  }
  if (
    m.includes("deadline") ||
    m.includes("timed out") ||
    m.includes("timeout") ||
    m.includes("504")
  ) {
    // Measured 12 Aug: the auth server sends the confirmation mail
    // synchronously, and a hung SMTP connection eats its whole 10s
    // budget — the request often completes AFTER this error reached
    // the user, so "check your inbox anyway" is honest advice.
    return "The email server took too long. Check your inbox anyway; the mail often lands after this error.";
  }
  if (m.includes("weak") || m.includes("password should be")) {
    return `Use ${MIN_PASSWORD} characters or more.`;
  }
  if (neverAnswered(m, e)) {
    noteRaw(e);
    const offline = typeof navigator === "undefined" || navigator.onLine !== true;
    return offline ? AUTH_OFFLINE : AUTH_NO_ANSWER;
  }
  if (e.status && e.status >= 500) {
    noteRaw(e);
    return AUTH_SERVER_FAILED;
  }
  noteRaw(e);
  return SIGN_IN_FAILED;
}
