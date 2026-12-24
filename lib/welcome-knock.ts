/**
 * The reminder, asked for in the first run (lib/welcome-steps.ts has the words).
 *
 * It is offered only where it can ring: the iPhone app (which books it on the
 * phone itself), Android, a computer, and Ethos on an iPhone's Home Screen. An
 * iPhone's Safari tab and the browser inside another app have no way to ring
 * one, so there the screen is not in the walk at all, and nobody is asked for
 * something that would do nothing.
 *
 * A yes is armed there and then, not when they first record: he said he would
 * knock, so he does, even for somebody who puts the phone down now. The question
 * itself is the phone's own. In the iPhone app nothing of ours with a way out
 * stands in front of it (App Review 5.1.1(iv)): app/welcome/FirstRun.tsx draws no
 * back arrow and no Not now there.
 *
 * Whatever they answer, the ask after the first score (lib/reminder-ask.ts) rests
 * for the day: once is once.
 */

import { socialBrowser } from "./in-app";
import { isNativeApp } from "./native";
import { writePrefs } from "./prefs";
import { saveAccountHour } from "./reminder-account";
import { askPlatform, clearNotNow, markAsked, markNotNow, markSwitchedOff, notificationState } from "./reminder-ask";
import { armInTap, armedHere, disarmPush, readyRegistration } from "./reminders";
import { localDayKey } from "./scored-left";

const today = () => localDayKey(new Date());

/** How long the first run stands still for a yes. The browser may keep its question to itself for ever, and our own server may never answer: past this they go on, and the yes finishes behind them. */
export const KNOCK_WAIT_MS = 8000;

/** Whether a reminder could ring on this phone and has not been settled on it already. */
export async function canKnock(): Promise<boolean> {
  try {
    if (isNativeApp()) {
      const { permission, remindersOffered } = await import("./native-reminders");
      if (remindersOffered() === "no") return false;
      const held = await permission();
      return held === "prompt" || held === "granted";
    }
    const { ios, standalone, push } = askPlatform();
    if (!push || (ios && !standalone) || socialBrowser(navigator.userAgent, false)) return false;
    const said = notificationState();
    return (said === "default" || said === "granted") && !armedHere();
  } catch {
    return false;
  }
}

/** The worker the web's yes subscribes on, fetched before the tap: an iPhone gives the tap's permission to the first thing that is waited for. */
export const knockWorker = (): Promise<ServiceWorkerRegistration | null> => (isNativeApp() ? Promise.resolve(null) : readyRegistration());

/**
 * "Go on then", called inside the tap with nothing awaited before it. The phone
 * asks its own question; true once the reminder is really set. `wanted` is asked
 * again once it is: they may have pressed Not now while it was on its way, and
 * then what it set is taken back.
 */
export async function sayYes(hour: number, worker: ServiceWorkerRegistration | null, wanted: () => boolean = () => true): Promise<boolean> {
  markAsked(today());
  if (isNativeApp()) {
    try {
      const phone = await import("./native-reminders");
      if ((await phone.askPermission()) !== "granted" || !wanted()) return false;
      writePrefs({ reminderHour: hour });
      markSwitchedOff(false);
      return (await phone.reschedule({ didToday: false })).state === "set";
    } catch {
      return false;
    }
  }
  const got = await armInTap(hour, worker, async (h) => wanted() && saveAccountHour(h)).catch(() => ({ ok: false, why: "subscribe" }) as const);
  if (!wanted()) {
    if (got.ok) {
      writePrefs({ reminderHour: null });
      await disarmPush();
    }
    return false;
  }
  if (got.ok) {
    clearNotNow();
    markSwitchedOff(false);
    return true;
  }
  if (got.why === "dismissed") markNotNow(today());
  /* They said yes and the server did not hear it: the hour is kept, and Today arms it (lib/reminders.ts `armReminder`). */
  else if (notificationState() === "granted") writePrefs({ reminderHour: hour });
  return false;
}

/** "Not now", on the web only. */
export function sayNotNow(): void {
  markAsked(today());
  markNotNow(today());
}
