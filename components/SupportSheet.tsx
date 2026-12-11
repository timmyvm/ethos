"use client";

import { useEffect, useState } from "react";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { ACTION_CLASS } from "@/lib/ui";
import { SUPPORT_COPY, supportLineHere, type SupportLine } from "@/lib/support-line";

/**
 * The support line (#562, lib/support-line.ts): raised over a recording's
 * results when its words sound like someone thinking of harming
 * themselves. The ledger's register, never Demos's: no joke, no "!", no
 * mascot. One tap calls the line for where the phone is; their own page
 * is under it for chat or text; the emergency number is the last line.
 * Closing it leaves the results as they were; on Hostile Q&A it leaves the
 * fresh claim the round was given back to.
 */
export function SupportSheet({
  onClose,
  back = "results",
}: {
  onClose: () => void;
  /** Where the sheet's own exit returns: the results, or Hostile Q&A's fresh claim. */
  back?: keyof typeof SUPPORT_COPY.back;
}) {
  /* The phone's own time zone picks the line; read after mount so the
     server's render and the first client one agree. */
  const [line, setLine] = useState<SupportLine | null>(null);
  useEffect(() => setLine(supportLineHere()), []);
  return (
    <Overlay label={SUPPORT_COPY.title} onClose={onClose} className="w-full max-w-[430px]">
      <div
        data-look="support-sheet"
        className="elev-3 w-full max-w-[430px] rounded-t-sheet bg-raised px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2"
      >
        <SheetHead onClose={onClose} label="Close" />
        <h2 className="font-display mt-1 text-title font-extrabold text-balance">{SUPPORT_COPY.title}</h2>
        {line && (
          <>
            <p className="mt-3 text-read text-pretty text-stone-800">{SUPPORT_COPY.body(line.name)}</p>
            <a href={line.action.href} className={`${ACTION_CLASS} mt-6`}>
              {line.action.label}
            </a>
            <a
              href={line.site.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-link mt-2 flex min-h-11 items-center justify-center"
            >
              {line.site.label}
            </a>
            <p className="mt-3 text-caption text-pretty text-stone-500">{line.emergency}</p>
          </>
        )}
        <Back onClose={onClose} label={SUPPORT_COPY.back[back]} />
      </div>
    </Overlay>
  );
}

/** The way back, through the sheet's own exit. */
function Back({ onClose, label }: { onClose: () => void; label: string }) {
  const close = useOverlayClose(onClose);
  return (
    <button type="button" onClick={close} className="text-link mt-4 flex min-h-11 w-full items-center justify-center">
      {label}
    </button>
  );
}
