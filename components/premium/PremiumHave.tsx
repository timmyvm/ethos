"use client";

import { useState } from "react";
import { SheetPage } from "@/components/ui/SheetPage";
import { isNativeApp } from "@/lib/native";
import { webGives } from "@/lib/paywall-gives";
import { videoOffered } from "@/lib/pose-client";
import { Gives } from "./Gives";

export const HAVE_TITLE = "What Premium gives you";

/**
 * What somebody who has Premium has (#485), behind "Explore" on You: the web sheet's
 * own list, word for word and picture for picture, so the two never say different
 * things. They are not being sold it, so it stands on the page's own ground with no
 * price and no key. Presence on video is there only where this device can record it.
 */
export function PremiumHave({ onClose }: { onClose: () => void }) {
  const [gives] = useState(() => webGives(!isNativeApp() && videoOffered(false)));
  return (
    <SheetPage id="have" look="premium-have" label={HAVE_TITLE} title={HAVE_TITLE} onClose={onClose}>
      <Gives rows={gives} className="mt-2" />
    </SheetPage>
  );
}
