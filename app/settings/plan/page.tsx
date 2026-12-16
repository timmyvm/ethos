"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ActionRow, InfoRow, InfoRowSkeleton, LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { ManageSheet } from "@/components/premium/ManageSheet";
import { SettingsPlanRow, SettingsPlanRowSkeleton, agent } from "@/components/premium/PlanCard";
import { premiumOffered } from "@/lib/app-money";
import { NEEDS_ACCOUNT } from "@/lib/billing-client";
import { fetchProfile } from "@/lib/client-data";
import { forgetProfile } from "@/lib/held";
import { isNativeApp } from "@/lib/native";
import { restorePlan, storeAvailable, type PlanOutcome } from "@/lib/native-store";
import {
  TRIAL_REMINDER_HOUR,
  bookTrialReminder,
  cancelTrialReminder,
  permission,
  remindersOffered,
  trialReminderAt,
  trialReminderPending,
} from "@/lib/native-reminders";
import { SHEET_V2_COPY, cancelByLine, remindLabel, reminderSetLine } from "@/lib/paywall-v2-copy";
import { keepPlanHint, readPlanHint, settingsRowSlot } from "@/lib/plan-hint";
import { SETTLING_ROW, STORE_COPY, otherAccountLine, trialWordsHere, type PlanView } from "@/lib/plan-view";
import { formatHour } from "@/lib/time-label";
import { cancelBy, cancelByLabel } from "@/lib/trial";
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
 *
 * During an App Store free trial that renews (paywall v2 plan 3.2, 5.3,
 * behind the same switch as the trial's plan words, lib/plan-view.ts
 * `trialWordsHere`), the row says "Free trial, then renews {end}", the
 * group's foot says the cancel-by date, and in the app a row books the
 * reminder for it, from a tap (lib/native-reminders.ts), or says it is
 * set, with Remove. A build without the reminder plugin draws no row.
 * A cancelled trial says only "Free trial, ends {end}".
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
  /* What the page draws: Help's rule where planView reads a code
     (lib/plan-view.ts `settledPlan`, #809, #810). A plan that is
     catching up keeps planView's view for everything it decides. */
  const settled = plan.settled;
  const view = settled.kind === "settling" ? plan.view : settled;
  useEffect(() => {
    if (plan.today) keepPlanHint(view, plan.failed);
  }, [view, plan.failed, plan.today]);

  /* The trial that renews, on a surface that may say it: its end (the
     row's period end, Apple's signed expiry; in Sandbox the customer's,
     the trial's start plus StoreKit's period, #779) and the date to cancel
     by and pay nothing (lib/trial.ts), none once that day has gone. */
  const trial = renewingTrial(plan.view, plan.today, native);
  const trialBy = trial && plan.today ? cancelBy(trial, plan.today) : null;

  const signedIn = account?.kind === "account";
  const slot = settingsRowSlot({ view, ready: plan.today !== null, failed: plan.failed, hint, signedIn });
  const known = plan.today !== null && plan.view.kind !== "unknown";

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Plan" back={{ href: "/settings", label: "Settings" }} />

      <Section
        title="Your plan"
        className="mt-5"
        footer={
          (trialBy && plan.today) || (store && restored) ? (
            <>
              {trialBy && plan.today && (
                <span data-look="plan-trial-line" className="block">
                  {cancelByLine(cancelByLabel(trialBy, plan.today))}
                </span>
              )}
              {store && restored && (
                <span role="status" data-look="restore-line" className="arrive block">
                  {restored}
                </span>
              )}
            </>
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
          <>
            <SettingsPlanRow view={view} today={plan.today} onOpen={() => setManaging(true)} arrive={hint ? "line" : "row"} />
            {native && trial && trialBy && (
              <TrialReminderRow end={trial} by={trialBy} environment={plan.view.apple?.sandbox ? "Sandbox" : undefined} />
            )}
          </>
        ) : !known ? (
          <InfoRowSkeleton />
        ) : settled.kind === "settling" ? (
          /* Paid Premium whose plan's row moved on first (#805): never a
             code's. Help says "Your plan is being updated" beside it. */
          <InfoRow label="Plan" value={SETTLING_ROW} />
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
          view={view}
          today={plan.today}
          onClose={() => setManaging(false)}
          onPlan={(row, premium) => plan.adopt(row, premium)}
        />
      )}
    </main>
  );
}

/** A free trial that renews, where the trial may be said: its end, else null (then v1's words and no row). */
function renewingTrial(view: PlanView, today: Date | null, native: boolean): Date | null {
  if (!today || view.kind !== "apple" || !view.apple?.trial || view.apple.state !== "renews" || !view.apple.until) return null;
  return trialWordsHere(native, agent()) ? view.apple.until : null;
}

type Reminder = "reading" | "ask" | "busy" | "set" | "off" | "none";

/**
 * The trial's reminder on Settings, Plan (plan D4): for whoever tapped
 * Not now, was approved later through Ask to Buy, or restored on another
 * phone. "Remind me on {cancelBy}" books it from the tap, asking iOS
 * first if it never has; once booked, "Reminder set for {cancelBy},
 * {hour}." with Remove. iOS said no: says so. No plugin, or a reminder
 * time already under an hour away: no row.
 */
function TrialReminderRow({ end, by, environment }: { end: Date; by: Date; environment?: "Sandbox" }) {
  const [state, setState] = useState<Reminder>(() => (remindersOffered() === "no" ? "none" : "reading"));
  const [now] = useState(() => new Date());
  const day = cancelByLabel(by, now);
  useEffect(() => {
    if (remindersOffered() === "no") return;
    let live = true;
    void Promise.all([trialReminderPending(), permission()]).then(([held, p]) => {
      if (!live) return;
      if (held) setState("set");
      else if (p === "unavailable" || !trialReminderAt({ end, cancelBy: by, now: new Date() })) setState("none");
      else setState(p === "denied" ? "off" : "ask");
    });
    return () => {
      live = false;
    };
  }, [end, by]);

  if (state === "none") return null;
  if (state === "reading") {
    return (
      <div aria-hidden data-look="plan-trial-remind" className="group-row flex min-h-11 items-center">
        <Skeleton className="h-[18px] w-44" />
      </div>
    );
  }
  if (state === "off") {
    return (
      <div data-look="plan-trial-remind" className="group-row text-caption text-pretty text-stone-500">
        {SHEET_V2_COPY.notificationsOff}
      </div>
    );
  }
  if (state === "set") {
    return (
      <div data-look="plan-trial-remind" className="group-row flex items-center gap-3">
        <span role="status" data-look="paywall-reminder-set" className="arrive min-w-0 flex-1 text-row font-normal text-pretty">
          {reminderSetLine(day, formatHour(TRIAL_REMINDER_HOUR))}
        </span>
        <button
          type="button"
          onClick={() => {
            void cancelTrialReminder().then(() => setState("ask"));
          }}
          className="font-display -my-2 -mr-1 min-h-11 shrink-0 px-1 text-link text-stone-500"
        >
          {SHEET_V2_COPY.remove}
        </button>
      </div>
    );
  }
  /* ActionRow's own row, carrying its name for the camera: a wrapper
     would part it from its neighbours' hairline (`.group-row + .group-row`). */
  return (
    <button
      type="button"
      data-look="plan-trial-remind"
      aria-busy={state === "busy" || undefined}
      onClick={() => {
        if (state === "busy") return;
        setState("busy");
        void bookTrialReminder({ end, cancelBy: by, now: new Date(), environment }).then((out) =>
          setState(out === "booked" ? "set" : out === "denied" ? "off" : out === "absent" || out === "too-late" ? "none" : "ask")
        );
      }}
      className="group-row press-row flex w-full items-center gap-3 text-left"
    >
      <span className="font-display min-w-0 flex-1 text-row">{remindLabel(day)}</span>
    </button>
  );
}
