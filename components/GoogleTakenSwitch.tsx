"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { GOOGLE_PENDING_MS, callbackProblem, readOAuthAttempt, signInWithGoogle } from "@/lib/auth";
import {
  SWITCHED_KEY,
  TAKEN_KEY,
  markGoogleSwitching,
  onBackWithoutFinishing,
  shouldSwitch,
} from "@/lib/google-taken";
import { tabStore } from "@/lib/store";
import { nextFrom } from "@/lib/use-paywall-return";

/* Every page carries this file and almost none of them is ever covered, so what is on the cover comes when it is needed. If it never comes, the ground is over the page all the same. */
const Nothing = () => null;
const Waiting = dynamic(() => import("@/components/auth/Waiting").then((m) => m.Waiting, () => Nothing), { ssr: false });

/**
 * Back from Google with "that Google account already has Ethos" (#414,
 * lib/google-taken.ts): sign in with it instead of landing on the
 * account ask again. A plain screen covers whatever page Supabase sent
 * the person to while the sign-in leaves for Google, and lets go when
 * they come back without finishing.
 */
export function GoogleTakenSwitch() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let taken = tabStore.getItem(TAKEN_KEY) !== null;
    tabStore.removeItem(TAKEN_KEY);
    const switchedAt = tabStore.getItem(SWITCHED_KEY);
    if (!taken) taken = callbackProblem(window.location.href).kind === "taken";
    const attempt = readOAuthAttempt();
    if (!shouldSwitch(taken, attempt, switchedAt)) return;
    tabStore.setItem(SWITCHED_KEY, String(attempt!.at));
    markGoogleSwitching(true);
    setOn(true);
    /* Backed out of Google or a dismissed sheet hands the page, and the
       account gate, back. Not torn down with the effect: the cover stays
       until one of these, or a failed call, lets it go. */
    let stop = () => {};
    const release = () => {
      stop();
      markGoogleSwitching(false);
      setOn(false);
    };
    stop = onBackWithoutFinishing(release, GOOGLE_PENDING_MS);
    /* A sign-in from here on, begun where they tapped Google. Its new
       attempt is a sign-in, so a reload of this return is never switched
       twice. */
    void signInWithGoogle("signin", nextFrom(window.location.search) ?? nextFrom(attempt!.from), attempt!.from)
      .then((r) => {
        if (!r.ok) release();
      })
      .catch(release);
  }, []);
  if (!on) return null;
  /* The callback's own page while it reads a return (app/auth/callback), over whatever this one is: the same words in the same place until they are in. */
  return <div className="fixed inset-0 z-[200] bg-ground"><div className="mx-auto max-w-[var(--app)]"><Waiting title="Signing you in…" line="That Google account already has Ethos." /></div></div>;
}
