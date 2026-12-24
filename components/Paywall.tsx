"use client";

import { useState } from "react";
import { AppSheet } from "@/components/premium/AppSheet";
import { Gives } from "@/components/premium/Gives";
import { Done, PremiumSheet } from "@/components/premium/PremiumSheet";
import { sheetTitle, underTitle } from "@/components/premium/title";
import { WebSheet } from "@/components/premium/WebSheet";
import { premiumOffered } from "@/lib/app-money";
import { isNativeApp } from "@/lib/native";
import { storeAvailable } from "@/lib/native-store";
import { webGives, type GiveId } from "@/lib/paywall-gives";
import { APP_PAYWALL_COPY } from "@/lib/plan-view";

/** What a screen asks the sheet to say. */
export interface PaywallAsk {
  /** What was pressed ("Premium games"). The sheet does not say it: every opener still names itself, for the day a line earns its place. */
  reason: string;
  /** What carries on, in the opener's own words: the Log's is about the recording it holds, never about what somebody lacks. */
  headline?: string;
  /** One line under it: after a taste of a Premium game ("Play it any day."), or what they can have without it ("With Premium, or play it free tomorrow."). */
  taste?: string;
  /** The one of what it gives that was pressed, so it is said first. */
  first?: GiveId;
}

export interface PaywallProps extends PaywallAsk {
  onClose: () => void;
  /** After Premium is on. The page reloads, so everything that reads it reads it again. A page in the middle of something (the results) hands its own way on instead (#220). */
  onUnlocked?: () => void;
  /** The page the account's doors and Checkout's back arrow bring them back to, with the sheet open. This one, unless it cannot survive a reload. */
  returnTo?: string;
}

/**
 * The Premium sheet, which is one of three by where it is (lib/app-money.ts; App
 * Review 3.1.1), read once as it opens:
 *  - on the web, ours: one plan, Stripe's, whose price goes down every month;
 *  - in the iPhone app, the App Store's: three plans at its prices;
 *  - in a build of the app that carries no store, or while Premium is taken out of
 *    the app, neither: it says so, and closes.
 * One of them is never drawn where another belongs, not for a frame: it only ever
 * opens after a press or a return, so there is no server render to agree with
 * (components/LazyPaywall.tsx).
 */
export function Paywall(props: PaywallProps) {
  const [where] = useState(() => (!isNativeApp() ? "web" : storeAvailable() && premiumOffered(true) ? "app" : "closed"));
  if (where === "web") return <WebSheet {...props} />;
  if (where === "app") return <AppSheet {...props} />;
  return <ClosedSheet {...props} />;
}

export function ClosedSheet({ headline, taste, first, onClose }: PaywallProps) {
  const under = underTitle(headline, taste);
  return (
    <PremiumSheet
      id="closed"
      title={sheetTitle(headline)}
      onClose={onClose}
      foot={
        <>
          <p data-look="paywall-app-line" className="text-body">{APP_PAYWALL_COPY.unavailable}</p>
          <Done onClose={onClose}>{APP_PAYWALL_COPY.done}</Done>
        </>
      }
    >
      <div className="sell">
        {under ? <p className="text-body text-ink-2">{under}</p> : null}
        <Gives rows={webGives(false, first)} />
      </div>
    </PremiumSheet>
  );
}
