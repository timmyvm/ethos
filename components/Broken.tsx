"use client";

import { useEffect, useState } from "react";
import { KeyLink } from "@/components/press/Key";
import { PAGE_CLASS } from "@/components/settings/Rows";
import { ErrorState } from "@/components/ui/ErrorState";
import { codeMissing, tryAgain } from "@/lib/broke";
import { storedAccount } from "@/lib/onboarding";
import { phoneStore } from "@/lib/store";
import { testerBoundary } from "@/lib/tester-signal";

/** The key is down for this long before the screen is drawn again, or nobody sees that it was tried: drawing it is over in a frame. */
const SEEN_MS = 420;

/**
 * A screen that broke (app/error.tsx), or all of them at once (app/global-error.tsx). It is
 * the page of anything that did not load (components/ui/ErrorState.tsx), and he says whose
 * fault it was: his, but where the signal went as the screen was opened. Then nothing broke, its
 * code is only not here, and it says what any page does that needs a signal. Trying again draws
 * the screen again, or opens a fresh one where its code never came (lib/broke.ts), and it does
 * that by itself when the signal is back.
 *
 * The tabs are a way out. Where there are none the quiet words are, until it has broken a
 * second time: then they are for writing to us, with the reference in the letter, so that
 * nobody has to copy a code off a screen.
 */
export function Broken({ error, reset, whole = false }: { error: Error & { digest?: string }; reset: () => void; /** the app itself broke: nothing of it is left to go anywhere, so the way back is a fresh load */ whole?: boolean }) {
  useEffect(() => {
    console.error(error);
    // A tester on consent version 3: what broke, and where (a no-op for
    // everyone else, lib/tester-signal.ts).
    testerBoundary(error, error.digest);
  }, [error]);
  /* a guest in a browser that forgets has only this page to open theirs with */
  const [safe] = useState(() => !phoneStore.forgets() || storedAccount());
  const [noSignal] = useState(() => codeMissing(error) && navigator.onLine === false);
  const [tabs, setTabs] = useState(true);
  useEffect(() => setTabs(!!document.querySelector("nav.tabs")), []);
  const again = async () => {
    await new Promise((seen) => window.setTimeout(seen, SEEN_MS));
    if (tryAgain(error, reset)) await new Promise(() => {});
  };
  return (
    <main className={PAGE_CLASS} data-broken="">
      <ErrorState
        page
        title={noSignal ? "This page didn’t load" : "That one’s on me"}
        body={safe ? "Your recordings are safe." : undefined}
        onRetry={again}
        where={`the error screen${error.digest ? `, reference ${error.digest}` : ""}`}
        /* eslint-disable-next-line @next/next/no-html-link-for-pages -- the app's own way of going somewhere is what broke */
        out={whole ? <a href="/" className="key" data-tone="quiet">Back to Today</a> : tabs ? null : <KeyLink href="/" tone="quiet">Back to Today</KeyLink>}
      />
    </main>
  );
}
