"use client";

import { useEffect, useState } from "react";
import { KeyRow, RowBones } from "@/components/settings/Rows";
import { TRIAL_REMINDER_HOUR, bookTrialReminder, cancelTrialReminder, permission, remindersOffered, trialReminderAt, trialReminderPending } from "@/lib/native-reminders";
import { SHEET_V2_COPY } from "@/lib/paywall-v2-copy";
import { formatHour } from "@/lib/time-label";

type Reminder = "reading" | "ask" | "busy" | "set" | "off" | "none";

/**
 * The trial's reminder on your plan (plan D4): for whoever put "You’re in" away before
 * it was booked, was approved later through Ask to Buy, or restored on another phone.
 * "Remind me that morning" books it from the press, asking iOS first if it never has;
 * once booked it says when, with Remove. iOS said no: says so. No plugin, or a time
 * already under an hour away: no row.
 */
export function TrialReminder({ end, by, environment }: { end: Date; by: Date; environment?: "Sandbox" }) {
  const [state, setState] = useState<Reminder>(() => (remindersOffered() === "no" ? "none" : "reading"));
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
        <KeyRow label={SHEET_V2_COPY.reminded} note={<span data-look="paywall-reminder-set">That morning, {formatHour(TRIAL_REMINDER_HOUR)}</span>} said action={SHEET_V2_COPY.remove} name="Remove the reminder" onClick={() => void cancelTrialReminder().then(() => setState("ask"))} />
      ) : (
        <KeyRow
          label={SHEET_V2_COPY.remind}
          action="Set"
          name={SHEET_V2_COPY.remind}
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
