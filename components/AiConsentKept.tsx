"use client";

import { useEffect, useState } from "react";
import { Key } from "@/components/press/Key";
import { UNDO_MS } from "@/components/ui/Toast";
import { AI_CONSENT_COPY, takeKeptMark } from "@/lib/ai-consent";
import { DURATION } from "@/lib/motion";

/**
 * Today's one line after Not now on the recorder (app/page.tsx): the take
 * is on this device, and the next Agree sends it. Shown once, on the
 * return: the one flat strip over the tabs (components/ui/Toast.tsx, #435),
 * a status that takes no focus and leaves by itself, so nothing on Today
 * moves for it.
 *
 * It carries its way on: `Agree` opens the gate again (`onAgree`), and
 * Agree there sends the take. The take also stands on Today as its row,
 * "Needs your yes to send", for as long as it waits.
 */
export function AiConsentKeptToast({ onAgree }: { onAgree?: () => void } = {}) {
  const [shown, setShown] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /* read once and gone, so a second look at it (a development build takes one) never puts the line away */
  useEffect(() => { if (takeKeptMark()) setShown(true); }, []);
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
      <div role="status" data-ai-consent-kept="" data-note={onAgree ? undefined : ""} className="toast" data-leaving={leaving || undefined}>
        <span className="toast-text">{AI_CONSENT_COPY.kept}</span>
        {onAgree ? <Key tone="plain" size="s" data-ai-consent-kept-agree="" onClick={() => { setShown(false); onAgree(); }}>{AI_CONSENT_COPY.agree}</Key> : null}
      </div>
    </div>
  );
}
