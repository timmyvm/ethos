"use client";

import { useEffect, useState } from "react";
import { useAppleSignIn } from "@/components/AppleButton";
import { AuthPage, HIS } from "@/components/auth/AuthPage";
import { Landed, waysOn } from "@/components/auth/Landed";
import { Waiting } from "@/components/auth/Waiting";
import { useTheirs, type Theirs } from "@/components/auth/theirs";
import { Ways, WaysLine, waysWrong } from "@/components/auth/Ways";
import { Demos } from "@/components/demos/Demos";
import { KeyLink } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { forgetEmailAsked } from "@/lib/email-asked";
import { isNativeApp } from "@/lib/native";
import { useGoogleSignIn } from "@/lib/use-oauth-return";
import { authHref, nextFrom, onwardLink } from "@/lib/use-paywall-return";
import {
  backToApp,
  callbackCarriesSession,
  callbackProblem,
  callbackScreen,
  callbackWelcome,
  confirmsSignUp,
  forgetOAuthAttempt,
  freshAccount,
  FROM_APP_COPY,
  localSessionState,
  readOAuthAttempt,
  resentLink,
  sessionFromLink,
  settingsLanding,
  waitForAccount,
  SETTINGS_ACCOUNT,
  type OAuthAttempt,
  type SettingsLanding,
} from "@/lib/auth";
import { readAccount } from "@/lib/account-settings";
import { readUnderAge } from "@/lib/age-gate";
import { finishedWithin, INTRO_PATH } from "@/lib/auth-landing";
import { cameWith, endingWords, type Made } from "@/lib/auth-words";
import { cameWithin } from "@/lib/bring";
import { SWITCHED_KEY } from "@/lib/google-taken";
import { tabStore } from "@/lib/store";
import { curly } from "@/lib/typeset";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { dropWalkFromAddress, takeWalkFromLink, takesCarriedWalk } from "@/lib/walk-carry";
import { firstTouchForAccount, keepsGoogleTouch } from "@/lib/first-touch";

/**
 * Where an email-confirmation link and a Google round trip land.
 *
 * The Supabase browser client reads the session out of the URL as it
 * initialises; this page waits for that (bounded, lib/auth.ts
 * `waitForAccount`, in place of a fixed 400ms) and says plainly what
 * happened. When the URL carries an error it is read first, because
 * "you said no to Google" and "that email link expired" are different
 * sentences with different ways out. Password resets go straight to
 * /auth/reset instead of routing through here.
 *
 * Settings' round trips land here too (#479, lib/auth.ts
 * `settingsLanding`): an email change's link says the email changed, or
 * that the other address's link is still to open (`half`, which needs
 * no session); Google linked from Settings says so, and a Google account
 * that has its own Ethos account goes back to Settings, never on to a
 * sign-in that would leave this account.
 */
type State =
  | { at: "waiting" }
  | {
      at: "ok";
      email: string | null;
      /** The introduction is not finished: the way on is it (#497). */
      onboard?: boolean;
      /** The account was made by this round trip (lib/auth.ts `freshAccount`). */
      fresh?: boolean;
      /** whose it is, to know whether it is the guest that left for Google */
      id?: string;
      /** what they had recorded as a guest, moved to this account (lib/bring.ts) */
      came?: Made | null;
    }
  | { at: "google" }
  | { at: "taken" }
  | { at: "stale" }
  | { at: "half" };

/** How long an account that was made just now waits for what came with it before it is told without. */
const READ_CAP_MS = 1500;

export default function CallbackPage() {
  const [state, setState] = useState<State>({ at: "waiting" });
  const [attempt, setAttempt] = useState<OAuthAttempt | null>(null);
  /** The page that asked for the account, read after mount. */
  const [next, setNext] = useState<string | null>(null);
  /** The link an account that never confirmed got again (#426, review). */
  const [resent, setResent] = useState(false);
  /** A Settings round trip (#479): an email change or Google linked. */
  const [landing, setLanding] = useState<SettingsLanding>(null);
  /** A Google sign-up switched to that account's sign-in (#414). */
  const [switched, setSwitched] = useState(false);
  /**
   * A confirmation link the iPhone app sent, opened outside it (plan C2,
   * audit S2): Mail opens it in Safari, so once it confirms, the way on
   * is the app, not this tab.
   */
  const [outsideApp, setOutsideApp] = useState<ReturnType<typeof backToApp>>(null);

  useEffect(() => {
    let live = true;
    const href = window.location.href;
    const search = window.location.search;
    /* A web sign-up's link carries its finished walk (site audit F2):
       off the address bar at once, before the session is read, so the
       answers never sit there while it is (review R1-4). Read below
       from `search`. The session's own hash stays for the client. */
    dropWalkFromAddress(window);
    const tried = readOAuthAttempt();
    const again = resentLink(search);
    const fromSettings = settingsLanding(href);
    setAttempt(tried);
    setResent(again);
    setLanding(fromSettings);
    setOutsideApp(backToApp(search));
    setSwitched(tabStore.getItem(SWITCHED_KEY) !== null);
    // The link or Google's redirect carries it; a redirect that dropped
    // the query still has it in the page the attempt began on.
    setNext(nextFrom(search) ?? nextFrom(tried?.from));
    // A sign-up that met an account is covered by GoogleTakenSwitch while
    // it signs in with it (#414); the taken screen is what is under it.
    const screen = callbackScreen(callbackProblem(href));
    if (screen) {
      if (fromSettings?.kind === "google") forgetOAuthAttempt();
      setState({ at: screen });
      return;
    }
    // The first of an email change's two links: nothing to wait for.
    if (fromSettings?.kind === "email" && fromSettings.step === "half") {
      setState({ at: "half" });
      return;
    }
    // Only wait out a slow exchange when something is actually coming.
    const expecting = callbackCarriesSession(href) || tried !== null;
    waitForAccount(expecting ? 5000 : 0)
      .then((s) => {
        if (!live) return;
        if (s.signedIn && !s.anonymous && fromSettings?.kind === "google") {
          // Linking from Settings (#479 review): this account was signed
          // in before Google opened, so a session is no proof. "Google is
          // linked" only once the account has Google among its ways in.
          forgetOAuthAttempt();
          void readAccount().then((view) => {
            if (!live) return;
            setState(view && !view.google ? { at: "google" } : { at: "ok", email: s.email });
          });
        } else if (s.signedIn && !s.anonymous) {
          forgetOAuthAttempt();
          forgetEmailAsked();
          /* Whether the account was made just now, first; then whether it
             has done the introduction (#497): the line and the way on are
             drawn once, right. */
          void signedInSession().then(async (session) => {
            if (!live) return;
            const user = session?.user ?? null;
            const fresh = freshAccount(user);
            /* The walk a web sign-up's own link carries (site audit F2),
               written in the browser Mail opened before the question
               below, so its answers go up to the new account and the way
               on is the first recording. Only when the session in use is
               the one that link brought, never one already signed in here,
               and only when it has just confirmed the sign-up, however
               long the mail took (review R1-3, R2-1, R3-1,
               lib/walk-carry.ts). */
            const fromLink = sessionFromLink(href, session);
            const confirmed = confirmsSignUp(href, user);
            if (takesCarriedWalk({ native: isNativeApp(), fromLink, google: tried !== null, confirmed })) takeWalkFromLink(search);
            /* A new Google account keeps where this browser came from,
               as an email sign-up does at signUp (site audit F3). */
            if (keepsGoogleTouch({ fresh, google: tried !== null, resent: again })) void keepFirstTouch();
            const came = await cameWithin();
            const finished = await finishedWithin();
            if (!live) return;
            /* On a phone that has heard "Under 16" a new account is told that and nothing else (lib/age-stop.ts). */
            if (finished === false && readUnderAge()) return window.location.replace(INTRO_PATH);
            setState({ at: "ok", email: s.email, onboard: finished === false, fresh, id: user?.id, came });
          });
        } else {
          // Back from Google with nothing to show for it is a Google
          // that did not finish, not a used link.
          setState({ at: tried && !again ? "google" : "stale" });
        }
      })
      .catch(() => live && setState({ at: tried && !again ? "google" : "stale" }));
    return () => {
      live = false;
    };
  }, []);

  /* An email link opened in the tab a Google attempt began in is still an email link. */
  const viaGoogle = attempt !== null && !resent;
  /** Nothing to sign in to: a dead link is very often one that has done its work, pressed twice by somebody who is in. Asked of this phone, so it takes no time. */
  const [here, setHere] = useState<boolean | null>(null);
  useEffect(() => {
    if (state.at !== "stale") return;
    let live = true;
    const answer = (yes: boolean) => { if (live) setHere((was) => was ?? yes); };
    const late = window.setTimeout(() => answer(false), 800);
    localSessionState().then((s) => answer(s.signedIn && !s.anonymous), () => answer(false));
    return () => { live = false; window.clearTimeout(late); };
  }, [state.at]);

  /* What they made is shown wherever it could be in doubt: to a guest who is still one, to an account made just now out of a guest, and to one that a guest's has just been moved to. */
  const carried = state.at === "ok" && (state.fresh || !!state.came);
  const made = useTheirs(state.at === "waiting" ? null : state.at !== "ok" ? "guest" : carried ? "anyone" : null, state.at === "ok" ? READ_CAP_MS : undefined, state.at === "ok" ? state.came : null);
  const theirs = made ?? null;

  /* It is waited for a moment, so that they are told once. */
  if (state.at === "waiting" || (state.at === "stale" && here === null) || (carried && made === undefined)) return <Waiting title={viaGoogle ? "Signing you in" : "Confirming your email"} />;
  if (state.at === "taken" && landing?.kind !== "google") return <Taken attempt={attempt} next={next} theirs={theirs} />;

  if (state.at === "ok") {
    const email = state.email;
    const onward = landing ? { href: next ?? SETTINGS_ACCOUNT, label: "Back to your account" } : state.onboard ? { href: INTRO_PATH, label: "Meet Demos" } : onwardLink(next);
    /* A link the app sent, opened in Safari: what is left to do is in the app, and it is one press away. */
    if (outsideApp && !landing) return <Landed title={curly(FROM_APP_COPY.title)} line={FROM_APP_COPY.line} pose="speak" {...waysOn(outsideApp, onward)} />;
    /* The guest that went to Google is this account now, or what they had was moved to it. */
    const came = state.came ?? (attempt?.guest && attempt.guest === state.id && attempt.recordings ? theirs ?? { recordings: attempt.recordings, score: null } : null);
    return (
      <Landed
        title={landing?.kind === "email" ? "Email changed" : landing?.kind === "google" ? "Google is linked" : "You’re in"}
        /* what came with them is the one thing they could be in doubt about. On an account that was there before, which one it is as well: it is easy to pick the wrong Google, and what they recorded is on it now. */
        line={landing?.kind === "email" ? (email ? <><Address strong>{email}</Address> is your email now.</> : "Your new email is set.")
          : landing?.kind === "google" ? "Sign in with Google or your email from now on."
          : came && state.fresh && !switched ? cameWith(came)
          : curly(callbackWelcome({ email, google: viaGoogle ? attempt : null, resent, fresh: state.fresh, switched, came }))}
        pose="celebrate"
        theirs={theirs}
        {...waysOn(landing?.kind === "email" ? outsideApp : null, onward)}
      />
    );
  }

  const words = endingWords(state.at, landing, theirs, here === true);
  const account = { href: SETTINGS_ACCOUNT, label: "Back to your account" };
  return (
    <Landed
      title={words.title}
      line={state.at === "half" ? <Half /> : words.line}
      /* half way is going well, and what is left of it is another letter */
      pose={state.at === "half" ? "speak" : undefined}
      wrong={state.at === "half" ? undefined : state.at === "stale" ? "expired" : "unplugged"}
      theirs={theirs}
      action={state.at === "stale" ? (!here ? { href: "/signin", label: "Sign in" } : landing ? account : onwardLink(next)) : state.at === "google" && landing?.kind !== "google" ? { href: attempt?.from ?? "/signup", label: "Try again" } : account}
      quiet={state.at === "google" && landing?.kind !== "google" ? { href: "/", label: "Not now" } : undefined}
    />
  );
}

/**
 * The first of an email change's two links is open, and there is one more. Both addresses are
 * named, because which of them has still to be opened is all there is to know: the link says
 * only that it was "the other one", so what is said is that one of the two has. This phone knows
 * them where the change was asked for on it; opened anywhere else, neither can be named.
 */
function Half() {
  const [both, setBoth] = useState<{ now: string; new: string } | null>(null);
  useEffect(() => {
    let live = true;
    void readAccount().then((view) => { if (live && view?.email && view.pendingEmail) setBoth({ now: view.email, new: view.pendingEmail }); }, () => {});
    return () => { live = false; };
  }, []);
  if (!both) return endingWords("half", null, null).line;
  return <><Address strong>{both.now}</Address> and <Address strong>{both.new}</Address> each have a link, and one of them has said yes. Open the other, and your email changes.</>;
}

/**
 * A Google sign-up whose Google account already has Ethos, when GoogleTakenSwitch
 * has let go or already ran for this attempt (#414). It was "That Google account is
 * taken" over a Sign in that went to /signin, where Google had to be found and
 * tapped again: Timothy's "sending me back" (#426). The account is theirs, so the
 * one thing to press is Google's own sign-in, here, begun where they first pressed
 * Google.
 */
function Taken({ attempt, next, theirs }: { attempt: OAuthAttempt | null; next: string | null; theirs: Theirs | null }) {
  const google = useGoogleSignIn("signin", next, attempt?.from ?? "/signin");
  /* Sign in with Apple stands where Google's does (4.8), in the app. Here it stands under Google's: this screen is that Google account's own sign-in, and its line says so. */
  const apple = useAppleSignIn("signin", next);
  const held = attempt?.mode === "signup" ? (attempt.recordings ?? 0) : 0;
  const made = held > 0 ? { recordings: held, score: theirs?.score ?? null } : null;
  const words = endingWords("taken", null, made);
  return (
    <AuthPage
      title={words.title}
      line={<WaysLine wrong={waysWrong(google, apple)}>{words.line}</WaysLine>}
      /* what they recorded comes with them, so it is what there is to look at; and with nothing to bring he says hello */
      theirs={made && theirs}
      stands={made && theirs ? undefined : <Demos pose="hello" size={HIS} arrive />}
      foot={<>
        {/* Google's first, and Apple's under it, where everywhere else Apple is first: this is that Google account's own sign-in, and the line says so */}
        <Ways apple={apple} google={google} showGoogle first="google" />
        {/* The email form itself, coming back to the same page. */}
        <KeyLink tone="quiet" href={authHref("signup", next)}>Use an email instead</KeyLink>
      </>}
    />
  );
}

/**
 * Where this browser came from, onto a Google account made just now: one
 * write of the account's own metadata, web only, and only when this
 * browser noted a first touch (lib/first-touch.ts).
 */
async function keepFirstTouch() {
  const keep = firstTouchForAccount(navigator.userAgent, isNativeApp());
  if (!("first_touch" in keep)) return;
  const db = supabaseBrowser();
  if (!db) return;
  await db.auth.updateUser({ data: keep }).catch(() => undefined);
}

/** The session in use, its token and its user (identities included). */
async function signedInSession() {
  const db = supabaseBrowser();
  if (!db) return null;
  const { data } = await db.auth.getSession().catch(() => ({ data: { session: null } }));
  return data.session ?? null;
}
