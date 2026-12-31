"use client";

import { AppleButton, type AppleWay } from "@/components/AppleButton";
import { GoogleButton } from "@/components/GoogleButton";
import { Way } from "@/components/auth/Way";
import { ONE_LINE, inOneLine } from "@/lib/auth-words";
import { curly } from "@/lib/typeset";

/** Google's state, as `useGoogleSignIn` keeps it (lib/use-oauth-return.ts). */
interface GoogleWay { pending: boolean; error: string | null; start: () => Promise<void> }

/** Why the last one that was pressed did not work, or null: for the line under the title (`WaysLine`). */
export const waysWrong = (...ways: readonly { error: string | null }[]): string | null => ways.find((w) => w.error)?.error ?? null;

/**
 * The ways in, one under another, 12 apart: Apple first wherever it is offered (App Review
 * 4.8), then Google, then an email. They are one set (components/auth/Way.tsx) and in one
 * order wherever an account is asked for: signing in, signing up, and the sheet over a first
 * recording (components/account/KeepIt.tsx).
 *
 * One of them pressed, the others are down until it has answered. An answer that never comes
 * is not waited for: a browser that came back from Google without finishing once left the whole
 * page dead (25 Sep, scripts/check-google-return.mjs), and each of them gives itself back.
 */
export function Ways({ apple, google, showGoogle, email = null, first = "apple", waiting = false }: {
  apple: AppleWay;
  google: GoogleWay;
  showGoogle: boolean;
  /** on the page about one Google account, that account's own way in comes first */
  first?: "apple" | "google";
  /** the page does not know yet who this is: all of them are in their places, down */
  waiting?: boolean;
  /** an address, on this page or on its own; null where it is asked for already */
  email?: { press: () => void } | { href: string; going: boolean; onGoing: (going: boolean) => void } | null;
}) {
  const going = email !== null && "href" in email && email.going;
  const theirs = [
    apple.here ? <AppleButton key="apple" pending={apple.pending} off={waiting || google.pending || going} onPress={() => void apple.start()} /> : null,
    showGoogle ? <GoogleButton key="google" pending={google.pending} off={waiting || apple.pending || going} onPress={() => void google.start()} /> : null,
  ];
  return (
    <>
      {first === "google" ? theirs.reverse() : theirs}
      {email === null ? null
        : "href" in email ? <Way data-way="email" mark={<Envelope />} href={email.href} pending={going} onGoing={email.onGoing} off={waiting || apple.pending || google.pending}>Continue with email</Way>
        : <Way data-way="email" mark={<Envelope />} onPress={email.press} off={waiting || apple.pending || google.pending}>Continue with email</Way>}
    </>
  );
}

/**
 * The grey line under the title of a page or a sheet with the ways in on it, or, in that very
 * place and in red, why the last one that was pressed did not work. The room for it is there
 * from the start, so when one is refused nothing on the page moves. (An account's page on a phone
 * keeps none: the booth under the words gives it up as it is needed, app/look/front.css.)
 */
export function WaysLine({ children, wrong }: { children: string; wrong: string | null }) {
  return (
    <span className="ways-line">
      <span aria-hidden="true">{ONE_LINE}</span>
      <span data-off={wrong ? "" : undefined}>{children}</span>
      <span role="alert" className="text-bad-ink">{wrong ? curly(inOneLine(wrong)) : null}</span>
    </span>
  );
}

const Envelope = () => <svg width="20" height="16" viewBox="0 0 21 17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round"><rect x="1.1" y="1.1" width="18.8" height="14.8" rx="3" /><path d="m2 3 8.5 6.4L19 3" /></svg>;
