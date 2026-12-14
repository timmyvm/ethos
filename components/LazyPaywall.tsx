"use client";

import type { ComponentProps } from "react";
import dynamic from "next/dynamic";
import { ladderHere } from "@/lib/app-money";
import { afterFirstScreen } from "@/lib/first-draw";
import { useNativeApp } from "@/lib/use-native";

/*
 * The paywall and the month's price-drop sheet, loaded when first asked
 * for rather than with the page (#508, the speed audit's fix 18). Today,
 * the Log, You, Practice, the recorder, a stored recording and the boss
 * all drew them only on a tap or a moment, yet carried their code (the
 * sheet, the stair, the plan card, the overlay: about 34 KB raw) in the
 * code a phone parses before anything is live. The code is fetched once
 * the screen's numbers are drawn and the phone is idle, so the first tap
 * still opens the sheet at once; a tap before that waits on its fetch.
 * Their props are the components' own.
 *
 * The price drop narrates the web's ladder, so inside the iPhone app it
 * is never drawn (lib/app-money.ts `ladderHere`): lib/use-plan.ts
 * `usePriceDrop` already keeps it shut there, and this holds even a page
 * that opens it some other way.
 */
const loadPaywall = () => import("@/components/Paywall").then((m) => m.Paywall);
const loadDrop = () => import("@/components/premium/Moments").then((m) => m.PriceDropSheet);

export const Paywall = dynamic(loadPaywall, { ssr: false });
const DropSheet = dynamic(loadDrop, { ssr: false });

export function PriceDropSheet(props: ComponentProps<typeof DropSheet>) {
  const native = useNativeApp();
  return ladderHere(native) ? <DropSheet {...props} /> : null;
}

if (typeof window !== "undefined") {
  afterFirstScreen(() => {
    void loadPaywall().catch(() => {});
  }, 5000);
}
