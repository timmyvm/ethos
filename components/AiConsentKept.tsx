"use client";

import { useEffect, useState } from "react";
import { UNDO_MS } from "@/components/ui/Toast";
import { AI_CONSENT_COPY, takeKeptMark } from "@/lib/ai-consent";
import { DURATION } from "@/lib/motion";

/**
 * Today's one line after Not now on the recorder (app/page.tsx): the take
 * is on this device, and the next Agree sends it. Shown once, on the
 * return, as the undo toast floats (components/ui/Toast.tsx, #435: one
 * line over the tab bar, a status that takes no focus, gone by itself),
 * so nothing on Today moves for it.
 */
export function AiConsentKeptToast() {
  const [shown, setShown] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => setShown(takeKeptMark()), []);
  useEffect(() => {
    if (!shown) return;
    const go = window.setTimeout(() => setLeaving(true), UNDO_MS);
    const gone = window.setTimeout(() => setShown(false), UNDO_MS + DURATION.base);
    return () => {
      window.clearTimeout(go);
      window.clearTimeout(gone);
    };
  }, [shown]);
  if (!shown) return null;
  return (
    <div className="toast-dock">
      <div role="status" data-ai-consent-kept className="toast pr-[18px]" data-leaving={leaving || undefined}>
        <span className="toast-text">{AI_CONSENT_COPY.kept}</span>
      </div>
    </div>
  );
}
