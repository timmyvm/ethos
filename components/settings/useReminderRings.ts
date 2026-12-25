"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { inAppBrowser } from "@/lib/in-app";
import { isNativeApp } from "@/lib/native";
import { permission, remindersOffered } from "@/lib/native-reminders";
import { askPlatform } from "@/lib/reminder-ask";
import { armedHere } from "@/lib/reminders";
import { canEverRing, ringsInBrowser } from "@/lib/settings-index";

/** Whether anything could ever ring a reminder where Ethos is open now. Where nothing could, Settings has no row for one. */
export function reminderPossible(): boolean {
  return canEverRing({ app: isNativeApp(), plugin: remindersOffered(), notifications: typeof Notification !== "undefined", inside: !isNativeApp() && inAppBrowser(navigator.userAgent) !== null });
}

/**
 * Whether the hour somebody picked would really ring on this phone: null while the phone is
 * asked, and "never" where nothing could ring one at all. The front page of Settings says
 * its hour only for one that would. An hour from the first run, or brought down from the
 * account, is picked and not armed until this phone has said yes (lib/reminders.ts).
 */
export function useReminderRings(): boolean | null | "never" {
  const [rings, setRings] = useState<boolean | null | "never">(null);
  /* before the first paint, so no row is drawn and then taken away */
  useLayoutEffect(() => { if (!reminderPossible()) setRings("never"); }, []);
  useEffect(() => {
    if (!reminderPossible()) return;
    let live = true;
    if (isNativeApp()) {
      void permission().then((p) => { if (live) setRings(p === "granted"); });
    } else {
      const { standalone, push } = askPlatform();
      setRings(ringsInBrowser({ says: Notification.permission, installed: standalone && push, armed: armedHere() }));
    }
    return () => { live = false; };
  }, []);
  return rings;
}
