"use client";

import type { ReactNode } from "react";
import { CloseIcon } from "@/components/press/icons";
import { useOverlayClose } from "@/components/ui/Overlay";

/**
 * The top of a sheet: the grabber, its name at the left, and a cross at the
 * right that plays the sheet's own way out, the one Escape, the dim and a drag
 * down play. A sheet that asks something has no cross: its keys are its answers
 * (pass `cross={false}`).
 */
export function SheetHead({ onClose, title, aside, label = "Close", cross = true }: { onClose: () => void; title?: ReactNode; /** a few quiet words across from the name: how many */ aside?: ReactNode; /** what the cross is called */ label?: string; cross?: boolean }) {
  const close = useOverlayClose(onClose);
  return (
    <div className="pt-2">
      <div aria-hidden className="grab" />
      <div className="mt-2 flex min-h-11 items-center justify-between gap-3" style={aside ? { alignItems: "baseline" } : undefined}>
        <h2 className="min-w-0 text-title">{title}</h2>
        {aside ? <span className="tip shrink-0">{aside}</span> : null}
        {cross ? <button type="button" onClick={close} data-look="sheet-done" aria-label={label} className="ico shrink-0" style={{ marginRight: -12 }}><CloseIcon /></button> : null}
      </div>
    </div>
  );
}
