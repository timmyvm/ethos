"use client";

import { useCallback, useEffect, useState } from "react";
import { GOOGLE_PENDING_MS, signInWithGoogle } from "@/lib/auth";
import { onBackWithoutFinishing } from "@/lib/google-taken";

/**
 * The Google button's state, shared by everywhere it stands, so there is one
 * copy of it.
 *
 * A tap holds the button (no double tap mid-redirect), and ANY sign that
 * the person is back on this page without having finished gives it
 * back: the page restored from the back/forward cache (`pageshow` with
 * `persisted`), the tab or app shown again (`visibilitychange`), the
 * window refocused after an OAuth sheet is dismissed (`focus`), the
 * app's sign-in sheet closed (`ethos:sheet-closed`), or, if none of
 * those ever fires, a bounded timeout (lib/google-taken.ts
 * `onBackWithoutFinishing`, the one copy of those signs). Without them a
 * person who backs out of Google comes back to a dead button.
 *
 * `pending` is the Google button's alone. It must never disable the
 * email form beside it.
 */
export function useGoogleSignIn(
  mode: "signup" | "signin",
  /** The page to come back to once signed in (lib/auth.ts `withNext`). */
  next: string | null = null,
  /** Where the attempt began, when not on this page (lib/auth.ts `signInWithGoogle`). */
  from?: string,
  /** The recordings a guest's sign-up holds (lib/auth.ts `signInWithGoogle`). */
  recordings?: number
) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pending) return;
    return onBackWithoutFinishing(() => setPending(false), GOOGLE_PENDING_MS);
  }, [pending]);

  const start = useCallback(async () => {
    setError(null);
    setPending(true);
    const result = await signInWithGoogle(mode, next, from, recordings).catch(() => ({
      ok: false,
      error: undefined,
    }));
    // Success means the browser is leaving for Google; only a failure
    // lands back here with something to say.
    if (!result.ok) {
      setPending(false);
      setError(result.error ?? "Google didn’t answer. Try again.");
    }
  }, [mode, next, from, recordings]);

  return { pending, error, start };
}
