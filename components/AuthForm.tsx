"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type AnimationEvent, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useAppleSignIn } from "@/components/AppleButton";
import { NewPasswordField, PASSWORD_HELP, PasswordField, passwordWants } from "@/components/NewPassword";
import { TermsLine } from "@/components/TermsLine";
import { AuthPage } from "@/components/auth/AuthPage";
import { Counting, Inbox } from "@/components/auth/Inbox";
import { ItsYours } from "@/components/auth/ItsYours";
import { RecordBooth, theirsFrom, type Theirs } from "@/components/auth/Made";
import { Sentences } from "@/components/auth/Sentences";
import { Ways, WaysLine, waysWrong } from "@/components/auth/Ways";
import { Key, KeyLink } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { Field } from "@/components/ui/Field";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { problemMailto } from "@/content/settings-help";
import { readAccountState, wayBack } from "@/lib/account-gate";
import { readUnderAge } from "@/lib/age-gate";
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
import { ASK, GOOGLE_ELSEWHERE, PICKED_IT, WELCOME_BACK, WENT_AGAIN, called, comesWith, waysWords } from "@/lib/auth-words";
import { goBack, pathUnder } from "@/lib/back";
import { fetchReps, heldReps } from "@/lib/client-data";
import { emailAsked } from "@/lib/email-asked";
import { legalHref } from "@/lib/legal-href";
import { firstRun } from "@/lib/onboarding";
import { passwordState } from "@/lib/password";
import { onSeenAgain } from "@/lib/seen-again";
import { phoneStore } from "@/lib/store";
import { curly } from "@/lib/typeset";
import { useSocialBrowser } from "@/lib/use-in-app";
import { useNativeApp } from "@/lib/use-native";
import { useGoogleSignIn } from "@/lib/use-oauth-return";
import { authHref, nextFrom, onwardLink, useNextPath } from "@/lib/use-paywall-return";
import { AGAIN_MS, useSecondsLeft } from "@/lib/use-seconds-left";
import { walkOnlyHere } from "@/lib/walk-carry";

/** Only for a phone that has said it is under 16. */
const Shut = dynamic(() => import("@/components/auth/Shut").then((m) => m.Shut), { ssr: false });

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
 * One thing on a screen. First how: Apple, Google or an email, with their record in
 * its booth, signed if they have made something here. Then, only for an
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
  /** a password that is being made here, and has a rule to keep (lib/password.ts) */
  const making = mode === "signup" && !emailOnly && !signingIn;
  const up = filled || (email.trim() !== "" && (!asksPassword || (making ? passwordState(password, email) === "good" : password !== "")));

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
      /* The wrong password, as far as anybody can know. */
      const pair = result.error === WRONG_PAIR || result.error === EXISTING_COPY.mismatch;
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
    return <Shut onBack={leave} />;
  }

  /* The question is asked, the booth is there, and everything there is to press is where it will be, down and grey. Signing in, the record is in it too: for nearly everybody it is the one that stays. A sign-up has three different questions, so its words are still on their way, and most who come to it have made a recording here: whose record it is comes with the words, and until then the booth has none. */
  if (!ready) {
    const down = <Ways apple={{ ...apple, pending: false }} google={{ ...google, pending: false }} showGoogle={showGoogle} email={{ press: () => {} }} waiting />;
    const words = waysWords("signin", null);
    return mode === "signin"
      ? <AuthPage busy title={words.title} line={<WaysLine wrong={null}>{words.line}</WaysLine>} onBack={leave} stands={<RecordBooth />} foot={<>{down}<Key tone="quiet" disabled>Create an account</Key></>} />
      : (
        <AuthPage busy onBack={leave} stands={<RecordBooth waiting />} foot={<>{down}<Key tone="quiet" disabled>I already have an account</Key></>}
          title={<SkeletonRegion label="Create your account"><Skeleton type="under" lines={["84%"]} /></SkeletonRegion>}
          line={<Skeleton type="tip" lines={["72%"]} />}
        />
      );
  }

  if (place === "#sent" && sent) {
    if (yours) return <ItsYours email={sent.to} theirs={theirs} onward={onwardLink(next)} />;
    const m = theirs && called(theirs);
    const signInHere = withEmail(authHref("signin", next), sent.to);
    return (
      <Inbox
        to={sent.to}
        onFix={edit}
        note={sent.note}
        asked={sent.at}
        onAgain={sendAgain}
        went={WENT_AGAIN.letter}
        onBack={() => (overTheField.current ? goBack() : leave())}
        inside={inApp !== null}
        /* In another app's browser the way on is the link, so the sign-in here is never the screen's one orange key pointing the other way (review R1-5). */
        onward={sent.thenSignIn ? { href: signInHere, label: inApp !== null && !sent.resent ? "Sign in here" : "Sign in" } : { href: "/", label: "Back to Today" }}
        thenSignIn={sent.thenSignIn}
        /* The account was there already and never confirmed (#426): its own link, again, and then the sign-in. */
        said={sent.resent ? "had an account that was never confirmed. Its link is on its way again." : undefined}
      >
        {/* The app's own links open in Safari, so what they do there ends here (components/EmailWatch.tsx). */}
        {sent.resent ? "Open it, then sign in."
          : emailOnly ? `${native ? "Open it, pick a password, come back." : "Open it and pick a password."}${m ? ` ${m.Your} ${m.is} safe.` : ""}`
          /* Inside another app's browser, Mail opens the link in the phone's own, and the walk rides in it (lib/walk-carry.ts): that is where they carry on. */
          : inApp !== null ? "Open it and you carry on in your browser."
          : sent.thenSignIn ? "Open it, then sign in."
          : "Open it and your account is live."}
      </Inbox>
    );
  }

  const door = mode === "signin"
    ? <KeyLink tone="quiet" href={authHref("signup", next)}>Create an account</KeyLink>
    : <KeyLink tone="quiet" href={authHref("signin", next)}>I already have an account</KeyLink>;
  /* #446, #543: what an account agrees to, before it is made: small print that belongs to the words, never between somebody and the key. */
  const terms = (within = false) => (mode === "signup" ? <TermsLine within={within} className="auth-terms" termsHref={legalHref("/terms", "signup", next)} privacyHref={legalHref("/privacy", "signup", next)} /> : null);

  if (social && !straight && place === "") {
    const words = waysWords(mode, theirs, lost && showGoogle);
    return (
      <AuthPage
        title={words.title}
        line={<WaysLine wrong={waysWrong(apple, google)}>{words.line}</WaysLine>}
        onBack={leave}
        stands={<RecordBooth theirs={theirs} />}
        foot={<><Ways apple={apple} google={google} showGoogle={showGoogle} email={{ press: () => { flushSync(() => go("#email")); emailRef.current?.focus(); } }} />{door}</>}
      >
        {terms()}
      </AuthPage>
    );
  }

  /* A guest is asked for their email on its own: their record is in front of them, and
     the key is where the last screen's was. It is one form all the same, so an email that
     turns out to have an account, or stops having one as it is corrected, changes what is
     round the field and never the field itself: a cursor in it stays in it. */
  const asking = emailOnly && !signingIn;
  const back = place === "" || straight ? leave : goBack;
  const line = error === null ? null : existingLine(error, inApp !== null);
  const said: ReactNode = line === null ? null : line === SIGN_IN_FAILED ? <SignInFailed /> : line === WRONG_PAIR ? <WrongPair email={email} />
    /* an account that is there, and not this password: the way to a new one goes on from it */
    : error === EXISTING_COPY.mismatch ? <><Sentences>{curly(line)}</Sentences> <span className="by-sentence"><Link href={withEmail("/auth/forgot", email)} className={PRESSED_IN_A_LINE}>Forgot it?</Link></span></>
    : <Sentences>{curly(line)}</Sentences>;
  /* A refusal changes one place: the field it is about, its rim and the words under it. One that is no field's fault (the signal, the server), or is about a field that is not on this page, is said under the last of them, which is nearest to the key that was pressed. The room for it is under that one all along, so when it comes nothing else moves: what a new password has to be stands there, or what making an account agrees to, or the way to a new password. */
  const at = errorField === "email" || !asksPassword ? "email" : "password";
  const onField = (field: "email" | "password") => (at === field && said ? <span className="said-here">{said}</span> : undefined);
  /** a password they have already, which can be forgotten */
  const theirsToKnow = asksPassword && !making;

  /* Where Google works, for an account that already exists: the sign-in, or a sign-up that
     met one. Never under a new account's form, and never on a sign-in this browser's own new
     walk reached: the browser that line opens has none of the walk, so a new Google account
     there starts at the door again, and the inbox link carries the walk instead (review R1-1, R2-4). */
  const elsewhere = inApp !== null && ((mode === "signin" && !walkHere) || signingIn);
  const wants = email.trim() === "" ? "Write your email" : making ? passwordWants(password, email) : "Write your password";
  return (
    <AuthPage
      onSubmit={submit}
      onAnimationStart={theyFilledIt}
      title={asking ? ASK.title : signingIn ? EXISTING_COPY.title : mode === "signin" ? WELCOME_BACK : waysWords("signup", null).title}
      line={asking ? ASK.line
        : signingIn ? <span id="form-note" role="status">{theirs ? comesWith(theirs, lost && showGoogle) : curly(existingLine(EXISTING_COPY.ask, inApp !== null))}</span>
        : picked ? PICKED_IT
        : mode === "signin" && theirs ? comesWith(theirs) : undefined}
      onBack={back}
      stands={<RecordBooth theirs={theirs} />}
      by={elsewhere ? GOOGLE_ELSEWHERE : undefined}
      foot={<>
        {signingIn ? <Ways apple={apple} google={google} showGoogle={showGoogle} /> : null}
        <Key type="submit" disabled={!up || left > 0} wants={left > 0 ? undefined : wants} busy={busy}>
          {asking ? <Counting left={left}>Send me the link</Counting> : signingIn || mode === "signin" ? "Sign in" : "Create my account"}
        </Key>
        {/* After the key, so that Tab goes from the password to signing in and not to this; and drawn under the password's box, where it is looked for (app/globals.css, `.auth-under`). What went wrong with the two of them stands in its place, and has the same way on in it. */}
        {theirsToKnow ? <p id="password-under" role={at === "password" && said ? "alert" : undefined} className={`auth-under ${at === "password" && said ? "text-bad-ink" : ""}`}>{at === "password" && said ? said : <Link href={withEmail("/auth/forgot", email)} className="text-link">Forgot your password?</Link>}</p> : null}
        {signingIn ? null : door}
      </>}
    >
      <Field
        ref={emailRef}
        id="email"
        name="email"
        label="Email"
        named={asking}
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
        help={asksPassword ? undefined : <span className="said-here">{asking ? terms(true) : null}</span>}
      />
      {asking ? null : making ? (
        /* A new password (#462): its outline closes as it grows, and one that everybody tries is said at once. */
        <Field id="password" label="Password">
          <NewPasswordField inputRef={passwordRef} value={password} onChange={changePassword} email={email} error={at === "password" && said ? said : undefined} help={PASSWORD_HELP} />
        </Field>
      ) : (
        <Field id="password" label="Password">
          <PasswordField inputRef={passwordRef} value={password} onChange={changePassword} wrong={at === "password" && said !== null} />
        </Field>
      )}
      {making ? terms() : null}
    </AuthPage>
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

const PRESSED_IN_A_LINE = "-my-3 inline-block py-3 font-semibold text-ink underline decoration-go decoration-2 underline-offset-4";

/** An email and a password that open nothing (lib/auth.ts `WRONG_PAIR`): the last two words of it do what they say. */
function WrongPair({ email }: { email: string }) {
  const at = WRONG_PAIR.lastIndexOf("reset it");
  const [first, then] = curly(WRONG_PAIR.slice(0, at)).split(". ");
  return <><span className="by-sentence">{first}.</span> <span className="by-sentence">{then}<Link href={withEmail("/auth/forgot", email)} className={PRESSED_IN_A_LINE}>reset it</Link>.</span></>;
}

/**
 * What a sign-in that failed for a reason Ethos can't name says (lib/auth.ts
 * `SIGN_IN_FAILED`): its "write to me" is the door itself, a mail to Ethos that says
 * where it came from.
 */
function SignInFailed() {
  const at = SIGN_IN_FAILED.lastIndexOf("write to me");
  return (
    <>
      {curly(SIGN_IN_FAILED.slice(0, at))}
      <a data-look="auth-email-us" href={problemMailto("sign in")} className={PRESSED_IN_A_LINE}>write to me</a>
      {SIGN_IN_FAILED.slice(at + "write to me".length)}
    </>
  );
}
