/**
 * The reminder, asked for in the first run (lib/welcome-steps.ts has the words).
 *
 * It is in the iPhone app and nowhere else, because there the phone books it itself and
 * it rings. In a browser a yes needs a server, a Home Screen or a second question, and
 * somebody who has not said a word yet has no reason to give one: there it is asked after
 * they have talked (lib/reminder-ask.ts), and in Settings.
 *
 * A yes is booked there and then, not when they first record: he said he would knock, so he
 * does, even for somebody who puts the phone down now. The question itself is the phone's
 * own, and nothing of ours with a way out stands in front of it (App Review 5.1.1(iv)):
 * app/welcome/FirstRun.tsx draws no back arrow and no Not now there.
 *
 * Whatever they answer, the ask after the first score rests for the day: once is once.
 */

import { isNativeApp } from "./native";
import { writePrefs } from "./prefs";
import { markAsked, markSwitchedOff } from "./reminder-ask";
import { localDayKey } from "./scored-left";

/** How long the first run stands still for a yes. The phone may keep its question to itself for ever: past this they go on, and the yes finishes behind them. */
export const KNOCK_WAIT_MS = 8000;

/** Whether a reminder could ring on this phone and has not been settled on it already. */
export async function canKnock(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const { permission, remindersOffered } = await import("./native-reminders");
    if (remindersOffered() === "no") return false;
    const held = await permission();
    return held === "prompt" || held === "granted";
  } catch {
    return false;
  }
}

/** "Go on then". The phone asks its own question; true once the reminder is really set. `wanted` is asked again once it has been answered: by then this may be a phone that keeps nothing (lib/age-gate.ts). */
export async function sayYes(hour: number, wanted: () => boolean = () => true): Promise<boolean> {
  markAsked(localDayKey(new Date()));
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
