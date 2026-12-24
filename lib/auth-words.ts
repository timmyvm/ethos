/**
 * What the pages of signing in say (components/AuthForm.tsx, app/auth/*).
 *
 * A form, an email link and another company's own page have about twenty
 * answers between them, and all of them are one shape: what happened is the
 * title, then one line, then a key that does the next thing. Most people meet
 * them with their first recording in hand, so whatever happened, the line names
 * it and says where it is ("Your 612 is still here"). Its words are the ones
 * they saw a screen ago, on its label.
 *
 * Nothing here is drawn or read: it is the words, so that a test can read them
 * all (lib/auth-words.test.ts).
 */
import type { SettingsLanding } from "./auth";

/* ------------------------------------------------------------ what they made */

/** What somebody with no account yet has on this phone. */
export interface Made {
  recordings: number;
  /** the score on their first one, which is what is on its label */
  score: number | null;
}

/** One recording is called by its score, as its label is: "your 612". More than one are counted. A number stays on the line with whose it is. */
export function called({ recordings, score }: Made): { it: string; your: string; Your: string; is: string; opens: string; comes: string; them: string } {
  const it = recordings > 1 ? `${recordings} recordings` : score === null ? "recording" : String(score);
  const mine = `our${/^\d/.test(it) ? "\u00a0" : " "}${it}`;
  return { it, your: `y${mine}`, Your: `Y${mine}`, ...(recordings > 1 ? { is: "are", opens: "open", comes: "come", them: "them" } : { is: "is", opens: "opens", comes: "comes", them: "it" }) };
}

/** Before they sign in to an account they already have, by any road: what they recorded here follows them (lib/bring.ts). `lost`: this browser keeps nothing (lib/store.ts `forgets`), so theirs goes with the page, and Google is another page. */
export const comesWith = (made: Made, lost = false): string =>
  lost
    ? `Sign in with your email and ${called(made).your} ${called(made).comes} with you. This browser forgets ${called(made).them} on the way to Google.`
    : `${called(made).Your} ${called(made).comes} with you.`;
/** And after, once it is there. */
export const cameWith = (made: Made): string => `${called(made).Your} came with you.`;

/* ------------------------------------------------------------ the ways in */

export const WELCOME_BACK = "Welcome back";

/** The page before anything is typed. */
export function waysWords(mode: "signup" | "signin", made: Made | null, lost = false): { title: string; line: string } {
  const m = made && called(made);
  if (mode === "signin") {
    return {
      title: WELCOME_BACK,
      line: made ? comesWith(made, lost) : "Your record is where you left it.",
    };
  }
  const where = "wherever you sign\u00a0in.";
  return m
    ? { title: `Keep ${m.them} with an account`, line: `${m.Your}, ${where}` }
    : { title: "Create your account", line: `Your recordings, ${where}` };
}

/** Their email, asked for on its own: a guest's sign-up has no password yet (lib/auth.ts createAccount). */
export function askWords(made: Made | null): { title: string; line: string } {
  const m = made && called(made);
  return {
    title: "What’s your email?",
    line: m ? `We’ll send you a link to pick a password. Then ${m.your} ${m.opens} wherever you sign in.` : "We’ll send you a link, then you pick a password.",
  };
}

/** A sign-in on the phone somebody gave their email on, once they have picked a password in the browser its link opened in (lib/email-news.ts). */
export const PICKED_IT = "Use the password you just picked. Everything you’ve recorded is here.";

/* ------------------------------------------------------------ a letter on its way */

/** What the letters are called: the inbox pages say what to look for (docs/email.md, supabase/auth-email-templates; lib/emails.test.ts holds the two together). A guest's first address and a new account's are sent different ones, with one name. */
export const LETTER = {
  confirm: "Confirm your email",
  change: "Confirm your new address",
  reset: "Set a new password",
} as const;

/** Under the letter on its way: how long its link is good for, which the letter says too (lib/emails.test.ts), and where else to look. */
export const LINK_LASTS = "It works once and lasts an hour. Nothing there? Look in spam.";

/** The same place, once another has gone. The auth server keeps one link for each person, so the one before is dead. A forgotten password's says it only as far as the page can know. */
export const WENT_AGAIN = {
  letter: "Sent again. Only the newest one works.",
  reset: "If it has an account, another is on its way. Only the newest one works.",
} as const;

/* ------------------------------------------------------------ back from a link, or from Google */

export type Ending =
  /** Google did not finish, or was told no */
  | "google"
  /** that Google account has Ethos already */
  | "taken"
  /** the first of an email change's two links */
  | "half"
  /** a link that is spent or too old */
  | "stale";

/** What /auth/callback says of everything that did not end in "You're in". `landing`: it began in Settings, on an account that is still signed in. `here`: an account is signed in on this phone, so a dead link is very often its own, pressed twice. */
export function endingWords(at: Ending, landing: SettingsLanding, made: Made | null, here = false): { title: string; line: string } {
  const m = made && called(made);
  const inSettings = landing?.kind === "google";
  switch (at) {
    case "google":
      return inSettings
        ? { title: "Google didn’t link", line: "Nothing changed. Link it again in Account." }
        : { title: "Google didn’t finish", line: m ? `Nothing changed. ${m.Your} ${m.is} still here.` : "You’re not signed in yet, and nothing changed on this device." };
    case "taken":
      return inSettings
        ? { title: "That Google account has its own Ethos", line: "Nothing changed on this one. Link another Google account, or keep signing in with your email." }
        : { title: "That Google account already has Ethos", line: m ? `Sign in with it, and ${m.your} ${m.comes} with you.` : "Sign in with it." };
    case "half":
      return { title: "One more link", line: "That address is confirmed. Open the link sent to the other one, and your email changes." };
    case "stale":
      return { title: "That link has expired", line: `Links work once and last an hour. ${m ? `${m.Your} ${m.is} still here.` : !here ? "If you’ve already confirmed, sign in." : landing ? "Account shows the email you have now." : "You’re signed in already."}` };
  }
}

/* ------------------------------------------------------------ the password page */

/** It was picked somewhere else while this page stood, which signed this one out: the link was opened on two phones, or the app asked for it too (lib/email-news.ts). */
export const NOT_SAVED = { title: "You’re signed out here", line: "So that password wasn’t saved. If you’ve picked one somewhere else, sign in with that." } as const;

/** A link that is dead by the time it is opened. `here`: the recording was made in this browser, so this is where a new link can be asked for. */
export function deadLinkWords(first: boolean, made: Made | null): string {
  if (!first) return "Reset links last an hour and work once. Nothing has happened to your account.";
  const m = made && called(made);
  return m
    ? `Links last an hour and work once. ${m.Your} ${m.is} still here.`
    : "Links last an hour and work once. If you’ve opened it before, sign in. If not, ask for a new one where you made your recording: it’s safe there.";
}
