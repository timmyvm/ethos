"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Paywall } from "@/components/LazyPaywall";
import { PlanBody, askCancel, mends } from "@/components/premium/PlanBody";
import { useLooks, usePlanActs } from "@/components/premium/plan-acts";
import { Restore } from "@/components/premium/Restore";
import { Key, KeyLink } from "@/components/press/Key";
import { PAGE_CLASS } from "@/components/settings/Rows";
import { Confirm, type ConfirmProps } from "@/components/ui/Confirm";
import { ErrorState, useStuck } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { StandsOn } from "@/components/ui/StandsOn";
import { carriesStore, onSaleHere, premiumOffered } from "@/lib/app-money";
import { fetchProfile, heldProfile } from "@/lib/client-data";
import { forgetProfile } from "@/lib/held";
import { isNativeApp } from "@/lib/native";
import { restorePlan } from "@/lib/native-store";
import { restoreSays } from "@/lib/paywall-v2-copy";
import { keepPlanHint, readPlanHint } from "@/lib/plan-hint";
import { CODE_LINE, FREE_PLAN_HREF, PLAN_PAGE, onFree, planSays, wholeDates } from "@/lib/plan-view";
import { useNativeApp } from "@/lib/use-native";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { usePlan, useStripeReturn, useStripeReturns, type ProfileRead } from "@/lib/use-plan";

const BACK = { href: "/settings", label: "Settings" };

/**
 * Plan: the page of somebody who has one. It is the plan itself: its price on its staircase,
 * its card, and cancelling (components/premium/PlanBody.tsx); and where a card was declined or
 * a payment is still with the bank, that is the page. Premium from a code says what Timothy
 * wrote for it.
 *
 * Somebody on the free plan has no page: what that gives is three facts on a sheet over
 * Settings, and this address goes there (components/premium/PlanLink.tsx). It is still where
 * the doors of an account and Checkout's back arrow bring them, with the Premium sheet open.
 *
 * Restore purchases is here only inside the app, on a build that carries the App Store's
 * purchase (lib/app-money.ts `carriesStore`): on the web Stripe and the account hold the
 * plan on every device. It asks Apple (which may ask for the Apple Account's password),
 * sends what Apple holds to the server, says what came of it under its own name, and reads
 * the plan again (design.md A10; between two guest accounts the plan moves to this one, C15).
 */
export default function PlanPage() {
  const native = useNativeApp();
  const router = useRouter();
  const [profileRead, setProfileRead] = useState<ProfileRead>("loading");
  const plan = usePlan(profileRead);
  const from = useStripeReturn();
  useStripeReturns(from === "portal" ? "portal" : null, plan);
  const [selling, setSelling] = useState(false);
  /** The Premium sheet has been up here: whoever puts it away has no wish for another one. */
  const sold = useRef(false);
  usePaywallReturn(() => {
    if (!onSaleHere(isNativeApp())) return;
    sold.current = true;
    setSelling(true);
  });
  /** "Cancel Premium?", as it was asked. It is the page's, so it goes down over what the plan has become. */
  const [asking, setAsking] = useState<Omit<ConfirmProps, "onClose"> | null>(null);
  /** What this phone last knew, for the first frame: that there was a plan, or that there was none. */
  const [last, setLast] = useState<"plan" | "free" | null>(null);
  const [store, setStore] = useState(false);
  const [restoring, setRestoring] = useState(false);
  /** What the last Restore came to. */
  const [restored, setRestored] = useState<string | null>(null);
  useLayoutEffect(() => {
    const profile = heldProfile();
    setLast(readPlanHint() ? "plan" : profile && !profile.premium ? "free" : null);
    setStore(carriesStore() && premiumOffered(true));
  }, []);
  useEffect(() => {
    fetchProfile()
      .then(setProfileRead)
      .catch(() => setProfileRead("failed"));
  }, []);

  /* What the page draws: Help's rule where planView reads a code (lib/plan-view.ts `settledPlan`, #809, #810). A plan that is catching up keeps planView's view for everything it decides. */
  const { settled, today } = plan;
  const view = settled.kind === "settling" ? plan.view : settled;
  useEffect(() => {
    if (today) keepPlanHint(view, plan.failed);
  }, [view, plan.failed, today]);
  const acts = usePlanActs(plan.adopt);
  const known = today !== null && plan.view.kind !== "unknown";
  const stuck = useStuck(plan.failed, known);

  /** All of it read again: where Premium came on, on a sheet that is still up, this page is about it before the sheet goes. */
  const nowOn = () => {
    forgetProfile();
    return Promise.all([fetchProfile().then(setProfileRead).catch(() => {}), plan.reread()]);
  };
  const settles = useLooks(nowOn);

  async function restore() {
    if (restoring) return;
    setRestoring(true);
    setRestored(null);
    const out = await restorePlan();
    setRestoring(false);
    setRestored(restoreSays(out));
    if (out.status === "on") return void nowOn();
    void plan.reread();
  }

  /* on the free one there is nothing here to see. Once that is read and not before: where the plan did not load, this is the page that says so and has "Try again" on it */
  const free = known && onFree(view, settled);
  useEffect(() => {
    if (free && !selling) router.replace(sold.current ? BACK.href : FREE_PLAN_HREF);
  }, [free, selling, router]);

  if (stuck) {
    return (
      <main className={PAGE_CLASS}>
        <ErrorState page {...stuck} back={BACK} title="Your plan didn’t load" body="Nothing about it has changed." where="Settings, Plan" onRetry={() => { if (profileRead === "failed") fetchProfile().then(setProfileRead).catch(() => {}); plan.retry(); }} />
      </main>
    );
  }

  const page = (title: ReactNode, children: ReactNode) => (
    <main className={`${PAGE_CLASS} plan-page`}>
      <ScreenHeader title={title} barTitle="Plan" back={BACK} />
      {children}
      {/* in the app it is always here, whatever has been read: App Review looks for it, and so does somebody on a new phone */}
      {store ? <Restore busy={restoring} off={false} said={restored} onRestore={() => void restore()} /> : null}
      {asking ? <Confirm {...asking} onClose={() => setAsking(null)} /> : null}
      {selling ? <Paywall reason="Plan" onIn={() => void nowOn()} onUnlocked={() => setSelling(false)} onClose={() => setSelling(false)} /> : null}
    </main>
  );

  if (free || !known) {
    return page(
      last === "plan" && !free ? PLAN_PAGE.name : <Skeleton type="large-title" lines={[232]} />,
      <div aria-busy="true" className="mt-1"><Skeleton type="text-body" lines={last === "plan" && !free ? [210] : ["88%", "64%"]} /></div>
    );
  }
  if (settled.kind === "settling") {
    return page(PLAN_PAGE.name, <><p className="mt-1 text-body text-ink-2">{PLAN_PAGE.settling}</p><StandsOn pose="think" no={settles.no}><Key tone="plain" busy={settles.busy} onClick={settles.look}>{PLAN_PAGE.again}</Key></StandsOn></>);
  }
  if (view.kind === "code") {
    return page(CODE_LINE, <><p className="mt-1 text-body text-pretty text-ink-2">{PLAN_PAGE.code}</p><StandsOn pose="celebrate"><KeyLink href="/games">{PLAN_PAGE.games}</KeyLink></StandsOn></>);
  }

  const says = planSays(view, today, native);
  const it = mends(view, says.stands, native, acts);
  return page(
    wholeDates(says.title),
    <div className="plan-is">
      <PlanBody page view={view} says={says} today={today} native={native} acts={acts} onCancel={() => setAsking(askCancel(view, today, native, acts))}>
        {it ? <StandsOn pose={it.pose} no={it.no}>{it.key}</StandsOn> : null}
      </PlanBody>
    </div>
  );
}
