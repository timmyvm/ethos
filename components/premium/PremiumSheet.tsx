"use client";

import { useEffect, useRef, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { Demos, type DemosHandle, type DemosPose } from "@/components/demos/Demos";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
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

/**
 * What is for sale, on either of them: a page that goes by whole under a thumb, its name and
 * all, and only its foot stays. So its name is drawn here, first in what scrolls, and not in
 * the bar a sheet keeps at its top (app/globals.css `.sell`). What is in `children` holds the
 * first screen, all of it, and `more` begins under the foot's line.
 */
export function ForSale({ title, more, children, ...sheet }: Omit<ComponentProps<typeof PremiumSheet>, "id"> & { title: ReactNode; more: ReactNode }) {
  return (
    <PremiumSheet {...sheet} id="sell" title={null}>
      <div className="sell">
        <div data-sheet-head="" className="sheet-top"><SheetHead onClose={sheet.onClose} title={title} /></div>
        {children}
      </div>
      <div className="sell-more">{more}</div>
    </PremiumSheet>
  );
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

/** The key has come up before he says no, as on a page (components/ui/StandsOn.tsx). */
const NO_MS = 160;

/**
 * Him on the one key of a sheet that has one thing to say: up to 326 from his ears to
 * his feet, in whatever the phone leaves once the words have theirs (`room`, everything
 * on the sheet that is not him). He goes down with the key and comes up with it, and one
 * that is waiting is down already. Each time `no` goes up he shakes his head, once: it
 * was looked for, and it is not there yet.
 */
export function HisKey({ pose, room, tall = 326, arrive = false, no = 0, children }: { pose: DemosPose; room: number; tall?: number; arrive?: boolean; no?: number; children: ReactNode }) {
  const him = useRef<DemosHandle>(null);
  useEffect(() => {
    if (!no) return;
    const id = window.setTimeout(() => him.current?.beat("no"), NO_MS);
    return () => window.clearTimeout(id);
  }, [no]);
  return (
    <div className="on-key his-key" style={{ "--room": `${room}px`, "--tall": `${tall}px` } as CSSProperties}>
      <span className="on-key-him"><Demos ref={him} pose={pose} size="100%" arrive={arrive} /></span>
      {children}
    </div>
  );
}
