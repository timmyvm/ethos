"use client";

import { useState } from "react";
import { AppSheet, warmPlans } from "@/components/premium/AppSheet";
import { WebSheet } from "@/components/premium/WebSheet";
import { isNativeApp } from "@/lib/native";
import type { GiveId } from "@/lib/paywall-gives";

/** What a screen asks the sheet to say. */
export interface PaywallAsk {
  /** What was pressed ("Premium games"). The sheet does not say it: every opener still names itself, for the day a line earns its place. */
  reason: string;
  /** What carries on, in the opener's own words: the Log's is about the recording it holds, never about what somebody lacks. */
  headline?: string;
  /** One line under it: what they can have without it ("With Premium, or play it free tomorrow."). */
  taste?: string;
  /** The one of what it gives that was pressed, so it is said first. */
  first?: GiveId;
  /** What they came for, so "You’re in" can do it: its key says these words and goes there. Without it the key says Done, and they are where they were. */
  go?: { label: string; href: string };
}

export interface PaywallProps extends PaywallAsk {
  onClose: () => void;
  /** Premium is on, said as “You’re in” comes up: a page that can read it again does, under the sheet, and is right by the time that goes. */
  onIn?: () => void;
  /** They are done with “You’re in”. Without this the page is loaded again, so everything that reads Premium reads it again; a page that has read it (`onIn`), or is in the middle of something (the results, #220), hands its own way on. */
  onUnlocked?: () => void;
  /** The page the account's doors and Checkout's back arrow bring them back to, with the sheet open. This one, unless it cannot survive a reload. */
  returnTo?: string;
}

/**
 * The Premium sheet, which is one of two by where it is (lib/app-money.ts; App
 * Review 3.1.1), read once as it opens: on the web ours, one plan, Stripe's, whose
 * price goes down every month; in the iPhone app the App Store's, three plans at its
 * prices. One of them is never drawn where the other belongs, not for a frame: it only
 * ever opens after a press or a return, so there is no server render to agree with.
 *
 * Where nothing is for sale there is no sheet at all, and it is never got to: every way
 * to it goes through components/LazyPaywall.tsx, which asks first.
 */
export function Paywall(props: PaywallProps) {
  const [native] = useState(isNativeApp);
  return native ? <AppSheet {...props} /> : <WebSheet {...props} />;
}

/** Before anybody has asked for it: in the app, what the App Store has, so the sheet opens with it on. */
export const warm = (): Promise<void> => (isNativeApp() ? warmPlans() : Promise.resolve());
