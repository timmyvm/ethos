"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Chevron } from "@/components/press/icons";
import { CheckoutReturn } from "@/components/premium/Moments";
import { PlanCard, PlanCardSkeleton } from "@/components/premium/PlanCard";
import { LinkRow } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { CHECKOUT_COPY, CODE_EXPLORE, CODE_LINE, hasPlan } from "@/lib/plan-view";
import { prefersReducedMotion } from "@/lib/prefs";
import type { Plan, useStripeReturn, useStripeReturns } from "@/lib/use-plan";

/**
 * The plan's row, the last on the page. Somebody with a plan has its own row
 * (components/premium/PlanCard.tsx), somebody with a code has the words for it and
 * what it gives, and everybody else has the way to the plans. While it is not known
 * the row has a bar where that goes, and opens Settings' own page for it: never "See
 * Premium" over a plan there is, and never a price of nothing.
 *
 * Back from paying on the web, this is the news, and it is at the foot of the page:
 * the page is brought to it, and kept on it while what is above it lands, until they
 * move the page themselves. The live region says each step of that once.
 */
export function PlanPlace({ plan, arrival, rereading, from, managing, said, onRetry, onManage, onExplore, onPremium }: {
  plan: Plan;
  /** the page has already said that nothing came, and its Try again reads this too, so the row says nothing more */
  said: boolean;
  /** which return from Stripe this visit is */
  from: ReturnType<typeof useStripeReturn>;
  managing: boolean;
  onRetry: () => void;
  onManage: () => void;
  onExplore: () => void;
  onPremium: () => void;
} & ReturnType<typeof useStripeReturns>) {
  const place = useRef<HTMLDivElement>(null);
  const switching = arrival === "switching" || (arrival === "slow" && rereading);
  const waits = switching || (arrival !== "on" && !plan.failed && (plan.view.kind === "unknown" || !plan.today));

  /** they have moved the page themselves since they came back */
  const theirs = useRef(false);
  useEffect(() => {
    const el = place.current;
    if (from !== "checkout" || !el) return;
    const go = () => el.scrollIntoView({ block: arrival === "switching" ? "center" : "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    const frame = requestAnimationFrame(go);
    const page = el.closest("main");
    if (theirs.current || !page || typeof ResizeObserver === "undefined") return () => cancelAnimationFrame(frame);
    const mine = () => { theirs.current = true; };
    /* whatever the news is: a payment that is slow to show is said before the numbers over it have landed */
    const watch = new ResizeObserver(() => { if (!theirs.current) go(); });
    watch.observe(page);
    const passive = { passive: true } as const;
    window.addEventListener("wheel", mine, passive);
    window.addEventListener("touchstart", mine, passive);
    window.addEventListener("keydown", mine);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("wheel", mine);
      window.removeEventListener("touchstart", mine);
      window.removeEventListener("keydown", mine);
    };
  }, [from, arrival]);

  /* The plan's sheet closed over a row that is gone (it had ended): the focus it gave back had nowhere to land, so it goes to what has the plan's place now. Run after the commit that takes the sheet away, whose own cleanup gives focus back first. */
  const was = useRef(false);
  useEffect(() => {
    if (managing) return void (was.current = true);
    if (!was.current) return;
    was.current = false;
    const on = document.activeElement;
    if (on && on !== document.body && on.isConnected) return;
    (place.current?.querySelector<HTMLElement>("button, a[href]") ?? place.current)?.focus({ preventScroll: true });
  }, [managing]);

  const row = (): ReactNode => {
    if (switching) return <PlanCardSkeleton status={arrival === "switching" ? CHECKOUT_COPY.switching : CHECKOUT_COPY.slow} />;
    if (arrival === "on" && plan.today && hasPlan(plan.view)) return <CheckoutReturn view={plan.view} today={plan.today} />;
    const late = arrival === "slow" ? <p aria-hidden="true" className="py-2 text-caption text-pretty text-ink-2">{CHECKOUT_COPY.slow}</p> : null;
    if (plan.failed && !said) return <>{late}<ErrorLine className="py-4" onRetry={onRetry}>Your plan didn’t load.</ErrorLine></>;
    if (plan.failed || plan.view.kind === "unknown" || !plan.today) return <>{late}<LinkRow href="/settings/plan" label="Plan" value={plan.failed ? undefined : null} /></>;
    if (hasPlan(plan.view)) return <>{late}<PlanCard view={plan.view} today={plan.today} onOpen={onManage} /></>;
    if (plan.view.kind === "code") return <>{late}<Row look="premium-explore" label={CODE_LINE} value={CODE_EXPLORE} onOpen={onExplore} /></>;
    /* Not under "Your payment went through": the way to the plans would be selling one to somebody who has just paid. */
    return late ?? <Row look="premium-door" label="Plan" value="See Premium" onOpen={onPremium} />;
  };
  return (
    <div ref={place} tabIndex={-1} data-look="plan-slot" aria-busy={waits || undefined} className="scroll-mt-24 scroll-mb-28 outline-none!">
      <p role="status" className="sr-only">{arrival ? CHECKOUT_COPY[arrival] : ""}</p>
      {row()}
    </div>
  );
}

/** A row that opens a sheet about the plan. */
const Row = ({ look, label, value, onOpen }: { look: string; label: string; value: string; onOpen: () => void }) => (
  <button type="button" data-look={look} aria-haspopup="dialog" onClick={onOpen} className="go-row">
    <span className="go-words"><span>{label}</span><span className="aside you-paid">{value}</span></span>
    <Chevron className="flex-none" />
  </button>
);
