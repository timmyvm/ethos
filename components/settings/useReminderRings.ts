"use client";

import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/native";
import { permission } from "@/lib/native-reminders";
import { askPlatform } from "@/lib/reminder-ask";
import { armedHere } from "@/lib/reminders";
import { ringsInBrowser } from "@/lib/settings-index";

/**
 * Whether the hour somebody picked would really ring on this phone: null while
 * the phone is asked. The front page of Settings says "6 to 8 pm" only for one
 * that would. An hour from the first run, or brought down from the account, is
 * picked and not armed until this phone has said yes (lib/reminders.ts).
 */
export function useReminderRings(): boolean | null {
  const [rings, setRings] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    if (isNativeApp()) {
      void permission().then((p) => { if (live) setRings(p === "granted"); });
    } else {
      const { standalone, push } = askPlatform();
      setRings(ringsInBrowser({ says: typeof Notification === "undefined" ? null : Notification.permission, installed: standalone && push, armed: armedHere() }));
    }
    return () => { live = false; };
  }, []);
  return rings;
}
