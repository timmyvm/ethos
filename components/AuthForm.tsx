"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type AnimationEvent, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useAppleSignIn } from "@/components/AppleButton";
import { NewPasswordField, PASSWORD_HELP, ShowPassword, useHidOnSubmit } from "@/components/NewPassword";
import { TermsLine } from "@/components/TermsLine";
import { AuthPage } from "@/components/auth/AuthPage";
import { Counting, Inbox } from "@/components/auth/Inbox";
import { ItsYours } from "@/components/auth/ItsYours";
import { AtStake, Signed, theirsFrom, type Theirs } from "@/components/auth/Made";
import { Ways } from "@/components/auth/Ways";
import { Key, KeyLink } from "@/components/press/Key";
import { Stand } from "@/components/press/Stand";
import { Address } from "@/components/settings/Address";
import { Field } from "@/components/ui/Field";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { problemMailto } from "@/content/settings-help";
import { readAccountState, wayBack } from "@/lib/account-gate";
import { AGE_STOP, readUnderAge } from "@/lib/age-gate";
import { googleOffered } from "@/lib/apple-auth";
import {
  EXISTING_COPY,
  ONE_A_MINUTE,
  SIGN_IN_FAILED,
  WRONG_PAIR,
  carriedEmail,
  createAccount,
  existingLine,
  localSessionState,
  sessionState,
  signIn,
  signInExisting,
  withEmail,
  type AuthResult,
  type SessionState,
} from "@/lib/auth";
import { NOTE_EVENT, landAfterAuth, noteFor } from "@/lib/auth-landing";
import { LETTER, PICKED_IT, WELCOME_BACK, WENT_AGAIN, askWords, called, comesWith, waysWords } from "@/lib/auth-words";
import { goBack, pathUnder } from "@/lib/back";
import { fetchReps, heldReps } from "@/lib/client-data";
import { emailAsked } from "@/lib/email-asked";
import { GOOGLE_IN_BROWSER } from "@/lib/in-app";
import { legalHref } from "@/lib/legal-href";
import { firstRun } from "@/lib/onboarding";
import { onSeenAgain } from "@/lib/seen-again";
import { phoneStore } from "@/lib/store";
import { curly } from "@/lib/typeset";
import { useSocialBrowser } from "@/lib/use-in-app";
import { useNativeApp } from "@/lib/use-native";
import { useGoogleSignIn } from "@/lib/use-oauth-return";
import { authHref, nextFrom, onwardLink, useNextPath } from "@/lib/use-paywall-return";
import { AGAIN_MS, useSecondsLeft } from "@/lib/use-seconds-left";
import { walkOnlyHere } from "@/lib/walk-carry";

/**
 * How long it waits for the session and this phone's recordings before it draws
 * without them (auth-1). Signed out, or with both on the phone already, it waits
 * for nothing.
 */
const READY_CAP_MS = 1500;

/** The two screens after the first, kept in the phone's own history: its back goes one screen back, and never out of the door. */
type Place = "" | "#email" | "#sent";
const placeNow = (): Place => (window.location.hash === "#email" || window.location.hash === "#sent" ? window.location.hash : "");

/**
 * What somebody has typed in this tab. Reading the Terms, or changing one's mind between
 * signing in and signing up, leaves the form and comes back to it, and nobody types their
 * email twice. In memory only, never the password, and never an address that came in a
 * link: a sign-up must not open already holding somebody else's (#426, review).
 */
let typed = "";

/** What the inbox page has to say, once something has been sent there: when, and what sent it, for another. */
interface Sent { to: string; note: string | null; thenSignIn: boolean; resent: boolean; at: number; again: () => Promise<AuthResult> }

/**
 * Signing in, and signing up (app/signin, app/signup).
 *
 * One thing on a screen. First how: Apple, Google or an email, with Demos on his
 * line, or with what they have made if they have made something. Then, only for an
 * email, what to type. Then where to look for the link. Where there is nothing to
 * choose between (another app's browser, where Google refuses; a build of ours
 * that offers neither), it opens on the typing.
 *
 * Most people come here with one recording and no account, from "Put your name on
 * it" (components/account/PutYourName.tsx). They have chosen their email already,
 * which their link says (`#email`), so it is asked for at once, with their record
 * still in front of them and the key where the last one was.
 *
 * What it tells them before they press is the reason it exists: whichever they do,
 * what they recorded comes with them. Signing UP puts a name on the same user, and
 * signing IN to an account that was there already moves it there (lib/bring.ts).
 */
export function AuthForm({ mode }: { mode: "signup" | "signin" }) {
  const [email, setEmail] = useState(typed);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<"email" | "password" | null>(null);
  /** a password was tried and did not open anything: the other ways in come up under the form */
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  /** the page they came back to still has the field under it, in this phone's history */
  const overTheField = useRef(false);
  /** the link was opened in another tab of this browser, and all of it is done */
  const [yours, setYours] = useState(false);
  /** an address put right inside the minute the auth server makes everybody wait, and when that is over (ms) */
  const [wait, setWait] = useState({ to: "", until: 0 });
  const left = useSecondsLeft(wait.to === email.trim().toLowerCase() ? wait.until : 0);
  /** somebody who picked their password in another browser: this phone's session ended with it (lib/email-news.ts) */
  const [picked, setPicked] = useState(false);
  /**
   * The address a sign-up met an account with (#426), lower case: while the field
   * still holds it, the form is that account's sign-in. Another address makes it a
   * sign-up again.
   */
  const [existing, setExisting] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  /* This device answered "Under 16" (#561, lib/age-gate.ts): no account. */
  const [underAge, setUnderAge] = useState(false);
  const [session, setSession] = useState<SessionState | null>(null);
  const [made, setMade] = useState<Theirs | null>(null);
  const [place, setPlace] = useState<Place>("");
  /** the first screen is the typing: there was nothing to choose, or it was chosen on the last page */
  const [straight, setStraight] = useState(false);
  /** the browser filled the form by itself, and does not say with what until somebody touches the page */
  const [filled, setFilled] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [shownCurrent, setShownCurrent] = useHidOnSubmit(passwordRef);
  const touched = useRef(false);
  /*
   * Where a signed-in person goes next: a safe same-origin `next=` (the paywall's
   * account ask sends its page with paywall=1, so the sheet reopens there), or
   * Today. Sign-up and Google carry it through the inbox link and the round trip,
   * so the page they land on can send them on (lib/auth.ts `withNext`).
   */
  const next = useNextPath();
  /* This device's recordings, when a guest holds them. */
  const theirs = session?.anonymous ? made : null;
  // Google's own state: it comes back when they do, and never touches the email
  // form (lib/use-oauth-return.ts). A guest's sign-up tells it what it holds, for
  // the page it comes back to to name.
  const google = useGoogleSignIn(mode, next, undefined, theirs && mode === "signup" ? theirs.recordings : undefined);
  /* Sign in with Apple (plan C2, 4.8): inside the iPhone app, above Google's. A
     guest's sign-up links it to the guest, as Google's does. Fallback A
     (lib/apple-auth.ts `appSocialSignIn`) takes both out of the app. */
  const apple = useAppleSignIn(mode, next);
  const native = useNativeApp();
  /* Another app's browser (TikTok, Instagram...): Google refuses to sign in there
     (lib/in-app.ts `socialBrowser`), so its key is not on the page. Never in the
     shell, never in Safari or Chrome. */
  const inApp = useSocialBrowser();
  const showGoogle = googleOffered(native) && inApp === null;
  /* In a browser that keeps nothing (lib/store.ts), what a guest has made goes with this page, and Google is another page. So an account is made here with an email, and signing in to one says first what Google would cost. */
  const lost = useMemo(() => theirs !== null && phoneStore.forgets(), [theirs]);
  const social = apple.here || (showGoogle && !(lost && mode === "signup"));
  /* A walk finished here that no account has heard: a new visitor (lib/walk-carry.ts
     `walkOnlyHere`, review R2-4). Read before paint, with `inApp`, so the Google
     line below never shows and then goes. */
  const [walkHere, setWalkHere] = useState(false);
  useLayoutEffect(() => setWalkHere(walkOnlyHere()), []);
  useLayoutEffect(() => { setUnderAge(readUnderAge()); setPlace(placeNow()); setStraight(placeNow() === "#email"); }, []);
  const router = useRouter();
  const leave = useWayBack(next);

  /*
   * One frame, not three (auth-1): the words, and whether a password is asked for
   * at all, turn on who this is and what is on this phone. The phone's own answer
   * draws the page, at once for most people. The servers' comes behind it, and is
   * dropped if it is late or somebody has begun to type: a form that rebuilt itself
   * under a cursor was the bug. What is sent goes by the session on this phone (lib/auth.ts).
   */
  useEffect(() => {
    let live = true;
    const draw = (who: SessionState | null, rows: Theirs | null) => {
      setSession(who);
      setMade(rows);
      setReady(true);
    };
    void (async () => {
      const here = await localSessionState().catch(() => null);
      if (!live) return;
      const asked = emailAsked();
      if (asked?.email && !touched.current) {
        /* Their letter has gone already: a phone often loads this page again while they are in Mail, and "Check your inbox" was lost, for a form that turned the same address away. */
        if (mode === "signup" && here?.anonymous) {
          setEmail((was) => was || asked.email);
          if (placeNow() !== "#email") {
            setSent({ to: asked.email, note: null, thenSignIn: false, resent: false, at: asked.at, again: () => createAccount(asked.email, "", nextFrom(window.location.search)) });
            window.history.replaceState({ ...window.history.state }, "", "#sent");
            setPlace("#sent");
          }
        }
        if (mode === "signin" && here && !here.signedIn) { setEmail(asked.email); setPicked(true); setStraight(true); }
      }
      const held = here?.anonymous ? heldReps() : null;
      if (here && (!here.anonymous || held)) draw(here, held && theirsFrom(held));
      const cap = new Promise<null>((resolve) => setTimeout(() => resolve(null), READY_CAP_MS));
      const out = await Promise.race([Promise.allSettled([sessionState(), here?.anonymous ? fetchReps() : []]), cap]);
      if (!live || touched.current) return;
      /* This phone knew who it was before anybody was asked: a guest is never drawn a stranger's form, whose password went nowhere. */
      if (!out) return draw(here, held && theirsFrom(held));
      const [who, rows] = out;
      draw(who.status === "fulfilled" ? who.value : here, rows.status === "fulfilled" ? theirsFrom(rows.value) : held && theirsFrom(held));
    })();
    return () => { live = false; };
  }, [mode]);

  useEffect(() => {
    const pop = () => { setPlace(placeNow()); setBusy(false); };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const go = (to: Place) => {
    window.history.pushState({ ...window.history.state }, "", to);
    setPlace(to);
  };
  /** Back to the field, with the address still in it. */
  function edit() {
    if (overTheField.current) return goBack();
    flushSync(() => {
      window.history.replaceState({ ...window.history.state }, "", "#email");
      setPlace("#email");
      setStraight(true);
    });
    emailRef.current?.focus();
  }

  /* The link was opened in another tab of this browser, so the session here is the account's by now. One with its password still to pick is taken to it (components/EmailWatch.tsx). */
  const waiting = place === "#sent" && sent !== null;
  useEffect(() => {
    if (!waiting) return;
    return onSeenAgain(() => void localSessionState().then((s) => { if (s.signedIn && !s.anonymous && !emailAsked()) setYours(true); }, () => {}));
  }, [waiting]);

  /* The minute is over: the key has come up, and there is nothing left to say. */
  useEffect(() => { if (left === 0) setError((e) => (e === ONE_A_MINUTE ? null : e)); }, [left]);

  // The field at fault takes the cursor back (auth-19).
  useEffect(() => {
    if (errorField === "email") emailRef.current?.focus();
    if (errorField === "password") passwordRef.current?.focus();
  }, [errorField, error]);

  /* An address carried in from the inbox's Sign in (#426), so nobody types it
     twice. Never over something already typed. Sign-in's only: a sign-up's field
     starts empty whatever its link says (lib/auth.ts `carriedEmail`). */
  useEffect(() => {
    const carried = carriedEmail(mode, window.location.search);
    if (!carried) return;
    if (!touched.current) setEmail(carried);
    setStraight(true);
  }, [mode]);

  /* The password field a guest's form grows when its email has an account (#426):
     the cursor goes to it, since that is the one thing left to type. */
  useEffect(() => {
    if (existing) passwordRef.current?.focus();
  }, [existing]);

  /*
   * An anonymous upgrade collects EMAIL ONLY (#142): GoTrue refuses a password on
   * an anonymous user, so the password is set on the page the confirmation link
   * lands on. Showing a field the flow can't use was how the upgrade shipped
   * broken and stayed broken.
   */
  const emailOnly = mode === "signup" && session?.anonymous === true;
  /*
   * A sign-up whose email already has an account is that account's sign-in, here,
   * with the email kept (#426, Timothy: "just sign me in instead of sending me
   * back"). It asks for the password a guest's form never had, and signs in as
   * /signin does.
   */
  const signingIn = mode === "signup" && existing !== null;
  const asksPassword = !emailOnly || signingIn;
  const up = filled || (email.trim() !== "" && (!asksPassword || password !== ""));

  function changeEmail(value: string) {
    touched.current = true;
    typed = value;
    setEmail(value);
    if (errorField === "email") { setError(null); setErrorField(null); }
    if (existing !== null && value.trim().toLowerCase() !== existing) {
      setExisting(null);
      setError(null);
      setErrorField(null);
    }
  }

  function changePassword(value: string) {
    touched.current = true;
    setPassword(value);
    if (errorField === "password") { setError(null); setErrorField(null); }
  }

  /* A browser that fills the form by itself does not always say so. The style it puts on a field does (app/globals.css, auth-filled): what can be read is taken, and the key comes up for what cannot be read until somebody touches the page. */
  function theyFilledIt(e: AnimationEvent) {
    if (e.animationName !== "auth-filled") return;
    if (emailRef.current?.value) setEmail(emailRef.current.value);
    if (passwordRef.current?.value) setPassword(passwordRef.current.value);
    setFilled(true);
  }

  /** On to the page that comes next, or in (#497): an account that has not done the introduction does it now, one that has goes where it was going, and the page it lands on says once which account this was. The key stays down until this one goes. */
  async function goesOn(r: AuthResult): Promise<boolean> {
    if (r.go) window.location.replace(r.go);
    else if (r.ok && !r.checkInbox) {
      const to = await landAfterAuth(next, noteFor(mode, r.account));
      /* Loaded whole, so that nothing is left in memory of who was here before. In a browser that keeps nothing (lib/store.ts) that would lose who they are now, so there it is the same page going on. */
      if (!phoneStore.forgets()) window.location.href = to;
      else { router.replace(to); window.dispatchEvent(new Event(NOTE_EVENT)); }
    } else return false;
    return true;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !up || left > 0) return;
    /* What is in the fields, which is not always what React heard: a browser that fills them does not always say so. */
    const address = emailRef.current?.value ?? email;
    const secret = passwordRef.current?.value ?? password;
    touched.current = true;
    setEmail(address);
    setPassword(secret);
    setBusy(true);
    setError(null);
    setErrorField(null);
    const send = () => (signingIn ? signInExisting(address, secret, next) : mode === "signin" ? signIn(address, secret) : createAccount(address, secret, next));
    const result = await send();
    if (await goesOn(result)) return;
    setBusy(false);
    if (!result.ok) {
      /* The wrong password, as far as anybody can know. Many who made their account with Google never had one, so that comes up under the form. */
      const pair = result.error === WRONG_PAIR || result.error === EXISTING_COPY.mismatch;
      setTried(pair);
      if (result.existing) {
        setExisting(address.trim().toLowerCase());
        // The password typed is not that account's: an empty field to try again in.
        if (result.error && result.field === "password") { setPassword(""); setFilled(false); }
      }
      if (result.wait) setWait({ to: address.trim().toLowerCase(), until: Date.now() + result.wait * 1000 });
      setError(result.error ?? (result.existing ? null : "That didn’t go through. Try again."));
      setErrorField(result.error ? (result.field ?? (pair ? "password" : null)) : null);
      return;
    }
    /* `wait`: the one to look for went before this, and so did its minute begin */
    const at = Date.now() - (result.wait === undefined ? 0 : AGAIN_MS - result.wait * 1000);
    setSent({ to: address.trim(), note: result.note ?? null, thenSignIn: result.thenSignIn === true, resent: result.resent === true, at, again: send });
    overTheField.current = true;
    go("#sent");
  }

  /** The same letter, sent by what sent the first. Null when there is another page for it: in, on to the password, or that address has an account after all. */
  async function sendAgain(): Promise<AuthResult | null> {
    if (!sent) return null;
    const r = await sent.again();
    if (await goesOn(r)) return null;
    if (!r.existing) return r;
    setExisting(sent.to.toLowerCase());
    edit();
    return null;
  }

  if (underAge && mode === "signup") {
    return (
      <AuthPage title={AGE_STOP.title} line={AGE_STOP.line} onBack={leave} foot={<KeyLink href="/about">{AGE_STOP.action}</KeyLink>}>
        <Stand pose="hello" />
      </AuthPage>
    );
  }

  /* Demos is on his line and the question is asked before anything is known; only what there is to press waits. A sign-up has three different questions, so it waits for the words as well. */
  if (!ready) {
    const words = waysWords("signin", null);
    return mode === "signin"
      ? <AuthPage busy title={words.title} line={words.line} onBack={leave} footHidden foot={<Key tone="quiet">Create an account</Key>}><Stand pose="hello" /></AuthPage>
      : (
        <AuthPage busy title={<span className="sr-only">Create your account</span>} onBack={leave}>
          <SkeletonRegion label="Loading" className="flex-none">
            <Skeleton className="h-9 w-3/5" />
            <Skeleton className="mt-3 h-5 w-4/5" />
            <Skeleton rounded="rounded-full" className="mx-auto mt-8 aspect-square w-[min(286px,34cqh)]" />
          </SkeletonRegion>
        </AuthPage>
      );
  }

  if (place === "#sent" && sent) {
    if (yours) return <ItsYours email={sent.to} theirs={theirs} onward={onwardLink(next)} />;
    const m = theirs && called(theirs);
    const signInHere = withEmail(authHref("signin", next), sent.to);
    return (
      <Inbox
        subject={LETTER.confirm}
        note={sent.note}
        asked={sent.at}
        onAgain={sendAgain}
        went={WENT_AGAIN.letter}
        onBack={() => (overTheField.current ? goBack() : leave())}
        /* In another app's browser the way on is the link, so the sign-in here is the quiet second door, never the screen's one key pointing the other way (review R1-5). */
        action={sent.thenSignIn && inApp !== null && !sent.resent ? null : sent.thenSignIn ? { href: signInHere, label: "Sign in" } : { href: "/", label: "Back to Today" }}
        quiet={sent.thenSignIn && inApp !== null && !sent.resent ? { href: signInHere, label: "Or sign in here" } : undefined}
      >
        {sent.resent
          /* The account was there already and never confirmed (#426): its own link, again, and then the sign-in. */
          ? <><Address onFix={edit}>{sent.to}</Address> has an account that was never confirmed, so we’ve sent its link again. Open it, then sign in.</>
          : <>A link is on its way to <Address then="." onFix={edit}>{sent.to}</Address>{" "}
              {/* The app's own links open in Safari, so what they do there ends here (components/EmailWatch.tsx). */}
              {emailOnly ? <>{native ? "Open it, pick a password, then come back here." : "Open it and pick a password."}{m ? ` ${m.Your}\u00a0${m.is}\u00a0safe.` : ""}</>
                /* Inside another app's browser, Mail opens the link in the phone's own, and the walk rides in it (lib/walk-carry.ts): that is where they carry on. */
                : inApp !== null ? "Open it and you carry on in your browser."
                : sent.thenSignIn ? "Open it, then sign in."
                : "Open it and your account is live."}</>}
      </Inbox>
    );
  }

  const door = mode === "signin"
    ? <KeyLink tone="quiet" href={authHref("signup", next)}>Create an account</KeyLink>
    : <KeyLink tone="quiet" href={authHref("signin", next)}>I already have an account</KeyLink>;
  /* #446, #543: what an account agrees to, before it is made. */
  const terms = mode === "signup" ? <TermsLine className="auth-terms" termsHref={legalHref("/terms", "signup", next)} privacyHref={legalHref("/privacy", "signup", next)} /> : null;

  if (social && !straight && place === "") {
    const words = waysWords(mode, theirs, lost && showGoogle);
    return (
      <AuthPage title={words.title} line={words.line} onBack={leave} foot={<>{terms}<Ways apple={apple} google={google} showGoogle={showGoogle} onEmail={() => { flushSync(() => go("#email")); emailRef.current?.focus(); }} />{door}</>}>
        {theirs ? <Signed theirs={theirs} /> : <Stand pose={mode === "signin" ? "hello" : "speak"} />}
      </AuthPage>
    );
  }

  const back = place === "" || straight ? leave : goBack;
  const said: ReactNode = error === null ? null : existingLine(error, inApp !== null) === SIGN_IN_FAILED ? <SignInFailed /> : curly(existingLine(error, inApp !== null));
  const onField = (field: "email" | "password") => (errorField === field ? said : undefined);
  /** what went wrong and is no field's fault, or is about one that is not on this page: under the last of them, and none of them is marked */
  const general = said && (errorField === null || (errorField === "password" && !asksPassword)) ? <p role="alert" id="form-error" className="pt-2 text-caption text-pretty text-bad-ink">{said}</p> : null;
  const theirEmail = (
    <Field
      ref={emailRef}
      id="email"
      name="email"
      label="Email"
      named={emailOnly && !signingIn}
      type="email"
      /* "username", not "email": password managers key saved logins on it, and "email" offers contact cards (auth-7). */
      autoComplete="username"
      autoCapitalize="none"
      spellCheck={false}
      enterKeyHint={asksPassword ? "next" : "send"}
      required
      value={email}
      onChange={(e) => changeEmail(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter" && asksPassword && password === "" && !filled) { e.preventDefault(); passwordRef.current?.focus(); } }}
      placeholder="you@email.com"
      error={onField("email")}
    />
  );

  /* A guest is asked for their email on its own: their record is in front of them, and
     the key is where the last screen's was. It is one form all the same, so an email that
     turns out to have an account, or stops having one as it is corrected, changes what is
     round the field and never the field itself: a cursor in it stays in it. */
  const asking = emailOnly && !signingIn ? askWords(theirs) : null;
  return (
    <form onSubmit={submit} noValidate onAnimationStart={theyFilledIt}>
      <AuthPage
        title={asking ? asking.title : signingIn ? EXISTING_COPY.title : mode === "signin" ? WELCOME_BACK : waysWords("signup", null).title}
        line={asking ? asking.line : signingIn ? <span id="form-note" role="status">{curly(existingLine(EXISTING_COPY.ask, inApp !== null))}</span> : picked ? PICKED_IT : mode === "signin" && theirs ? waysWords("signin", theirs, lost && showGoogle && tried).line : undefined}
        onBack={back}
        foot={asking ? <>{terms}<Key type="submit" disabled={!up || left > 0} busy={busy}><Counting left={left}>Send me the link</Counting></Key>{door}</> : undefined}
        after={asking ? undefined : <>
          {/* Where Google works, for an account that already exists: the sign-in, or a
              sign-up that met one. Never under a new account's form, and never on a
              sign-in this browser's own new walk reached: the browser that line opens
              has none of the walk, so a new Google account there starts at the door
              again, and the inbox link carries the walk instead (review R1-1, R2-4). */}
          {inApp !== null && ((mode === "signin" && !walkHere) || signingIn) && (
            <p className="tip">{GOOGLE_IN_BROWSER}</p>
          )}
          {tried || signingIn ? <Ways apple={apple} google={google} showGoogle={showGoogle} /> : null}
          {signingIn ? null : terms}
          {signingIn ? null : door}
        </>}
      >
        <div className="rise flex-none" style={{ marginTop: "min(20px, 2.4cqh)" }}>
          {theirEmail}
          {asking ? null : mode === "signup" && !signingIn ? (
            /* A new password (#462): its outline closes as it grows, and one that everybody tries is said at once. */
            <Field id="password" label="Password" className="mt-4">
              <NewPasswordField inputRef={passwordRef} value={password} onChange={changePassword} email={email} error={onField("password")} help={PASSWORD_HELP} />
            </Field>
          ) : (
            <Field
              ref={passwordRef}
              className="mt-4"
              id="password"
              name="password"
              label="Password"
              /* Recovery on the field it recovers (auth-16), with the address already in it. */
              aside={<Link href={withEmail("/auth/forgot", email)} className="text-link">Forgot?</Link>}
              type={shownCurrent ? "text" : "password"}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="current-password"
              enterKeyHint="go"
              required
              value={password}
              onChange={(e) => changePassword(e.target.value)}
              error={onField("password")}
              end={<ShowPassword shown={shownCurrent} onToggle={() => setShownCurrent(!shownCurrent)} />}
            />
          )}
          {general}
          {asking ? null : <Key type="submit" className="mt-5" disabled={!up} busy={busy}>{signingIn || mode === "signin" ? "Sign in" : "Create my account"}</Key>}
        </div>
        {asking ? (theirs ? <Signed theirs={theirs} /> : <Stand pose="speak" />) : signingIn && theirs ? <AtStake theirs={theirs}>{comesWith(theirs, lost && showGoogle)}</AtStake> : null}
      </AuthPage>
    </form>
  );
}

/** The way back, on every one of these pages (lib/account-gate.ts `wayBack`). Who this is, is asked as the page opens, so a press never waits for it. */
function useWayBack(next: string | null): () => void {
  const router = useRouter();
  const who = useRef<Awaited<ReturnType<typeof readAccountState>>>(null);
  useEffect(() => { void readAccountState().then((s) => { who.current = s; }); }, []);
  return () => {
    const to = wayBack({ state: who.current, under: pathUnder(), next, here: window.location.pathname, fresh: firstRun() });
    if (to === null) goBack();
    else router.push(to);
  };
}

/**
 * What a sign-in that failed for a reason Ethos can't name says (lib/auth.ts
 * `SIGN_IN_FAILED`): its "email us" is the door itself, a mail to Ethos that says
 * where it came from.
 */
function SignInFailed() {
  const at = SIGN_IN_FAILED.lastIndexOf("email us");
  return (
    <>
      {curly(SIGN_IN_FAILED.slice(0, at))}
      <a data-look="auth-email-us" href={problemMailto("sign in")} className="-my-3 inline-block py-3 font-semibold text-ink underline decoration-go decoration-2 underline-offset-4">email us</a>
      {SIGN_IN_FAILED.slice(at + "email us".length)}
    </>
  );
}
