"use client";

import { CloseIcon } from "@/components/press/icons";
import { useOverlayClose } from "@/components/ui/Overlay";

/**
 * The top of a sheet: the grabber, its name at the left, and a cross at the
 * right that plays the sheet's own way out, the one Escape, the dim and a drag
 * down play. A sheet that asks something has no cross: its keys are its answers
 * (pass `cross={false}`).
 */
export function SheetHead({ onClose, title, label = "Close", cross = true, plum = false }: { onClose: () => void; title?: string; /** what the cross is called */ label?: string; cross?: boolean; /** on a coloured sheet: the cross is white */ plum?: boolean }) {
  const close = useOverlayClose(onClose);
  return (
    <div className="pt-2">
      <div aria-hidden className="grab" style={plum ? { background: "#fff", opacity: 0.4 } : undefined} />
      <div className="mt-2 flex min-h-11 items-center justify-between gap-3">
        <h2 className="min-w-0 text-title">{title}</h2>
        {cross ? <button type="button" onClick={close} data-look="sheet-done" aria-label={label} className={`ico -mr-3 ${plum ? "text-white" : ""}`} style={{ marginRight: -12 }}><CloseIcon /></button> : null}
      </div>
    </div>
  );
}
