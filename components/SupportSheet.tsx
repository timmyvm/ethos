"use client";

import { useEffect, useState } from "react";
import { Key, KeyLink } from "@/components/press/Key";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { lineIsUp } from "@/lib/account-gate";
import { SUPPORT_COPY, supportLineHere, type SupportLine } from "@/lib/support-line";
import { curly } from "@/lib/typeset";

/**
 * The support line (#562, lib/support-line.ts): raised over a recording
 * when its words sound like someone thinking of harming themselves, as
 * soon as they are in. The ledger's register, never Demos's: no joke, no "!", no
 * mascot, nothing that bounces. It is a sheet like any other, which is
 * the calm part. One press calls the line for where the phone is; their
 * own page is under it for chat or text; then the emergency number.
 * The way out says where it goes. Closing it leaves the results as they
 * were; from Hostile Q&A it goes back to Games, because all that page has
 * for them is a new argument.
 */
export function SupportSheet({
  onClose,
  back = "results",
}: {
  onClose: () => void;
  /** Where the sheet's own exit returns: the wait, the results, Games, or the page a recording landed on by itself. */
  back?: keyof typeof SUPPORT_COPY.back;
}) {
  /* from here to the next time Ethos is opened nothing cheers and nothing asks (lib/account-gate.ts `resting`), however they leave */
  useEffect(lineIsUp, []);
  return (
    <Overlay label={SUPPORT_COPY.title} onClose={onClose} className="w-full max-w-[var(--app)]">
      <Line onClose={onClose} back={SUPPORT_COPY.back[back]} />
    </Overlay>
  );
}

function Line({ onClose, back }: { onClose: () => void; back: string }) {
  const close = useOverlayClose(onClose);
  /* The phone's own time zone picks the line; read after mount so the
     server's render and the first client one agree. */
  const [line, setLine] = useState<SupportLine | null>(null);
  useEffect(() => setLine(supportLineHere()), []);
  return (
    <div data-look="support-sheet" className="px-4 pb-[calc(16px+var(--safe-b))]">
      <SheetHead onClose={onClose} title={SUPPORT_COPY.title} cross={false} />
      {line ? (
        <>
          <p className="mt-2 text-read text-pretty">{curly(SUPPORT_COPY.body(line.name))}</p>
          <p className="mt-3 text-read font-semibold text-pretty">{curly(line.emergency)}</p>
          <div className="mt-6 flex flex-col gap-2">
            <KeyLink href={line.action.href}>{line.action.label}</KeyLink>
            {/* where no country is known the two are one page */}
            {line.site.href === line.action.href ? null : <KeyLink tone="plain" href={line.site.href} target="_blank" rel="noopener noreferrer">{line.site.label}</KeyLink>}
            <Key tone="quiet" onClick={close}>{back}</Key>
          </div>
        </>
      ) : null}
    </div>
  );
}
