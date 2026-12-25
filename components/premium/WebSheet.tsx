"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PaywallProps } from "@/components/Paywall";
import { checkoutHere, portalHere } from "@/lib/app-money";
import { useAttempts } from "@/lib/attempt";
import { currentPath, openPortal, startCheckout } from "@/lib/billing-client";
import { heldBilling } from "@/lib/client-data";
import { forgetProfile } from "@/lib/held";
import { isNativeApp } from "@/lib/native";
import { webGives } from "@/lib/paywall-gives";
import { heldPlan, planView, type PlanView } from "@/lib/plan-view";
import { withPortalReturn } from "@/lib/plan-return";
import { videoOffered } from "@/lib/pose-client";
import { withPaywall } from "@/lib/use-paywall-return";
import { readBilling } from "@/lib/use-plan";
import { useCode } from "./Code";
import { WebPages, type Phase } from "./WebPages";

/**
 * The Premium sheet on the web, where Checkout is open (components/LazyPaywall.tsx draws
 * none while it is shut). It only ever appears when somebody presses something that is
 * Premium's: never at the door, never by itself and never as a quiz.
 *
 * One plan, billed by Stripe: A$12.99 in month 1 and a dollar less every month they
 * stay, to A$6.99 from month 7 (lib/pricing.ts). The staircase says it before a sentence
 * does: press a month and the number rolls to it.
 *
 * The key goes to Stripe (or, for an account already on a plan, to its card and
 * receipts: never a second plan), and somebody with no account is asked for one first
 * through doors that bring them back to this sheet (lib/use-paywall-return.ts). An
 * account whose plan is waiting for its card, or whose first payment is still with the
 * bank, is told that and is sold nothing.
 *
 * This half reads, asks and pays; what it says, and in what order, is WebPages.tsx.
 *
 * None of this is ever drawn inside the iPhone app, whatever the switch says: there
 * the App Store sells Premium or nothing does (3.1.1; components/Paywall.tsx).
 */
const CHECKOUT_OPEN = process.env.NEXT_PUBLIC_CHECKOUT_OPEN === "1";

/** How often a first payment the bank still has is looked for while the sheet is up. */
const LOOK_MS = 5000;

export function WebSheet({ headline, taste, first, go, onClose, onIn, onUnlocked, returnTo }: PaywallProps) {
  const router = useRouter();
  /* Dates are this device's, read once as the sheet opens: it is only ever drawn after a tap. */
  const [today] = useState(() => new Date());
  const [gives] = useState(() => webGives(videoOffered(false), first));
  const [month, setMonth] = useState(1);
  const [phase, setPhase] = useState<Phase>("ready");
  const [error, setError] = useState<string | null>(null);
  const code = useCode(onUnlocked, onIn);
  /** The bank said yes while the sheet was up. */
  const [paid, setPaid] = useState(false);
  /* Where the account's doors and Checkout's back arrow bring them: this page, with the sheet open again. */
  const [here] = useState(() => withPaywall(returnTo ?? currentPath()));
  /* A request that is out, abandoned by every way off it: Not now, Escape, the dim, the code, the sheet going. What it answers after that never sends the browser anywhere. */
  const attempts = useAttempts();

  /* What this visit has read of their plan is there in the first frame, and the rest is read once. It changes the sheet only while nothing has been pressed. */
  const [held, setHeld] = useState<PlanView | null>(() => {
    const row = heldBilling();
    const v = row ? planView(null, row, today) : null;
    return v && heldPlan(v) ? v : null;
  });
  const [opening, setOpening] = useState(false);
  const phaseNow = useRef(phase);
  phaseNow.current = phase;
  const look = useCallback(async (whatever = false) => {
    const row = await readBilling().catch(() => undefined); // unread, Start stays; Checkout still never sells a second plan
    if (row === undefined || (!whatever && phaseNow.current !== "ready")) return;
    const v = planView(null, row, today);
    setHeld((was) => {
      if (was && v.live && !heldPlan(v)) {
        forgetProfile();
        setPaid(true);
      }
      return heldPlan(v) ? v : null;
    });
  }, [today]);
  useEffect(() => {
    if (paid) onIn?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paid]);
  useEffect(() => {
    let live = true;
    const first = window.setTimeout(() => { if (live) void look(); }, 0);
    return () => { live = false; window.clearTimeout(first); };
  }, [look]);
  /* The bank answers in its own time, and the sheet says so by itself. */
  const pending = held?.kind === "incomplete";
  useEffect(() => {
    if (!pending) return;
    const id = window.setInterval(() => void look(true), LOOK_MS);
    return () => window.clearInterval(id);
  }, [pending, look]);

  /* Back from Stripe through the browser's own cache, the page is as it was left: a key still busy for nobody. Give it back (#307). */
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setPhase((p) => (p === "busy" ? "ready" : p));
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const taken = code.taken || paid;
  const inNow = useRef(false);
  inNow.current = taken;
  const { moveOn } = code;
  const close = useCallback(() => (inNow.current ? moveOn() : onClose()), [onClose, moveOn]);

  async function start() {
    /* Asked again at the press: the app never reaches Stripe, whatever drew the key. */
    if (!checkoutHere(isNativeApp(), CHECKOUT_OPEN) || phase === "busy") return;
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

  /** A held plan's key: straight to its card. */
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

  return (
    <WebPages
      {...{ headline, taste, go, today, gives, month, phase, opening, error, held, taken, code, here }}
      onClose={close}
      onLeave={() => {
        code.leave();
        attempts.abandon();
      }}
      onDone={moveOn}
      onGo={(href) => { onClose(); router.push(href); }}
      onMonth={setMonth}
      onCode={(open) => {
        attempts.abandon();
        setError(null);
        setPhase(open ? "code" : "ready");
      }}
      start={() => void start()}
      openCard={() => void openCard()}
    />
  );
}
