"use client";

import { AppleButton, useAppleSignIn } from "@/components/AppleButton";
import { GoogleButton } from "@/components/GoogleButton";
import { Envelope } from "@/components/auth/Ways";
import { KeyLink } from "@/components/press/Key";
import { TermsLine } from "@/components/TermsLine";
import { Overlay } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { NAME_PAGE } from "@/lib/account-gate";
import { attemptStartedOn, forgetOAuthAttempt, readOAuthAttempt, withNext } from "@/lib/auth";
import { waysWords } from "@/lib/auth-words";
import { legalHref } from "@/lib/legal-href";
import { useGoogleSignIn } from "@/lib/use-oauth-return";
import { authHref } from "@/lib/use-paywall-return";
import { useWaysIn } from "./PutYourName";

/** What /signup calls the same three ways, for the same recording. */
const { title: TITLE } = waysWords("signup", { recordings: 1, score: null });

/**
 * How to sign in, over whatever they were on. Apple's button is first wherever
 * it is offered (App Review 4.8), Google's under it, and both are those
 * companies' own (components/AppleButton.tsx, components/GoogleButton.tsx). Then their
 * email, which is asked for on its own page (app/signup): its link says it has been
 * chosen (`#email`), so that page asks for it and nothing else.
 */
export function KeepIt({ returnTo, onClose }: { returnTo: string; onClose: () => void }) {
  return <Overlay label={TITLE} onClose={onClose} className="w-full max-w-[var(--app)]"><Ways returnTo={returnTo} onClose={onClose} /></Overlay>;
}

/**
 * Somebody who went to Google from here and came back without an account: a
 * browser that loads the page again, or the callback's "Try again". Asked once.
 */
export function leftAtGoogle(): boolean {
  if (!attemptStartedOn(readOAuthAttempt(), NAME_PAGE)) return false;
  forgetOAuthAttempt();
  return true;
}

function Ways({ returnTo, onClose }: { returnTo: string; onClose: () => void }) {
  const ways = useWaysIn();
  const apple = useAppleSignIn("signup", returnTo);
  /* One recording is what a guest holds here, for the page it comes back to to name (lib/auth.ts `rememberOAuthAttempt`). It begins on this question's own page wherever it is asked, since the results are gone once this tab has left them. */
  const google = useGoogleSignIn("signup", returnTo, withNext(NAME_PAGE, returnTo), 1);
  const busy = apple.pending || google.pending;
  return (
    <div data-look="keep-it" className="px-4" style={{ paddingBottom: "calc(16px + var(--safe-b))" }}>
      <SheetHead onClose={onClose} title={TITLE} />
      <div className="flex flex-col" style={{ gap: 12, marginTop: 14 }}>
        {apple.here ? <AppleButton pending={apple.pending} disabled={google.pending} onPress={() => void apple.start()} describedBy={apple.error ? "keep-apple" : undefined} /> : null}
        {apple.error ? <Wrong id="keep-apple">{apple.error}</Wrong> : null}
        {ways.google ? <GoogleButton pending={google.pending} disabled={apple.pending} onPress={() => void google.start()} describedBy={google.error ? "keep-google" : undefined} /> : null}
        {google.error ? <Wrong id="keep-google">{google.error}</Wrong> : null}
        <KeyLink tone="plain" className="email-key" href={`${authHref("signup", returnTo)}#email`} aria-disabled={busy || undefined} onClick={(e) => { if (busy) e.preventDefault(); }}><span className="way-in"><Envelope /><span>Continue with email</span></span></KeyLink>
      </div>
      <TermsLine className="mt-4" termsHref={legalHref("/terms", "welcome", returnTo)} privacyHref={legalHref("/privacy", "welcome", returnTo)} />
    </div>
  );
}

const Wrong = ({ id, children }: { id: string; children: string }) => <p id={id} role="alert" className="text-bad-ink" style={{ font: "400 16px/22px var(--font-lexend)", marginTop: -4 }}>{children}</p>;
