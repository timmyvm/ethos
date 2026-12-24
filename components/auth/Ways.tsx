"use client";

import { AppleButton, type AppleWay } from "@/components/AppleButton";
import { GoogleButton } from "@/components/GoogleButton";
import { Key } from "@/components/press/Key";
import { curly } from "@/lib/typeset";

/** What a button's owner says about itself, under it: what went wrong, and what to do. */
export function Wrong({ id, children }: { id: string; children: string }) {
  return <p id={id} role="alert" className="auth-wrong">{curly(children)}</p>;
}

/**
 * The ways in, one under another: Apple's button first wherever it is offered
 * (App Review 4.8), then Google's, each its own company's, then an email. They are
 * the three that somebody who has just recorded is offered in a sheet
 * (components/account/KeepIt.tsx), in the same order and the same words.
 *
 * One that has been pressed holds the other company's down, never the email: a
 * browser that came back from Google without finishing once left the whole page
 * dead (25 Sep, scripts/check-google-return.mjs).
 */
export function Ways({ apple, google, showGoogle, onEmail }: {
  apple: AppleWay;
  google: { pending: boolean; error: string | null; start: () => Promise<void> };
  showGoogle: boolean;
  /** none: the email is on the page already */
  onEmail?: () => void;
}) {
  return (
    <>
      {apple.here ? <AppleButton pending={apple.pending} disabled={google.pending} onPress={() => void apple.start()} describedBy={apple.error ? "apple-error" : undefined} /> : null}
      {apple.error ? <Wrong id="apple-error">{apple.error}</Wrong> : null}
      {showGoogle ? <GoogleButton pending={google.pending} disabled={apple.pending} onPress={() => void google.start()} describedBy={google.error ? "google-error" : undefined} /> : null}
      {google.error ? <Wrong id="google-error">{google.error}</Wrong> : null}
      {onEmail ? <Key tone="plain" className="email-key" onClick={onEmail}><span className="way-in"><Envelope /><span>Continue with email</span></span></Key> : null}
    </>
  );
}

/** beside "Continue with email", here and in the sheet over a first score (components/account/KeepIt.tsx) */
export const Envelope = () => <svg width="21" height="17" viewBox="0 0 21 17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><rect x="1.1" y="1.1" width="18.8" height="14.8" rx="3" /><path d="m2 3 8.5 6.4L19 3" /></svg>;
