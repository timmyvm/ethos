"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Paywall } from "@/components/LazyPaywall";
import { bought, onBought, taken, told, type Bought } from "@/lib/bought";
import { bookTrialReminder, permission } from "@/lib/native-reminders";
import { youreInFor } from "@/lib/paywall-v2-copy";

/** Before it looks again for a place to say it. */
const AGAIN_MS = 400;

/**
 * The Premium sheet, back up by itself in the iPhone app, to say what a purchase
 * came to once its own sheet had been put away (lib/bought.ts): You're in, with the
 * day a trial can be cancelled by, or that it is not confirmed yet, or that a person
 * has to sort it out. What it says is components/premium/AppSheet.tsx's, which finds
 * the answer there as it opens.
 *
 * It waits for a screen with the tabs, with nothing over it and no microphone open.
 */
export function Owed() {
  const sale = useSyncExternalStore(onBought, bought, () => null);
  const path = usePathname();
  const [up, setUp] = useState(false);

  /* One the sheet that is up has just said is no longer owed, and that sheet books its own. */
  useEffect(() => {
    if (sale?.out?.status === "on" && bought() === sale) void remind(sale);
  }, [sale]);

  useEffect(() => {
    const out = sale?.out;
    if (!out || up) return;
    let id = 0;
    const look = () => {
      if (document.querySelector("[role='dialog']")) id = window.setTimeout(look, AGAIN_MS);
      else if (!taken(out)) told();
      else if (document.querySelector("nav.tabs") && !document.querySelector("[data-live]")) setUp(true);
      else id = window.setTimeout(look, AGAIN_MS);
    };
    look();
    return () => window.clearTimeout(id);
  }, [sale, up, path]);

  return up ? <Paywall reason="Bought" returnTo="/you" onClose={() => setUp(false)} /> : null;
}

/** The trial's reminder, booked before the sheet is back where the phone already allows one: they may never come to a screen that can ask. Booking it again replaces it. */
async function remind({ out, length }: Bought): Promise<void> {
  if (out?.status !== "on") return;
  const now = new Date();
  const trial = youreInFor(out, length, now);
  if (trial.kind !== "trial" || !trial.end || !trial.cancelBy || (await permission()) !== "granted") return;
  await bookTrialReminder({ end: trial.end, cancelBy: trial.cancelBy, now, environment: trial.environment });
}
