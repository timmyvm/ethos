"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { ACTION_CLASS, DISABLED_CLASS, INPUT_CLASS } from "@/lib/ui";
import { backStays, readAccountState } from "@/lib/account-gate";
import { fetchReps } from "@/lib/client-data";
import { firstRun } from "@/lib/onboarding";
import { computeStreak } from "@/lib/streak";
import {
  EXISTING_COPY,
  SIGN_IN_FAILED,
  existingLine,
  MIN_PASSWORD,
  carriedEmail,
  sessionState,
  signInExisting,
  withEmail,
  type AuthResult,
  type SessionState,
} from "@/lib/auth";
import { NewPasswordField, ShowPassword, useHidOnSubmit } from "@/components/NewPassword";
import { useGoogleSignIn } from "@/lib/use-oauth-return";
import { AppleButton, useAppleSignIn } from "@/components/AppleButton";
import { googleOffered } from "@/lib/apple-auth";
import { useNativeApp } from "@/lib/use-native";
import { useSocialBrowser } from "@/lib/use-in-app";
import { GOOGLE_IN_BROWSER } from "@/lib/in-app";
import { walkOnlyHere } from "@/lib/walk-carry";
import { landAfterAuth, noteFor } from "@/lib/auth-landing";
import { asksForPaywall, authHref, useNextPath } from "@/lib/use-paywall-return";
import { AGE_STOP, readUnderAge } from "@/lib/age-gate";
import { problemMailto } from "@/content/settings-help";

/** Where the auth screens' back goes unless a page says otherwise. */
const TODAY = { href: "/", label: "Today" };
/** A stranger's way back (firstRun: no account, never welcomed), whom
    Today would only send on to the introduction they came from. Not
    "Welcome", which would stand over "Welcome back". */
const INTRO = { href: "/welcome", label: "Back" };

type Back = { href: string; label: string };

/**
 * How long the form waits for the session and this device's recordings
 * before it draws without them (auth-1). Signed out, both answer in a
 * frame; a slow network gets the plain form rather than a long shimmer.
 */
const READY_CAP_MS = 1500;

/**
 * The password rule, said once, under the field, before anyone types
 * (auth-9). It used to live in the placeholder, which goes at the first
 * keystroke, and the line under it was a slogan the error then repeated.
 */
export const PASSWORD_HELP = `${MIN_PASSWORD} characters or more. A phrase you'll remember works.`;

/**
 * DISABLED_CLASS's `disabled:` half only, for the Google key. Its
 * aria-disabled half would grey the held pending state, and #307 holds
 * that at full voice ("Opening Google…"): a faded button is what read as
 * dead when somebody came back from Google.
 */
const DISABLED_ONLY = DISABLED_CLASS.split(" ")
  .filter((c) => c.startsWith("disabled:"))
  .join(" ");

/**
 * The shared shell for /signup and /signin.
 *
 * Its real job is the sentence at the top: telling someone with an
 * anonymous session exactly what happens to the recordings on this
 * device. Signing UP keeps them (the account attaches to the same user).
 * Signing IN to a different account does not, and saying so before they
 * tap is the difference between a warning and an apology.
 *
 * Nothing on it is drawn until both reads are in (auth-1): the title,
 * the tile and whether a password is asked for all depend on them, and
 * a form that rebuilt itself under a cursor was the bug.
 */
export function AuthForm({
  mode,
  title,
  progressTitle,
  submitLabel,
  footer,
  passwordAside,
  onSubmit,
}: {
  mode: "signup" | "signin";
  title: string;
  /** The title when this device has recordings to carry (auth-12). */
  progressTitle?: string;
  submitLabel: string;
  footer: React.ReactNode;
  /** On the Password label's row, right-aligned: sign in's "Forgot?". */
  passwordAside?: React.ReactNode;
  /** `next`: the page to come back to, carried through the inbox link (lib/auth.ts `withNext`). */
  onSubmit: (email: string, password: string, next: string | null) => Promise<AuthResult>;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<"email" | "password" | null>(
    null
  );
  const [sent, setSent] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** A sign-up with no guest session: the confirmed account is signed in to next. */
  const [thenSignIn, setThenSignIn] = useState(false);
  /**
   * The address a sign-up met an account with (#426), lower case: while
   * the field still holds it, the form is that account's sign-in. Typing
   * another address makes it a sign-up again.
   */
  const [existing, setExisting] = useState<string | null>(null);
  /** The inbox is for an account that never confirmed: its link went again (#426). */
  const [resent, setResent] = useState(false);
  const [ready, setReady] = useState(false);
  /* This device answered "Under 16" (#561, lib/age-gate.ts): no account. */
  const [underAge, setUnderAge] = useState(false);
  useEffect(() => setUnderAge(readUnderAge()), []);
  const [session, setSession] = useState<SessionState | null>(null);
  const [progress, setProgress] = useState({ recordings: 0, streak: 0 });
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [shownCurrent, setShownCurrent] = useHidOnSubmit(passwordRef);
  /*
   * Where a signed-in person goes next: a safe same-origin `next=` (the
   * paywall's account ask sends its page with paywall=1, so the sheet
   * reopens there), or the floor. Read after mount; the way back in the
   * bar goes there too, named for the sheet it reopens. Sign-up and
   * Google carry it through the inbox link and the round trip, so the
   * page they land on can send them on (lib/auth.ts `withNext`).
   */
  const next = useNextPath();
  /* This device's recordings, when a guest holds them (pre-#410). */
  const carrying = session?.anonymous === true && progress.recordings > 0;
  // Google's own state: it comes back when they do, and never touches
  // the email form below it (lib/use-oauth-return.ts). A guest's sign-up
  // tells it what it holds, so meeting a Google account that has Ethos
  // says what signing in leaves before it signs in (lib/google-taken.ts).
  const google = useGoogleSignIn(
    mode,
    next,
    undefined,
    carrying && mode === "signup" ? progress.recordings : undefined
  );
  /*
   * Sign in with Apple (plan C2, 4.8): inside the iPhone app, above
   * Google's, the same pill. Its own state, as Google's is: it never
   * touches the email form. A guest's sign-up links it to the guest, as
   * Google's does. Fallback A (lib/apple-auth.ts `appSocialSignIn`) takes
   * both out of the app; a browser keeps Google's alone.
   */
  const apple = useAppleSignIn(mode, next);
  const native = useNativeApp();
  /* Another app's browser (TikTok, Instagram...): Google refuses to sign
     in there (lib/in-app.ts `socialBrowser`), so no Google key and no
     divider. Never in the shell, never in Safari or Chrome. */
  const inApp = useSocialBrowser();
  const showGoogle = googleOffered(native) && inApp === null;
  const social = apple.here || showGoogle;
  /* A walk finished here that no account has heard: a new visitor
     (lib/walk-carry.ts `walkOnlyHere`, review R2-4). Read before paint,
     with `inApp`, so the Google line below never shows and then goes. */
  const [walkHere, setWalkHere] = useState(false);
  useLayoutEffect(() => setWalkHere(walkOnlyHere()), []);
  /*
   * The way back, read after mount as `next` is: localStorage has no
   * server answer. A stranger (firstRun) goes back to the introduction,
   * since Today would only send them on to it. And it is offered only
   * where the account gate lets this person stay: a guest sent here from
   * Today was sent straight back, so the button looked dead
   * (lib/account-gate.ts `backStays`). Hidden until the stored session
   * is read, so it never shows and then goes.
   */
  const [stranger, setStranger] = useState(false);
  const to: Back = next
    ? { href: next, label: asksForPaywall(next) ? "Premium" : "Back" }
    : stranger
      ? INTRO
      : TODAY;
  const [backOk, setBackOk] = useState(false);
  useEffect(() => {
    let live = true;
    const fresh = firstRun();
    setStranger(fresh);
    void readAccountState().then((s) => {
      if (live) setBackOk(backStays(s, to.href, fresh));
    });
    return () => {
      live = false;
    };
  }, [to.href]);
  const back = backOk ? to : null;

  useEffect(() => {
    let live = true;
    /*
     * One frame, not three (auth-1). allSettled because fetchReps throws
     * on an answered error, and a bare Promise.all would never set
     * `ready`. Whatever lands after the cap is dropped rather than
     * redrawn: the form a person has started typing into stays put.
     */
    const cap = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), READY_CAP_MS)
    );
    Promise.race([Promise.allSettled([sessionState(), fetchReps()]), cap]).then(
      (out) => {
        if (!live) return;
        if (out) {
          const [s, rows] = out;
          if (s.status === "fulfilled") setSession(s.value);
          if (rows.status === "fulfilled") {
            const streak = computeStreak(
              rows.value.map((r) => new Date(r.created_at))
            );
            setProgress({
              recordings: rows.value.length,
              streak: streak.current,
            });
          }
        }
        setReady(true);
      }
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (errorField === "email") emailRef.current?.focus();
    if (errorField === "password") passwordRef.current?.focus();
  }, [errorField, error]);

  /* An address carried in from the inbox's Sign in (#426), so nobody
     types it twice. Read after mount, like `next`, and never over
     something already typed. Sign-in's only: a sign-up's field starts
     empty whatever its link says (lib/auth.ts `carriedEmail`). */
  useEffect(() => {
    const carried = carriedEmail(mode, window.location.search);
    if (carried) setEmail((typed) => typed || carried);
  }, [mode]);

  /* The password field a guest's form grows when its email has an
     account (#426): the cursor goes to it, since that is the one thing
     left to type. */
  useEffect(() => {
    if (existing) passwordRef.current?.focus();
  }, [existing]);

  /*
   * An anonymous upgrade collects EMAIL ONLY (#142): GoTrue refuses a
   * password on an anonymous user, so the password is set on the page
   * the confirmation link lands on. Showing a field the flow can't use
   * was how the upgrade shipped broken and stayed broken.
   */
  const emailOnly = mode === "signup" && session?.anonymous === true;
  /*
   * A sign-up whose email already has an account is that account's
   * sign-in, here, with the email kept (#426, Timothy: "just sign me in
   * instead of sending me back"). It asks for the password a guest's
   * form never had, and signs in as /signin does.
   */
  const signingIn = mode === "signup" && existing !== null;
  /* Sign-in's own title once it is one: "Create your account" over a
     Sign in tap said two things. */
  const heading = signingIn
    ? EXISTING_COPY.title
    : carrying && progressTitle
      ? progressTitle
      : title;

  function changeEmail(value: string) {
    setEmail(value);
    if (existing !== null && value.trim().toLowerCase() !== existing) {
      setExisting(null);
      setError(null);
      setErrorField(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrorField(null);
    const result = signingIn
      ? await signInExisting(email, password, next)
      : await onSubmit(email, password, next);
    if (result.ok && !result.checkInbox) {
      /* Signed in (#497): an account that has not done the introduction
         does it now, the room first; one that has goes where it was
         going. The page it lands on says which account this was, once.
         The tap stays held until the page goes. */
      window.location.href = await landAfterAuth(next, noteFor(mode, result.account));
      return;
    }
    setBusy(false);
    if (!result.ok) {
      if (result.existing) {
        setExisting(email.trim().toLowerCase());
        // The password typed is not that account's: an empty field to try again in.
        if (result.error && result.field === "password") setPassword("");
      }
      setError(result.error ?? (result.existing ? null : "That didn't go through. Try again."));
      setErrorField(result.error ? (result.field ?? null) : null);
      return;
    }
    setNote(result.note ?? null);
    setThenSignIn(result.thenSignIn === true);
    setResent(result.resent === true);
    setSent(true);
  }

  if (!ready) {
    /* The card's height as it will draw: Apple's pill and its 12 over
       Google's; with neither (fallback A in the app), no divider either. */
    const card = !social
      ? mode === "signup"
        ? "h-[305px]"
        : "h-[279px]"
      : apple.here
        ? mode === "signup"
          ? "h-[467px]"
          : "h-[442px]"
        : mode === "signup"
          ? "h-[407px]"
          : "h-[382px]";
    return <AuthLoading label="Loading" card={card} back={back} />;
  }

  if (underAge && mode === "signup") {
    return (
      <Shell title={AGE_STOP.title} back={back}>
        <p className="arrive mt-3 text-read text-pretty text-stone-800">{AGE_STOP.line}</p>
        <Link href="/about" className="text-link mt-4 inline-flex min-h-11 items-center self-start">
          {AGE_STOP.action}
        </Link>
      </Shell>
    );
  }

  if (sent) {
    return (
      <Shell title="Check your inbox" back={back}>
        <div className="arrive flex flex-1 flex-col">
          {resent ? (
            /* The account was there already and never confirmed (#426):
               its own link, again, and then the sign-in, never this form. */
            <p className="mt-3 text-read text-stone-800 text-pretty">
              <Address>{email}</Address> already has an account that was never
              confirmed. We&apos;ve sent its link again from{" "}
              <Address>hello@speakethos.com</Address>. Open it, then sign in.
            </p>
          ) : (
            <p className="mt-3 text-read text-stone-800 text-pretty">
              We&apos;ve sent a confirmation link to <Address>{email}</Address>{" "}
              from <Address>hello@speakethos.com</Address>.
              {emailOnly
                ? " Open it, set your password, and the account is live."
                : thenSignIn
                  ? /* Inside another app's browser, Mail opens the link
                       in the phone's own, and the walk rides in it
                       (lib/walk-carry.ts): that is where they carry on. */
                    inApp !== null
                    ? " Open it and you carry on in your browser."
                    : " Open it, then sign in."
                  : " Open it and your account is live."}
            </p>
          )}
          {carrying && !resent && (
            <p className="mt-3 text-read text-stone-800 text-pretty">
              Your {progress.recordings} recording
              {progress.recordings === 1 ? " is" : "s are"} already attached
              to it.
            </p>
          )}
          {note && (
            <p className="mt-3 text-caption leading-relaxed text-stone-500">
              {note}
            </p>
          )}
          {/* In another app's browser the way on is the link, so the
              sign-in here is the quiet second door under the lines, never
              the screen's one button pointing the other way (review R1-5). */}
          {thenSignIn && inApp !== null && !resent && (
            <Link
              href={withEmail(authHref("signin", next), email)}
              className="text-link mt-3 inline-flex min-h-11 items-center self-start"
            >
              Or sign in here
            </Link>
          )}
          {/* Nothing to type here, so the tap sits at the bottom, under
              the thumb (auth-11). With no session on this device the
              floor would only ask for an account again, so the tap is
              the sign-in the confirmed account needs. */}
          <div className="mt-auto pt-8">
            {thenSignIn && inApp !== null && !resent ? null : thenSignIn ? (
              <Link href={withEmail(authHref("signin", next), email)} className={ACTION_CLASS}>
                Sign in
              </Link>
            ) : (
              <Link href="/" className={ACTION_CLASS}>
                Back to the floor
              </Link>
            )}
          </div>
        </div>
      </Shell>
    );
  }

  const emailInvalid = errorField === "email";
  const passwordInvalid = errorField === "password";

  return (
    <Shell title={heading} back={back}>
      <div className="arrive flex flex-col">
        {carrying && (
          /* A tile, not a card: a `surface` fill, no shadow and no
             line. Two raised cards on one screen read as two of the same
             thing, and an input's `edge` round it made it read as a
             field; what is on this device is context for the panel
             below. The numbers are the argument, so they are numbers
             (auth-12). */
          <div className="mt-6 rounded-card bg-surface p-4">
            <div className="eyebrow">On this device</div>
            <div className="mt-2 flex gap-8">
              <Figure
                value={progress.recordings}
                label={progress.recordings === 1 ? "Recording" : "Recordings"}
              />
              {progress.streak > 0 && (
                <Figure value={progress.streak} label="Day streak" />
              )}
            </div>
            <p className="mt-3 text-caption leading-relaxed text-stone-600">
              {signingIn ? (
                /* A pre-#410 guest's recordings stay on the guest when
                   it signs in to the account its email has (#414, #426):
                   said before the tap, as /signin says it. */
                <>
                  Signing in to that account leaves them on this device. Use
                  another email to keep them.
                </>
              ) : mode === "signup" ? (
                <>Your account attaches to them where they are.</>
              ) : (
                <>
                  Signing in to a{" "}
                  <span className="font-semibold">different</span> account
                  leaves them on this device.{" "}
                  <Link
                    href={authHref("signup", next)}
                    className="text-link whitespace-nowrap text-terracotta-700"
                  >
                    Keep them instead
                  </Link>
                </>
              )}
            </p>
          </div>
        )}

        {/*
         * The one lifted thing on this screen (docs/look/SYSTEM.md): the
         * panel holding the primary action. Everything somebody types to
         * get in is inside it, so the screen has one object rather than
         * five same-depth boxes stacked down the page. Hero padding,
         * because it is the hero (auth-25).
         */}
        <div className={`card elev-2 ${carrying ? "mt-3" : "mt-6"} p-5`}>
          {/* Apple's first, Google's 12 under it, the same pill (4.8,
              design.md B5): in the app only. */}
          {apple.here && (
            <AppleButton
              pending={apple.pending}
              disabled={busy}
              onPress={() => void apple.start()}
              describedBy={apple.error ? "apple-error" : undefined}
            />
          )}
          {apple.error && <FormError id="apple-error">{apple.error}</FormError>}
          {showGoogle && (
            <button
              type="button"
              /* Held, not greyed, while the browser leaves: a faded button
                 is what read as dead when somebody came back (25 Sep). */
              onClick={() => {
                if (!google.pending) void google.start();
              }}
              disabled={busy}
              aria-disabled={google.pending || undefined}
              aria-busy={google.pending || undefined}
              /* Google's own button, the same one the introduction's
                 account ask wears (D49): its edge is Google's, with the G
                 and the words in it, so it is not an empty outline (#218)
                 and not a third field (auth-6). No hover fill; .press
                 answers the pointer. */
              className={`${GOOGLE_BUTTON} transition-colors dur-base ease-out ${DISABLED_ONLY} ${apple.here ? "mt-3" : ""}`}
            >
              <GoogleMark />
              {google.pending ? "Opening Google…" : "Continue with Google"}
            </button>
          )}
          {google.error && (
            <FormError id="google-error">{google.error}</FormError>
          )}
          {/* Not while the form signs in to an account: the tile above
              says then what that leaves behind. */}
          {social && carrying && mode === "signup" && !signingIn && (
            <p className="mt-2 text-center text-caption text-stone-400">
              {apple.here && showGoogle ? "Your recordings attach to either the same way." : "Your recordings attach to it the same way."}
            </p>
          )}

          {social && (
            <div className="mt-5 flex items-center gap-3" aria-hidden>
              <span className="h-px flex-1 bg-edge" />
              <span className="text-caption text-stone-400">or with email</span>
              <span className="h-px flex-1 bg-edge" />
            </div>
          )}

          <form onSubmit={submit} noValidate className={social ? "mt-4" : ""}>
            <label className={LABEL_CLASS} htmlFor="email">
              Email
            </label>
            <input
              ref={emailRef}
              id="email"
              name="email"
              type="email"
              /* "username", not "email": password managers key saved
                 logins on it, and "email" offers contact cards (auth-7). */
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => changeEmail(e.target.value)}
              placeholder="you@email.com"
              aria-invalid={emailInvalid || undefined}
              aria-describedby={emailInvalid ? "form-error" : undefined}
              className={FIELD_CLASS}
            />

            {(!emailOnly || signingIn) && (
              <>
                <div className="mt-4 flex items-baseline justify-between">
                  <label className={LABEL_CLASS} htmlFor="password">
                    Password
                  </label>
                  {signingIn ? (
                    /* Recovery on the field it recovers, as on /signin
                       (auth-16), with the address already in it. */
                    <Link
                      href={withEmail("/auth/forgot", email)}
                      className="text-link press -my-3 inline-flex min-h-11 items-center"
                    >
                      Forgot?
                    </Link>
                  ) : (
                    passwordAside
                  )}
                </div>
                {mode === "signup" && !signingIn ? (
                  /* A new password (#462): the outline closes as it
                     grows, and a password everyone tries is said at once. */
                  <NewPasswordField
                    inputRef={passwordRef}
                    value={password}
                    onChange={setPassword}
                    email={email}
                    invalid={passwordInvalid}
                    errorId="form-error"
                    help={PASSWORD_HELP}
                    inputClassName={FIELD_BARE_CLASS}
                  />
                ) : (
                  /* Show / Hide here too (#463): every password field. */
                  <div className="relative mt-2">
                  <input
                    ref={passwordRef}
                    id="password"
                    name="password"
                    type={shownCurrent ? "text" : "password"}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={passwordInvalid || undefined}
                    aria-describedby={
                      [signingIn && !error ? "form-note" : "", passwordInvalid ? "form-error" : ""]
                        .filter(Boolean)
                        .join(" ") || undefined
                    }
                    className={`${FIELD_BARE_CLASS} pr-18`}
                  />
                  <ShowPassword shown={shownCurrent} onToggle={() => setShownCurrent(!shownCurrent)} />
                  </div>
                )}
              </>
            )}
            {emailOnly && !signingIn && (
              <p className="mt-2 text-caption leading-relaxed text-stone-400">
                We&apos;ll email a link to confirm it, then you pick a
                password.
              </p>
            )}

            {/* In another app's browser, without the Google clause: there
                is no Google key here, and the line under the card says
                where Google works (review R3-2). */}
            {error ? (
              <FormError>{existingLine(error, inApp !== null)}</FormError>
            ) : (
              signingIn && <FormNote>{existingLine(EXISTING_COPY.ask, inApp !== null)}</FormNote>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`${ACTION_CLASS} ${DISABLED_CLASS} mt-5`}
            >
              {busy
                ? signingIn || mode === "signin"
                  ? "Signing in…"
                  : emailOnly
                    ? "Sending…"
                    : "Creating…"
                : signingIn
                  ? "Sign in"
                  : submitLabel}
            </button>
          </form>
        </div>

        {/* Where Google works, for an account that already exists: the
            sign-in, or a sign-up that met one. Never under a new account's
            form, and never on a sign-in this browser's own new walk
            reached (the door's Sign in, "Already have one?"): the browser
            that line opens has none of the walk, so a new Google account
            there starts at the door again, and the inbox link carries the
            walk instead (review R1-1, R2-4). */}
        {inApp !== null && ((mode === "signin" && !walkHere) || signingIn) && (
          <p className="mt-4 text-center text-caption text-stone-500 text-pretty">{GOOGLE_IN_BROWSER}</p>
        )}

        {/* "Already have one? Sign in" is what the form has become, so
            it goes while it is that; another email brings it back. */}
        {!signingIn && <div className="mt-5 text-center">{footer}</div>}
      </div>
    </Shell>
  );
}

/** A count on the tile: the number over its stat label. */
function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="font-display text-num-m tabular-nums text-ink">
        {value}
      </div>
      <div className="label-micro mt-1">{label}</div>
    </div>
  );
}

/** An address inside a sentence: it never runs past the column, and a
    page translator leaves it alone (auth-23). */
function Address({ children }: { children: React.ReactNode }) {
  return (
    <span translate="no" className="font-semibold text-ink [overflow-wrap:anywhere]">
      {children}
    </span>
  );
}

/**
 * Google's button (D49, Google's sign-in branding): white, a 1px #747775
 * edge and #1f1f1f words in light; #131314, #8e918f and #e3e3e3 in dark;
 * the unmodified 18px G before the words. A pill, as every tap is. The
 * introduction's account ask and /signin wear the same one. 16 at the
 * sides, so its words hold one line in the sign-in card on a 320 phone
 * (238 wide), where 24 broke them over two (plan C2's look loop).
 */
export const GOOGLE_BUTTON =
  "press font-display flex min-h-12 w-full items-center justify-center gap-3 rounded-tap border border-[#747775] bg-white px-4 text-body font-bold text-[#1f1f1f] dark:border-[#8e918f] dark:bg-[#131314] dark:text-[#e3e3e3]";

/** Google's four-colour G, a brand mark and not an app icon, so it lives
    outside components/Icon.tsx (the one-set rule covers our own marks). */
export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/**
 * The one auth header (auth-2, auth-3, #321): /signin, /signup,
 * /auth/forgot and /auth/reset all open on ScreenHeader, a 34/800 large
 * title with the chevron back named for where it goes. It used to be a
 * text "← back" over a 26/700 title here, copied by hand into forgot,
 * and the retired wordmark with no way off at all on reset.
 *
 * The main ends at the safe area or 40px, whichever is more, so a state
 * with nothing to type can put its one tap at the bottom (auth-11).
 */
export function Shell({
  title,
  back = TODAY,
  children,
}: {
  title: string;
  /** null: no way back is offered. */
  back?: Back | null;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-7">
      <ScreenHeader title={title} back={back ?? undefined} />
      {children}
    </main>
  );
}

/**
 * What an auth screen shows while it finds out which screen it is: the
 * header's bar with its way back from the first frame, a bar on the
 * title's 40px line and a block the height of the card that replaces
 * it, so the content lands in one frame and nothing under it moves
 * (auth-1, auth-5).
 *
 * Its own component on purpose: the screen that replaces it mounts a
 * fresh ScreenHeader, which measures its title on mount. Reusing this
 * one's header (title "", so a 0px title) left the small bar title
 * showing over the large one at rest.
 */
export function AuthLoading({
  label,
  card,
  back = TODAY,
}: {
  label: string;
  /** The card's height class, measured from the screen it stands for. */
  card: string;
  back?: Back | null;
}) {
  return (
    <Shell title="" back={back}>
      <SkeletonRegion label={label}>
        <div className="h-10 py-1.5">
          <Skeleton className="h-full w-3/5" />
        </div>
        <Skeleton rounded="rounded-card" className={`mt-6 ${card}`} />
      </SkeletonRegion>
    </Shell>
  );
}

/** A field's name, sentence case: a form label is neither a data column
    head nor a stat label, so it does not take the capitals (M05). */
export const LABEL_CLASS = "font-display block text-row text-ink";

/**
 * An input is a CONTROL: A1's one spelling (lib/ui.ts INPUT_CLASS),
 * a `surface` well behind the `edge` boundary, 16px so iOS never zooms,
 * and ONE 2px terracotta focus edge (auth-18). 48px tall here, the
 * height of the two buttons it sits between. The placeholder is set
 * regular: a semibold grey address read as one already filled in, the
 * same misread as the old bullets (auth-8).
 */
export const FIELD_CLASS = `mt-2 h-12 ${INPUT_CLASS} placeholder:font-normal`;
/** The same field with no top margin, for a field whose wrapper takes it (#462). */
export const FIELD_BARE_CLASS = `h-12 ${INPUT_CLASS} placeholder:font-normal`;

/**
 * What the form says that is not a failure (#426: the email has an
 * account, so its password is asked for). FormError's slot and shape, so
 * a wrong password then lands in the same place, in the app's ink:
 * nothing went wrong yet.
 */
export function FormNote({ children }: { children: React.ReactNode }) {
  return (
    <p
      id="form-note"
      role="status"
      className="mt-4 rounded-control border border-edge bg-surface px-4 py-3 text-caption leading-relaxed text-stone-700"
    >
      {children}
    </p>
  );
}

/**
 * A failure the form caused. It used to wear `terracotta-50`, which is
 * the coach's bubble: the one wash in the app that means Demos is
 * speaking. An error is the app speaking, so it takes the control fill
 * and says what it is in `rust`, the colour that already means "wrong
 * direction" on a delta. Its id is what the field at fault points its
 * aria-describedby at (auth-19).
 */
export function FormError({
  children,
  id = "form-error",
}: {
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <p
      id={id}
      role="alert"
      className="mt-4 rounded-control border border-edge bg-surface px-4 py-3 text-caption leading-relaxed text-rust"
    >
      {children === SIGN_IN_FAILED ? <SignInFailed /> : children}
    </p>
  );
}

/**
 * What a sign-in that failed for a reason Ethos can't name says (lib/auth.ts
 * `SIGN_IN_FAILED`, the premium-states plan, P4): its "email us" is the
 * door itself, a mail to Ethos that says where it came from (Help's own
 * problemMailto), underlined in the line's rust so it reads as one.
 */
function SignInFailed() {
  const at = SIGN_IN_FAILED.lastIndexOf("email us");
  return (
    <>
      {SIGN_IN_FAILED.slice(0, at)}
      <a data-look="auth-email-us" href={problemMailto("sign in")} className="text-link text-rust underline underline-offset-2">
        email us
      </a>
      {SIGN_IN_FAILED.slice(at + "email us".length)}
    </>
  );
}
