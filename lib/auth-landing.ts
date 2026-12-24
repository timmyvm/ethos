/**
 * Where a sign-in lands, and the one line that says what happened (#497).
 *
 * Timothy, 17 Nov: "if u sign into an account that somehow hasnt done the
 * onboarding make them onboard."
 *
 * Every way onto an account (email and password, a sign-up that met an
 * account, a confirmation link, Google through /auth/callback, a
 * password link) asks `introFinished` once it is signed in: not
 * finished, the introduction (/welcome); finished, where
 * it was going. A read that fails leaves it going where it was going,
 * so nobody who finished is ever sent back through it, and the
 * introduction never sends anyone anywhere, so nothing loops.
 *
 * The page the email form lands on says what happened once, in a strip
 * across its top (components/AuthNote.tsx): the note is left in
 * this tab's sessionStorage just before the page goes, and taken (read
 * and removed) by the page it lands on. /auth/callback says it on its
 * own screen instead (lib/auth.ts `callbackWelcome`).
 */
import { introFinished } from "./answers-sync";
import { cameWith, type Made } from "./auth-words";
import { cameWithin } from "./bring";
import { forgetEmailAsked } from "./email-asked";
import { tabStore } from "./store";

export const AUTH_NOTE = {
  /** /signin: an account that was there already. */
  signedIn: "Signed in to your account.",
  /** A sign-up that met an account with that email and signed in to it (#426). */
  existing: "That email already has an account, so you’re signed in.",
  /** A sign-up that made the account and is signed in to it. */
  created: "Account created.",
  /** The guest login: a new account, this device's own (docs/guest-login.md). */
  guest: "Signed in to a new guest account.",
} as const;

type AuthNote = keyof typeof AUTH_NOTE;

/** The same, where something they recorded came with them: that is the news, and the strip has two lines. */
const SHORT: Record<AuthNote | "came", string> = { signedIn: "Signed in. ", existing: "Signed in. ", created: "Account created. ", guest: "Signed in to a guest account. ", /* it came after they had landed */ came: "" };

export const AUTH_NOTE_KEY = "ethos.auth-note";
/** Said on the window when there is a note for the page that is up already. */
export const NOTE_EVENT = "ethos:auth-note";

/** The introduction. */
export const INTRO_PATH = "/welcome";

/**
 * How long a landing waits on the account's onboarding row before it goes
 * where it was going anyway. One small read; a slow network still lands.
 */
const FINISHED_CAP_MS = 2500;

/** What the form's own sign-in told it, as the note to leave. */
export function noteFor(mode: "signup" | "signin", account: "existing" | "new" | "guest" | undefined): AuthNote {
  if (account === "guest") return "guest";
  if (mode === "signin") return "signedIn";
  return account === "new" ? "created" : "existing";
}

/**
 * Where someone signed in goes: the introduction when it is not finished,
 * else the page that asked (`next`) or Today. Pure.
 */
export function landingAfterAuth(finished: boolean | null, next: string | null): string {
  if (finished === false) return INTRO_PATH;
  return next ?? "/";
}

/** `introFinished`, or null once the cap runs out or the read fails. */
export function finishedWithin(ms = FINISHED_CAP_MS): Promise<boolean | null> {
  return Promise.race([
    introFinished().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

function leaveAuthNote(note: AuthNote | "came", came: Made | null): void {
  tabStore.setItem(AUTH_NOTE_KEY, came ? JSON.stringify({ note, recordings: came.recordings, score: came.score }) : note);
}

/** What they recorded has come, and they have been here a while. */
export function sayItCame(came: Made): void {
  leaveAuthNote("came", came);
  window.dispatchEvent(new Event(NOTE_EVENT));
}

/** The note left for this page, once: read and removed, so a reload says nothing. */
export function takeAuthNote(): string | null {
  try {
    const left = tabStore.getItem(AUTH_NOTE_KEY);
    if (left === null) return null;
    tabStore.removeItem(AUTH_NOTE_KEY);
    if (Object.keys(AUTH_NOTE).includes(left)) return AUTH_NOTE[left as AuthNote];
    const { note, recordings, score } = JSON.parse(left) as { note: AuthNote; recordings: unknown; score: unknown };
    if (!Object.keys(SHORT).includes(note) || !Number.isInteger(recordings)) return null;
    return SHORT[note] + cameWith({ recordings: recordings as number, score: typeof score === "number" ? score : null });
  } catch {
    return null;
  }
}

/** Once signed in on the form: leaves the note and says where to go. */
export async function landAfterAuth(next: string | null, note: AuthNote): Promise<string> {
  /* In: whatever letter this phone was waiting on has nothing left to say (lib/email-news.ts). */
  forgetEmailAsked();
  /* first, because an account with something on it has nothing left to be introduced to */
  const came = await cameWithin();
  const finished = await finishedWithin();
  leaveAuthNote(note, came);
  return landingAfterAuth(finished, next);
}
