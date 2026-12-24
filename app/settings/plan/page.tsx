"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { Gives } from "@/components/premium/Gives";
import { ManageSheet } from "@/components/premium/ManageSheet";
import { SettingsPlanRow, SettingsPlanRowSkeleton } from "@/components/premium/PlanCard";
import { HAVE_TITLE } from "@/components/premium/PremiumHave";
import { Key, KeyLink } from "@/components/press/Key";
import { InfoRow, KeyRow, PAGE_CLASS, RowBones, Section } from "@/components/settings/Rows";
import { ErrorState } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { FREE_DAYS, SEE_PREMIUM } from "@/lib/allowance-copy";
import { premiumOffered } from "@/lib/app-money";
import { NEEDS_ACCOUNT } from "@/lib/billing-client";
import { fetchProfile } from "@/lib/client-data";
import { forgetProfile } from "@/lib/held";
import { DAILY_GRANT } from "@/lib/metering";
import { isNativeApp } from "@/lib/native";
import {
  TRIAL_REMINDER_HOUR,
  bookTrialReminder,
  cancelTrialReminder,
  permission,
  remindersOffered,
  trialReminderAt,
  trialReminderPending,
} from "@/lib/native-reminders";
import { restorePlan, storeAvailable, type PlanOutcome } from "@/lib/native-store";
import { webGives } from "@/lib/paywall-gives";
import { SHEET_V2_COPY, cancelByLine, remindLabel, reminderSetLine } from "@/lib/paywall-v2-copy";
import { keepPlanHint, readPlanHint, settingsRowSlot } from "@/lib/plan-hint";
import { SETTLING_ROW, STORE_COPY, otherAccountLine, type PlanView } from "@/lib/plan-view";
import { videoOffered } from "@/lib/pose-client";
import { restoreOffered } from "@/lib/settings-index";
import { formatHour } from "@/lib/time-label";
import { cancelBy, cancelByLabel } from "@/lib/trial";
import { useAccount } from "@/lib/use-account";
import { usePlan, useStripeReturn, useStripeReturns, type ProfileRead } from "@/lib/use-plan";

/**
 * Plan (#479): what they are on. A paid plan is one row, and it opens the manage
 * sheet (#385, #386), which holds cancel, Keep my plan, and Stripe's portal for
 * the card and the receipts; back from the portal, one sync takes the row Stripe
 * has now. A free account reads what free gives. Under either is what Premium
 * gives, the list its own sheets have (lib/paywall-gives.ts), and for somebody who
 * has not got it, the way to it.
 *
 * Restore purchases is here only inside the app, on a build that carries the App
 * Store's purchase (lib/native-store.ts `storeAvailable`), and not under fallback
 * B (lib/app-money.ts `premiumOffered`), which takes See Premium out of the app
 * with it; on the web Stripe and the account hold the plan on every device. It
 * asks Apple (which may ask for the Apple Account's password), sends what Apple
 * holds to the server, says what came of it, and reads the plan again (design.md
 * A10; between two guest accounts the plan moves to this one, C15).
 *
 * During an App Store free trial that renews (paywall v2 plan 3.2, 5.3),
 * the row says "Free trial, then renews {end}", the date to cancel by is under
 * it, and in the app a row books the reminder for it, from a tap
 * (lib/native-reminders.ts), or says it is set, with Remove. A build without the
 * reminder plugin has no such row. A cancelled trial says only "Free trial, ends
 * {end}".
 */
export default function PlanPage() {
  const { account } = useAccount();
  const [profileRead, setProfileRead] = useState<ProfileRead>("loading");
  const plan = usePlan(profileRead);
  const stripeReturn = useStripeReturn();
  useStripeReturns(stripeReturn === "portal" ? "portal" : null, plan);
  const [managing, setManaging] = useState(false);
  /* Whether this device last saw a plan (lib/plan-hint.ts): a subscriber's row
     holds its place from the first frame. */
  const [hint, setHint] = useState(false);
  const [native, setNative] = useState(false);
  /** The App Store sells here: Restore purchases has something to ask. */
  const [store, setStore] = useState(false);
  /** Presence on video is Premium's only where this device can record it. */
  const [video, setVideo] = useState(false);
  const [restoring, setRestoring] = useState(false);
  /** What the last Restore came to, under its key. */
  const [restored, setRestored] = useState<string | null>(null);
  useLayoutEffect(() => {
    setHint(readPlanHint());
    const inApp = restoreOffered(navigator.userAgent) || isNativeApp();
    setNative(inApp);
    setStore(inApp && storeAvailable() && premiumOffered(true));
    setVideo(!inApp && videoOffered(false));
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
  const trial = renewingTrial(plan.view, plan.today);
  const trialBy = trial && plan.today ? cancelBy(trial, plan.today) : null;

  const slot = settingsRowSlot({ view, ready: plan.today !== null, failed: plan.failed, hint, signedIn: account?.kind === "account" });
  const known = plan.today !== null && plan.view.kind !== "unknown";
  const free = known && slot === "none" && settled.kind !== "settling" && plan.view.kind !== "code";

  async function restore() {
    if (restoring) return;
    setRestoring(true);
    setRestored(null);
    const out = await restorePlan();
    setRestoring(false);
    setRestored(restoreLine(out));
    if (out.status === "on") forgetProfile();
    plan.retry();
  }

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Plan" back={{ href: "/settings", label: "Settings" }} />

      <Section className="mt-4" footer={trialBy && plan.today ? <span data-look="plan-trial-line" className="block">{cancelByLine(cancelByLabel(trialBy, plan.today))}</span> : undefined}>
        {slot === "error" ? (
          <ErrorState title="Your plan didn’t load" body="Nothing about it has changed." onRetry={plan.retry} />
        ) : slot === "skeleton" ? (
          <SettingsPlanRowSkeleton />
        ) : slot === "row" && plan.today ? (
          <>
            <SettingsPlanRow view={view} today={plan.today} onOpen={() => setManaging(true)} arrive={hint ? "line" : "row"} />
            {native && trial && trialBy ? <TrialReminderRow end={trial} by={trialBy} environment={plan.view.apple?.sandbox ? "Sandbox" : undefined} /> : null}
          </>
        ) : !known ? (
          <RowBones note />
        ) : settled.kind === "settling" ? (
          /* Paid Premium whose plan's row moved on first (#805): never a
             code's. Help says "Your plan is being updated" beside it. */
          <InfoRow label="Your plan" value={SETTLING_ROW} />
        ) : plan.view.kind === "code" ? (
          <InfoRow label="Your plan" value="Premium, from a code" />
        ) : (
          <InfoRow label="Your plan" value="Free" note={`${DAILY_GRANT} scored recordings a day. Your Log shows day\u00a01 and the last ${FREE_DAYS}\u00a0days.`} />
        )}
      </Section>

      {known && plan.today && (!free || premiumOffered(native)) ? (
        <Section title={HAVE_TITLE}>
          <Gives rows={webGives(video)} className="mt-1.5" />
          {free ? <KeyLink tone="royal" href="/you?paywall=1" className="mt-5">{SEE_PREMIUM}</KeyLink> : null}
        </Section>
      ) : null}
      {store ? (
        <div className={free ? "mt-2" : "mt-5"}>
          <Key tone="quiet" busy={restoring} onClick={() => void restore()}>Restore purchases</Key>
          {restored ? <p role="status" data-look="restore-line" className="mt-1 text-center text-caption text-pretty text-ink-2">{restored}</p> : null}
        </div>
      ) : null}

      {managing && plan.today ? <ManageSheet view={view} today={plan.today} onClose={() => setManaging(false)} onPlan={(row, premium) => plan.adopt(row, premium)} /> : null}
    </main>
  );
}

/** What a Restore came to; null says nothing (a cancel at Apple's prompt). */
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

/** A free trial that renews: its end, else null, and then there is no row. */
function renewingTrial(view: PlanView, today: Date | null): Date | null {
  if (!today || view.kind !== "apple" || !view.apple?.trial || view.apple.state !== "renews" || !view.apple.until) return null;
  return view.apple.until;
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
  return (
    <div data-look="plan-trial-remind">
      {state === "reading" ? (
        <RowBones />
      ) : state === "off" ? (
        <p className="go-foot">{SHEET_V2_COPY.notificationsOff}</p>
      ) : state === "set" ? (
        <KeyRow
          label={<>Reminder set </>}
          note={<span data-look="paywall-reminder-set">{reminderSetLine(day, formatHour(TRIAL_REMINDER_HOUR)).replace("Reminder set for", "For")}</span>}
          said
          action={SHEET_V2_COPY.remove}
          name="Remove the reminder"
          onClick={() => void cancelTrialReminder().then(() => setState("ask"))}
        />
      ) : (
        <KeyRow
          label={remindLabel(day)}
          action="Set"
          name={remindLabel(day)}
          busy={state === "busy"}
          onClick={() => {
            if (state === "busy") return;
            setState("busy");
            void bookTrialReminder({ end, cancelBy: by, now: new Date(), environment }).then((out) =>
              setState(out === "booked" ? "set" : out === "denied" ? "off" : out === "absent" || out === "too-late" ? "none" : "ask")
            );
          }}
        />
      )}
    </div>
  );
}
