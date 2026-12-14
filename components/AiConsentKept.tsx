"use client";

import { useEffect, useState } from "react";
import { IconMic } from "@/components/Icon";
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
      {/* The mic marks it a note about the take, not a tap: the undo
          toast's capsule with no action in it read as a second button.
          Its padding is set here because `.toast` (unlayered, globals.css)
          outranks a utility, and its own leaves room for Undo. */}
      <div
        role="status"
        data-ai-consent-kept
        className="toast"
        style={{ gap: 8, padding: "6px 18px 6px 14px" }}
        data-leaving={leaving || undefined}
      >
        <span aria-hidden className="flex shrink-0 opacity-70">
          <IconMic size={18} />
        </span>
        <span className="toast-text">{AI_CONSENT_COPY.kept}</span>
      </div>
    </div>
  );
}
