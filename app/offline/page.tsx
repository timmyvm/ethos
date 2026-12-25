"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { KeyLink } from "@/components/press/Key";
import { PAGE_CLASS } from "@/components/settings/Rows";
import { ErrorState } from "@/components/ui/ErrorState";
import { opensItself } from "@/lib/load";
import { askedFor, needsSignal } from "@/lib/needs-signal";

const useFirst = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * What a page that this phone never kept is, with no signal. The worker keeps this one with
 * the rest of the shell (public/sw.js `offline`) and comes here with what they asked for, so
 * it is the Shop that says it needs a signal, with the tabs under it. It used to be Today,
 * which nobody had pressed.
 *
 * It goes on to the Shop by itself when the signal is back (ErrorState hears it), and at
 * once if there is one as it comes up.
 */
export default function Offline() {
  const router = useRouter();
  const to = useRef("/");
  const [title, setTitle] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  /* asked for before it is gone to, so that with still no signal nothing here goes white */
  const open = useCallback(async () => {
    const there = await fetch(to.current, { cache: "no-store" });
    if (there.status >= 500) throw new Error(String(there.status));
    router.replace(to.current);
    await new Promise(() => {});
  }, [router]);
  useFirst(() => {
    const asked = askedFor(window.location.search);
    /* this page has nothing of its own */
    if (!asked) return router.replace("/");
    to.current = asked;
    setTitle(needsSignal(asked));
    if (!navigator.onLine) return;
    setOpening(true);
    open().catch(() => setOpening(false));
  }, [router, open]);
  return (
    <main className={PAGE_CLASS}>
      {title === null ? null : <ErrorState page title={title} body={opensItself(title)} onRetry={open} trying={opening} />}
    </main>
  );
}
