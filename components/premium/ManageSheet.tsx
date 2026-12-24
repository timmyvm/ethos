"use client";

import { useEffect, useState } from "react";
import { ladderHere } from "@/lib/app-money";
import { useAttempts } from "@/lib/attempt";
import { cancelPlan, currentPath, openPortal, resumePlan, syncPlan } from "@/lib/billing-client";
import type { BillingRow } from "@/lib/client-data";
import { isNativeApp } from "@/lib/native";
import { manageSubscriptions, storeAvailable } from "@/lib/native-store";
import { APPLE_SUBSCRIPTIONS_URL, appCancelledStatus, cancelledStatus, hasPlan, planView, resumedStatus, type PlanView } from "@/lib/plan-view";
import { withPortalReturn } from "@/lib/plan-return";
import { useNativeApp } from "@/lib/use-native";
import { PlanPages, type PlanBusy } from "./PlanPages";

/**
 * Your plan, opened from You and from Settings: where it stands in a line, the price
 * line with the months you have paid, and what can be done about it.
 *
 * Cancelling is one row, in plain sight, and it asks once: the sheet turns to "Cancel
 * your plan?" with Keep and Cancel as two whole keys, so it is two presses to leave
 * as it was two to come. What it came to takes the same place ("Cancelled", and what
 * happens now). A plan that changed under us (a 409) is never a dead end: Stripe is
 * asked for it, and the sheet says what it now is.
 *
 * Every answer goes out through `onPlan`, so what is behind the sheet changes too.
 * This half asks Stripe and Apple; what it says, and in what order, is PlanPages.tsx.
 */
export function ManageSheet({ view, today, onClose, onPlan }: {
  view: PlanView;
  today: Date;
  onClose: () => void;
  /** A billing route's answer: the plan as the server now has it, and the account's Premium. */
  onPlan: (billing: BillingRow | null, premium: boolean) => void;
}) {
  /* The way to Stripe, abandoned the moment the sheet starts to leave: its answer then sends the browser nowhere. */
  const attempts = useAttempts();
  const native = useNativeApp();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState<PlanBusy>(null);
  const [error, setError] = useState<string | null>(null);
  const [came, setCame] = useState<string | null>(null);

  /* Back from Stripe through the browser's own cache, the sheet is as it was left: give its rows back. */
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setBusy(null);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  function settle(row: BillingRow | null, premium: boolean, sentence: string | null) {
    onPlan(row, premium);
    setAsking(false);
    setBusy(null);
    setCame(sentence);
  }
  function stop(sentence: string) {
    setError(sentence);
    setBusy(null);
  }
  /** The plan moved under us: ask Stripe, and say the server's sentence, unless it has ended, which the sheet then says itself. */
  async function resync(sentence: string) {
    const s = await syncPlan();
    if (!s.ok) return stop(sentence);
    settle(s.billing, s.premium, hasPlan(planView(null, s.billing, today)) ? sentence : null);
  }
  async function cancel() {
    if (busy) return;
    setBusy("cancel");
    setError(null);
    const r = await cancelPlan();
    if (r.ok) {
      const after = planView(null, r.billing, today);
      settle(r.billing, r.premium, ladderHere(native) ? cancelledStatus(after, today) : appCancelledStatus(after, today));
    } else if (r.status === 409) await resync(r.error);
    else stop(r.error);
  }
  async function resume() {
    if (busy) return;
    setBusy("resume");
    setError(null);
    const r = await resumePlan();
    if (r.ok) settle(r.billing, r.premium, resumedStatus(planView(null, r.billing, today), today));
    else if (r.status === 409) await resync(r.error);
    else stop(r.error);
  }
  async function portal(from: "card" | "row") {
    if (busy) return;
    const id = attempts.start();
    setBusy(from);
    setError(null);
    const r = await openPortal({ returnTo: withPortalReturn(currentPath()) });
    /* closed while it was out: stay on this page */
    if (!attempts.live(id)) return;
    if (r.ok) window.location.assign(r.url); /* busy until the browser has left */
    else stop(r.error);
  }
  /** Apple's subscriptions: its own sheet over the app, or its page from a browser or a build with no store. */
  async function manageApple() {
    if (busy) return;
    const page = () => window.open(APPLE_SUBSCRIPTIONS_URL, "_blank", "noopener,noreferrer");
    if (!isNativeApp() || !storeAvailable()) {
      page();
      return;
    }
    setBusy("apple");
    setError(null);
    const r = await manageSubscriptions();
    setBusy(null);
    if (r.status !== "shown") page();
  }

  return (
    <PlanPages
      {...{ view, today, native, asking, busy, error, came, onClose }}
      onLeave={attempts.abandon}
      /* Backing out of the question takes the failure with it: it was about something nobody is doing any more. */
      ask={(yes) => { setError(null); setAsking(yes); }}
      cancel={() => void cancel()}
      resume={() => void resume()}
      portal={(from) => void portal(from)}
      manageApple={() => void manageApple()}
    />
  );
}
