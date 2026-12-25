"use client";

import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Demos, type DemosPose } from "@/components/demos/Demos";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { STORE_COPY } from "@/lib/plan-view";

/**
 * The Premium sheet, wherever Premium is sold: on the web (WebSheet.tsx) and in the
 * iPhone app (AppSheet.tsx). It is the one coloured ground in the app (`.royal`,
 * app/globals.css): deep royal, which is what paid means, with the same kit on it. What
 * a purchase comes to is another page of the same sheet, so it takes the place of what
 * was for sale.
 */
export function PremiumSheet(props: Omit<ComponentProps<typeof SheetPage>, "label" | "className" | "coloured">) {
  return <SheetPage {...props} label="Premium" className="royal" coloured />;
}

/** The way out in words, under the key: it leaves as Escape, the dim and a pull do (#445). */
export function NotNow({ onClose, children = STORE_COPY.notNow }: { onClose: () => void; children?: string }) {
  const close = useOverlayClose(onClose);
  return <Key tone="quiet" onClick={close}>{children}</Key>;
}

/** A key that only puts the sheet away. */
export function Away({ onClose, tone = "card", look = "paywall-done", children }: { onClose: () => void; tone?: "card" | "go"; look?: string; children: string }) {
  const close = useOverlayClose(onClose);
  return <Key tone={tone} data-look={look} onClick={close}>{children}</Key>;
}

/**
 * Him on the one key of a sheet that has one thing to say: up to 326 from his ears to
 * his feet, in whatever the phone leaves once the words have theirs (`room`, everything
 * on the sheet that is not him). He goes down with the key and comes up with it, and one
 * that is waiting is down already.
 */
export function HisKey({ pose, room, tall = 326, arrive = false, children }: { pose: DemosPose; room: number; tall?: number; arrive?: boolean; children: ReactNode }) {
  return (
    <div className="on-key his-key" style={{ "--room": `${room}px`, "--tall": `${tall}px` } as CSSProperties}>
      <span className="on-key-him"><Demos pose={pose} size="100%" arrive={arrive} /></span>
      {children}
    </div>
  );
}
