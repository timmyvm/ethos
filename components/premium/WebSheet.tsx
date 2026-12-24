"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PaywallProps } from "@/components/Paywall";
import { checkoutHere, codeHere, portalHere } from "@/lib/app-money";
import { useAttempts } from "@/lib/attempt";
import { currentPath, openPortal, startCheckout } from "@/lib/billing-client";
import { haptic } from "@/lib/haptics";
import { forgetProfile } from "@/lib/held";
import { isNativeApp } from "@/lib/native";
import { webGives } from "@/lib/paywall-gives";
import { PAYWALL_COPY, heldPlan, planView, type PlanView } from "@/lib/plan-view";
import { withPortalReturn } from "@/lib/plan-return";
import { videoOffered } from "@/lib/pose-client";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { withPaywall } from "@/lib/use-paywall-return";
import { readBilling } from "@/lib/use-plan";
import { WebPages, type Phase } from "./WebPages";

/**
 * The Premium sheet on the web. It only ever appears after progress somebody can
 * see, or when they press something that is Premium's: never at the door and never
 * as a quiz.
 *
 * One plan, billed by Stripe: A$12.99 in month 1 and a dollar less every month they
 * stay, to A$6.99 from month 7 (lib/pricing.ts). The line says it before a sentence
 * does: press a month and the number rolls to it.
 *
 * Checkout opens only when NEXT_PUBLIC_CHECKOUT_OPEN is "1". Until then the key
 * opens the invite code. Once it is on, the key goes to Stripe (or, for an account
 * already on a plan, to its card and receipts: never a second plan), somebody with
 * no account is asked for one first through doors that bring them back to this sheet
 * (lib/use-paywall-return.ts), and the code is the second way in.
 *
 * This half reads, asks and pays; what it says, and in what order, is WebPages.tsx.
 *
 * None of this is ever drawn inside the iPhone app, whatever the switch says: there
 * the App Store sells Premium or nothing does (3.1.1; components/Paywall.tsx).
 */
const CHECKOUT_OPEN = process.env.NEXT_PUBLIC_CHECKOUT_OPEN === "1";

/** A code typed and not yet sent outlives the sheet (#445): a sheet goes down under a stray swipe. Memory only: a reload starts clean. */
let keptCode = "";

export function WebSheet({ headline, taste, first, onClose, onUnlocked, returnTo }: PaywallProps) {
  /* Dates are this device's, read once as the sheet opens: it is only ever drawn after a tap. */
  const [today] = useState(() => new Date());
  const checkout = checkoutHere(false, CHECKOUT_OPEN);
  const [gives] = useState(() => webGives(videoOffered(false), first));
  const [month, setMonth] = useState(1);
  const [phase, setPhase] = useState<Phase>("ready");
  const [error, setError] = useState<string | null>(null);
  const [code, setCodeState] = useState(() => keptCode);
  const setCode = (next: string) => {
    keptCode = next;
    setCodeState(next);
  };
  const [redeeming, setRedeeming] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  /* Where the account's doors and Checkout's back arrow bring them: this page, with the sheet open again. */
  const [here] = useState(() => withPaywall(returnTo ?? currentPath()));
  /* A request that is out, abandoned by every way off it: Not now, Escape, the dim, the code, the sheet going. What it answers after that never sends the browser anywhere. */
  const attempts = useAttempts();

  /* An account whose plan is held (unpaid, or a first payment pending) is offered its card, never "Start at A$12.99": Checkout would only answer it with the portal. Read once, and it changes the key only while nothing has been pressed. */
  const [held, setHeld] = useState<PlanView | null>(null);
  const [opening, setOpening] = useState(false);
  const phaseNow = useRef(phase);
  phaseNow.current = phase;
  useEffect(() => {
    if (!checkout) return;
    let live = true;
    readBilling()
      .then((row) => {
        if (!live || phaseNow.current !== "ready") return;
        const v = planView(null, row, today);
        setHeld(heldPlan(v) ? v : null);
      })
      .catch(() => {
        // Unread, Start stays; Checkout still never sells a second plan.
      });
    return () => {
      live = false;
    };
  }, [today, checkout]);

  /* Back from Stripe through the browser's own cache, the page is as it was left: a key still busy for nobody. Give it back (#307). */
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setPhase((p) => (p === "busy" ? "ready" : p));
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  /* It worked: said, felt, and then the page behind reads again, once, by whichever way they leave. */
  const moved = useRef(false);
  const inNow = useRef(false);
  inNow.current = unlocked;
  const moveOn = useCallback(() => {
    if (moved.current) return;
    moved.current = true;
    if (onUnlocked) onUnlocked();
    else window.location.reload();
  }, [onUnlocked]);
  const close = useCallback(() => (inNow.current ? moveOn() : onClose()), [onClose, moveOn]);

  /** Put away, by any way out, and the page it was put away over. */
  const gone = useRef(false);
  const [over] = useState(() => window.location.pathname);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  function openCode() {
    attempts.abandon();
    setPhase("code");
    setError(null);
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }

  async function start() {
    /* Asked again at the press: the app never reaches Stripe or the code, whatever drew the key. */
    const inApp = isNativeApp();
    if (!checkoutHere(inApp, CHECKOUT_OPEN)) {
      if (codeHere(inApp)) openCode();
      return;
    }
    if (phase === "busy") return;
    const id = attempts.start();
    setPhase("busy");
    setError(null);
    const out = await startCheckout({ returnTo: here });
    if (!attempts.live(id)) return;
    if (out.ok && out.kind === "checkout") {
      /* busy until the browser has left */
      window.location.assign(out.url);
      return;
    }
    if (out.ok) {
      /* Already on a plan: its card and receipts, said before the browser leaves for them. The portal comes back to You flagged, so the plan is asked for once as Stripe now has it. */
      setOpening(true);
      const portal = await openPortal({ returnTo: withPortalReturn("/you") });
      if (!attempts.live(id)) return;
      if (portal.ok) {
        window.location.assign(portal.url);
        return;
      }
      setOpening(false);
      setError(portal.error);
      setPhase("error");
      return;
    }
    if (out.needsAccount || out.status === 401) {
      setPhase("needsAccount");
      return;
    }
    setError(out.error);
    setPhase("error");
  }

  /** A held plan's key: straight to its card and receipts. */
  async function openCard() {
    if (phase === "busy" || !portalHere(isNativeApp())) return;
    const id = attempts.start();
    setPhase("busy");
    setError(null);
    const portal = await openPortal({ returnTo: withPortalReturn("/you") });
    if (!attempts.live(id)) return;
    if (portal.ok) {
      window.location.assign(portal.url);
      return;
    }
    setError(portal.error);
    setPhase("error");
  }

  async function redeem() {
    if (!code.trim() || redeeming || !codeHere(isNativeApp())) return;
    setRedeeming(true);
    setCodeError(null);
    try {
      const db = supabaseBrowser();
      const token = db ? (await db.auth.getSession()).data.session?.access_token : null;
      if (!token) {
        setCodeError(PAYWALL_COPY.codeFirst);
        return;
      }
      const res = await fetch("/api/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ code: code.trim() }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !body?.ok) {
        setCodeError(body?.error ?? PAYWALL_COPY.codeFailed);
        return;
      }
      keptCode = "";
      field.current?.blur();
      forgetProfile();
      if (!gone.current) {
        haptic("purchaseDone");
        setUnlocked(true);
        return;
      }
      /* It worked with nobody looking: the page it was over reads again, or it would go on selling what they have. Not one they have left, nor one in the middle of something, which a reload would lose: those read it next. */
      if (!onUnlocked && window.location.pathname === over) moveOn();
    } catch {
      setCodeError("The server didn’t answer. Try again.");
    } finally {
      setRedeeming(false);
    }
  }

  return (
    <WebPages
      {...{ headline, taste, today, checkout, gives, month, phase, opening, error, held, code, redeeming, codeError, unlocked, here, field }}
      onClose={close}
      onLeave={() => {
        gone.current = true;
        attempts.abandon();
      }}
      onDone={moveOn}
      onMonth={setMonth}
      onCode={setCode}
      openCode={openCode}
      start={() => void start()}
      openCard={() => void openCard()}
      redeem={() => void redeem()}
    />
  );
}
