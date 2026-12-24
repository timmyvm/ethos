"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Demos } from "@/components/demos/Demos";
import { Key, KeyLink } from "@/components/press/Key";
import { Line } from "@/components/press/Line";
import { problemMailto } from "@/content/settings-help";
import { codeMissing, tryAgain } from "@/lib/broke";
import { storedAccount } from "@/lib/onboarding";
import { phoneStore } from "@/lib/store";
import { testerBoundary } from "@/lib/tester-signal";

/** where the sentence stops */
const STOPS = 21;

/**
 * A screen that broke (app/error.tsx), or all of them at once
 * (app/global-error.tsx). What happened, where their recordings stand, and one
 * way on; the picture is the sentence it was in the middle of. No apology
 * theatre, and nobody is sad about it. A screen whose code never came
 * (lib/broke.ts) goes back by itself the moment the phone has a signal.
 */
export function Broken({ error, reset, whole = false }: { error: Error & { digest?: string }; reset: () => void; /** the app itself broke: nothing of it is left to go anywhere, so the way back is a fresh load */ whole?: boolean }) {
  const [going, setGoing] = useState(false);
  useEffect(() => {
    console.error(error);
    // A tester on consent version 3: what broke, and where (a no-op for
    // everyone else, lib/tester-signal.ts).
    testerBoundary(error, error.digest);
  }, [error]);
  useEffect(() => {
    if (!codeMissing(error)) return;
    const back = () => setGoing(tryAgain(error, reset));
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [error, reset]);
  /* a guest in a browser that forgets has only this page to open theirs with */
  const [safe] = useState(() => !phoneStore.forgets() || storedAccount());
  const { digest } = error;
  return (
    <main className="whole-page" data-no-tabs={whole ? "" : undefined}>
      <h1 className="large-title">That screen didn’t load</h1>
      <p className="mt-2 text-read text-ink-2"><span className="block">It lost its place mid-sentence.</span>{safe ? <> <span className="block">Your recordings are safe.</span></> : null}</p>
      {/* A person to tell, with what they need (B13): the reference goes in the
          mail's body, so nobody has to copy a code off the screen. */}
      {digest ? <p className="mt-3"><a data-look="error-email" href={problemMailto(`the error screen, reference ${digest}`)} className="text-link">Email us about it</a></p> : null}
      {/* he stands on what was never said */}
      <div className="flex flex-1 flex-col justify-center py-4" style={{ "--tall": "min(92px, 11dvh)" } as CSSProperties} aria-hidden="true">
        <div className="relative z-[1] flex justify-end pr-1" style={{ marginBottom: "calc(var(--tall) / -2 - min(3px, 0.4dvh))" }}><Demos pose="think" size="min(140px, 18dvh)" /></div>
        <Line to={STOPS} height="var(--tall)" />
      </div>
      <Key busy={going} onClick={() => setGoing(tryAgain(error, reset))}>Try again</Key>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the app's own way of going somewhere is what broke */}
      {whole ? <a href="/" className="key mt-2" data-tone="quiet">Back to Today</a> : <KeyLink href="/" tone="quiet" className="mt-2">Back to Today</KeyLink>}
    </main>
  );
}
