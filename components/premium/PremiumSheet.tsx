"use client";

import type { ComponentProps } from "react";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { STORE_COPY } from "@/lib/plan-view";

/**
 * The Premium sheet, wherever Premium is sold: on the web (WebSheet.tsx), in the
 * iPhone app (AppSheet.tsx), and in a build of the app that sells nothing. It is the
 * one coloured ground in the app (`.royal`, app/globals.css): deep royal, which is
 * what paid means, with the same kit on it. What a purchase comes to is another page
 * of the same sheet, so it takes the place of what was for sale.
 */
export function PremiumSheet(props: Omit<ComponentProps<typeof SheetPage>, "label" | "className" | "coloured">) {
  return <SheetPage {...props} label="Premium" className="royal" coloured />;
}

/** The way out in words, under the key: it leaves as Escape, the dim and a pull do (#445). */
export function NotNow({ onClose, children = STORE_COPY.notNow }: { onClose: () => void; children?: string }) {
  const close = useOverlayClose(onClose);
  return <Key tone="quiet" onClick={close}>{children}</Key>;
}

/** Done: nothing here is for sale, or it is already theirs. */
export function Done({ onClose, children }: { onClose: () => void; children: string }) {
  const close = useOverlayClose(onClose);
  return <Key tone="card" data-look="paywall-done" onClick={close}>{children}</Key>;
}
