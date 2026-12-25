"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { PaywallAsk } from "@/components/Paywall";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { hapticAt } from "@/lib/haptics";
import { IN_COPY } from "@/lib/plan-view";
import { HisKey, PremiumSheet } from "./PremiumSheet";

/** He comes in on the first of his two hops, and this is when his feet come down on the key from it (components/demos/demos.css `d-hop`). */
const LANDS_MS = 530;

/**
 * "You’re in": what the Premium sheet turns into the moment it is true, one page
 * whether a card, a code or Apple did it, and for somebody who had it already. What was
 * for sale is gone from it, so he is never beside a price.
 *
 * He comes down on the key, and the key does what they came for ("Play Interview"), or
 * says Done where it was nothing in particular. It is up from the first frame: nobody
 * waits for him to finish. In a trial there is one line more, which is when it stops
 * being free and who will say so (`more`).
 */
export function YoureIn({ go, more, onClose, onDone, onGo, onLeave }: {
  go?: PaywallAsk["go"];
  more?: ReactNode;
  /** put away by any other way out */
  onClose: () => void;
  onDone: () => void;
  onGo?: (href: string) => void;
  onLeave?: () => void;
}) {
  /* A sheet has one way out, which says when it has gone; whether the key was what sent it is kept for then. */
  const pressed = useRef(false);
  const gone = () => {
    if (!pressed.current) return onClose();
    /* what they came for is on the page under the sheet: that reads again, and there is nowhere to go */
    const there = go && onGo && new URL(go.href, window.location.origin).pathname !== window.location.pathname;
    if (there) onGo(go.href);
    else onDone();
  };
  useEffect(() => {
    /* One of him on a screen: whoever is on the page under the sheet steps off (app/globals.css). */
    document.documentElement.setAttribute("data-premium-moment", "");
    const quiet = hapticAt("purchaseDone", LANDS_MS);
    return () => {
      document.documentElement.removeAttribute("data-premium-moment");
      quiet();
    };
  }, []);
  return (
    <PremiumSheet
      id="in"
      look="paywall-youre-in"
      cross={false}
      title={<span className="in-title">{IN_COPY.title}</span>}
      say={`${IN_COPY.title}. ${IN_COPY.line}`}
      onClose={gone}
      onLeave={onLeave}
      foot={<HisKey pose="celebrate" room={more ? 268 : 220} arrive><Onward label={go && onGo ? go.label : IN_COPY.done} onPress={() => { pressed.current = true; }} onGone={gone} /></HisKey>}
    >
      <p className="text-read">{IN_COPY.line}</p>
      {more}
    </PremiumSheet>
  );
}

/** The one key that ends it. The sheet leaves before anything behind it changes. */
function Onward({ label, onPress, onGone }: { label: string; onPress: () => void; onGone: () => void }) {
  const leave = useOverlayClose(onGone);
  return <Key tone="card" data-look="paywall-done" onClick={() => { onPress(); leave(); }}>{label}</Key>;
}
