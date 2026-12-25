"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAttempts } from "@/lib/attempt";
import { cancelPlan, currentPath, openPortal, resumePlan, syncPlan } from "@/lib/billing-client";
import type { BillingRow } from "@/lib/client-data";
import { isNativeApp } from "@/lib/native";
import { manageSubscriptions, storeAvailable } from "@/lib/native-store";
import { APPLE_SUBSCRIPTIONS_URL } from "@/lib/plan-view";
import { withPortalReturn } from "@/lib/plan-return";

/** A billing route's answer: the plan as the server now has it, and the account's Premium. */
export type OnPlan = (billing: BillingRow | null, premium: boolean) => void;
export type PlanBusy = "resume" | "card" | "row" | "apple" | null;

export interface PlanActs {
  busy: PlanBusy;
  /** Asking whether it has gone through by now, where nothing here can mend it. */
  looks: Looks;
  /** What went wrong with the last of them, in one sentence. */
  wrong: string | null;
  /** Answers as a `Confirm` wants to hear it: null when it is done, or why it is not. */
  cancel: () => Promise<string | null>;
  resume: () => void;
  portal: (from: "card" | "row") => void;
  manageApple: () => void;
  /** The way to Stripe is abandoned: its answer then sends the browser nowhere. */
  leave: () => void;
}

/** A press this short that found nothing new would look like one nobody heard. */
const SEEN_MS = 400;
export interface Looks {
  /** The key is down with its three dots. */
  busy: boolean;
  /** How often it has been looked at and was as it was: each time he shakes his head (components/ui/StandsOn.tsx `no`). */
  no: number;
  look: () => void;
}
/** "Look again": what is on its way is asked for, and is seen to have been. */
export function useLooks(ask: () => Promise<unknown>): Looks {
  const [busy, setBusy] = useState(false);
  const [no, setNo] = useState(0);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);
  async function look() {
    if (busy) return;
    setBusy(true);
    await Promise.all([ask().catch(() => {}), new Promise((r) => setTimeout(r, SEEN_MS))]);
    if (!live.current) return;
    setBusy(false);
    setNo((n) => n + 1);
  }
  return { busy, no, look: () => void look() };
}

/**
 * What can be done about a plan, for the page in Settings and the sheet on You: cancel
 * it, keep it after all, and the two pages outside where its card (Stripe's) or all of it
 * (Apple's) is kept. Every answer goes out through `onPlan`, so whatever shows the plan
 * changes, and that is how it is said: it says "Cancelled" because it is. A plan that
 * changed under us (a 409) is never a dead end: Stripe is asked for it, and what it now is
 * is shown.
 */
export function usePlanActs(onPlan: OnPlan): PlanActs {
  const attempts = useAttempts();
  const [busy, setBusy] = useState<PlanBusy>(null);
  const [wrong, setWrong] = useState<string | null>(null);

  /* Back from Stripe through the browser's own cache, the page is as it was left: give its keys back. */
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setBusy(null);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  /** The plan moved under us: ask Stripe, and show what it is now. */
  async function resync(sentence: string): Promise<string | null> {
    const s = await syncPlan();
    if (!s.ok) return sentence;
    onPlan(s.billing, s.premium);
    return null;
  }

  async function cancel(): Promise<string | null> {
    setWrong(null);
    const r = await cancelPlan();
    if (r.ok) {
      onPlan(r.billing, r.premium);
      return null;
    }
    return r.status === 409 ? resync(r.error) : r.error;
  }

  async function resume() {
    if (busy) return;
    setBusy("resume");
    setWrong(null);
    const r = await resumePlan();
    if (r.ok) onPlan(r.billing, r.premium);
    else setWrong(r.status === 409 ? await resync(r.error) : r.error);
    setBusy(null);
  }

  async function portal(from: "card" | "row") {
    if (busy) return;
    const id = attempts.start();
    setBusy(from);
    setWrong(null);
    const r = await openPortal({ returnTo: withPortalReturn(currentPath()) });
    /* put away while it was out: stay on this page */
    if (!attempts.live(id)) return;
    if (r.ok) return window.location.assign(r.url); /* busy until the browser has left */
    setWrong(r.error);
    setBusy(null);
  }

  /** Apple's subscriptions: its own sheet over the app, or its page from a browser or a build with no store. */
  async function manageApple() {
    if (busy) return;
    const page = () => window.open(APPLE_SUBSCRIPTIONS_URL, "_blank", "noopener,noreferrer");
    if (!isNativeApp() || !storeAvailable()) return void page();
    setBusy("apple");
    setWrong(null);
    const r = await manageSubscriptions();
    setBusy(null);
    if (r.status !== "shown") page();
  }

  /** Stripe's word on it now, so a card put right on the web a moment ago is seen here. */
  const looks = useLooks(async () => {
    setWrong(null);
    const r = await syncPlan();
    if (r.ok) onPlan(r.billing, r.premium);
    else setWrong(r.error);
  });

  const leave = useCallback(() => attempts.abandon(), [attempts]);
  return { busy, looks, wrong, cancel, resume: () => void resume(), portal: (from) => void portal(from), manageApple: () => void manageApple(), leave };
}
