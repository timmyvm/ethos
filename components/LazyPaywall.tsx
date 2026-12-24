"use client";

import type { ComponentProps } from "react";
import dynamic from "next/dynamic";
import { late } from "@/components/ui/Late";
import { ladderHere } from "@/lib/app-money";
import { afterFirstScreen } from "@/lib/first-draw";
import { useNativeApp } from "@/lib/use-native";

/*
 * The Premium sheet and the month's price drop, loaded when first asked for rather
 * than with the page (#508): Today, the Log, You, Games, the recorder, a stored
 * recording and the boss all draw them only on a press or a moment. The code is
 * fetched once the screen's numbers are drawn and the phone is idle, so the first
 * press still opens the sheet at once; a press before that waits on its fetch, and one
 * with no signal is told so (components/ui/Late.tsx). The price drop opens by itself, so
 * without its code nothing does. Their props are the components' own.
 *
 * The price drop is about our own price, so inside the iPhone app it is never drawn
 * (lib/app-money.ts `ladderHere`): lib/use-plan.ts `usePriceDrop` already keeps it
 * shut there, and this holds even a page that opens it some other way.
 */
const loadPaywall = () => import("@/components/Paywall").then((m) => m.Paywall);
const Nothing = () => null;
const loadDrop = () => import("@/components/premium/Moments").then((m) => m.PriceDropSheet, () => Nothing);

export const Paywall = late(loadPaywall);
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
