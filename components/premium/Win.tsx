"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { useBeats } from "@/components/press/beats";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import type { Give } from "@/lib/paywall-gives";
import { GIVE_ART } from "./Gives";

/**
 * "You're in": what the Premium sheet turns into the moment it is true. A win
 * like any other in the app: one thing after another, a quarter of a second each,
 * a tap brings the rest, and the way on comes last. What was for sale is gone from
 * it, so he is never beside a price.
 *
 * He throws up what they have now, a picture at a time.
 */

/** Where each one hangs over his head: along from the left and down from the top, in hundredths of the stage. */
const ARC: Record<number, readonly (readonly [number, number])[]> = {
  3: [[16, 20], [50, 0], [84, 20]],
  4: [[9, 34], [34, 4], [66, 4], [91, 34]],
  5: [[8, 42], [25, 13], [50, 0], [75, 13], [92, 42]],
  6: [[7, 46], [20, 19], [38, 1], [62, 1], [80, 19], [93, 46]],
};
const FIRST_MS = 460;
const EACH_MS = 230;
const LAST_MS = 520;

/** How many things have come: the pictures, then the way on. Zero until it is true. */
export function useWin(on: boolean, pictures: number): { shown: number; over: boolean } {
  const at = [...Array.from({ length: pictures }, (_, i) => FIRST_MS + i * EACH_MS), FIRST_MS + pictures * EACH_MS + LAST_MS];
  const shown = useBeats(on ? at : null);
  /* One of him on a screen: whoever is on the page under the sheet steps off (app/globals.css). */
  useEffect(() => {
    if (!on) return;
    document.documentElement.setAttribute("data-premium-moment", "");
    return () => document.documentElement.removeAttribute("data-premium-moment");
  }, [on]);
  return { shown, over: shown > pictures };
}

export function WinStage({ rows, shown }: { rows: readonly Give[]; shown: number }) {
  const places = ARC[rows.length] ?? ARC[5];
  return (
    <div aria-hidden="true" className="win">
      {rows.map((r, i) => (
        <span key={r.id} className={shown > i ? "land" : "invisible"} style={{ "--x": `${places[i]?.[0] ?? 50}%`, "--y": `${places[i]?.[1] ?? 0}%` } as CSSProperties}>{GIVE_ART[r.id]}</span>
      ))}
      <Demos pose="celebrate" size="min(214px, 27dvh)" arrive className="him" />
    </div>
  );
}

/** The one key that ends it. It comes up last, and the sheet leaves before anything behind it changes. */
export function WinKey({ over, onDone, children }: { over: boolean; onDone: () => void; children: ReactNode }) {
  const leave = useOverlayClose(onDone);
  return <Key tone="card" data-look="paywall-done" disabled={!over} onClick={leave}>{children}</Key>;
}
