"use client";

import { useState } from "react";
import { useAppleSignIn } from "@/components/AppleButton";
import { Ways, WaysLine, waysWrong } from "@/components/auth/Ways";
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
const { title: TITLE, line: LINE } = waysWords("signup", { recordings: 1, score: null });

/**
 * How to sign in, over whatever they were on: the ways in, the same set in the same order as
 * on the pages of signing in (components/auth/Ways.tsx). An email is asked for on its own page
 * (app/signup): its link says it has been chosen (`#email`), so that page asks for it and
 * nothing else.
 */
export function KeepIt({ returnTo, onClose }: { returnTo: string; onClose: () => void }) {
  return <Overlay label={TITLE} onClose={onClose} className="w-full max-w-[var(--app)]"><How returnTo={returnTo} onClose={onClose} /></Overlay>;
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

function How({ returnTo, onClose }: { returnTo: string; onClose: () => void }) {
  const ways = useWaysIn();
  const [going, setGoing] = useState(false);
  const apple = useAppleSignIn("signup", returnTo);
  /* One recording is what a guest holds here, for the page it comes back to to name (lib/auth.ts `rememberOAuthAttempt`). It begins on this question's own page wherever it is asked, since the results are gone once this tab has left them. */
  const google = useGoogleSignIn("signup", returnTo, withNext(NAME_PAGE, returnTo), 1);
  return (
    <div data-look="keep-it" className="px-4" style={{ paddingBottom: "calc(16px + var(--safe-b))" }}>
      <SheetHead onClose={onClose} title={TITLE} />
      <p className="tip mt-1"><WaysLine wrong={waysWrong(apple, google)}>{LINE}</WaysLine></p>
      <div className="mt-3 flex flex-col">
        <Ways apple={apple} google={google} showGoogle={ways.google} email={{ href: `${authHref("signup", returnTo)}#email`, going, onGoing: setGoing }} />
      </div>
      <TermsLine className="mt-4" termsHref={legalHref("/terms", "welcome", returnTo)} privacyHref={legalHref("/privacy", "welcome", returnTo)} />
    </div>
  );
}
