"use client";

import { useLayoutEffect, useState } from "react";
import { priceHere } from "@/lib/app-money";
import { isNativeApp } from "@/lib/native";
import { FIRST_PRICE_CENTS, FLOOR_PRICE_CENTS, LADDER_CENTS, formatAud } from "@/lib/pricing";

/** What a month less costs, "A$1": every step down the ladder is the same one (held by lib/billing.test.ts). */
const LESS = formatAud(LADDER_CENTS[0] - LADDER_CENTS[1]).replace(".00", "");

/**
 * What Premium costs, where it is sold. The page is the same file for a
 * browser and for the iPhone app, where the web's prices may not be shown (App
 * Review 3.1.1, lib/app-money.ts), so no price is in what the server sends:
 * this says it once it knows where it is, and its lines are held until then.
 * Until Checkout opens nobody can pay it, so there is no price to say.
 */
export function Price() {
  const [here, setHere] = useState<ReturnType<typeof priceHere> | null>(null);
  useLayoutEffect(() => setHere(priceHere(isNativeApp(), process.env.NEXT_PUBLIC_CHECKOUT_OPEN === "1")), []);
  if (here === "none") return null;
  return (
    <p className="about-price text-body text-ink-2">
      {here === "web" ? <>Premium is <b className="font-bold text-royal-ink">{formatAud(FIRST_PRICE_CENTS)}</b> the first month, and {LESS} less every month you stay, down to <b className="font-bold text-royal-ink">{formatAud(FLOOR_PRICE_CENTS)}</b>. Cancel any time.</> : null}
      {/* The Premium sheet's own words (lib/plan-view.ts PAYWALL_COPY), which would bring every plan's into a public page. */}
      {here === "shut" ? "Premium isn’t on sale here yet. Until it is, it’s by invite code." : null}
      {here === "app" ? "Premium is sold through the App Store, at the price it shows you before you subscribe." : null}
    </p>
  );
}
