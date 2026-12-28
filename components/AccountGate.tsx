"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { FIRST_RUN, gateNow, introFirst, readAccountState } from "@/lib/account-gate";
import { googleSwitching } from "@/lib/google-taken";
import { firstRun } from "@/lib/onboarding";

/**
 * Who may be on this screen without an account (lib/account-gate.ts): a fresh
 * device goes through the first run, somebody part way through it goes on with
 * it, and somebody who has made their first recording is asked to put their name
 * on it before the next. Each comes back to the screen they asked for.
 *
 * An account's check costs no network call, and a session that cannot be read
 * sends nobody anywhere. Nor does it ever take anybody away from a microphone that
 * is open: an answer that came late put the name page over a recorder somebody was
 * talking to.
 */
export function AccountGate() {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    let live = true;
    const here = `${window.location.pathname}${window.location.search}`;
    const fresh = firstRun();
    // Decided before the page's own reads mint a session (as Today does).
    if (introFirst(window.location.pathname, fresh)) {
      /* Out of another app's browser and into their own, from the recorder itself: what they picked comes with them (lib/walk-carry.ts). */
      const walk = new URLSearchParams(window.location.search).get("walk");
      router.replace(walk ? `${FIRST_RUN}?walk=${encodeURIComponent(walk)}` : FIRST_RUN);
      return;
    }
    void readAccountState().then(async (state) => {
      // Leaving for Google to sign in with an account that exists (#414).
      if (!live || !state || googleSwitching()) return;
      const to = await gateNow(state, here, fresh, () => import("@/lib/client-data"));
      if (live && to && !document.querySelector("[data-live]")) router.replace(to);
    });
    return () => {
      live = false;
    };
  }, [path, router]);
  return null;
}
