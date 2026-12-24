"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { NewPasswordField, PASSWORD_HELP } from "@/components/NewPassword";
import { AuthPage } from "@/components/auth/AuthPage";
import { ItsYours } from "@/components/auth/ItsYours";
import { Landed, waysOn } from "@/components/auth/Landed";
import { Signed, useTheirs } from "@/components/auth/Made";
import { Key } from "@/components/press/Key";
import { Address } from "@/components/settings/Address";
import { Field } from "@/components/ui/Field";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { backToApp, resetReady, sessionState, setNewPassword, withEmail, type SessionState } from "@/lib/auth";
import { INTRO_PATH, finishedWithin } from "@/lib/auth-landing";
import { called, deadLinkWords, LETTER, NOT_SAVED } from "@/lib/auth-words";
import { forgetEmailAsked } from "@/lib/email-asked";
import { curly } from "@/lib/typeset";
import { authHref, nextFrom, onwardLink } from "@/lib/use-paywall-return";

/**
 * Where a password link lands and, as ?first=1, where the link that puts somebody's
 * name on their first recording does (#142). Both arrive here directly rather than
 * through a shared callback, so this page never has to work out what kind of link
 * brought it into existence: there is no race between Supabase reading the URL
 * fragment and the page deciding where to send you (#82).
 *
 * The first-password variant exists because GoTrue refuses to put a password on an
 * anonymous user: the upgrade attaches the email, the link proves ownership, and
 * THIS is the first moment a password has an identity to hang on. It is most
 * people's: they talked, saw their score, and gave an email. The link opens in
 * whatever browser their mail does, often not the one they recorded in, so their
 * record is on the page: it came with them.
 */
export default function ResetPage() {
  return (
    <Suspense fallback={<Checking />}>
      <ResetScreen />
    </Suspense>
  );
}

/** How long the words wait for what they made, so that nothing changes over a field somebody has begun to type in. */
const READ_CAP_MS = 1500;

/** Until the link is read the page does not know which screen it is, so it says neither: "Pick a new password" swapped out under a cursor is worse than a wait. */
function Checking() {
  return (
    <AuthPage busy title={<span className="sr-only">Checking your link</span>}>
      <SkeletonRegion label="Checking your link" className="flex-none">
        <Skeleton className="h-9 w-4/5" />
        <Skeleton className="mt-6 h-14 w-full" />
      </SkeletonRegion>
    </AuthPage>
  );
}

function ResetScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const first = params.get("first") === "1";
  // The page that asked for the account (the paywall's account ask sends its page with paywall=1): where the finished account goes.
  const asked = nextFrom(`?${params.toString()}`);
  /* Signed in by the link, the account that has not done the introduction does it next (#497). */
  const [onboard, setOnboard] = useState(false);
  const onward = onboard ? { href: INTRO_PATH, label: "Meet Demos" } : onwardLink(asked);
  const [who, setWho] = useState<SessionState | null>(null);
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  /** this page has been signed out while it stood: a password was picked somewhere else (the page that knows it) */
  const [over, setOver] = useState<string | null>(null);
  /** the iPhone app sent the link, and their mail opened it out here */
  const [outside, setOutside] = useState<ReturnType<typeof backToApp>>(null);
  /** `here`: it is the password that is wrong. A lost signal is no fault of the field's, so it is not marked. */
  const [error, setError] = useState<{ line: string; here: boolean } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  /* Theirs to show while they are being asked for the last thing, and where a link was dead on the phone that made it. An old account's password has nothing to do with any of them. */
  const read = useTheirs(first && who?.signedIn ? "anyone" : null, READ_CAP_MS);
  const theirs = read ?? null;

  useEffect(() => {
    // The Supabase client consumes the link's fragment as it starts up, so a
    // session either exists a beat later or the link was stale. A dead link leaves
    // its error in the URL: read it now, before anything tidies the address.
    const href = window.location.href;
    setOutside(backToApp(window.location.search));
    const timer = setTimeout(() => {
      sessionState()
        .then((s) => {
          setWho(s);
          /* The reset flow requires a full account. The first-password flow trusts the server over the flag, unless the link came back dead on the device that started the save (resetReady). */
          setReady(resetReady(s, first, href));
        })
        .catch(() => setReady(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [first]);

  // The field at fault takes the cursor back.
  useEffect(() => {
    if (error?.here) field.current?.focus();
  }, [error]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || password === "") return;
    setBusy(true);
    setError(null);
    const result = await setNewPassword(password, who?.email ?? "");
    if (result.ok) {
      /* What this phone was waiting for is done (lib/email-news.ts). */
      forgetEmailAsked();
      setOnboard((await finishedWithin()) === false);
    }
    setBusy(false);
    if (result.ok) setDone(true);
    else if (result.go) setOver(result.go);
    else setError({ line: result.error ?? "That didn’t go through. Try again.", here: result.field === "password" || /password/.test(result.error ?? "") });
  }

  if (over) return <Landed title={NOT_SAVED.title} line={NOT_SAVED.line} theirs={theirs} so={40} action={{ href: over, label: "Sign in" }} quiet={{ href: withEmail("/auth/forgot", who?.email), label: "Get a new link" }} />;
  if (done && first) return <ItsYours email={who?.email || null} theirs={theirs} onward={onward} outside={outside} />;
  if (done) {
    return (
      <Landed
        title="Password saved"
        line={outside ? "Sign in to the app with it. Your recordings are exactly where you left them." : "Your recordings are exactly where you left them."}
        pose="pleased"
        {...waysOn(outside, onward)}
      />
    );
  }
  if (ready === null || (first && who?.signedIn && read === undefined)) return <Checking />;
  if (!ready) {
    /* An address that was never confirmed can't be sent a reset, so a fresh link for a first password is a fresh ask for the email, on the phone that made the recording. Anywhere else that ask would make a second account with nothing on it. */
    const here = first && theirs !== null;
    return (
      <Landed
        title="That link has expired"
        line={deadLinkWords(first, theirs)}
        theirs={theirs}
        letter={first ? LETTER.confirm : LETTER.reset}
        action={first && !here ? { href: "/signin", label: "Sign in" } : { href: first ? authHref("signup", asked) : "/auth/forgot", label: "Get a new link" }}
      />
    );
  }
  const form = (
    <>
      {/* The account this password belongs to, for the password manager that saves it (auth-7). */}
      <input type="email" name="email" autoComplete="username" value={who?.email ?? ""} readOnly hidden />
      <Field id="password" label={first ? "Password" : "New password"} named={first}>
        <NewPasswordField inputRef={field} value={password} onChange={(v) => { setPassword(v); setError(null); }} email={who?.email ?? ""} error={error ? curly(error.line) : undefined} invalid={error?.here === true} help={PASSWORD_HELP} />
      </Field>
    </>
  );
  /* It opens from an email, often in a fresh tab with nothing under it: the way off it is Today's (auth-2, #279). */
  const back = () => router.push("/");
  if (first) {
    return (
      <form onSubmit={submit} noValidate>
        <AuthPage title="Pick a password" line={theirs ? `That’s the last bit. It opens ${called(theirs).your} wherever you sign in.` : "Your email is confirmed. This opens your account wherever you sign in."} onBack={back} foot={<Key type="submit" disabled={password === ""} busy={busy}>Save it</Key>}>
          <div className="flex-none" style={{ marginTop: "min(18px, 2.2cqh)" }}>{form}</div>
          {theirs ? <Signed theirs={theirs} /> : null}
        </AuthPage>
      </form>
    );
  }
  return (
    <AuthPage title="Pick a new password" line={who?.email ? <>For <Address strong then=".">{who.email}</Address></> : undefined} onBack={back}>
      <form onSubmit={submit} noValidate className="flex-none" style={{ marginTop: "min(22px, 2.6cqh)" }}>
        {form}
        <Key type="submit" className="mt-5" disabled={password === ""} busy={busy}>Save it</Key>
      </form>
    </AuthPage>
  );
}
