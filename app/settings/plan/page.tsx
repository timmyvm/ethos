"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ActionRow, InfoRow, InfoRowSkeleton, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { ManageSheet } from "@/components/premium/ManageSheet";
import { SettingsPlanRow, SettingsPlanRowSkeleton } from "@/components/premium/PlanCard";
import { premiumOffered } from "@/lib/app-money";
import { NEEDS_ACCOUNT } from "@/lib/billing-client";
import { fetchProfile } from "@/lib/client-data";
import { forgetProfile } from "@/lib/held";
import { isNativeApp } from "@/lib/native";
import { restorePlan, storeAvailable, type PlanOutcome } from "@/lib/native-store";
import { keepPlanHint, readPlanHint, settingsRowSlot } from "@/lib/plan-hint";
import { STORE_COPY, otherAccountLine } from "@/lib/plan-view";
import { usePlan, useStripeReturn, useStripeReturns, type ProfileRead } from "@/lib/use-plan";
import { useAccount } from "@/lib/use-account";
import { restoreOffered } from "@/lib/settings-index";

/**
 * Plan (#479): the plan's row and the manage sheet (#385, #386), which
 * holds cancel, Keep my plan, and Stripe's portal for the card and the
 * receipts; back from the portal, one sync takes the row Stripe has now.
 * A free account sees Free and the way to Premium. Managing a plan is a
 * utility, so the page stays neutral; plum is only the mark (DESIGN).
 *
 * Restore purchases is drawn only inside the app, on a build that carries
 * the App Store's purchase (lib/native-store.ts `storeAvailable`), and not
 * under fallback B (lib/app-money.ts `premiumOffered`), which takes See
 * Premium out of the app with it; on the web Stripe and the account hold
 * the plan on every device. Its tap asks Apple (it may ask for the Apple
 * Account's password), sends what Apple holds to the server, says what
 * came of it under the row, and reads the plan again (design.md A10;
 * between two guest accounts the plan moves to this one, C15).
 */
/** What a Restore came to, said under its row; null says nothing (a cancel at Apple's prompt). */
function restoreLine(out: PlanOutcome): string | null {
  switch (out.status) {
    case "on":
      return STORE_COPY.have;
    case "none":
      return STORE_COPY.none;
    case "testOnly":
      return STORE_COPY.testOnly;
    case "other":
      return otherAccountLine(out.account);
    case "needsAccount":
      return NEEDS_ACCOUNT;
    case "pending":
      return STORE_COPY.pending;
    case "kept":
      return out.error ?? STORE_COPY.kept;
    case "failed":
      return STORE_COPY.restoreFailed;
    default:
      return null;
  }
}

export default function PlanPage() {
  const { account } = useAccount();
  const [profileRead, setProfileRead] = useState<ProfileRead>("loading");
  const plan = usePlan(profileRead);
  const stripeReturn = useStripeReturn();
  useStripeReturns(stripeReturn === "portal" ? "portal" : null, plan);
  const [managing, setManaging] = useState(false);
  /* Whether this device last saw a plan (lib/plan-hint.ts): a
     subscriber's row holds its place from the first frame. */
  const [hint, setHint] = useState(false);
  const [native, setNative] = useState(false);
  /** The App Store sells here: Restore purchases has something to ask. */
  const [store, setStore] = useState(false);
  const [restoring, setRestoring] = useState(false);
  /** What the last Restore came to, under its row. */
  const [restored, setRestored] = useState<string | null>(null);
  useLayoutEffect(() => {
    setHint(readPlanHint());
    const inApp = restoreOffered(navigator.userAgent) || isNativeApp();
    setNative(inApp);
    setStore(inApp && storeAvailable() && premiumOffered(true));
  }, []);
  useEffect(() => {
    fetchProfile()
      .then(setProfileRead)
      .catch(() => setProfileRead("failed"));
  }, []);
  useEffect(() => {
    if (plan.today) keepPlanHint(plan.view, plan.failed);
  }, [plan.view, plan.failed, plan.today]);

  const signedIn = account?.kind === "account";
  const slot = settingsRowSlot({ view: plan.view, ready: plan.today !== null, failed: plan.failed, hint, signedIn });
  const known = plan.today !== null && plan.view.kind !== "unknown";

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Plan" back={{ href: "/settings", label: "Settings" }} />

      <Section
        title="Your plan"
        className="mt-5"
        footer={
          store && restored ? (
            <span role="status" data-look="restore-line" className="arrive block">
              {restored}
            </span>
          ) : undefined
        }
      >
        {slot === "error" ? (
          <div className="group-row">
            <ErrorLine onRetry={plan.retry}>Your plan didn&apos;t load.</ErrorLine>
          </div>
        ) : slot === "skeleton" ? (
          <SettingsPlanRowSkeleton />
        ) : slot === "row" && plan.today ? (
          <SettingsPlanRow view={plan.view} today={plan.today} onOpen={() => setManaging(true)} arrive={hint ? "line" : "row"} />
        ) : !known ? (
          <InfoRowSkeleton />
        ) : plan.view.kind === "code" ? (
          <InfoRow label="Plan" value="Premium, from a code" />
        ) : (
          <>
            <InfoRow label="Plan" value="Free" />
            {premiumOffered(native) && <LinkRow href="/you?paywall=1" label="See Premium" />}
          </>
        )}
        {store && (
          <ActionRow
            label={restoring ? STORE_COPY.restoring : "Restore purchases"}
            onClick={() => {
              if (restoring) return;
              setRestoring(true);
              setRestored(null);
              void restorePlan().then((out) => {
                setRestoring(false);
                setRestored(restoreLine(out));
                if (out.status === "on") forgetProfile();
                plan.retry();
              });
            }}
            disabled={restoring}
          />
        )}
      </Section>

      {managing && plan.today && (
        <ManageSheet
          view={plan.view}
          today={plan.today}
          onClose={() => setManaging(false)}
          onPlan={(row, premium) => plan.adopt(row, premium)}
        />
      )}
    </main>
  );
}
