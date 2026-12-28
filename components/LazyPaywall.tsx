"use client";

import { useEffect, useState, type ComponentProps } from "react";
import dynamic from "next/dynamic";
import type { PaywallProps } from "@/components/Paywall";
import { late } from "@/components/ui/Late";
import { ladderHere, onSaleHere } from "@/lib/app-money";
import { afterFirstScreen } from "@/lib/first-draw";
import { isNativeApp } from "@/lib/native";
import { useNativeApp } from "@/lib/use-native";

/*
 * The Premium sheet and the month's price drop, loaded when first asked for rather
 * than with the page (#508): the Log, You, Games, the recorder, a stored recording and
 * the boss all draw them only on a press or a moment. The code is fetched once the
 * screen's numbers are drawn and the phone is idle, so the first press still opens the
 * sheet at once; a press before that waits on its fetch, on a sheet that is already up
 * (components/ui/Late.tsx). The price drop opens by itself, so without its code nothing
 * does. Their props are the components' own.
 *
 * Where nothing is for sale (lib/app-money.ts `onSaleHere`: every browser while Checkout
 * is shut, an app with no store) there is no sheet. Its doors are not drawn there either;
 * this is for the ways to it that are nobody's press, an old link with `paywall=1` in it.
 *
 * The price drop is about our own price, so inside the iPhone app it is never drawn
 * (lib/app-money.ts `ladderHere`): lib/use-plan.ts `usePriceDrop` already keeps it
 * shut there, and this holds even a page that opens it some other way.
 */
const loadPaywall = () => import("@/components/Paywall").then((m) => m.Paywall);
const Nothing = () => null;
const loadDrop = () => import("@/components/premium/Moments").then((m) => m.PriceDropSheet, () => Nothing);

const Sheet = late(loadPaywall, { label: "Premium", className: "royal", coloured: true });
const DropSheet = dynamic(loadDrop, { ssr: false });

export function Paywall(props: PaywallProps) {
  const [sells] = useState(() => onSaleHere(isNativeApp()));
  const { onClose } = props;
  useEffect(() => {
    if (!sells) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sells]);
  return sells ? <Sheet {...props} /> : null;
}

export function PriceDropSheet(props: ComponentProps<typeof DropSheet>) {
  const native = useNativeApp();
  return ladderHere(native) ? <DropSheet {...props} /> : null;
}

if (typeof window !== "undefined") {
  afterFirstScreen(() => {
    if (onSaleHere(isNativeApp())) void import("@/components/Paywall").then((m) => m.warm()).catch(() => {});
  }, 5000);
}
