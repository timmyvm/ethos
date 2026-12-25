"use client";

import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { Paywall } from "@/components/LazyPaywall";
import { CodeSheet } from "@/components/premium/Code";
import { FreePlan } from "@/components/premium/FreePlan";
import { PlanBody, askCancel, mends } from "@/components/premium/PlanBody";
import { useLooks, usePlanActs } from "@/components/premium/plan-acts";
import { Restore } from "@/components/premium/Restore";
import { Chevron } from "@/components/press/icons";
import { Key, KeyLink } from "@/components/press/Key";
import { PAGE_CLASS } from "@/components/settings/Rows";
import { Confirm, type ConfirmProps } from "@/components/ui/Confirm";
import { ErrorState, useStuck } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { StandsOn } from "@/components/ui/StandsOn";
import { SEE_PREMIUM } from "@/lib/allowance-copy";
import { carriesStore, codeHere, premiumOffered } from "@/lib/app-money";
import { fetchProfile, heldProfile } from "@/lib/client-data";
import { forgetProfile } from "@/lib/held";
import { restorePlan } from "@/lib/native-store";
import { restoreSays } from "@/lib/paywall-v2-copy";
import { keepPlanHint, readPlanHint } from "@/lib/plan-hint";
import { CODE_COPY, CODE_LINE, PLAN_PAGE, hasPlan, planSays, wholeDates } from "@/lib/plan-view";
import { useNativeApp } from "@/lib/use-native";
import { useOnSale } from "@/lib/use-on-sale";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { usePlan, useStripeReturn, useStripeReturns, type ProfileRead } from "@/lib/use-plan";

const BACK = { href: "/settings", label: "Settings" };

/**
 * Plan: what somebody is on, and the one page in the app that says Premium where nothing
 * is for sale (lib/app-money.ts `onSaleHere`).
 *
 * On the free plan it is what that gives, in three numbers, and under them the way to
 * Premium: the sheet where it is sold, and "Premium isn’t open yet." where it is not, with
 * the row for an invite code in a browser. A plan is itself, on the page: its price on its
 * staircase, its card, and cancelling (components/premium/PlanBody.tsx); and where a card
 * was declined or a payment is still with the bank, that is the page. Premium from a code
 * says what Timothy wrote for it.
 *
 * Restore purchases is here only inside the app, on a build that carries the App Store's
 * purchase (lib/app-money.ts `carriesStore`): on the web Stripe and the account hold the
 * plan on every device. It asks Apple (which may ask for the Apple Account's password),
 * sends what Apple holds to the server, says what came of it under its own name, and reads
 * the plan again (design.md A10; between two guest accounts the plan moves to this one, C15).
 */
export default function PlanPage() {
  const native = useNativeApp();
  const onSale = useOnSale();
  const [profileRead, setProfileRead] = useState<ProfileRead>("loading");
  const plan = usePlan(profileRead);
  const from = useStripeReturn();
  useStripeReturns(from === "portal" ? "portal" : null, plan);
  const [sheet, setSheet] = useState<"code" | "sell" | null>(null);
  usePaywallReturn(() => setSheet("sell"));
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
      {sheet === "code" ? <CodeSheet onIn={() => void nowOn()} onClose={() => setSheet(null)} /> : null}
      {sheet === "sell" ? <Paywall reason="Plan" onIn={() => void nowOn()} onUnlocked={() => setSheet(null)} onClose={() => setSheet(null)} /> : null}
    </main>
  );

  const free = known ? !hasPlan(view) && settled.kind !== "settling" && view.kind !== "code" : last === "free";
  if (free) {
    return page(
      PLAN_PAGE.free,
      <>
        <FreePlan />
        {onSale ? <Key tone="royal" data-look="premium-door" onClick={() => setSheet("sell")}>{SEE_PREMIUM}</Key> : <p className="text-body text-ink-2">{PLAN_PAGE.shut}</p>}
        {codeHere(native) ? (
          <button type="button" data-look="premium-code-door" aria-haspopup="dialog" className="go-row" onClick={() => setSheet("code")}>
            <span className="min-w-0 flex-1">{CODE_COPY.row}</span>
            <Chevron className="flex-none" />
          </button>
        ) : null}
      </>
    );
  }
  if (!known) {
    return page(
      last === "plan" ? PLAN_PAGE.name : <Skeleton type="large-title" lines={[232]} />,
      <div aria-busy="true" className="mt-1"><Skeleton type="text-body" lines={last === "plan" ? [210] : ["88%", "64%"]} /></div>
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
